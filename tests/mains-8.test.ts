// Lot MAINS-8 : lancer. Un vol calculé par pas, un rebond, et un objet ne se perd jamais.
import { expect, test } from 'vitest';
import { canThrow } from '../src/content/hand-traits';
import { createPiece } from '../src/content/pieces';
import type { Room } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import type { RobotModeId } from '../src/content/robot-modes';
import { throwPower } from '../src/runtime/terrain';
import { World } from '../src/runtime/world';

const START = [0, 0.04, 2.8];
const thing = (id: string, extra: object = {}) => ({ id, label: id, color: '#cc9933', solid: false, grippable: true, position: [...START], size: [0.08, 0.08, 0.08], ...extra });
const wide = (id: string, extra: object = {}) => thing(id, { size: [0.3, 0.2, 0.3], position: [0, 0.1, 2.75], ...extra });
const solid = (id: string, position: readonly number[], size: readonly number[], extra: object = {}) => ({ id, label: id, color: '#888888', solid: true, position, size, ...extra });
function room(things: readonly object[]): Room {
  const shell = createClosedRoom('mains-8', 'Mains', { width: 8, depth: 8, height: 3 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 3.1], spawnHeading: 0, settings: { robotModes: { allowed: ['compact', 'tall', 'humanoid'] } }, entities: [...shell.entities, ...things] });
}
/** R-01 holds `ids`, in the middle of a room 8 m wide, facing −z. */
function holding(mode: RobotModeId, things: readonly object[], ids: readonly string[] = ['balle']) {
  const world = new World(room(things));
  world.apply({ type: 'mode', mode });
  world.apply({ type: 'arms' });
  for (const id of ids) expect(world.apply({ type: 'grip', entity: id })).toBe('picked');
  return world;
}
const at = (world: World, id = 'balle') => world.position(world.room.entities.find(entity => entity.id === id)!);
const throwIt = (world: World, power = 1, entity = 'balle') => world.apply({ type: 'throw', entity, power });
const ticks = (world: World, count: number) => { for (let i = 0; i < count; i++) world.drive(0, 0, 1 / 30); };
/** Until nothing flies; returns how many ticks it took. */
const land = (world: World) => { let n = 0; for (; world.flights.length && n < 200; n++) ticks(world, 1); return n; };
const far = (world: World, id = 'balle') => 3.1 - at(world, id)[2];

test.each([
  ['tall', false, 2], ['tall', true, 1], ['humanoid', false, 3.5], ['humanoid', true, 2],
] as const)('%s, deux mains %s : environ %f m à pleine charge, à plat', (mode, both, reach) => {
  const world = holding(mode, [both ? wide('balle') : thing('balle')]);
  expect(throwIt(world)).toBe('thrown');
  expect(world.heldObjects).toEqual([]);
  land(world);
  // From the hand, ahead of R-01, and the little bounce after.
  expect(far(world)).toBeGreaterThan(reach + 0.1);
  expect(far(world)).toBeLessThan(reach + 1.1);
  expect(at(world)[1]).toBeCloseTo(both ? 0.1 : 0.04, 5);
});

test('une charge courte ou un objet lourd vont moins loin', () => {
  const throwing = (power: number, extra: object = {}) => { const world = holding('tall', [thing('balle', extra)]); throwIt(world, power); land(world); return far(world); };
  const full = throwing(1);
  expect(throwing(0)).toBeLessThan(full - 0.8);
  expect(throwing(1, { physics: { mass: 2 } })).toBeLessThan(full - 0.4);
});

test('il part où regarde la tête', () => {
  const world = holding('humanoid', [thing('balle')]);
  world.body.aim = [0.5, 0, 0];
  throwIt(world);
  land(world);
  expect(at(world)[0]).toBeLessThan(-1);
});

test('un mur l’arrête, il retombe devant', () => {
  const world = holding('humanoid', [thing('balle'), solid('mur', [0, 1.4, 1], [6, 2.8, 0.2])]);
  throwIt(world);
  land(world);
  expect(at(world)[2]).toBeGreaterThan(1.1);
  expect(at(world)[1]).toBeCloseTo(0.04, 5);
});

test('il se pose sur une étagère', () => {
  const world = holding('humanoid', [thing('balle'), solid('meuble', [0, 0.25, 0], [3, 0.5, 2.4])]);
  throwIt(world);
  land(world);
  expect(at(world)[1]).toBeCloseTo(0.54, 5);
});

test('dans une fosse, il revient où il était', () => {
  const pit = { id: 'fosse', label: 'Fosse', color: '#222222', solid: false, position: [0, 0.5, 0], size: [7.8, 1, 4], mechanism: { type: 'zone', pit: true } };
  const world = holding('humanoid', [thing('balle'), pit]);
  throwIt(world);
  land(world);
  expect(at(world)).toEqual(START);
  expect(world.strayed?.id).toBe('balle');
});

test('sur un ascenseur, il glisse à côté ou revient : jamais posé dessus', () => {
  const lift = { ...createPiece({ entities: [] }, 'lift', 0, 0.6), id: 'monte' };
  const world = holding('humanoid', [thing('balle'), lift]);
  throwIt(world, 0.6);
  land(world);
  const [x, , z] = at(world);
  expect(Math.abs(x) <= 0.4 && Math.abs(z - 0.6) <= 0.4).toBe(false);
});

test('un tapis l’emporte', () => {
  const belt = { ...createPiece({ entities: [] }, 'conveyor', 0, 0.9), id: 'tapis', size: [6, 0.08, 1.6], position: [0, 0.04, 0.9] };
  const world = holding('humanoid', [thing('balle'), belt]);
  throwIt(world, 0.55);
  land(world);
  const before = [...at(world)];
  expect(before[1]).toBeGreaterThan(0.1);
  ticks(world, 15);
  expect(at(world)).not.toEqual(before);
});

test('deux en vol, un par main ; pas de reprise en l’air', () => {
  const world = holding('tall', [thing('balle'), thing('cube', { position: [0.06, 0.04, 2.8] })], ['balle', 'cube']);
  expect(throwIt(world)).toBe('thrown');
  expect(throwIt(world, 1, 'cube')).toBe('thrown');
  expect(world.flights.length).toBe(2);
  expect(world.apply({ type: 'grip', entity: 'balle' })).toBe('empty');
  land(world);
  expect(at(world)[1]).toBeCloseTo(0.04, 5);
});

test('ni lourd, ni optique, ni replié, ni contre un mur', () => {
  expect(throwIt(holding('tall', [thing('balle', { physics: { mass: 10 } })]))).toBe('heavy');
  const mirror = { ...thing('balle'), mechanism: { type: 'mirror', axis: 'y' } };
  expect(throwIt(holding('tall', [mirror]))).toBe('blocked');
  expect(throwIt(holding('tall', [{ ...mirror, hold: { throw: true } }]))).toBe('thrown');
  expect(canThrow({ hold: { throw: false } })).toBe(false);
  const folded = holding('tall', [thing('balle')]);
  folded.body.mode = 'compact';
  expect(throwIt(folded)).toBe('blocked');
  const near = holding('tall', [thing('balle'), solid('mur', [0, 1, -1], [6, 2, 0.1])]);
  near.player[2] = -0.72;
  expect(throwIt(near)).toBe('blocked');
  expect(near.heldObject?.id).toBe('balle');
});

test('une sauvegarde en plein vol finit au même endroit', () => {
  const world = holding('humanoid', [thing('balle')]);
  throwIt(world);
  ticks(world, 8);
  const copy = World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())))!;
  expect(copy.flights.length).toBe(1);
  land(world);
  land(copy);
  expect(at(copy)).toEqual(at(world));
  expect(world.snapshot().gripper.flights).toBeUndefined();
});

test('le vol dure moins de deux secondes et ne tremble pas au sol', () => {
  const world = holding('humanoid', [thing('balle')]);
  throwIt(world);
  expect(land(world)).toBeLessThan(60);
  const before = [...at(world)];
  ticks(world, 30);
  expect(at(world)).toEqual(before);
});

test.each([['tall', 1], ['tall', 0.3], ['humanoid', 1], ['humanoid', 0]] as const)('la courbe de visée montre le vrai vol (%s, force %f)', (mode, power) => {
  const world = holding(mode, [thing('balle'), solid('meuble', [0, 0.25, -0.4], [3, 0.5, 2])]);
  const path = world.throwPath('balle', power)!;
  expect(path.down).toBe(true);
  expect(world.heldObjects).toHaveLength(1);
  expect(throwIt(world, power)).toBe('thrown');
  for (const point of path.points.slice(1, -1)) {
    ticks(world, 1);
    at(world).forEach((value, axis) => expect(value).toBeCloseTo(point[axis]!, 6));
  }
});

test('la force monte, reste pleine, redescend, puis recommence', () => {
  expect(throwPower(0.2)).toBeUndefined();
  expect(throwPower(0.95)).toBeCloseTo(0.5, 2);
  expect(throwPower(1.7)).toBe(1);
  expect(throwPower(2)).toBe(1);
  expect(throwPower(2.75)).toBeCloseTo(0.5, 2);
  expect(throwPower(3.7)).toBe(0);
  expect(throwPower(4.55)).toBeCloseTo(0.5, 2);
});

test('contre un mur, la courbe s’arrête sans promettre un point de chute', () => {
  const world = holding('humanoid', [thing('balle'), solid('mur', [0, 1.4, 1], [6, 2.8, 0.2])]);
  const path = world.throwPath('balle', 1)!;
  expect(path.down).toBe(false);
  expect(path.points.at(-1)![2]).toBeGreaterThan(1.1);
  expect(world.throwPath('mur', 1)).toBeUndefined();
});
