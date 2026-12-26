import { expect, it } from 'vitest';
import { CLERK_AT, CLERK_TEST } from '../src/content/maps/complexe/parties/99-clerk';
import { World } from '../src/runtime/world';
import { direct, drive, settle } from './complexe-kit';

// Complexe, lot CLERK-1 (docs/197): the counter of the hall holds the duct to the dark room.
it('joué : CLERK refuse R-01, puis tamponne son formulaire et lui ouvre le conduit', () => {
  const world = new World(direct());
  world.placeRobot(2.2, 4, 0);
  // Out of the capsule, R-01 is not received before it comes to the counter.
  settle(world, 2);
  expect(world.clerk(CLERK_TEST.clerk)!.phase).toBe('work');
  drive(world, [[CLERK_AT[0], 4.7]]);
  settle(world, 6);
  expect(world.clerk(CLERK_TEST.clerk)!.text).toBe('REFUSE');
  expect(world.active(CLERK_TEST.hatch)).toBe(false);
  drive(world, [[0.45, 4.68]]);
  expect(world.apply({ type: 'interact', entity: CLERK_TEST.form })).toBe(true);
  drive(world, [[CLERK_AT[0], 4.7]]);
  settle(world, 9);
  expect(world.clerk(CLERK_TEST.clerk)).toMatchObject({ phase: 'open' });
  expect(world.active(CLERK_TEST.hatch)).toBe(true);
  drive(world, [[2.6, 4.3], [3.05, 5.75], [5.8, 5.83], [6.3, 6.3]]);
  expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
  drive(world, [[12.6, 6.3]]);
  expect(world.player[0]).toBeGreaterThan(12.3);
});
