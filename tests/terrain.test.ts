import { expect, test } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { replay } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { surfaceUnder } from '../src/runtime/terrain';

const shell = createClosedRoom('terrain', 'Terrain', { width: 6, depth: 6, height: 2.4 });
/** Ramp rising towards -Z onto a 0.3 m platform at the north side. */
const room = {
  ...shell,
  spawn: [0, 0, 2.2] as [number, number, number],
  entities: [...shell.entities,
    { id: 'ramp', label: 'Rampe', position: [0, 0.15, 0.6], size: [0.8, 0.3, 1.4], color: '#8a9aa3', solid: false, shape: 'ramp', slope: '-z' },
    { id: 'deck', label: 'Plateforme', position: [0, 0.15, -1.1], size: [1.6, 0.3, 2], color: '#6f8794', solid: true },
    { id: 'sill', label: 'Seuil', position: [-2, 0.025, 1.5], size: [0.6, 0.05, 0.2], color: '#e2b13c', solid: true },
    { id: 'curb', label: 'Bordure', position: [2, 0.075, 1.5], size: [0.6, 0.15, 0.2], color: '#e2b13c', solid: true },
  ],
};

const drive = (ticks: number, throttle = 1, steering = 0, from = 0) =>
  Array.from({ length: ticks }, (_, tick) => ({ tick: from + tick, drive: [throttle, steering] as const }));

test('la rampe donne une hauteur continue selon sa pente', () => {
  const ramp = room.entities.find(entity => entity.id === 'ramp')! as Parameters<typeof surfaceUnder>[0];
  expect(surfaceUnder(ramp, [0, 0.15, 0.6], 0, 1.29, 0)).toBeCloseTo(0.3 * 0.01 / 1.4, 6);
  expect(surfaceUnder(ramp, [0, 0.15, 0.6], 0, 0.6, 0)).toBeCloseTo(0.15, 6);
  expect(surfaceUnder(ramp, [0, 0.15, 0.6], 0, -0.09, 0)).toBeCloseTo(0.3 * 1.39 / 1.4, 6);
  expect(surfaceUnder(ramp, [0, 0.15, 0.6], 2, 0.6, 0.2)).toBeUndefined();
});

test('le robot monte la rampe jusqu’à la plateforme puis retombe en sortant du bord', () => {
  const up = replay(room, drive(90), 90);
  expect(up.player[2]).toBeLessThan(-0.3);
  expect(up.player[1]).toBeCloseTo(0.3, 6);
  expect(up.groundNormal).toEqual([0, 1, 0]);
  const half = replay(room, drive(32), 32);
  expect(half.player[1]).toBeGreaterThan(0.05);
  expect(half.player[1]).toBeLessThan(0.3);
  expect(half.groundNormal[2]).toBeGreaterThan(0);
  // Keep driving north off the deck edge: the robot falls back to the floor.
  const off = replay(room, drive(170), 200);
  expect(off.player[2]).toBeLessThan(-2.1);
  expect(off.player[1]).toBe(0);
  const falling = replay(room, drive(170), 158);
  const snapshot = falling.snapshot();
  expect(World.restore(room, JSON.parse(JSON.stringify(snapshot)))?.snapshot()).toEqual(snapshot);
});

test('le flanc d’une rampe et une bordure haute bloquent, un seuil bas se franchit', () => {
  const world = new World({ ...room, spawn: [-1, 0, 0.3] });
  for (let i = 0; i < 40; i++) world.step(1, 0, 1 / 30, true, 1);
  expect(world.player[0]).toBeLessThan(-0.15);
  const sill = new World({ ...room, spawn: [-2, 0, 2.2] });
  for (let i = 0; i < 40; i++) sill.step(0, -1, 1 / 30, true, 1);
  expect(sill.player[2]).toBeLessThan(1.2);
  const curb = new World({ ...room, spawn: [2, 0, 2.2] });
  for (let i = 0; i < 40; i++) curb.step(0, -1, 1 / 30, true, 1);
  expect(curb.player[2]).toBeGreaterThan(1.6);
});

test('le schéma refuse une rampe solide ou sans pente', () => {
  expect(() => new World({ ...room, entities: [...room.entities, { ...room.entities.at(-4)!, id: 'bad', solid: true }] })).toThrow(/rampe/);
  expect(() => new World({ ...room, entities: [...room.entities, { ...room.entities.at(-4)!, id: 'bad', slope: undefined }] })).toThrow(/pente/);
});

test('la scène de terrain se résout : plateforme haute, passage bas et socle', async () => {
  const { terrainRoom } = await import('../src/content/terrain-lab');
  const world = new World(terrainRoom());
  const at = (x: number, z: number, y = 0) => {
    expect(world.canSpawn([x, y, z]), `${x}, ${y}, ${z}`).toBe(true);
    world.player.splice(0, 3, x, y, z);
  };
  at(1.6, -1.05, 0.3);
  expect(world.apply({ type: 'interact', entity: 'deck-switch' })).toBe(true);
  // Behind the wall: reachable only through the low opening.
  expect(world.canSpawn([-1.5, 0, -0.6])).toBe(false);
  for (let i = 0; i < 5; i++) world.apply({ type: 'head', direction: -1 });
  expect(world.canSpawn([-1.5, 0, -0.6])).toBe(true);
  at(-1.5, -1.6);
  expect(world.apply({ type: 'interact', entity: 'module' })).toBe(true);
  at(-0.4, 1.65);
  expect(world.apply({ type: 'interact', entity: 'socket' })).toBe(true);
  expect(world.active('socket-lamp') && world.active('deck-lamp')).toBe(true);
});

test('le schéma refuse une rampe trop raide pour la trace du robot', () => {
  const steep = { ...room.entities.find(entity => entity.id === 'ramp')!, id: 'steep', size: [0.8, 0.6, 1] };
  expect(() => new World({ ...room, entities: [...room.entities, steep] })).toThrow(/trop raide/);
});
