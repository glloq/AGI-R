import { expect, test } from 'vitest';
import { advanceCamera, aimCamera, aimOf, circleCamera, keyCamera, moveCamera, placed, rideCamera, shotAt, slideCamera, spinCamera, turnCamera, viewAt } from '../src/content/animation/camera-edit';
import { flowing, sight, sighted } from '../src/content/animation/camera-view';
import { entityUsage, exportLibrary, importLibrary, reassignEntity, removeEntityReferences } from '../src/content/animation/edit';
import type { CameraView, TrackOf } from '../src/content/animation/schema';
import { withoutEntities } from '../src/content/entity-uses';
import { roomSchema } from '../src/content/room-migrations';
import type { CameraPose } from '../src/runtime/animation/engine';
import { World } from '../src/runtime/world';
import { animatedRoom, prop, ticks } from './animation-helpers';

/** La caméra de cinématique qui se déplace et vise (docs/144, CAMERA-1). */

const view = (more: Partial<CameraView> = {}): CameraView => ({ position: [0, 1, 3], target: [0, 1, 0], fov: 55, roll: 0, orbit: 0, ...more });
const camera = { id: 'cam', label: 'Caméra', ...view() };
type Shot = { t: number; camera?: string; ease?: string; view?: CameraView };
const filmRoom = (shots: Shot[], path = 'flow', extra: unknown[] = []) => animatedRoom({
  entities: [prop('crate', [2, 0.5, -1]), prop('cart', [-2, 0.5, 0])],
  animations: {
    cameras: [camera],
    clips: [{ id: 'film', label: 'Film', duration: 4, autoplay: true, tracks: [{ id: 'camera', type: 'camera', path, shots: shots.map(shot => ({ camera: 'cam', ...shot })) }, ...extra] }],
  },
});
const pose = (): CameraPose => ({ position: [0, 0, 0], target: [0, 0, 0], fov: 0, roll: 0 });
function filmed(world: World, t: number) {
  const out = pose();
  const engine = world.animation!;
  expect(engine.shotPose(engine.compiled.byId.get('film')!.shots!, t, world.seconds, out)).toBe(true);
  return out;
}
/** Where a thing is on screen: scenery moved by a clip stays in place for the world, not for the eye. */
function seen(world: World, id: string) {
  const engine = world.animation!;
  const group = engine.compiled.groups.find(item => item.target === id && item.property === 'motion.offset')!;
  const offset = engine.evaluate(group, []) as number[];
  return world.room.entities.find(entity => entity.id === id)!.position.map((value, axis) => value + offset[axis]!);
}
/** Angle between the line of sight and a point, in degrees. */
function off({ position, target }: Pick<CameraPose, 'position' | 'target'>, point: readonly number[]) {
  const [a, b] = [target, point].map(end => end.map((value, axis) => value - position[axis]!)) as [number[], number[]];
  return Math.acos(Math.min(1, a.reduce((sum, value, axis) => sum + value * b[axis]!, 0) / Math.hypot(...a) / Math.hypot(...b))) * 180 / Math.PI;
}
const near = (actual: readonly number[], wanted: readonly number[], digits = 3) => actual.forEach((value, axis) => expect(value).toBeCloseTo(wanted[axis]!, digits));

test('fluide : la caméra passe par ses clés sans s’y arrêter, sans dépasser une clé tenue', () => {
  const world = new World(filmRoom([
    { t: 0 }, { t: 1, view: view({ position: [1, 1, 3], target: [1, 1, 0] }) }, { t: 2, view: view({ position: [2, 1, 3], target: [2, 1, 0] }) }, { t: 3, view: view({ position: [2, 1, 3], target: [2, 1, 0] }) },
  ]));
  near(filmed(world, 1).position, [1, 1, 3]);
  // Still moving at the middle key, softly started, still at the end.
  expect(filmed(world, 1.05).position[0] - filmed(world, 0.95).position[0]).toBeGreaterThan(0.08);
  expect(filmed(world, 0.05).position[0]).toBeLessThan(0.02);
  for (let t = 0; t <= 3; t += 0.05) expect(filmed(world, t).position[0]).toBeLessThanOrEqual(2 + 1e-9);
  expect(filmed(world, 2.5).position[0]).toBeCloseTo(2, 9);
  expect(flowing(undefined, 0, 1, undefined, [0, 0, 1, 1], 0.5)).toBeCloseTo(0.5);
});

test('une coupe franche coupe ; la clé d’avant n’est pas tirée vers la suivante', () => {
  const world = new World(filmRoom([{ t: 0 }, { t: 1, view: view({ position: [1, 1, 3] }) }, { t: 2, ease: 'step', view: view({ position: [-3, 1, 3] }) }]));
  near(filmed(world, 1.9).position, [1, 1, 3]);
  near(filmed(world, 2).position, [-3, 1, 3]);
});

test('viser un objet : il reste au centre pendant tout le trajet, même quand il bouge ; changer de cible tourne par le plus court', () => {
  const moving = { id: 'k', type: 'keys', targets: ['crate'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [-2, 0, -1] }] };
  const world = new World(filmRoom([
    { t: 0, view: view({ follow: 'crate' }) }, { t: 2, view: view({ position: [3, 2, 2], follow: 'crate' }) }, { t: 3, view: view({ position: [3, 2, 2], follow: 'cart' }) },
  ], 'flow', [moving]));
  ticks(world, 30);
  const crate = seen(world, 'crate');
  expect(crate[0]).toBeLessThan(1.6);
  for (let t = 0; t <= 2; t += 0.1) expect(off(filmed(world, t), crate)).toBeLessThan(0.01);
  // The change of aim: an even turn, from one thing to the other.
  const cart = [-2, 0.5, 0];
  let left = off(filmed(world, 2), cart);
  for (let t = 2.1; t < 3; t += 0.1) { const now = off(filmed(world, t), cart); expect(now).toBeLessThan(left); left = now; }
  expect(off(filmed(world, 3), cart)).toBeLessThan(0.01);
});

test('se déplacer avec un objet, et garder un point fixe au centre', () => {
  const moving = { id: 'k', type: 'keys', targets: ['cart'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [2, 0, 0] }] };
  const world = new World(filmRoom([{ t: 0, view: view({ position: [0, 1, 1], target: [0, 0, 0], ride: 'cart' }) }, { t: 3, view: view({ position: [0, 1, 1], target: [1, 1, -2], ride: 'cart', pin: true }) }], 'linear', [moving]));
  ticks(world, 30);
  const cart = seen(world, 'cart');
  expect(cart[0]).toBeGreaterThan(-1.5);
  near(filmed(world, 0).position, [cart[0]!, 1.5, 1]);
  near(filmed(world, 0).target, cart);
  near(filmed(world, 3).position, [cart[0]!, 1.5, 1]);
  near(filmed(world, 3).target, [1, 1, -2]);
});

const places: Record<string, readonly number[]> = { crate: [2, 0.5, -1], cart: [-2, 0.5, 0], robot: [1, 0, 1] };
const locate = (id: string) => places[id];

test('déplacer, tourner, glisser, avancer : une caméra libre garde sa direction, une caméra qui vise garde sa cible', () => {
  const free = moveCamera(view(), [1, 2, 3], locate);
  expect([free.position, free.target]).toEqual([[1, 2, 3], [1, 2, 0]]);
  const aimed = view({ follow: 'crate' });
  near(placed(moveCamera(aimed, [1, 2, 3], locate), locate).target, places.crate!);
  expect(turnCamera(aimed, 0.3, 0, locate)).toBe(aimed);
  // To the left of a camera that looks towards −Z is −X.
  expect(turnCamera(view(), 0.3, 0, locate).target[0]).toBeLessThan(-0.5);
  expect(turnCamera(view(), 0, 0.3, locate).target[1]).toBeGreaterThan(1.5);
  near(slideCamera(view(), 0.5, 0.25, locate).position, [0.5, 1.25, 3]);
  near(advanceCamera(view(), 1, locate).position, [0, 1, 2]);
  // Never through what it aims at.
  const close = placed(advanceCamera(view({ pin: true }), 9, locate), locate);
  near(close.position, [0, 1, 0.15]);
  const round = placed(circleCamera(aimed, 1, 0.1, locate), locate);
  expect(Math.hypot(...round.position.map((value, axis) => value - places.crate![axis]!))).toBeCloseTo(Math.hypot(2, 0.5, 4), 2);
});

test('les anneaux : autour de la verticale la caméra tourne, autour de sa ligne de visée elle se penche', () => {
  const turned = spinCamera(view(), 1, Math.PI / 2, locate);
  near(turned.target, [-3, 1, 3]);
  expect(turned.roll).toBeCloseTo(0);
  const rolled = spinCamera(view(), 2, Math.PI / 6, locate);
  near(rolled.target, [0, 1, 0]);
  expect(Math.abs(rolled.roll)).toBeCloseTo(30);
  expect(spinCamera(rolled, 2, -Math.PI / 6, locate).roll).toBeCloseTo(0);
});

test('viser puis libérer, embarquer puis débarquer : la caméra ne saute pas', () => {
  const aimed = aimCamera(view(), { kind: 'thing', id: 'robot' }, locate);
  expect(aimOf(aimed)).toEqual({ kind: 'thing', id: 'robot' });
  near(placed(aimed, locate).target, [1, 0.3, 1]);
  const freed = aimCamera(aimed, { kind: 'free' }, locate);
  expect(freed.follow).toBeUndefined();
  near(placed(freed, locate).target, [1, 0.3, 1]);
  const riding = rideCamera(freed, 'cart', locate);
  expect(riding.position).toEqual([2, 0.5, 3]);
  near(placed(riding, locate).position, [0, 1, 3]);
  near(placed(riding, locate).target, [1, 0.3, 1]);
  const down = rideCamera(riding, undefined, locate);
  expect(down.ride).toBeUndefined();
  near(down.position, [0, 1, 3]);
  // A fixed point stays in the room when the camera rides.
  const pinned = rideCamera(aimCamera(view(), { kind: 'point', at: [1, 0, 0] }, locate), 'cart', locate);
  expect(pinned.target).toEqual([1, 0, 0]);
  near(placed(pinned, locate).target, [1, 0, 0]);
});

test('entre deux clés, la vue à changer est l’image vue, avec la cible commune ; la clé se pose à sa place', () => {
  const room = roomSchema.parse(filmRoom([{ t: 0, view: view({ follow: 'crate' }) }, { t: 2, view: view({ position: [3, 2, 2], follow: 'crate' }) }]));
  const track = room.animations!.clips[0]!.tracks[0] as TrackOf<'camera'>;
  const world = new World(room);
  const now = filmed(world, 1);
  const found = viewAt(room.animations!, track, 1, now, locate)!;
  expect(found.follow).toBe('crate');
  near(found.position, now.position);
  const keyed = keyCamera(track, 1, found);
  expect(keyed.shots.map(shot => shot.t)).toEqual([0, 1, 2]);
  expect(shotAt(keyed, 1)).toBe(1);
  // On a key, the key is changed; the virtual camera of the room keeps its own place.
  expect(keyCamera(keyed, 1, view()).shots).toHaveLength(3);
  expect(room.animations!.cameras[0]!.position).toEqual([0, 1, 3]);
});

test('ligne de visée : aller et retour, verticale comprise', () => {
  near(sighted([1, 2, 3], sight([1, 2, 3], [-2, 0, 5])), [-2, 0, 5], 9);
  near(sighted([0, 2, 0], sight([0, 2, 0], [0, 0, 0])), [0, 0, 0], 9);
});

test('supprimer, réattribuer, importer : une caméra ne garde pas un objet absent', () => {
  const room = roomSchema.parse(filmRoom([{ t: 0, view: view({ position: [0, 1, 1], target: [0, 0, 0], follow: 'crate', ride: 'cart' }) }]));
  const shot = (animations: typeof room.animations) => (animations!.clips[0]!.tracks[0] as TrackOf<'camera'>).shots[0]!.view!;
  expect(entityUsage(room.animations, 'cart')).toHaveLength(1);
  expect(entityUsage(room.animations, 'crate')).toHaveLength(1);
  const cleaned = shot(withoutEntities(room, new Set(['cart', 'crate'])).animations);
  expect(cleaned.follow).toBeUndefined();
  expect(cleaned.ride).toBeUndefined();
  // It stays where the cart held it.
  expect(cleaned.position).toEqual([-2, 1.5, 1]);
  expect(shot(removeEntityReferences(room.animations!, new Set(['crate'])))).toMatchObject({ ride: 'cart', position: [0, 1, 1] });
  expect(shot(reassignEntity(room.animations!, 'cart', 'crate')).ride).toBe('crate');
  const library = exportLibrary(room.animations!);
  const elsewhere = shot(importLibrary(undefined, library, new Set(['cart'])).animations);
  expect(elsewhere.ride).toBe('cart');
  expect(elsewhere.follow).toBeUndefined();
  const nowhere = shot(importLibrary(undefined, library, new Set()).animations);
  expect([nowhere.ride, nowhere.follow]).toEqual(['robot', undefined]);
  // An unknown thing is refused by the room.
  expect(() => roomSchema.parse(filmRoom([{ t: 0, view: view({ ride: 'nothing' }) }]))).toThrow(/se déplace avec un objet absent/);
});
