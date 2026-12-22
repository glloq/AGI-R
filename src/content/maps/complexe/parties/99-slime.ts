// Complexe, lot SLIME-1 (docs/147): a curious slime asleep in the dark room; it wakes when it sees R-01
// come in, follows it and stops to watch it. Its sheet (Curieux, Chasseur) shows the rest.
import { createPiece } from '../../../pieces';
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';

export const SLIME = 'slime-sombre';

export default {
  entities: ({ add }) => {
    add({ ...createPiece({ entities: [] }, 'slime', 11.6, 4.1), id: SLIME, label: 'Slime curieux', slime: { temper: 'curious', sight: 3, speed: 0.8 } } as Entity);
  },
} satisfies ComplexePart;
