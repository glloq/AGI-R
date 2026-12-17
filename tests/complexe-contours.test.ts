import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { outlinedEntity } from '../src/rendering/outline';

test('Complexe RENDU-1 : un carton posé sur la table basse du hall, attaché à elle, un seul contour pour les deux', () => {
  const room = complexeRoom();
  const table = room.entities.find(entity => entity.id === 'accueil-table')!;
  const box = room.entities.find(entity => entity.id === 'accueil-carton')!;
  expect(box.parent).toBe('accueil-table');
  expect(outlinedEntity(box)).toBe(true);
  expect(outlinedEntity(table)).toBe(true);
  // On the top of the table, not in it.
  expect(box.position[1] - box.size[1] / 2).toBeCloseTo(table.position[1] + table.size[1] / 2, 3);
});
