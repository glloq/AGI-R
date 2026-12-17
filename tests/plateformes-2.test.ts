import { expect, test } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import type { Room } from '../src/content/room';
import { extendedPath, holdsOn, pathLine, pathParts, pathPoints, squarePath, withPathPoints } from '../src/content/platform-path';
import { roomSchema } from '../src/content/room-migrations';

const room = (): Room => createClosedRoom('c', 'Chemins', { width: 8, depth: 6, height: 3 });

test('PLATEFORMES-2 : les points passent en angles droits, au moins 40 cm entre deux', () => {
  expect(squarePath([[0, 0.6, 0], [2, 0.6, 0.3], [2.1, 0.9, -1.5], [2.1, 0.9, -1.45]])).toEqual([
    [0, 0.6, 0], [2, 0.6, 0], [2, 0.9, -1.5], [2.4, 0.9, -1.5],
  ]);
});

test('PLATEFORMES-2 : un chemin dans le vide prend des pieds, le long d’un mur des équerres ; ses points se relisent', () => {
  const base = room();
  // The back wall's face is at z = −3 (6 m deep): a part along X at z = −2.65 runs along it.
  const parts = pathParts(base, [[-2, 0.6, 0], [0, 0.6, 0], [0, 0.6, -2.65], [2, 0.9, -2.65]], { width: 0.6 });
  expect(parts).toHaveLength(3);
  expect(parts.map(holdsOn)).toEqual(['legs', 'legs', 'wall']);
  expect(parts[1]!.parent).toBe(parts[0]!.id);
  expect(parts[2]!.parent).toBe(parts[1]!.id);
  // Deck heights: the height of each part's end.
  expect(parts[2]!.position[1] + parts[2]!.size[1] / 2).toBeCloseTo(0.9, 2);
  // Against the wall: its back on the wall face.
  expect(parts[2]!.position[2] - parts[2]!.size[2] / 2).toBeCloseTo(-3 + 0, 1);
  const laid = { ...base, entities: [...base.entities, ...parts] };
  expect(() => roomSchema.parse(laid)).not.toThrow();
  const line = pathLine(laid, parts[1]!);
  expect(line.map(item => item.id)).toEqual(parts.map(item => item.id));
  const points = pathPoints(line);
  expect(points[0]).toEqual([-2, 0.6, 0]);
  expect(points[1]).toEqual([0, 0.6, 0]);
  expect(points[2]![0]).toBe(0);
  expect(points[3]![1]).toBeCloseTo(0.9, 3);
});

test('PLATEFORMES-2 : prolonger le chemin ajoute une partie liée, jamais en arrière ; retirer un point enlève la dernière', () => {
  const base = room();
  const parts = pathParts(base, [[-2, 0.6, 1], [0, 0.6, 1]], { width: 0.6, style: 4 });
  let laid: Room = { ...base, entities: [...base.entities, ...parts] };
  const points = pathPoints(pathLine(laid, parts[0]!));
  expect(extendedPath(points, 'west')).toBeUndefined();
  const longer = extendedPath(points, 'north', 1.5, 0.3)!;
  laid = withPathPoints(laid, parts[0]!, longer);
  const line = pathLine(laid, parts[0]!);
  expect(line).toHaveLength(2);
  expect(line[0]!.id).toBe(parts[0]!.id);
  expect(line[1]!.form!.params.style).toBe(4);
  expect(line[1]!.position[1] + line[1]!.size[1] / 2).toBeCloseTo(0.9, 2);
  laid = withPathPoints(laid, line[0]!, longer.slice(0, -1));
  expect(pathLine(laid, parts[0]!)).toHaveLength(1);
  expect(laid.entities.some(item => item.id === line[1]!.id)).toBe(false);
});
