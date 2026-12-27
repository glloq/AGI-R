import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { JUMP_HEIGHT } from '../src/runtime/terrain';
import { World } from '../src/runtime/world';

const block = (id: string, position: Entity['position'], size: Entity['size']): Entity =>
  ({ id, label: id, position, size, color: '#888888', solid: true }) as Entity;

function room(...extra: Entity[]) {
  const shell = createClosedRoom('jump', 'Saut', { width: 6, depth: 6, height: 2.6 });
  return new World(roomSchema.parse({ ...shell, spawn: [0, 0, 2], entities: [...shell.entities, ...extra] }));
}
const tick = (world: World, drive: [number, number] = [0, 0]) => world.drive(drive[0], drive[1], 1 / 30);

it('un appui : saute d’environ 35 cm et retombe, une seule fois tant qu’il est en l’air', () => {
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
  // About half a second in the air, then back on the floor, softly: a plain jump is no shock.
  expect(airborne).toBeGreaterThan(12);
  expect(airborne).toBeLessThan(19);
  expect(world.landings).toBe(0);
  expect(world.player[1]).toBe(0);
  expect(world.apply({ type: 'jump' })).toBe(true);
});

it('refuse de sauter sous une poutre trop basse pour la tête', () => {
  // Bottom of the beam 0.42 m: the robot (0.38 m) passes, but has no room to jump.
  const world = room(block('beam', [0, 0.52, 2], [2, 0.2, 0.6]));
  expect(world.apply({ type: 'jump' })).toBe(false);
});

it('un appui fait monter sur un rebord de 30 cm et de 40 cm, pas sur un de 50 cm', () => {
  for (const height of [0.3, 0.4]) {
    const low = room(block('ledge', [0, height / 2, 0.3], [2, height, 2]));
    for (let i = 0; i < 20; i++) tick(low, [1, 0]);
    expect(low.player[1]).toBe(0);
    expect(low.player[2]).toBeGreaterThan(1.4);
    low.apply({ type: 'jump' });
    for (let i = 0; i < 20; i++) tick(low, [1, 0]);
    expect(low.player[1]).toBeCloseTo(height, 6);
  }
  const high = room(block('ledge', [0, 0.25, 1], [2, 0.5, 0.6]));
  for (let i = 0; i < 20; i++) tick(high, [1, 0]);
  high.apply({ type: 'jump' });
  for (let i = 0; i < 30; i++) tick(high, [1, 0]);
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

it('saut chargé : la puissance monte vite, puis finit en 2 s à environ 45 cm ; une poutre l’arrête', async () => {
  const { jumpPower, JUMP_CHARGE } = await import('../src/runtime/terrain');
  expect(jumpPower(0.1)).toBe(0);
  expect(jumpPower(JUMP_CHARGE.tap)).toBe(0);
  // Half the power within the first third of the charge, three quarters at the middle.
  expect(jumpPower(0.8)).toBeGreaterThan(0.5);
  expect(jumpPower(1.125)).toBeCloseTo(0.75, 2);
  expect(jumpPower(2)).toBe(1);
  expect(jumpPower(10)).toBe(1);
  const peak = (world: World, power: number) => {
    expect(world.apply({ type: 'jump', power })).toBe(true);
    let highest = 0;
    for (let i = 0; i < 60; i++) {
      tick(world);
      highest = Math.max(highest, world.player[1]);
    }
    expect(world.player[1]).toBe(0);
    return highest;
  };
  expect(peak(room(), 1)).toBeGreaterThan(JUMP_CHARGE.max * 0.9);
  expect(peak(room(), 1)).toBeLessThan(JUMP_CHARGE.max * 1.05);
  // Always above the plain jump, and a little higher only.
  expect(peak(room(), 0.5)).toBeGreaterThan(peak(room(), 0));
  // A beam whose bottom is 0.6 m high: the full jump stops below it (0.38 m robot).
  const capped = peak(room(block('beam', [0, 0.7, 2], [2, 0.2, 0.6])), 1);
  expect(capped).toBeGreaterThan(0.08);
  expect(capped).toBeLessThan(0.6 - 0.38 + 0.01);
  // Out of range: refused.
  expect(room().apply({ type: 'jump', power: 2 })).toBe(false);
});

it('saut chargé : monte sur une caisse de 40 cm', () => {
  const world = room(block('crate', [0, 0.2, 1.2], [1, 0.4, 0.6]));
  expect(world.apply({ type: 'jump', power: 1 })).toBe(true);
  for (let i = 0; i < 20; i++) tick(world, [1, 0]);
  expect(world.player[1]).toBeCloseTo(0.4, 6);
});
