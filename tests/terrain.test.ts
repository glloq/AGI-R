import { expect, test } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { replay } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { OTHER_STOREY, rampTop, surfaceUnder } from '../src/runtime/terrain';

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
  const { terrainRoom } = await import('./fixtures/scenes/terrain-lab');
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

/** Stairs rising towards -Z onto a 0.6 m deck: ten risers of 6 cm over 1.2 m (twice a ramp's slope). */
const stairsRoom = {
  ...shell,
  spawn: [0, 0, 2.2] as [number, number, number],
  entities: [...shell.entities,
    { id: 'stairs', label: 'Escalier', position: [0, 0.3, 0.7], size: [0.8, 0.6, 1.2], color: '#8a9aa3', solid: false, shape: 'stairs', slope: '-z' },
    { id: 'deck', label: 'Palier', position: [0, 0.3, -0.9], size: [1.6, 0.6, 2], color: '#6f8794', solid: true },
  ],
};

test('l’escalier donne une hauteur par marches de 6 cm au plus', () => {
  const stairs = stairsRoom.entities.find(entity => entity.id === 'stairs')! as Parameters<typeof surfaceUnder>[0];
  const centre: [number, number, number] = [0, 0.3, 0.7];
  // Low edge (z = 1.3): a 6 cm riser at the foot, then one riser per 12 cm of run; the last
  // tread is flush with the landing.
  expect(surfaceUnder(stairs, centre, 0, 1.29, 0)).toBeCloseTo(0.06, 6);
  expect(surfaceUnder(stairs, centre, 0, 1.17, 0)).toBeCloseTo(0.12, 6);
  expect(surfaceUnder(stairs, centre, 0, 0.71, 0)).toBeCloseTo(0.3, 6);
  expect(surfaceUnder(stairs, centre, 0, 0.11, 0)).toBeCloseTo(0.6, 6);
  expect(surfaceUnder(stairs, centre, 0, 1.6, 0)).toBeUndefined();
  const heights = Array.from({ length: 119 }, (_, i) => surfaceUnder(stairs, centre, 0, 1.29 - i * 0.01, 0)!);
  for (let i = 1; i < heights.length; i++) expect(heights[i]! - heights[i - 1]!).toBeLessThanOrEqual(0.06 + 1e-9);
});

test('le robot monte l’escalier marche par marche jusqu’au palier, puis le redescend', () => {
  const up = replay(stairsRoom, drive(70), 70);
  expect(up.player[2]).toBeLessThan(0);
  expect(up.player[1]).toBeCloseTo(0.6, 6);
  const half = replay(stairsRoom, drive(42), 42);
  expect(half.player[1]).toBeGreaterThan(0.1);
  expect(half.player[1]).toBeLessThan(0.6);
  // Tread heights only (multiples of 6 cm): no slope between steps.
  expect(Math.abs(half.player[1] / 0.06 - Math.round(half.player[1] / 0.06))).toBeLessThan(1e-6);
  // Backing down the same stairs ends on the floor.
  const down = replay(stairsRoom, [...drive(70), ...drive(130, -1, 0, 70)], 200);
  expect(down.player[1]).toBe(0);
  expect(down.player[2]).toBeGreaterThan(1.4);
});

test('le schéma refuse un escalier trop raide, solide ou sans sens de montée', async () => {
  const { roomSchema } = await import('../src/content/room-migrations');
  const withStairs = (stairs: object) => ({ ...stairsRoom, entities: [...shell.entities, { id: 'stairs', label: 'Escalier', position: [0, 0.4, 0.7], size: [0.8, 0.8, 1.2], color: '#8a9aa3', solid: false, ...stairs }] });
  expect(() => roomSchema.parse(withStairs({ shape: 'stairs', slope: '-z' }))).toThrow(/trop raide/);
  expect(() => roomSchema.parse(withStairs({ shape: 'stairs' }))).toThrow(/pente/);
  expect(() => roomSchema.parse({ ...stairsRoom, entities: [...stairsRoom.entities.map(entity => entity.id === 'stairs' ? { ...entity, solid: true } : entity)] })).toThrow(/surface de marche/);
  expect(roomSchema.safeParse(stairsRoom).success).toBe(true);
});

test('une rampe ou des marches d’un étage au-dessus ne sont ni sol ni bord à gravir pour le robot dessous (Complexe, 2026-12-10)', () => {
  const steps = { id: 'haut', label: 'Marches', position: [0, 3.41, 0], size: [1, 0.3, 0.6], color: '#888', solid: false, shape: 'ramp', slope: '+x' } as never;
  const locate = (entity: { position: [number, number, number] }) => entity.position;
  expect(rampTop([steps], locate as never, 0, 0, 0.2)).toBeGreaterThan(3);
  expect(rampTop([steps], locate as never, 0, 0, 0.2, 0)).toBe(-Infinity);
  expect(rampTop([steps], locate as never, 0, 0, 0.2, 3.26)).toBeGreaterThan(3);
  expect(OTHER_STOREY).toBeGreaterThan(0.4);
});
