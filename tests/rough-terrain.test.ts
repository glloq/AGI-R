import { expect, it } from 'vitest';
import { roughTerrainRoom } from '../src/content/rough-terrain-room';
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

it('escalier jusqu’à la plateforme, rampe pour redescendre', () => {
  const world = new World(roughTerrainRoom());
  driveTo(world, 2.1, 1.7);
  driveTo(world, 2.1, -0.6);
  expect(world.player[1]).toBeCloseTo(0.6, 6);
  expect(world.active('on-platform')).toBe(true);
  driveTo(world, 3.1, -0.6);
  driveTo(world, 3.1, 3.6);
  expect(world.player[1]).toBeCloseTo(0, 6);
});

it('la marche de 12 cm ne se franchit qu’en sautant', () => {
  const world = new World(roughTerrainRoom());
  // Along the floor, between the platform (north edge z −1.8) and the step (south edge z −2.4).
  driveTo(world, 0, 2);
  driveTo(world, 0.6, -2.1);
  driveTo(world, 2.6, -2.1);
  expect(world.player[1]).toBe(0);
  // Driving into it: blocked at the foot.
  for (let tick = 0; tick < 30; tick++) world.step(0, -1, 1 / 30);
  expect(world.player[1]).toBe(0);
  expect(world.active('on-high-step')).toBe(false);
  expect(world.apply({ type: 'jump' })).toBe(true);
  for (let tick = 0; tick < 6; tick++) world.step(0, -1, 1 / 30);
  expect(world.player[1]).toBeCloseTo(0.12, 6);
  driveTo(world, 2.6, -3.0);
  expect(world.player[1]).toBeCloseTo(0.12, 6);
  expect(world.active('on-high-step')).toBe(true);
});

it('lattes : une seule chenille monte à la fois ; dévers : la chenille côté bas descend', () => {
  const world = new World(roughTerrainRoom());
  driveTo(world, 0.4, -1.0);
  // Facing north along the lane, over the first board (x 0.05–0.4): under the left track only.
  world.player.splice(0, 3, 0.4, world.player[1], -1.6);
  world.heading = 0;
  const board = pose(world);
  expect(board.left.lift).toBeGreaterThan(board.right.lift + 0.02);
  // On the cross slope, facing north: the right track (+x, uphill) is higher than the left.
  const bank = new World(roughTerrainRoom());
  // Onto the low (west) edge, north along it, then sideways up the slope.
  driveTo(bank, -3.55, 1.2);
  driveTo(bank, -3.55, -1.5);
  driveTo(bank, -2.7, -1.5);
  expect(bank.player[1]).toBeGreaterThan(0.15);
  bank.heading = 0;
  const side = pose(bank);
  expect(side.right.lift - side.left.lift).toBeGreaterThan(0.06);
  expect(side.right.lift - side.left.lift).toBeLessThan(TRACKS.span);
  expect(Math.abs(side.chassis.roll)).toBeLessThan(Math.atan2(side.right.lift - side.left.lift, TRACKS.span));
});
