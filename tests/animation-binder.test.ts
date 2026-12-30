import * as T from 'three';
import { expect, test } from 'vitest';
import { World } from '../src/runtime/world';
import { AnimationBinder, type AnimatedItem } from '../src/rendering/animation/binder';
import { ModelRig } from '../src/rendering/imported-model';
import { RoomLights } from '../src/rendering/room-lights';
import { animatedEntities } from '../src/content/animation/validate';
import { compileLevel } from '../src/content/level-manifest';
import { animatedRoom, light, prop, ticks } from './animation-helpers';

const clip = (id: string, tracks: unknown[], more: Record<string, unknown> = {}) => ({ id, label: id, duration: 2, tracks, ...more });
const keys = (id: string, targets: string | string[], property: string, values: [number, unknown][], more: Record<string, unknown> = {}) =>
  ({ id, type: 'keys', targets: [targets].flat(), property, keys: values.map(([t, v]) => ({ t, v })), ...more });

/** A scene as the view builds it: one mesh per entity, sharing one material (as the kit does). */
function stage(world: World, ids: string[]) {
  const scene = new T.Scene();
  const shared = new T.MeshStandardMaterial({ color: '#808080' });
  const items: AnimatedItem[] = ids.map(id => {
    const entity = world.room.entities.find(item => item.id === id)!;
    const object = new T.Mesh(new T.BoxGeometry(), shared);
    object.position.set(...entity.position);
    scene.add(object);
    return { entity, object };
  });
  const lights = new RoomLights(scene, world);
  lights.setBudget('normal', false);
  const binder = new AnimationBinder(lights);
  binder.bind(world.animation, items);
  return { scene, shared, items, lights, binder };
}

test('une rotation visuelle tourne autour de son pivot et entraîne les objets attachés', () => {
  const world = new World(animatedRoom({
    entities: [prop('arm', [0, 1, 0]), prop('hand', [1, 1, 0], [0.2, 0.2, 0.2], false, { parent: 'arm' }), prop('other', [3, 1, 0])],
    animations: { clips: [clip('turn', [keys('k', 'arm', 'transform.rotation', [[0, [0, 0, 0]], [2, [0, 90, 0]]], { pivot: [-1, 0, 0] })], { autoplay: true })] },
  }));
  expect([...animatedEntities(world.room)].sort()).toEqual(['arm', 'hand']);
  const { items, binder } = stage(world, ['arm', 'hand', 'other']);
  expect(binder.count).toBe(2);
  ticks(world, 70);
  const result = binder.update(world.seconds);
  expect(result).toEqual({ changed: true, shadows: false });
  // The pivot is at (−1, 1, 0): a quarter turn around +Y brings the arm from +X of it to −Z.
  const [arm, hand, other] = items as [AnimatedItem, AnimatedItem, AnimatedItem];
  expect(arm.place![0]).toBeCloseTo(-1, 6);
  expect(arm.place![2]).toBeCloseTo(-1, 6);
  expect(hand.place![0]).toBeCloseTo(-1, 6);
  expect(hand.place![2]).toBeCloseTo(-2, 6);
  expect(new T.Euler().setFromQuaternion(hand.object.quaternion).y).toBeCloseTo(Math.PI / 2, 6);
  expect(other.place).toBeUndefined();
  // The clip holds: the next picture costs one comparison and writes nothing.
  ticks(world, 10);
  const skipped = binder.skipped;
  expect(binder.update(world.seconds)).toEqual({ changed: false, shadows: false });
  expect(binder.skipped).toBe(skipped + 1);
  binder.dispose();
  expect(arm.place).toBeUndefined();
  expect(arm.object.quaternion.equals(new T.Quaternion())).toBe(true);
});

test('un solide animé est montré où la simulation l’a mis, pas où la piste le voudrait', () => {
  const world = new World(animatedRoom({
    entities: [prop('ram', [-2, 0.3, 0], [0.6, 0.6, 0.6], true)],
    animations: { clips: [clip('push', [keys('k', 'ram', 'motion.offset', [[0, [0, 0, 0]], [2, [4, 0, 0]]])], { autoplay: true })] },
  }));
  const { items, binder } = stage(world, ['ram']);
  ticks(world, 60);
  binder.update(world.seconds);
  const shown = items[0]!.place!;
  const simulated = world.position(items[0]!.entity);
  // The robot stands in the way at the origin: the ram stopped before it.
  expect(simulated[0]).toBeLessThan(-0.5);
  expect(shown[0]).toBeCloseTo(simulated[0], 9);
});

test('émission, couleur et opacité s’écrivent sur une copie du matériau, rendue à la fin', () => {
  const world = new World(animatedRoom({
    entities: [prop('lamp', [0, 1, 0], [0.4, 0.4, 0.4], false, { castShadow: true }), prop('plain', [2, 1, 0])],
    animations: { clips: [clip('glow', [
      keys('e', 'lamp', 'material.emission', [[0, 0], [2, 2]]),
      keys('c', 'lamp', 'material.color', [[0, '#ffffff'], [2, '#ff0000']]),
      keys('o', 'lamp', 'material.opacity', [[0, 1], [2, 0.5]]),
      keys('v', 'lamp', 'visible', [[0, true], [1.5, false]]),
    ], { autoplay: true })] },
  }));
  const { items, binder, shared } = stage(world, ['lamp', 'plain']);
  ticks(world, 30);
  expect(binder.update(world.seconds).changed).toBe(true);
  const lamp = items[0]!.object as T.Mesh;
  const copy = lamp.material as T.MeshStandardMaterial;
  expect(copy).not.toBe(shared);
  expect((items[1]!.object as T.Mesh).material).toBe(shared);
  expect(copy.emissiveIntensity).toBeCloseTo(1, 6);
  expect(copy.transparent).toBe(true);
  expect(copy.opacity).toBeCloseTo(0.75, 6);
  expect(copy.color.g).toBeLessThan(shared.color.g);
  expect(shared.emissiveIntensity).toBe(1);
  expect(shared.transparent).toBe(false);
  expect(items[0]!.shown).toBe(true);
  ticks(world, 20);
  // Hiding a visual changes what casts shadows.
  expect(binder.update(world.seconds)).toEqual({ changed: true, shadows: true });
  expect(items[0]!.shown).toBe(false);
  binder.dispose();
  expect(lamp.material).toBe(shared);
  expect(items[0]!.shown).toBeUndefined();
});

test('une lumière animée change d’intensité et de couleur sans changer d’état pour la simulation', () => {
  const world = new World(animatedRoom({
    entities: [light('spot', [0, 2.6, 0], true)],
    animations: { clips: [clip('dim', [
      keys('i', 'spot', 'light.intensity', [[0, 1], [2, 0]]),
      keys('c', 'spot', 'light.color', [[0, '#ffffff'], [2, '#0000ff']]),
    ], { autoplay: true })] },
  }));
  const { scene, lights, binder } = stage(world, ['spot']);
  lights.update(world);
  const lamp = scene.children.find((child): child is T.PointLight => child instanceof T.PointLight)!;
  const full = lamp.intensity;
  expect(full).toBeGreaterThan(0);
  ticks(world, 30);
  // Intensity and colour never ask for a new shadow map.
  expect(binder.update(world.seconds)).toEqual({ changed: true, shadows: false });
  expect(lamp.intensity).toBeCloseTo(full / 2, 4);
  expect(lamp.color.b).toBeGreaterThan(lamp.color.r);
  expect(world.active('spot')).toBe(true);
  binder.dispose();
  expect(lamp.intensity).toBeCloseTo(full, 6);
  expect(lamp.color.r).toBeCloseTo(1, 6);
});

test('une boucle décorative n’écrit que lorsque sa valeur change (clignotement entre deux fronts)', () => {
  const world = new World(animatedRoom({
    entities: [prop('led', [0, 1, 0])],
    animations: { clips: [clip('blink', [{ id: 'b', type: 'behaviour', targets: ['led'], property: 'material.emission', behaviour: 'blink', params: { period: 2 } }], { loop: 'loop', autoplay: true })] },
  }));
  const { binder } = stage(world, ['led']);
  let pictures = 0;
  for (let step = 0; step < 60; step++) {
    ticks(world, 1);
    if (binder.update(world.seconds).changed) pictures++;
  }
  // Two seconds of a 2 s blink: on at the start, off at mid-period, on again at the end at most.
  expect(pictures).toBeGreaterThanOrEqual(2);
  expect(pictures).toBeLessThanOrEqual(3);
});

test('le manifeste ne compte plus un décor animé parmi les lots statiques', () => {
  const still = animatedRoom({ entities: [prop('fan', [1, 1, 1])] });
  const moving = animatedRoom({
    entities: [prop('fan', [1, 1, 1])],
    animations: { clips: [clip('spin', [{ id: 't', type: 'behaviour', targets: ['fan'], property: 'transform.rotation', behaviour: 'spin' }], { loop: 'loop', autoplay: true })] },
  });
  const count = (room: unknown) => compileLevel(new World(room).room).counts.statics;
  expect(count(moving)).toBe(count(still) - 1);
});

test('une piste « pièce articulée » pose la pièce et le clip d’un modèle importé, puis les rend à leurs entrées', () => {
  const world = new World(animatedRoom({
    entities: [prop('machine', [0, 1, 0], [1, 1, 1], false, { importedModel: 'mdl-0123456789abcdef' })],
    animations: { clips: [clip('open', [
      keys('lid', 'machine', 'model.part', [[0, 0], [2, 1]], { part: 'couvercle' }),
      keys('fan', 'machine', 'model.part', [[0, 0], [2, 0.5]], { part: 'tourne' }),
    ], { autoplay: true, end: 'reset' })] },
  }));
  // A model as the importer gives it: a hinge node, and a clip that turns another node.
  const root = new T.Group();
  const lid = new T.Group();
  lid.name = 'PIVOT_Couvercle';
  const fan = new T.Group();
  fan.name = 'Helice';
  root.add(lid, fan);
  const turn = new T.AnimationClip('Tourne', 4, [new T.NumberKeyframeTrack('Helice.position[y]', [0, 4], [0, 4])]);
  const rig = new ModelRig(root, {
    parts: [{ id: 'couvercle', node: 'PIVOT_Couvercle', kind: 'turn', axis: 'x', travel: 90, input: 'in', seconds: 1 }],
    clips: [{ id: 'tourne', name: 'Tourne', input: 'in' }],
  }, [turn]);
  const item: AnimatedItem = { entity: world.room.entities.find(entity => entity.id === 'machine')!, object: root, rig };
  const binder = new AnimationBinder(new RoomLights(new T.Scene(), world));
  binder.bind(world.animation, [item]);
  const angle = () => 2 * Math.acos(Math.min(1, Math.abs(lid.quaternion.w))) * 180 / Math.PI;
  ticks(world, 30);
  expect(binder.update(world.seconds)).toEqual({ changed: true, shadows: false });
  // Half of the 2 s clip: half of the 90° travel, and a quarter of the 4 s clip of the model.
  expect(angle()).toBeCloseTo(45, 4);
  expect(fan.position.y).toBeCloseTo(1, 4);
  expect(item.posed).toBe(true);
  expect(rig.describe()).toBe('couvercle=0.50 tourne=0.25');
  // The clip ends and gives its values back (`end: 'reset'`): the model follows its own inputs again.
  ticks(world, 40);
  binder.update(world.seconds);
  expect(item.posed).toBe(false);
  binder.dispose();
  rig.dispose();
});

test('une articulation passe en fondu d’un mouvement à l’autre, puis revient à son repos', () => {
  const part = (id: string, value: number, more: Record<string, unknown> = {}) => clip(id, [keys(`k-${id}`, 'boule', 'model.part', [[0, value]], { part: 'corps-monte' })], { duration: 4, end: 'reset', fade: 0.4, ...more });
  const world = new World(animatedRoom({ entities: [prop('boule', [0, 0.5, 0], [0.5, 0.5, 0.5], true, { slime: { temper: 'curious' } })], animations: { clips: [part('a', 1), part('b', 0.5), part('net', 0, { fade: undefined })] } }));
  const { items, binder } = stage(world, ['boule']);
  items[0]!.slime = new Map();
  const at = () => { binder.update(world.seconds); return items[0]!.slime!.get('corps-monte'); };
  expect(at()).toBeUndefined();
  world.animation!.play('a');
  ticks(world, 1);
  expect(at()).toBeLessThan(0.1);
  ticks(world, 6);
  expect(at()).toBeGreaterThan(0.3);
  expect(at()).toBeLessThan(0.7);
  ticks(world, 10);
  expect(at()).toBeCloseTo(1, 6);
  // Another takes it: from where it is, even in the middle.
  world.animation!.play('b');
  ticks(world, 1);
  expect(at()).toBeGreaterThan(0.95);
  ticks(world, 14);
  expect(at()).toBeCloseTo(0.5, 6);
  world.animation!.stop('b');
  world.animation!.stop('a');
  ticks(world, 1);
  expect(at()).toBeGreaterThan(0.4);
  ticks(world, 14);
  expect(at()).toBeUndefined();
  // Without a fade: at once.
  world.animation!.play('net');
  ticks(world, 1);
  expect(at()).toBe(0);
  binder.dispose();
});
