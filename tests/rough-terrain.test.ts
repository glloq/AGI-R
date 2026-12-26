import { expect, it } from 'vitest';
import { hangarRoom, MEZZANINE } from './fixtures/scenes/demos/hangar';
import { hangarWithJump } from './hangar-with-jump';
import { suspensionPose, TRACKS } from '../src/runtime/suspension';
import { World } from '../src/runtime/world';


/** Drives towards (x, z) like a player holding the keys, 30 ticks a second. */
function driveTo(world: World, x: number, z: number, seconds = 12) {
  for (let tick = 0; tick < seconds * 30; tick++) {
    const dx = x - world.player[0];
    const dz = z - world.player[2];
    if (Math.hypot(dx, dz) < 0.06) return;
    world.step(Math.sign(dx) * Math.min(1, Math.abs(dx) * 4), Math.sign(dz) * Math.min(1, Math.abs(dz) * 4), 1 / 30);
  }
}
const pose = (world: World) => suspensionPose(world.trackSamples(), world.player[1], world.airborne);

it('Hangar : l’escalier monte à la mezzanine et en redescend', () => {
  const world = new World(hangarRoom());
  driveTo(world, -5, 0.4);
  driveTo(world, -5, -2.4);
  expect(world.player[1]).toBeCloseTo(MEZZANINE, 6);
  driveTo(world, -5, 0.4);
  expect(world.player[1]).toBeCloseTo(0, 6);
});

it('Hangar : le seuil de 12 cm ne se franchit qu’en sautant', () => {
  const world = new World(hangarWithJump());
  driveTo(world, 4.7, 2);
  expect(world.player[1]).toBe(0);
  // Driving into it: blocked at the foot.
  for (let tick = 0; tick < 30; tick++) world.step(1, 0, 1 / 30);
  expect(world.player[1]).toBe(0);
  expect(world.player[0]).toBeLessThan(5.3);
  expect(world.apply({ type: 'jump' })).toBe(true);
  for (let tick = 0; tick < 20; tick++) world.step(tick < 6 ? 1 : 0, 0, 1 / 30);
  expect(world.player[1]).toBeCloseTo(0.12, 6);
  driveTo(world, 5.6, 2);
  expect(world.player[1]).toBeCloseTo(0.12, 6);
});

it('Hangar : lattes, une seule chenille monte à la fois ; dévers, la chenille côté bas descend', () => {
  const world = new World(hangarRoom());
  // Facing north over the middle batten (x 1.45–1.75): under the left track only.
  world.player.splice(0, 3, 1.6 + TRACKS.span / 2, 0, 1);
  world.heading = 0;
  const board = pose(world);
  expect(board.left.lift).toBeGreaterThan(board.right.lift + 0.02);
  // On the camber (rising towards +x), facing north: the right track is higher than the left.
  const bank = new World(hangarRoom());
  // Along its low (west) edge, then sideways up the slope.
  driveTo(bank, -1.6, 1.4);
  driveTo(bank, -1.6, 0);
  driveTo(bank, -1, 0);
  expect(bank.player[1]).toBeGreaterThan(0.1);
  bank.heading = 0;
  const side = pose(bank);
  expect(side.right.lift - side.left.lift).toBeGreaterThan(0.06);
  expect(side.right.lift - side.left.lift).toBeLessThan(TRACKS.span);
  expect(Math.abs(side.chassis.roll)).toBeLessThan(Math.atan2(side.right.lift - side.left.lift, TRACKS.span));
});
