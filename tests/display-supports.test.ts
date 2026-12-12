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

test('AF-6 : un tableau sans texte va dans l’atlas, fond, remplissage et partie montrée passent le schéma', async () => {
  const { atlasPoster } = await import('../src/content/static-entity');
  const { roomSchema } = await import('../src/content/room-migrations');
  const { complexeRoom } = await import('../src/content/maps/complexe');
  const room = { entities: [] } as unknown as Parameters<typeof createPiece>[0];
  const slate = createPiece(room, 'board-slate');
  expect(atlasPoster(slate)).toBe(true);
  const blank = { ...slate, mechanism: { ...marking(slate), text: undefined } };
  expect(atlasPoster(blank)).toBe(true);
  const picture = createPiece(room, 'board-picture');
  expect(marking(picture)).toMatchObject({ fit: 'fit', board: 'canvas', frame: 'wood' });
  const base = complexeRoom();
  const cropped = { ...picture, id: 'toile-test', position: [-10.5, 1.4, 3.91] as [number, number, number], mechanism: { ...marking(picture), fit: 'fill' as const, focus: [0.2, 0.8] as [number, number] } };
  expect(roomSchema.safeParse({ ...base, entities: [...base.entities.filter(entity => entity.id !== 'toile-verte'), cropped] }).success).toBe(true);
  const outside = { ...cropped, mechanism: { ...cropped.mechanism, focus: [1.5, 0] as [number, number] } };
  expect(roomSchema.safeParse({ ...base, entities: [...base.entities.filter(entity => entity.id !== 'toile-verte'), outside] }).success).toBe(false);
});

test('AF-7 : la bibliothèque de symboles et ses panneaux sur plaque, dans l’atlas', async () => {
  const { markingSymbols } = await import('../src/content/surface-materials');
  const { atlasPoster } = await import('../src/content/static-entity');
  const room = { entities: [] } as unknown as Parameters<typeof createPiece>[0];
  for (const symbol of ['exit', 'wc', 'info', 'warning', 'no-entry', 'forbidden', 'first-aid', 'fire', 'arrow-up', 'stairs', 'elevator', 'bell']) {
    expect(markingSymbols).toContain(symbol);
  }
  for (const kind of ['sign-exit', 'sign-first-aid', 'sign-info', 'sign-wc', 'sign-fire', 'sign-warning', 'sign-forbidden']) {
    const sign = createPiece(room, kind);
    expect(marking(sign).content).toBe('symbol');
    expect(marking(sign).textStyle?.background).toMatch(/^#/);
    expect(atlasPoster(sign)).toBe(true);
  }
});
