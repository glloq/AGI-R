import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { meshRegistry } from '../src/runtime/mesh-registry';
import { World } from '../src/runtime/world';
import { animatedRoom, prop, ticks } from './animation-helpers';

/** A wall 1 m in front of the robot's start (it faces −Z), with the given mesh configuration. */
function room(mesh?: Record<string, unknown>, extra: unknown[] = []) {
  const base = animatedRoom({});
  const [x, , z] = base.spawn;
  const wall = prop('mur', [x, 0.6, z - 1], [3, 1.2, 0.1], true, mesh ? { mesh } : {});
  return roomSchema.parse({ ...base, entities: [...base.entities, wall, ...extra] });
}
const front = (world: World): [number, number, number] => [world.player[0], 0.3, world.player[2] - 2];
const eye = (world: World): [number, number, number] => [world.player[0], 0.3, world.player[2]];

test('un objet purement visuel n’entre dans aucun registre : ni collider ni test', () => {
  const world = new World(room(undefined, [prop('vase', [2, 0.2, 2], [0.2, 0.4, 0.2], false)]));
  const ids = (list: readonly { id: string }[]) => list.map(entity => entity.id);
  for (const layer of ['robot', 'ground', 'camera', 'opaque'] as const) expect(ids(world.layers[layer])).not.toContain('vase');
  expect(ids(world.layers.robot)).toContain('mur');
  // Registry of a room: as many robot bodies as solids colliding with it, never more.
  expect(world.layers.robot.length).toBe(world.bodies.filter(body => body.solid).length);
  expect(meshRegistry([]).robot).toEqual([]);
});

test('par défaut, un solide arrête le robot, la caméra et la lumière (comportement d’avant v34)', () => {
  const world = new World(room());
  const start = world.player[2];
  ticks(world, 90, 1);
  expect(world.player[2]).toBeGreaterThan(start - 1);
  expect(world.obstruction(eye(world), front(world))).toBeLessThan(1);
  expect(world.obstruction(eye(world), front(world), 0, undefined, 'camera')).toBeLessThan(1);
  expect(world.obstruction(eye(world), front(world), 0, undefined, 'robot')).toBeLessThan(1);
});

test('robot : faux — le robot traverse, la caméra et la lumière restent arrêtées', () => {
  const world = new World(room({ robot: false }));
  const start = world.player[2];
  ticks(world, 90, 1);
  expect(world.player[2]).toBeLessThan(start - 1.2);
  expect(world.layers.robot.some(body => body.id === 'mur')).toBe(false);
  expect(world.layers.camera.some(body => body.id === 'mur')).toBe(true);
  expect(world.layers.opaque.some(body => body.id === 'mur')).toBe(true);
});

test('optique : faux — une vitre laisse passer la lumière et la visée, pas le robot', () => {
  const world = new World(room({ optics: false }));
  expect(world.obstruction(eye(world), front(world))).toBe(1);
  expect(world.obstruction(eye(world), front(world), 0, undefined, 'robot')).toBeLessThan(1);
  const start = world.player[2];
  ticks(world, 90, 1);
  expect(world.player[2]).toBeGreaterThan(start - 1);
});

test('caméra : faux — la caméra passe, le reste est arrêté', () => {
  const world = new World(room({ camera: false }));
  expect(world.obstruction(eye(world), front(world), 0, undefined, 'camera')).toBe(1);
  expect(world.obstruction(eye(world), front(world))).toBeLessThan(1);
});
