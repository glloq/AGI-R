import { expect, it } from 'vitest';
import { Z_PET_AT, Z_PET_TEST } from './fixtures/maps/complexe-valides-accueil/99-z-pet';
import { World } from '../src/runtime/world';
import { directAccueil, drive, settle } from './complexe-kit';

// Complexe, lot Z-PET-1 (docs/199): the toy of the hall, a few steps from the capsule.
it('joué : le Z-PET se réveille, répond à E, dit au revoir avec son animation puis s’endort', () => {
  const world = new World(directAccueil());
  const pet = () => world.zPet(Z_PET_TEST.pet)!;
  world.placeRobot(1.2, 4, 0);
  settle(world, 1);
  expect(pet()).toMatchObject({ awake: false });
  drive(world, [[Z_PET_AT[0] - 0.6, Z_PET_AT[1] + 0.3]]);
  expect(pet()).toMatchObject({ awake: true, near: true, gesture: { id: 'hello' } });
  settle(world, 2);
  expect(world.interactables()[0]?.id).toBe(Z_PET_TEST.pet);
  expect(world.apply({ type: 'interact', entity: Z_PET_TEST.pet })).toBe(true);
  expect(pet().gesture?.id).toBe('joy');
  // Long enough after its greeting for it to call.
  settle(world, 26);
  drive(world, [[1.2, 4]]);
  settle(world, 0.1);
  expect(pet().gesture?.id).toBe('call');
  expect(world.animation?.status(Z_PET_TEST.clip)).toBe('playing');
  settle(world, 40);
  expect(pet()).toMatchObject({ awake: false });
});
