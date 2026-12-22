// Complexe, lot PROJ-1 (docs/135) : le vidéoprojecteur du hall sur sa toile, le projecteur à bobines de la pièce sombre.
import { expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { PROJECTION } from '../src/content/maps/complexe/parties/99-projecteurs';
import { projectedPicture, projectorLit } from '../src/runtime/projected-picture';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

const room = complexeRoom();
const find = (id: string) => room.entities.find(entity => entity.id === id)!;

it('Complexe : le vidéoprojecteur du hall remplit sa toile, les bobines donnent sur le mur nord de la pièce sombre', () => {
  expect(projectedPicture(room.entities, find(PROJECTION.hall))!.surface).toBe(PROJECTION.canvas);
  const film = projectedPicture(room.entities, find(PROJECTION.film))!;
  expect(film.normal[2]).toBeCloseTo(1);
  expect(film.width).toBeGreaterThan(1.4);
  // Above the barrels, and clear of the code on the floor.
  expect(film.center[1] - film.height / 2).toBeGreaterThan(0.8);
  expect(room.entities.length).toBeLessThanOrEqual(242);
});

it('Complexe, jouée : l’interrupteur à côté de la porte allume les bobines, puis les éteint', () => {
  const world = new World(direct());
  const film = find(PROJECTION.film);
  const lit = () => projectorLit(film, id => world.active(id));
  at(world, 9.45, 4.85, Math.PI / 2);
  settle(world);
  expect(lit()).toBe(false);
  expect(world.interact(PROJECTION.button)).toBe(true);
  settle(world);
  expect(lit()).toBe(true);
  expect(world.interact(PROJECTION.button)).toBe(true);
  settle(world);
  expect(lit()).toBe(false);
});
