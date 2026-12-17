import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { aimedRoom } from '../src/apps/object-panel';

test('« Face visée » (q. 891) : la pièce du côté de la face cliquée d’un mur mitoyen, l’autre en second', () => {
  const room = complexeRoom();
  const plan = room.floorPlan!;
  // The wall between the red room (z 0..3.5) and the dark one (z 3.5..7), at z = 3.5.
  const wall = { position: [11, 1.4, 3.5] as [number, number, number] };
  expect(aimedRoom(plan, ['rouge', 'sombre'], wall, 'north')?.room.id).toBe('rouge');
  expect(aimedRoom(plan, ['rouge', 'sombre'], wall, 'south')?.room.id).toBe('sombre');
  expect(aimedRoom(plan, ['rouge', 'sombre'], wall, 'south')?.other?.id).toBe('rouge');
  // « Autre côté » shows the other room; no face clicked: the first room of the wall.
  expect(aimedRoom(plan, ['rouge', 'sombre'], wall, 'south', true)?.room.id).toBe('rouge');
  expect(aimedRoom(plan, ['rouge', 'sombre'], wall, undefined)?.room.id).toBe('rouge');
  expect(aimedRoom(plan, ['accueil'], { position: [4.5, 0, 3.5] }, 'top')).toEqual({ room: plan.rooms[0], other: undefined });
  expect(aimedRoom(plan, ['absente'], wall, 'north')).toBeUndefined();
});
