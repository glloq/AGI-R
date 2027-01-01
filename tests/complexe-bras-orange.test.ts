import { expect, it } from 'vitest';
import { UP } from '../src/content/maps/complexe/commun';
import { ORANGE_ARM } from './fixtures/maps/complexe-valides-accueil/99-bras-orange';
import { World } from '../src/runtime/world';
import { at, directAccueil, settle } from './complexe-kit';

// Complexe, lot JOINTS-1 (docs/201 § 7): a pedal of ZIA's storey plays the animation of the orange arm.
it('joué : la pédale lance le bras orange, qui se repose à la fin', () => {
  const world = new World(directAccueil());
  const pedal = world.room.entities.find(entity => entity.id === ORANGE_ARM.pedal)!;
  at(world, pedal.position[0] - 1, pedal.position[2]);
  world.player[1] = UP;
  settle(world, 0.5);
  expect(world.animation?.status(ORANGE_ARM.clip)).not.toBe('playing');
  at(world, pedal.position[0], pedal.position[2]);
  settle(world, 0.5);
  expect(world.animation?.status(ORANGE_ARM.clip)).toBe('playing');
  settle(world, 7);
  expect(world.animation?.status(ORANGE_ARM.clip)).not.toBe('playing');
});
