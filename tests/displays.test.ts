import { expect, test } from 'vitest';
import { createPiece, pieceMount } from '../src/content/pieces';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { resizeRoom, roomSize } from '../src/content/room-edit';
import { buildTemplate } from '../src/content/room-templates';
import { placeOn, surfaceHit } from '../src/runtime/placement';

const room = buildTemplate('empty', { width: 5, depth: 5, height: 2.5 });

test('affiches, tableaux et photos se fixent au mur ; un document se pose aussi sur une table ou au sol', () => {
  for (const kind of ['poster', 'painting', 'photo', 'plan', 'document'] as const) {
    const piece = createPiece(room, kind);
    const wall = placeOn(room, piece, surfaceHit(room, [0, 1.2, 0], [0, 0, -1])!, pieceMount(kind), 0.05);
    expect(wall.valid, kind).toBe(true);
    expect(wall.entity.mechanism?.type === 'decal' && wall.entity.mechanism.facing).toBe('+z');
    expect(roomSchema.safeParse({ ...room, entities: [...room.entities, wall.entity] }).success, kind).toBe(true);
  }
  const document = placeOn(room, createPiece(room, 'document'), surfaceHit(room, [0, 1, 0], [0, -1, 0])!, pieceMount('document'), 0.05);
  expect(document.valid).toBe(true);
  expect(document.entity.mechanism?.type === 'decal' && document.entity.mechanism.facing).toBe('+y');
  expect(placeOn(room, createPiece(room, 'painting'), surfaceHit(room, [0, 1, 0], [0, -1, 0])!, pieceMount('painting'), 0.05).valid).toBe(false);
});

test('le schéma exige l’œuvre ou le document choisi', () => {
  const poster = createPiece(room, 'poster');
  const bad = { ...poster, mechanism: { ...poster.mechanism!, content: 'document' } };
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, bad] }).success).toBe(false);
});

test('redimensionner une salle déplace son enveloppe et garde le reste', () => {
  const base = createClosedRoom('r', 'R', { width: 4, depth: 5, height: 2.4 });
  expect(roomSize(base)).toEqual({ width: 4, depth: 5, height: 2.4 });
  const resized = roomSchema.parse(resizeRoom(base, { width: 9, depth: 7, height: 3.2 }));
  expect(roomSize(resized)).toEqual({ width: 9, depth: 7, height: 3.2 });
  const ceiling = resized.entities.find(entity => entity.id === 'ceiling')!;
  expect(ceiling.position[1] - ceiling.size[1] / 2).toBeCloseTo(3.2, 6);
  expect(() => resizeRoom({ entities: base.entities.filter(entity => entity.id !== 'east') }, { width: 5, depth: 5, height: 2.5 })).toThrow(/enveloppe/);
});
