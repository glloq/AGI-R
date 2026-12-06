import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { AnimationPreview } from '../src/apps/animation-editor/preview';
import { buildGuides } from '../src/apps/animation-editor/guides';
import { animatedRoom, logic, prop, TICK } from './animation-helpers';

const slide = {
  id: 'slide', label: 'Glisse', duration: 2, tracks: [
    { id: 'move', type: 'keys', targets: ['crate'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [1, 0, 0] }] },
    { id: 'turn', type: 'keys', targets: ['sign'], property: 'transform.rotation', pivot: [0.2, 0, 0], keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [0, 90, 0] }] },
  ],
};
const glow = { id: 'glow', label: 'Lueur', duration: 1, loop: 'loop', autoplay: true, tracks: [{ id: 'lueur', type: 'behaviour', targets: ['sign'], property: 'material.emission', behaviour: 'pulse' }] };
const room = () => roomSchema.parse(animatedRoom({
  entities: [prop('crate', [0, 0.2, 0], [0.4, 0.4, 0.4], true), prop('sign', [2, 1, 0]), logic('ctl', { type: 'animation', clip: 'slide' })],
  animations: { clips: [slide, glow], cameras: [{ id: 'wide', label: 'Large', position: [3, 2, 3], target: [0, 0.5, 0] }] },
}));
const run = (preview: AnimationPreview, count: number) => { for (let index = 0; index < count; index++) preview.tick(TICK); };

test('l’aperçu place une animation à un instant sans rien jouer d’autre, et rend l’état de la salle à l’arrêt', () => {
  const preview = new AnimationPreview(room());
  // Nothing is written before a clip is placed: the view shows the room as it is authored.
  expect(preview.value('crate', 'motion.offset')).toBeUndefined();
  expect(preview.state('glow')?.status).toBe('idle');
  preview.seek('slide', 1, 'isolated');
  expect(preview.value('crate', 'motion.offset')).toEqual([0.5, 0, 0]);
  expect(preview.value('sign', 'transform.rotation')).toEqual([0, 45, 0]);
  // Isolated: the level's own loop stays out.
  expect(preview.value('sign', 'material.emission')).toBeUndefined();
  preview.seek('slide', 1, 'synchronised');
  expect(preview.value('sign', 'material.emission')).toBeTypeOf('number');
  preview.stop();
  expect(preview.value('crate', 'motion.offset')).toBeUndefined();
  expect(preview.seconds).toBe(0);
});

test('l’aperçu joue avec le moteur du jeu : il avance par pas, s’arrête à la fin et suit la vitesse choisie', () => {
  const preview = new AnimationPreview(room());
  preview.seek('slide', 0, 'isolated');
  preview.play('slide', 'isolated');
  run(preview, 30);
  expect(preview.running).toBe(true);
  expect(preview.state('slide')!.time).toBeCloseTo(1, 2);
  expect((preview.value('crate', 'motion.offset') as number[])[0]).toBeCloseTo(0.5, 2);
  preview.pause();
  run(preview, 30);
  expect(preview.state('slide')!.time).toBeCloseTo(1, 2);
  preview.speed = 2;
  preview.play('slide', 'isolated');
  run(preview, 15);
  expect(preview.state('slide')!.time).toBeCloseTo(2, 2);
  run(preview, 2);
  expect(preview.running).toBe(false);
  expect(preview.state('slide')!.status).toBe('done');
});

test('un signal forcé sur l’entrée d’un contrôleur lance l’animation dans l’aperçu, sans toucher à la salle', () => {
  const document = room();
  const before = JSON.stringify(document);
  const preview = new AnimationPreview(document);
  preview.forced.set('ctl:start', true);
  preview.wake();
  run(preview, 10);
  expect(preview.state('slide')!.status).toBe('playing');
  expect(preview.engine.log.some(entry => entry.clip === 'slide' && entry.what === 'départ')).toBe(true);
  // One simulation step at a time, as the transport's « tick suivant ».
  preview.pause();
  const time = preview.state('slide')!.time;
  preview.stepOnce('slide', 'isolated');
  expect(preview.state('slide')!.time).toBeCloseTo(time + TICK, 4);
  expect(preview.running).toBe(false);
  expect(JSON.stringify(document)).toBe(before);
});

test('les aides visuelles sont des segments : trajectoire, pivot, poses fantômes et caméras, chacune désactivable', () => {
  const document = room();
  const entity = (id: string) => document.entities.find(item => item.id === id);
  const input = (aids: Record<string, boolean>, eye?: number[]) => ({
    clip: document.animations!.clips[0], activeTrack: 'move', cameras: document.animations!.cameras, looking: undefined, entity,
    locate: () => undefined, robot: undefined, aid: (name: string) => aids[name] === true, eye,
  });
  expect(buildGuides(input({}))).toEqual([]);
  const paths = buildGuides(input({ paths: true }));
  // The curve and the crosses at its two keys.
  expect(paths).toHaveLength(2);
  expect(paths[0]!.points.length % 6).toBe(0);
  expect(paths[0]!.points.slice(0, 3)).toEqual([0, 0.2, 0]);
  expect(paths[0]!.points.slice(-3)).toEqual([1, 0.2, 0]);
  // The pivot of the turning sign, offset from its centre: one segment per axis.
  const pivots = buildGuides(input({ pivots: true }));
  expect(pivots).toHaveLength(3);
  expect(pivots[1]!.points.filter((_, index) => index % 3 === 0)).toEqual([2.2, 2.2]);
  // A ghost box (12 edges) per key of the active track.
  expect(buildGuides(input({ ghosts: true }))[0]!.points).toHaveLength(2 * 12 * 6);
  expect(buildGuides(input({ cameras: true }))).toHaveLength(1);
  // A camera where the editor's own camera stands is not drawn: it would only frame the whole view.
  expect(buildGuides(input({ cameras: true }, [3, 2, 3.1]))).toEqual([]);
});
