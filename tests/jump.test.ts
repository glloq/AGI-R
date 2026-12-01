import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema, type Entity } from '../src/content/room';
import { JUMP_HEIGHT } from '../src/runtime/terrain';
import { World } from '../src/runtime/world';

const block = (id: string, position: Entity['position'], size: Entity['size']): Entity =>
  ({ id, label: id, position, size, color: '#888888', solid: true }) as Entity;

function room(...extra: Entity[]) {
  const shell = createClosedRoom('jump', 'Saut', { width: 6, depth: 6, height: 2.6 });
  return new World(roomSchema.parse({ ...shell, spawn: [0, 0, 2], entities: [...shell.entities, ...extra] }));
}
const tick = (world: World, drive: [number, number] = [0, 0]) => world.drive(drive[0], drive[1], 1 / 30);

it('saute d’environ 8 cm et retombe, une seule fois tant qu’il est en l’air', () => {
  const world = room();
  expect(world.apply({ type: 'jump' })).toBe(true);
  let highest = 0;
  let airborne = 0;
  for (let i = 0; i < 30; i++) {
    tick(world);
    highest = Math.max(highest, world.player[1]);
    if (world.player[1] > 0) airborne++;
    if (i === 2) expect(world.apply({ type: 'jump' }), 'pas de second saut en l’air').toBe(false);
  }
  expect(highest).toBeGreaterThan(JUMP_HEIGHT * 0.85);
  expect(highest).toBeLessThan(JUMP_HEIGHT * 1.1);
  // About a quarter of a second in the air, then back on the floor.
  expect(airborne).toBeGreaterThan(5);
  expect(airborne).toBeLessThan(12);
  expect(world.player[1]).toBe(0);
  expect(world.apply({ type: 'jump' })).toBe(true);
});

it('refuse de sauter sous une poutre trop basse pour la tête', () => {
  // Bottom of the beam 0.42 m: the robot (0.38 m) passes, but not 8 cm higher.
  const world = room(block('beam', [0, 0.52, 2], [2, 0.2, 0.6]));
  expect(world.apply({ type: 'jump' })).toBe(false);
});

it('le saut fait monter sur un rebord de 12 cm, pas sur un de 20 cm', () => {
  const low = room(block('ledge', [0, 0.06, 1], [2, 0.12, 0.6]));
  for (let i = 0; i < 20; i++) tick(low, [1, 0]);
  expect(low.player[1]).toBe(0);
  expect(low.player[2]).toBeGreaterThan(1.4);
  low.apply({ type: 'jump' });
  // A few ticks: on the ledge (it is 60 cm deep, the robot would drive off its far side).
  for (let i = 0; i < 6; i++) tick(low, [1, 0]);
  expect(low.player[1]).toBeCloseTo(0.12, 6);
  const high = room(block('ledge', [0, 0.1, 1], [2, 0.2, 0.6]));
  for (let i = 0; i < 20; i++) tick(high, [1, 0]);
  high.apply({ type: 'jump' });
  for (let i = 0; i < 6; i++) tick(high, [1, 0]);
  expect(high.player[1]).toBeLessThan(0.1);
  for (let i = 0; i < 20; i++) tick(high, [1, 0]);
  expect(high.player[1]).toBe(0);
  expect(high.player[2]).toBeGreaterThan(1.4);
});

it('l’instantané pris en l’air reprend le saut à l’identique', () => {
  const world = room();
  world.apply({ type: 'jump' });
  for (let i = 0; i < 3; i++) tick(world);
  const copy = World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())))!;
  for (let i = 0; i < 6; i++) {
    tick(world);
    tick(copy);
    expect(copy.player).toEqual(world.player);
  }
});
