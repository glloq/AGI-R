import { expect, test } from 'vitest';
import { createPiece, pieceMount } from '../src/content/pieces';
import { insertPrefab } from '../src/content/prefabs';
import { turnAssembly, turnPiece } from '../src/content/room-edit';
import { buildTemplate } from '../src/content/room-templates';
import { placeOn, surfaceHit } from '../src/runtime/placement';
import { boxAround, turnedOn } from '../src/apps/tile-placing';

// POSE-1 (docs/250) : l'objet tenu au bout de la souris, tourné avant d'être posé.
const room = buildTemplate('empty', { width: 6, depth: 6, height: 2.5 });

test('la molette avance d’un pas, Maj au quart de tour suivant, et reste entre 0 et 360°', () => {
  expect(turnedOn(0, 1, 10, false)).toBe(10);
  expect(turnedOn(0, -1, 10, false)).toBe(350);
  expect(turnedOn(350, 1, 10, false)).toBe(0);
  expect(turnedOn(20, 1, 10, true)).toBe(90);
  expect(turnedOn(20, -1, 10, true)).toBe(0);
  expect(turnedOn(90, 1, 10, true)).toBe(180);
  expect(turnedOn(33.75, 1, 11.25, false)).toBe(45);
});

test('un décor tourne librement, un mécanisme par quarts de tour', () => {
  const chair = turnPiece(createPiece(room, 'kit:chair'), 20);
  expect(chair.angle).toBe(20);
  const plate = turnPiece(createPiece(room, 'plate'), 80);
  expect(plate.angle).toBeUndefined();
  expect(plate.yaw).toBe(1);
});

test('tourné au sol, l’objet reste posé dessus ; au mur, le mur décide', () => {
  const floor = surfaceHit(room, [1, 1, 1], [0, -1, 0])!;
  const chair = createPiece(room, 'kit:chair');
  const straight = placeOn(room, chair, floor, pieceMount('kit:chair'), 0.05);
  const turned = placeOn(room, chair, floor, pieceMount('kit:chair'), 0.05, 30);
  expect(turned.valid).toBe(true);
  expect(turned.entity.angle).toBe(30);
  expect(turned.entity.position).toEqual(straight.entity.position);
  const wall = surfaceHit(room, [0, 1, 0], [0, 0, -1])!;
  const button = createPiece(room, 'switch');
  expect(placeOn(room, button, wall, pieceMount('switch'), 0.05, 90).entity).toEqual(placeOn(room, button, wall, pieceMount('switch'), 0.05).entity);
});

test('un assemblage tourne d’un bloc autour de sa place, et revient après quatre quarts', () => {
  const known = new Set(room.entities.map(entity => entity.id));
  const at = [1, 0, 1] as const;
  const pieces = insertPrefab(room, 'dressed-desk', [...at]).entities.filter(entity => !known.has(entity.id));
  expect(pieces.length).toBeGreaterThan(3);
  const quarter = turnAssembly(pieces, at, 90);
  const [before, after] = [boxAround(pieces)!, boxAround(quarter)!];
  expect(after.size[0]).toBeCloseTo(before.size[2], 3);
  expect(after.size[2]).toBeCloseTo(before.size[0], 3);
  expect(after.size[1]).toBeCloseTo(before.size[1], 3);
  const back = [1, 2, 3].reduce(moved => turnAssembly(moved, at, 90), quarter);
  back.forEach((entity, index) => entity.position.forEach((value, axis) => expect(value).toBeCloseTo(pieces[index]!.position[axis]!, 3)));
});

test('la boîte entoure tous les objets ; rien à poser, pas de boîte', () => {
  expect(boxAround([])).toBeUndefined();
  expect(boxAround([{ position: [0, 1, 0], size: [2, 2, 2] }, { position: [3, 0.5, 0], size: [2, 1, 1] }])).toEqual({ position: [1.5, 1, 0], size: [5, 2, 2] });
});
