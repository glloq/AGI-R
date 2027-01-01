import { expect, it } from 'vitest';
import { pointedAt } from '../src/apps/test-note';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { Z_PET_AT, Z_PET_TEST } from './fixtures/maps/complexe-valides-accueil/99-z-pet';
import { World } from '../src/runtime/world';

// docs/234: during a test, the note goes on what the mouse points at.
it('la note va sur le décor visé, et sur la place de départ d’un objet déplacé', () => {
  const world = new World(complexeAccueilRoom());
  const pet = world.room.entities.find(entity => entity.id === Z_PET_TEST.pet)!;
  const above = (x: number, z: number) => pointedAt(world, [x, 1.2, z], [0, -1, 0]);
  const on = above(...Z_PET_AT)!;
  expect(on.spot.on).toBe(pet.id);
  expect(on.spot.at[1]).toBeCloseTo(pet.position[1] + pet.size[1] / 2, 1);
  // The same object, a metre further since the test began.
  const moved = { room: world.room, visible: (entity: typeof pet) => world.visible(entity),
    position: (entity: typeof pet) => { const [x, y, z] = world.position(entity); return [entity === pet ? x + 1 : x, y, z] as [number, number, number]; } };
  const later = pointedAt(moved, [Z_PET_AT[0] + 1, 1.2, Z_PET_AT[1]], [0, -1, 0])!;
  expect(later.spot).toEqual(on.spot);
  expect(later.seen[0]).toBeCloseTo(Z_PET_AT[0] + 1);
  // Bare floor: nothing to go along with. The void: nothing at all.
  const floor = above(1.2, 3)!;
  expect(floor.spot.on).toBeUndefined();
  expect(floor.spot.at[1]).toBeLessThan(0.1);
  expect(pointedAt(world, [0, 90, 0], [0, 1, 0])).toBeUndefined();
});
