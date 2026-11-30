import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';

const dt = 1 / 30;
const room = () => new World(createClosedRoom('drive-test', 'Pilotage', { width: 4, depth: 4, height: 2.4 }));

it('pivote progressivement sur place puis freine la rotation au relâchement', () => {
  const world = room();
  world.drive(0, 1, dt);
  expect(world.heading).toBeCloseTo(-0.00667, 4);
  expect(world.player).toEqual([0, 0, 0]);
  for (let tick = 0; tick < 15; tick++) world.drive(0, 1, dt);
  const heading = world.heading;
  for (let tick = 0; tick < 15; tick++) world.drive(0, 0, dt);
  expect(world.heading).toBeLessThan(heading);
  expect(world.heading - heading).toBeGreaterThan(-0.2);
  const stopped = world.heading;
  world.drive(0, 0, dt);
  expect(world.heading).toBeCloseTo(stopped);
});

it('avance puis recule dans son axe sans demi-tour et respecte un mur', () => {
  const world = room();
  world.heading = -Math.PI / 2;
  for (let tick = 0; tick < 120; tick++) world.drive(1, 0, dt);
  expect(world.player[0]).toBeGreaterThan(1.6);
  expect(world.player[0]).toBeLessThanOrEqual(1.8);
  const atWall = world.player[0];
  for (let tick = 0; tick < 30; tick++) world.drive(-1, 0, dt);
  expect(world.player[0]).toBeLessThan(atWall - 0.25);
  expect(world.player[2]).toBeCloseTo(0);
  expect(world.heading).toBeCloseTo(-Math.PI / 2);
});

it('braque dans le même sens en avançant et en reculant', () => {
  const forward = room();
  const backward = room();
  for (let tick = 0; tick < 12; tick++) {
    forward.drive(1, 1, dt);
    backward.drive(-1, 1, dt);
    expect(forward.heading).toBeCloseTo(backward.heading);
  }
  expect(forward.player[0]).toBeGreaterThan(0);
  expect(forward.player[2]).toBeLessThan(0);
  expect(backward.player[0]).toBeLessThan(0);
  expect(backward.player[2]).toBeGreaterThan(0);
});

it('tourne progressivement vers une direction extérieure et stabilise son cap', () => {
  const world = room();
  world.driveToward(0, 1, dt);
  expect(Math.abs(world.heading)).toBeCloseTo(6 * dt ** 2);
  expect(world.player).toEqual([0, 0, 0]);
  for (let tick = 0; tick < 90; tick++) world.driveToward(0, 1, dt);
  expect(Math.abs(world.heading)).toBeCloseTo(Math.PI);
  expect(world.player[2]).toBeGreaterThan(0.5);
  world.drive(0, 0, dt);
  expect(Math.abs(world.heading)).toBeCloseTo(Math.PI);
});
