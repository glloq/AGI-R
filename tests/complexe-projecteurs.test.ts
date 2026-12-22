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

it('Complexe : le faisceau du hall passe à hauteur de R-01, devant l’appareil (PROJ-2)', () => {
  const picture = projectedPicture(room.entities, find(PROJECTION.hall))!;
  expect(picture.surface).toBe(PROJECTION.canvas);
  // R-01 straight ahead on the yellow line, a metre before the projector: 0.41 m high folded, 0.25 m to its side.
  const share = (picture.lens[0] - 3.4) / (picture.lens[0] - picture.center[0]);
  const across = (axis: 1 | 2, side: number) => picture.lens[axis] + share * (picture.center[axis] + side - picture.lens[axis]);
  expect(across(1, -picture.height / 2)).toBeLessThan(0.36);
  expect(across(2, picture.width / 2)).toBeGreaterThan(room.spawn[2] - 0.25 + 0.1);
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
