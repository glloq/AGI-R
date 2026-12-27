import { expect, it } from 'vitest';
import { DOG_TEST } from '../src/content/maps/complexe/parties/99-chien';
import { World } from '../src/runtime/world';
import { at, direct, drive, settle } from './complexe-kit';

// Complexe, lot CHIEN-1 (docs/201): the robot dog of the hall trots, waits for R-01 and gives its paw.
it('joué : le robot chien patrouille, attend R-01 et lui donne la patte, puis repart', () => {
  const world = new World(direct());
  const dog = world.room.entities.find(entity => entity.id === DOG_TEST.dog)!;
  const x = () => world.position(dog)[0];
  at(world, 2.2, 4);
  let west = 9, east = 0;
  for (let i = 0; i < 15 * 30; i++) { world.step(0, 0, 1 / 30); west = Math.min(west, x()); east = Math.max(east, x()); }
  expect(west).toBeCloseTo(DOG_TEST.to[0], 1);
  expect(east).toBeCloseTo(DOG_TEST.from[0], 1);

  drive(world, [[5.2, 3.85], [8.3, 3.85]], () => world.companions!.show(DOG_TEST.dog)!.watch);
  settle(world, 0.2);
  expect(world.companions!.show(DOG_TEST.dog)).toMatchObject({ watch: true, gesture: { id: 'paw' } });
  const held = x();
  settle(world, 5);
  expect(x()).toBeCloseTo(held, 2);
  expect(world.companions!.show(DOG_TEST.dog)!.gesture).toBeUndefined();

  at(world, 2.2, 4);
  settle(world, 0.2);
  expect(world.companions!.show(DOG_TEST.dog)).toMatchObject({ watch: false, gesture: { id: 'wag' } });
  settle(world, 6);
  expect(Math.abs(x() - held)).toBeGreaterThan(0.1);
});
