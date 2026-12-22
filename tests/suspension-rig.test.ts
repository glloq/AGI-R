import { expect, it } from 'vitest';
import { hangarWithJump } from './hangar-with-jump';
import { SuspensionRig } from '../src/rendering/suspension-rig';
import { TRACKS } from '../src/runtime/suspension';
import { World } from '../src/runtime/world';
import { robotSize } from '../src/runtime/robot';

it('le saut : chenilles pendantes en l’air, châssis qui s’enfonce à l’atterrissage puis se stabilise', () => {
  const world = new World(hangarWithJump());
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

it('RIG-1 : en chute la caisse tombe avec le robot (aucun retard au-dessus des chenilles), la réception l’enfonce dans sa course', () => {
  const rig = new SuspensionRig();
  const state = { y: 0, airborne: false };
  const world = {
    size: robotSize(),
    get player() { return [0, state.y, 0]; },
    get airborne() { return state.airborne; },
    trackSamples: () => {
      const at = Math.max(state.y - TRACKS.travel, Math.min(state.y, 0));
      return { left: { front: at, rear: at }, right: { front: at, rear: at } };
    },
  } as unknown as World;
  let now = 0;
  state.y = 1.2;
  rig.update(world, now);
  // A fall of 1.2 m at 30 images per second: the hull stays within its travel of the robot.
  let vy = 0;
  let worst = 0;
  state.airborne = true;
  while (state.y > 0) {
    vy -= 9.8 / 30;
    state.y = Math.max(0, state.y + vy / 30);
    state.airborne = state.y > 0;
    const pose = rig.update(world, now += 1000 / 30);
    worst = Math.max(worst, Math.abs(pose.chassis.lift));
  }
  expect(worst).toBeLessThan(0.07);
  let lowest = 0;
  for (let i = 0; i < 20; i++) lowest = Math.min(lowest, rig.update(world, now += 1000 / 30).chassis.lift);
  // The landing presses the hull down, never further than its travel.
  expect(lowest).toBeLessThan(-0.02);
  expect(lowest).toBeGreaterThanOrEqual(-0.06 - 1e-9);
});
