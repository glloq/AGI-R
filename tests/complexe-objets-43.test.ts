import { expect, test } from 'vitest';
import { DISPLAY_43 } from '../src/content/maps/complexe/parties/99-objets-43';
import { PROGRAMME } from './fixtures/maps/complexe-valides-accueil/99-programme';
import { CLOCK } from './fixtures/maps/complexe-valides-accueil/99-horloge';
import { World } from '../src/runtime/world';
import { at, directAccueil, settle } from './complexe-kit';

test('Complexe OBJETS-NIVEAUX-2 : l’horloge montre le total du programme, le rideau est ouvert, le socle bas porte les cartons', () => {
  const room = directAccueil(), find = (id: string) => room.entities.find(entity => entity.id === id)!;
  expect(find(CLOCK).mechanism).toMatchObject({ type: 'count', memory: PROGRAMME.total });
  expect(room.memories!.some(memory => memory.id === PROGRAMME.total)).toBe(true);
  expect(find(DISPLAY_43.plinth).form?.params).toMatchObject({ h: 0.15, style: 3 });
  expect(find(DISPLAY_43.curtain).form?.params).toMatchObject({ open: 0.66 });
  const world = new World(room);
  at(world, 2, 2.6); settle(world, 0.3); at(world, 1.1, 2.6); settle(world, 3);
  expect(Number(world.signalValue(PROGRAMME.total))).toBeGreaterThan(0);
});
