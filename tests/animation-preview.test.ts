import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { AnimationPreview } from '../src/apps/animation-editor/preview';
import { buildGuides, HEADING_REACH, routeMarks, SIGHT_REACH } from '../src/apps/animation-editor/guides';
import type { AnimationClip } from '../src/content/animation/schema';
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

test('le trajet de R-01 : du départ à chaque destination « Aller à », dans l’ordre, avec « Trajectoires » seulement', () => {
  const clip = {
    id: 'walk', label: 'Marche', duration: 6, tracks: [{
      id: 'robot', type: 'robot' as const, enabled: true, actions: [
        { t: 0, do: 'goto' as const, to: [1, 2] as [number, number], timeout: 12, otherwise: 'continue' as const },
        { t: 1, do: 'lamp' as const, on: true },
        { t: 2, do: 'goto' as const, to: [3, -1] as [number, number], timeout: 12, otherwise: 'continue' as const },
      ],
    }],
  } as unknown as AnimationClip;
  const input = (aids: Record<string, boolean>, robotStart?: number[], enabled = true) => ({
    clip: { ...clip, tracks: clip.tracks.map(track => ({ ...track, enabled })) } as AnimationClip, activeTrack: undefined, cameras: [], looking: undefined, entity: () => undefined,
    locate: () => undefined, robot: undefined, aid: (name: string) => aids[name] === true, eye: undefined, robotStart,
  });
  expect(buildGuides(input({}, [0, 0, 0]))).toEqual([]);
  expect(buildGuides(input({ paths: true }))).toEqual([]);
  expect(buildGuides(input({ paths: true }, [0, 0, 0], false))).toEqual([]);
  const [route] = buildGuides(input({ paths: true }, [-1, 0.5, 4]));
  const segments = [];
  for (let index = 0; index < route!.points.length; index += 6) segments.push(route!.points.slice(index, index + 6));
  // Two legs, each with a post and two strokes of a cross at its end: 8 segments.
  expect(segments).toHaveLength(8);
  expect(segments[0]).toEqual([-1, 0.03, 4, 1, 0.03, 2]);
  expect(segments[1]).toEqual([1, 0.03, 2, 1, 0.45, 2]);
  expect(segments[4]).toEqual([1, 0.03, 2, 3, 0.03, -1]);
});

test('les caps de R-01 : chaque « Se tourner » là où il se tient, flèche vers son cap ; un brouillon remplace sa valeur', () => {
  const track = {
    id: 'robot', type: 'robot' as const, enabled: true, actions: [
      { t: 0, do: 'turn' as const, heading: 0, timeout: 6, otherwise: 'continue' as const },
      { t: 1, do: 'goto' as const, to: [1, 2] as [number, number], timeout: 12, otherwise: 'continue' as const },
      { t: 2, do: 'turn' as const, heading: 90, timeout: 6, otherwise: 'continue' as const },
    ],
  };
  const marks = routeMarks([-1, 0, 4], track);
  expect(marks.map(mark => [mark.kind, mark.index, mark.at])).toEqual([['turn', 0, [-1, 4]], ['goto', 1, [1, 2]], ['turn', 2, [1, 2]]]);
  // 0° faces −Z, 90° faces −X, as in the game.
  const tip = (index: number) => { const mark = marks[index]!; return mark.kind === 'turn' ? mark.tip.map(v => Math.round(v * 1000) / 1000) : undefined; };
  expect(tip(0)).toEqual([-1, 4 - HEADING_REACH]);
  expect(tip(2)).toEqual([1 - HEADING_REACH, 2]);
  // Drafts: a destination moved carries the turn after it; a heading drafted.
  const drafted = routeMarks([-1, 0, 4], track, { index: 1, to: [3, 3] });
  expect(drafted[2]!.at).toEqual([3, 3]);
  const turned = routeMarks([-1, 0, 4], track, { index: 2, heading: 180 });
  expect(turned[2]!.kind === 'turn' && turned[2]!.tip.map(v => Math.round(v * 1000) / 1000)).toEqual([1, 2 + HEADING_REACH]);
  // Drawn: a leg and its destination (4 segments), and an arrow of 3 per turn.
  const guides = buildGuides({ clip: { id: 'c', label: 'c', duration: 4, tracks: [track] } as unknown as AnimationClip, activeTrack: undefined, cameras: [], looking: undefined, entity: () => undefined, locate: () => undefined, robot: undefined, aid: () => false, eye: undefined, robotStart: [-1, 0, 4] });
  expect(guides).toEqual([]);
  const [route] = buildGuides({ clip: { id: 'c', label: 'c', duration: 4, tracks: [track] } as unknown as AnimationClip, activeTrack: undefined, cameras: [], looking: undefined, entity: () => undefined, locate: () => undefined, robot: undefined, aid: name => name === 'paths', eye: undefined, robotStart: [-1, 0, 4] });
  expect(route!.points).toHaveLength((4 + 3 + 3) * 6);
});

test('les regards de R-01 : depuis l’œil, selon le cap du moment (départ, trajet, « Se tourner »), dans la course du cou', () => {
  const look = (t: number, yaw: number, pitch: number) => ({ t, do: 'look' as const, yaw, pitch });
  const track = {
    id: 'robot', type: 'robot' as const, enabled: true, actions: [
      look(0, 0, 0),
      { t: 1, do: 'goto' as const, to: [1, 0] as [number, number], timeout: 12, otherwise: 'continue' as const },
      look(2, 90, 0),
      look(3, 120, 80),
      { t: 4, do: 'turn' as const, heading: 180, timeout: 6, otherwise: 'continue' as const },
      look(5, 0, 45),
    ],
  };
  const round = (values: readonly number[]) => values.map(v => Math.round(v * 1000) / 1000 + 0);
  const looks = routeMarks([0, 0, 0], track).filter(mark => mark.kind === 'look');
  expect(looks).toHaveLength(4);
  // At the start, facing 0°: straight along −Z, from the eye (34 cm).
  expect(round(looks[0]!.eye)).toEqual([0, 0.34, 0]);
  expect(round(looks[0]!.sight)).toEqual([0, 0.34, -SIGHT_REACH]);
  // After a leg towards +X the body faces −90°; a look 90° to the left faces −Z again.
  expect(looks[1]!.kind === 'look' && looks[1]!.heading).toBe(-90);
  expect(round(looks[1]!.sight)).toEqual([1, 0.34, -SIGHT_REACH]);
  // Beyond the neck's travel: taken as the world does (90° and 45°).
  expect(looks[2]!.kind === 'look' && looks[2]!.aim).toEqual([90, 45]);
  // « Se tourner » 180°: facing +Z; up 45°.
  const last = looks[3]!;
  expect(last.kind === 'look' && last.heading).toBe(180);
  // (The world keeps the aim to the thousandth of a radian.)
  [1, 0.34 + Math.sin(Math.PI / 4) * SIGHT_REACH, Math.cos(Math.PI / 4) * SIGHT_REACH].forEach((value, axis) => expect(last.sight[axis]).toBeCloseTo(value, 2));
  // « Tête » up 3 steps before a look: the eye 6 cm higher; down past the neck's range: at its lowest.
  const raised = routeMarks([0, 0, 0], { ...track, actions: [{ t: 0, do: 'head' as const, direction: 'up' as const, steps: 3 }, look(1, 0, 0), { t: 2, do: 'head' as const, direction: 'down' as const, steps: 12 }, look(3, 0, 0)] });
  expect(raised.map(mark => (mark.kind === 'look' ? [mark.head, Math.round(mark.eye[1] * 1000) / 1000] : undefined))).toEqual([[0.06, 0.4], [-0.1, 0.24]]);
  // A drafted aim replaces the action's.
  const drafted = routeMarks([0, 0, 0], track, { index: 0, aim: [90, 0] }).find(mark => mark.index === 0)!;
  expect(drafted.kind === 'look' && round(drafted.sight)).toEqual([-SIGHT_REACH, 0.34, 0]);
});

test('« Actionner » dans la vue : de l’œil de R-01 à l’objet, vert à portée, rouge au-delà', () => {
  const lever = { id: 'lever', position: [3, 0.5, 0], size: [0.2, 0.2, 0.2] } as unknown as Entity;
  const goto = (t: number, to: [number, number]) => ({ t, do: 'goto' as const, to, timeout: 12, otherwise: 'continue' as const });
  const guides = (actions: unknown[]) => buildGuides({
    clip: { id: 'c', label: 'c', duration: 4, tracks: [{ id: 'r', type: 'robot', enabled: true, actions }] } as unknown as AnimationClip,
    activeTrack: undefined, cameras: [], looking: undefined, entity: id => (id === 'lever' ? lever : undefined), locate: () => undefined, robot: undefined,
    aid: name => name === 'paths', eye: undefined, robotStart: [0, 0, 0],
  });
  const interact = { t: 2, do: 'interact' as const, entity: 'lever' };
  const red = [1, 0.3, 0.25];
  const green = [0.45, 0.9, 0.45];
  // From the start: one red segment, from the eye to the lever.
  const far = guides([interact]);
  expect(far).toHaveLength(1);
  expect(far[0]!.color).toEqual(red);
  expect(far[0]!.points).toEqual([0, 0.34, 0, 3, 0.5, 0]);
  // After a destination on the lever, or beside it: green.
  expect(guides([goto(0, [3, 0]), interact]).find(item => item.color.join() === green.join())?.points.slice(0, 3)).toEqual([3, 0.34, 0]);
  expect(guides([goto(0, [2.4, 0]), interact]).some(item => item.color.join() === green.join())).toBe(true);
  // An object the room no longer has: nothing drawn for it.
  expect(guides([{ ...interact, entity: 'gone' }])).toEqual([]);
});

test('trajet barré dans la vue : la jambe qui traverse un solide fixe devient rouge là où R-01 le touche, avec une croix', () => {
  const crate = { id: 'crate', label: 'Caisse', position: [0, 0.25, -2], size: [0.5, 0.5, 0.5], solid: true };
  const goto = (t: number, to: [number, number]) => ({ t, do: 'goto' as const, to, timeout: 12, otherwise: 'continue' as const });
  const guides = (actions: unknown[], obstacles = [crate]) => buildGuides({
    clip: { id: 'c', label: 'c', duration: 4, tracks: [{ id: 'r', type: 'robot', enabled: true, actions }] } as unknown as AnimationClip,
    activeTrack: undefined, cameras: [], looking: undefined, entity: () => undefined, locate: () => undefined, robot: undefined,
    aid: name => name === 'paths', eye: undefined, robotStart: [0, 0, 0], routeObstacles: obstacles,
  });
  const red = [1, 0.3, 0.25].join();
  // Clear: no red.
  expect(guides([goto(1, [2, -4])]).some(item => item.color.join() === red)).toBe(false);
  // Through the crate: red from 0.45 m before its centre (its half-size and the robot's radius) to the destination, and a cross there.
  const through = guides([goto(1, [0, -4])]);
  const blocked = through.find(item => item.color.join() === red)!;
  expect(blocked.points.slice(0, 6).map(value => Math.round(value * 1000) / 1000)).toEqual([0, 0.03, -1.55, 0, 0.03, -4]);
  expect(blocked.points).toHaveLength(6 * 4);
  // The same leg without obstacles given: drawn as before.
  expect(guides([goto(1, [0, -4])], []).some(item => item.color.join() === red)).toBe(false);
});

test('▶ montre le fondu depuis la pose de repos, une étape choisie la montre telle quelle', () => {
  const nod = { id: 'oui', label: 'Oui', duration: 1, fade: 0.4, tracks: [
    { id: 'cabre', type: 'keys', targets: ['chien'], property: 'model.part', part: 'corps-cabre', keys: [{ t: 0, v: 0.9 }, { t: 1, v: 0.9 }] },
  ] };
  const level = (fade?: number) => roomSchema.parse(animatedRoom({ entities: [{ ...prop('chien', [0, 0.25, 0], [0.56, 0.5, 0.56], true), model: 'quadruped' }], animations: { clips: [{ ...nod, fade }] } }));
  const at = (preview: AnimationPreview) => preview.engine.evaluate(preview.engine.compiled.groups.find(group => group.part === 'corps-cabre')!, []) as number;
  const preview = new AnimationPreview(level(0.4));
  preview.seek('oui', 0, 'isolated');
  expect(at(preview)).toBeCloseTo(0.9);
  preview.play('oui', 'isolated');
  run(preview, 1);
  expect(at(preview)).toBeLessThan(0.55);
  const before = preview.engine.revision;
  run(preview, 5);
  // The view draws again, though its keys stand still.
  expect(preview.engine.revision).not.toBe(before);
  expect(at(preview)).toBeGreaterThan(0.6);
  run(preview, 8);
  expect(at(preview)).toBeCloseTo(0.9);
  preview.pause();
  preview.play('oui', 'isolated');
  run(preview, 1);
  expect(at(preview)).toBeCloseTo(0.9);
  const sharp = new AnimationPreview(level());
  sharp.play('oui', 'isolated');
  run(sharp, 1);
  expect(at(sharp)).toBeCloseTo(0.9);
});
