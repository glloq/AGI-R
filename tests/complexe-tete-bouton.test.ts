// Complexe, lot TETE-1 : les deux mains prises, R-01 appuie sur le bouton haut avec la tête.
import { expect, test } from 'vitest';
import { SECOND_BOX } from '../src/content/maps/complexe/parties/99-mains-deux-objets';
import { SMALL_BOX } from '../src/content/maps/complexe/parties/99-prise-objets';
import { HEAD_BUTTON } from './fixtures/maps/complexe-valides-accueil/99-tete-bouton';
import { World } from '../src/runtime/world';
import { at, directAccueil, settle } from './complexe-kit';

test('une boîte dans chaque main, le bouton haut se presse à la tête, de plus loin que d’une main', () => {
  const world = new World(directAccueil());
  const button = world.room.entities.find(entity => entity.id === HEAD_BUTTON)!;
  const face = button.position[0] + button.size[0] / 2;
  at(world, face + 0.35, button.position[2], Math.PI / 2);
  expect(world.handFor(button)?.head).toBeUndefined();
  expect(world.interactables().some(entity => entity.id === HEAD_BUTTON)).toBe(false);
  at(world, 1.98, 3.4, 0);
  world.apply({ type: 'arms' });
  settle(world, 0.2);
  for (const entity of [SMALL_BOX, SECOND_BOX]) expect(world.apply({ type: 'grip', entity })).toBe('picked');
  at(world, face + 0.35, button.position[2], Math.PI / 2);
  expect(world.handFor(button)).toEqual({ gesture: 'press', head: true });
  expect(world.apply({ type: 'interact', entity: HEAD_BUTTON })).toBe(true);
  expect(world.active(HEAD_BUTTON)).toBe(true);
});
