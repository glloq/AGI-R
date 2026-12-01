import { expect, test } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { replay } from '../src/runtime/replay';
import { World } from '../src/runtime/world';

const shell = createClosedRoom('body', 'Corps', { width: 4, depth: 4, height: 2.4 });
/** Wall across the room with a 0.32 m high opening: too low for R-01 with its head at rest. */
const lowPassage = {
  ...shell,
  spawn: [0, 0, 1.2] as [number, number, number],
  entities: [...shell.entities,
    { id: 'wall-left', label: 'Mur', position: [-1.2, 1.2, 0], size: [1.6, 2.4, 0.15], color: '#536a76', solid: true },
    { id: 'wall-right', label: 'Mur', position: [1.2, 1.2, 0], size: [1.6, 2.4, 0.15], color: '#536a76', solid: true },
    { id: 'lintel', label: 'Linteau', position: [0, 1.36, 0], size: [0.8, 2.08, 0.15], color: '#536a76', solid: true },
  ],
};

const forward = (ticks: number) => Array.from({ length: ticks }, (_, tick) => ({ tick, drive: [1, 0] as const }));
const lower = (count: number) => Array.from({ length: count }, (_, tick) => ({ tick, actions: [{ type: 'head', direction: -1 } as const] }));

test('le robot passe sous un linteau bas seulement tête baissée', () => {
  const blocked = replay(lowPassage, forward(60), 60);
  expect(blocked.player[2]).toBeGreaterThan(0.2);
  const crouched = replay(lowPassage, [...lower(5), ...forward(70).map(entry => ({ ...entry, tick: entry.tick + 5 }))], 75);
  expect(crouched.body.head).toBeCloseTo(-0.1, 6);
  expect(crouched.player[2]).toBeLessThan(-0.3);
});

test('la tête ne remonte pas sous un obstacle', () => {
  const world = new World(lowPassage);
  for (let i = 0; i < 5; i++) world.apply({ type: 'head', direction: -1 });
  world.player.splice(0, 3, 0, 0, 0);
  expect(world.canSpawn([0, 0, 0])).toBe(true);
  for (let i = 0; i < 10; i++) world.apply({ type: 'head', direction: 1 });
  // Robot top = 0.38 + head: it stops when it reaches the 0.32 m lintel.
  expect(world.body.head).toBeCloseTo(-0.06, 6);
  expect(world.apply({ type: 'head', direction: 1 })).toBe(false);
  world.player.splice(0, 3, 0, 0, 1);
  expect(world.apply({ type: 'head', direction: 1 })).toBe(true);
});

test('la batterie se vide en roulant et avec la lampe, puis bloque déplacements et actions', () => {
  const room = { ...shell, spawn: [0, 0, 1.5] as [number, number, number], battery: { capacity: 3, perMetre: 1, lampPerSecond: 1, perAction: 0.5 } };
  const world = new World(room);
  expect(world.body.level).toBe(1);
  expect(world.apply({ type: 'lamp' })).toBe(true);
  for (let i = 0; i < 30; i++) world.drive(0, 0, 1 / 30);
  expect(world.body.charge).toBeCloseTo(2, 5);
  for (let i = 0; i < 200 && !world.body.empty; i++) world.drive(i % 60 < 30 ? 1 : -1, 0, 1 / 30);
  expect(world.body.empty).toBe(true);
  expect(world.body.lamp).toBe(false);
  const where = [...world.player];
  for (let i = 0; i < 30; i++) world.drive(1, 0, 1 / 30);
  expect(world.player).toEqual(where);
  expect(world.apply({ type: 'lamp' })).toBe(false);
  const snapshot = world.snapshot();
  expect(snapshot.body).toEqual({ head: 0, lamp: false, charge: 0, aim: [0, 0, 0] });
  expect(World.restore(room, snapshot)?.body.empty).toBe(true);
  expect(World.restore(room, { ...snapshot, body: { head: 0, lamp: false, charge: null } })).toBeUndefined();
  expect(new World(shell).body.charge).toBeNull();
});

test('la scène à batterie limitée se réussit en un trajet direct mais pas en errant', async () => {
  const { batteryRoom } = await import('../src/content/battery-lab');
  const route = new World(batteryRoom());
  // Around both partitions: east gap, across the middle, west gap, then the switch.
  const legs: [number, number][] = [[2.7, 1.5], [2.7, 0.2], [-2.7, 0.2], [-2.7, -1.5], [-2.3, -1.85]];
  for (const [x, z] of legs) {
    const [px, , pz] = route.player;
    expect(route.canSpawn([x, 0, z]), `${x}, ${z}`).toBe(true);
    route.body.spend(Math.hypot(x - px, z - pz) * 1.6 + Math.PI / 2 * 0.6);
    route.player.splice(0, 3, x, 0, z);
  }
  expect(route.body.empty).toBe(false);
  expect(route.apply({ type: 'interact', entity: 'far-switch' })).toBe(true);
  const wander = new World(batteryRoom());
  for (let i = 0; i < 900 && !wander.body.empty; i++) wander.drive(1, i % 120 < 60 ? 1 : -1, 1 / 30);
  expect(wander.body.empty).toBe(true);
});

test('la jauge se redessine quand la lampe vide la batterie à l’arrêt', () => {
  const world = new World({ ...shell, spawn: [0, 0, 1.5], battery: { capacity: 10, lampPerSecond: 1 } });
  world.apply({ type: 'lamp' });
  const revision = world.revision;
  for (let i = 0; i < 10; i++) world.drive(0, 0, 1 / 30);
  expect(world.revision).toBeGreaterThan(revision);
});
