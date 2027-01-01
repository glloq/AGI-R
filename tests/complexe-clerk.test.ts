import { expect, it } from 'vitest';
import { CLERK_AT, CLERK_TEST } from './fixtures/maps/complexe-valides-accueil/99-clerk';
import { World } from '../src/runtime/world';
import { directAccueil, drive, settle } from './complexe-kit';

// Complexe, lot CLERK-1 (docs/197): the counter of the hall holds the duct to the dark room.
it('joué : CLERK refuse R-01, puis tamponne son formulaire et lui ouvre le conduit', () => {
  const world = new World(directAccueil());
  world.placeRobot(2.2, 4, 0);
  // Out of the capsule, CLERK already sees it over its counter, and waits.
  settle(world, 2);
  expect(world.clerk(CLERK_TEST.clerk)!.phase).toBe('greet');
  drive(world, [[CLERK_AT[0], 4.7]]);
  // It waits to be spoken to, then says what is missing (CLERK-2).
  settle(world, 4);
  expect(world.clerk(CLERK_TEST.clerk)!.phase).toBe('greet');
  expect(world.interactables()[0]?.id).toBe(CLERK_TEST.clerk);
  expect(world.apply({ type: 'interact', entity: CLERK_TEST.clerk })).toBe(true);
  settle(world, 4);
  expect(world.clerk(CLERK_TEST.clerk)!.text).toBe('REFUSE');
  expect(world.announcements()[0]?.message).toContain('formulaire de transit');
  expect(world.active(CLERK_TEST.hatch)).toBe(false);
  drive(world, [[0.45, 4.68]]);
  expect(world.apply({ type: 'interact', entity: CLERK_TEST.form })).toBe(true);
  drive(world, [[CLERK_AT[0], 4.7]]);
  settle(world, 0.5);
  expect(world.apply({ type: 'interact', entity: CLERK_TEST.clerk })).toBe(true);
  settle(world, 6);
  expect(world.clerk(CLERK_TEST.clerk)).toMatchObject({ phase: 'open' });
  expect(world.active(CLERK_TEST.hatch)).toBe(true);
  // R-01 leaves: CLERK looks for the next in line, an animation of its joints.
  drive(world, [[2.6, 4.3], [3.05, 4.5]]);
  settle(world, 0.2);
  expect(world.animation?.status(CLERK_TEST.clip)).toBe('playing');
  drive(world, [[3.05, 5.75], [5.8, 5.83], [6.3, 6.3]]);
  expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
  drive(world, [[12.6, 6.3]]);
  expect(world.player[0]).toBeGreaterThan(12.3);
});
