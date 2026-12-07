// Départ supposé de R-01 par animation (docs/39 § 10.3) : où R-01 est quand l'animation démarre,
// pour le trajet dessiné, les remarques du diagnostic et la doublure de l'aperçu ; le jeu ne le lit pas.
import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room';
import { robotStartOf } from '../src/content/animation/robot-start';
import { animationAdvice } from '../src/content/animation/advice';
import { routeMarks, HEADING_REACH } from '../src/apps/animation-editor/guides';
import { AnimationPreview } from '../src/apps/animation-editor/preview';
import type { AnimationClip, Animations } from '../src/content/animation/schema';
import { animatedRoom, TICK } from './animation-helpers';

type Track = AnimationClip['tracks'][number];
const clipOf = (id: string, tracks: Track[], more: Partial<AnimationClip> = {}): AnimationClip =>
  ({ id, label: id, duration: 4, delay: 0, speed: 1, loop: 'none', end: 'hold', autoplay: false, phase: 0, priority: 0, tracks, ...more });
const goto = (t: number, to: [number, number]) => ({ t, do: 'goto' as const, to, timeout: 12, otherwise: 'continue' as const });
const robotTrack = (actions: unknown[]) => ({ id: 'r', type: 'robot', enabled: true, actions }) as unknown as Track;

test('le départ supposé : celui de l’animation s’il est réglé (hauteur de la salle), sinon le départ de la salle, cap 0°', () => {
  expect(robotStartOf(undefined, [1, 0.1, 2])).toEqual({ position: [1, 0.1, 2], heading: 0, assumed: false });
  expect(robotStartOf({ robotFrom: undefined }, [1, 0.1, 2])).toEqual({ position: [1, 0.1, 2], heading: 0, assumed: false });
  expect(robotStartOf({ robotFrom: { at: [-3, 4], heading: 90 } }, [1, 0.1, 2])).toEqual({ position: [-3, 0.1, 4], heading: 90, assumed: true });
});

test('salle v50 : une salle v49 se lit sans changement ; le départ est validé (bornes, pas de clé inconnue) et gardé', () => {
  const room = animatedRoom({ animations: { clips: [{ id: 'walk', label: 'Marche', duration: 2, tracks: [] }], cameras: [] } });
  const v49 = { ...JSON.parse(JSON.stringify(room)), schemaVersion: 49 };
  const read = roomSchema.parse(v49);
  expect(read.schemaVersion).toBe(50);
  expect(read.animations!.clips[0]!.robotFrom).toBeUndefined();
  const withStart = (robotFrom: unknown) => roomSchema.safeParse({ ...room, animations: { clips: [{ ...room.animations!.clips[0]!, robotFrom }], cameras: [] } });
  const ok = withStart({ at: [1.5, -2] });
  expect(ok.success && ok.data.animations!.clips[0]!.robotFrom).toEqual({ at: [1.5, -2], heading: 0 });
  expect(withStart({ at: [1, 2], heading: 400 }).success).toBe(false);
  expect(withStart({ at: [1, 2], extra: 1 }).success).toBe(false);
  expect(withStart({ at: [1] }).success).toBe(false);
});

test('le trajet dessiné part du départ supposé, avec son cap : un regard au départ suit ce cap', () => {
  const track = { id: 'r', type: 'robot' as const, enabled: true, actions: [{ t: 0, do: 'look' as const, yaw: 0, pitch: 0 }, { t: 1, do: 'turn' as const, heading: 0, timeout: 6, otherwise: 'continue' as const }] };
  const marks = routeMarks([2, 0, 1], track, undefined, 90);
  // 90° faces −X.
  const look = marks[0]!;
  expect(look.kind === 'look' && look.heading).toBe(90);
  expect(look.kind === 'look' && Math.round(look.sight[0]! * 1000) / 1000).toBeLessThan(2);
  const turn = marks[1]!;
  expect(turn.kind === 'turn' && turn.at).toEqual([2, 1]);
  expect(turn.kind === 'turn' && turn.tip.map(v => Math.round(v * 1000) / 1000)).toEqual([2, 1 - HEADING_REACH]);
});

test('le diagnostic part du départ supposé : « Actionner » à portée de là, trajet barré depuis là', () => {
  const robot = { reach: 0.85, eyeHeight: 0.34, radius: 0.2, height: 0.38, step: 0.07 };
  const lever = { id: 'lever', label: 'Levier', solid: true, mechanism: { type: 'switch' }, position: [3, 0.5, 0], size: [0.2, 0.2, 0.2] };
  const crate = { id: 'crate', label: 'Caisse', solid: true, position: [3, 0.25, -2], size: [0.5, 0.5, 0.5] };
  const room = (actions: unknown[], robotFrom?: AnimationClip['robotFrom']) => ({
    spawn: [0, 0, 0], entities: [lever, crate], links: [],
    animations: { clips: [clipOf('walk', [robotTrack(actions)], { autoplay: true, ...(robotFrom ? { robotFrom } : {}) })], cameras: [] } satisfies Animations,
  });
  const interact = [{ t: 1, do: 'interact', entity: 'lever' }];
  // From the room's start, 3 m away; from a start beside the lever, in reach.
  expect(animationAdvice(room(interact), robot).map(item => item.kind)).toEqual(['out-of-reach']);
  expect(animationAdvice(room(interact, { at: [2.6, 0], heading: -90 }), robot)).toEqual([]);
  // Straight on from the start to beyond the crate: barred only from where R-01 is supposed to start.
  expect(animationAdvice(room([goto(1, [3, -4])]), robot)).toEqual([]);
  const barred = animationAdvice(room([goto(1, [3, -4])], { at: [3, 0], heading: 0 }), robot);
  expect(barred.map(item => [item.kind, item.entity])).toEqual([['route-blocked', 'crate']]);
});

test('la doublure de l’aperçu part du départ supposé et y revient à l’arrêt', () => {
  const room = roomSchema.parse(animatedRoom({ animations: { clips: [{ id: 'walk', label: 'Marche', duration: 2, tracks: [{ id: 'r', type: 'robot', actions: [{ t: 0, do: 'goto', to: [1, -1] }] }] }], cameras: [] } }));
  const preview = new AnimationPreview(room, { position: [1, 0, 1], heading: 180, assumed: true });
  expect(preview.robot.position).toEqual([1, 0, 1]);
  expect(preview.robot.heading).toBeCloseTo(Math.PI, 6);
  preview.seek('walk', 0, 'isolated');
  preview.play('walk', 'isolated');
  for (let index = 0; index < 90; index++) preview.tick(TICK);
  // Facing +Z, the goal behind: it turns round first, then goes towards −Z.
  expect(Math.abs(preview.robot.heading)).toBeLessThan(0.3);
  expect(preview.robot.position[2]).toBeLessThan(0.9);
  preview.stop();
  expect(preview.robot.position).toEqual([1, 0, 1]);
  expect(preview.robot.heading).toBeCloseTo(Math.PI, 6);
  // Without it: the room's start, 0°.
  expect(new AnimationPreview(room).robot).toEqual({ position: [...room.spawn], heading: 0 });
});
