import { expect, test } from 'vitest';
import { createPiece } from '../src/content/pieces';
import { pictureExtent } from '../src/rendering/surfaces/decal';
import type { Entity } from '../src/content/room';

const marking = (entity: Entity) => {
  if (entity.mechanism?.type !== 'decal') throw new Error('not a display');
  return entity.mechanism;
};

test('AF-5 : l’image d’un pupitre, d’un kakemono ou d’une affiche suspendue couvre la partie qui la porte', () => {
  const room = { entities: [] } as unknown as Parameters<typeof createPiece>[0];
  const stand = createPiece(room, 'stand-a4');
  const [w, h] = pictureExtent(stand, marking(stand));
  expect(w).toBeCloseTo(0.32, 3);
  // The leaning top: its depth and its rise (about 25°), about an A4 sheet across.
  expect(h).toBeCloseTo(Math.hypot(0.28, 0.28 * 0.47), 3);
  const rollup = createPiece(room, 'rollup');
  expect(pictureExtent(rollup, marking(rollup))).toEqual([0.8, expect.closeTo(2 - 0.02 - 0.09 - 0.025, 3)]);
  const hanging = createPiece(room, 'hanging-poster');
  expect(pictureExtent(hanging, marking(hanging))[1]).toBeCloseTo(1 - 0.5 - 0.015, 3);
  // Without its cables (0 m), the poster takes the whole height but its rail.
  const short = { ...hanging, mechanism: { ...marking(hanging), cable: 0 } };
  expect(pictureExtent(short, marking(short))[1]).toBeCloseTo(0.985, 3);
  // A plain poster keeps its face.
  const tent = createPiece(room, 'desk-tent');
  expect(pictureExtent(tent, marking(tent))).toEqual([0.24, 0.08]);
});
