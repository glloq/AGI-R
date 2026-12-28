import { expect, test } from 'vitest';
import { DISPLAY_43 } from '../src/content/maps/complexe/parties/99-objets-43';
import { PROGRAMME } from '../src/content/maps/complexe/parties/99-programme';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

test('Complexe OBJETS-NIVEAUX-2 : l’horloge montre le total du programme, le socle porte son cube', () => {
  const room = direct(), find = (id: string) => room.entities.find(entity => entity.id === id)!;
  expect(room.entities.length).toBeLessThan(250);
  expect(find(DISPLAY_43.clock).mechanism).toMatchObject({ type: 'count', memory: PROGRAMME.total });
  expect(room.memories!.some(memory => memory.id === PROGRAMME.total)).toBe(true);
  const plinth = find(DISPLAY_43.plinth), cube = find(DISPLAY_43.cube);
  expect(cube.position[1] - cube.size[1] / 2).toBeCloseTo(plinth.position[1] + plinth.size[1] / 2);
  expect(find(DISPLAY_43.curtain).form?.params).toMatchObject({ open: 0.66 });
  const world = new World(room);
  at(world, 2, 2.6); settle(world, 0.3); at(world, 1.1, 2.6); settle(world, 3);
  expect(Number(world.signalValue(PROGRAMME.total))).toBeGreaterThan(0);
});
