import { expect, it } from 'vitest';
import { roughTerrainRoom } from '../src/content/rough-terrain-room';
import { SuspensionRig } from '../src/rendering/suspension-rig';
import { TRACKS } from '../src/runtime/suspension';
import { World } from '../src/runtime/world';

it('le saut : chenilles pendantes en l’air, châssis qui s’enfonce à l’atterrissage puis se stabilise', () => {
  const world = new World(roughTerrainRoom());
  const rig = new SuspensionRig();
  let now = 0;
  const frame = () => {
    world.drive(0, 0, 1 / 30);
    now += 1000 / 30;
    return rig.update(world, now);
  };
  for (let i = 0; i < 10; i++) frame();
  expect(rig.moving).toBe(false);
  expect(world.apply({ type: 'jump' })).toBe(true);
  let lowestTrack = 0;
  let lowestChassis = 0;
  let landedAt = -1;
  for (let i = 0; i < 45; i++) {
    const pose = frame();
    if (world.airborne) lowestTrack = Math.min(lowestTrack, pose.left.lift);
    else if (landedAt < 0) landedAt = i;
    if (landedAt >= 0) lowestChassis = Math.min(lowestChassis, pose.chassis.lift);
  }
  // In the air the tracks hang towards their full travel; landing presses the chassis down.
  expect(lowestTrack).toBeLessThan(-TRACKS.travel * 0.5);
  expect(landedAt).toBeGreaterThan(3);
  expect(lowestChassis).toBeLessThan(-0.005);
  expect(lowestChassis).toBeGreaterThan(-0.06);
  // Settled: back at rest, no more frames asked.
  for (let i = 0; i < 60; i++) frame();
  const rest = rig.update(world, now += 33);
  expect(Math.abs(rest.chassis.lift)).toBeLessThan(1e-3);
  expect(rig.moving).toBe(false);
});
