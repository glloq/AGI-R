// Complexe, lot MAINS-2 (greg 2026-12-24): a second small box within R-01's reach beside the first
// (99-prise-objets.ts). « G » takes one, « G » again takes the other with the free hand; each has its
// « Poser » button, « G » puts down the last one taken.
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';
import { SMALL_AT } from './99-prise-objets';

export const SECOND_BOX = 'prise-deuxieme-boite';
export const SECOND_AT: [number, number] = [SMALL_AT[0] + 0.16, SMALL_AT[1]];

export default {
  entities: ({ add }) => {
    add({ id: SECOND_BOX, label: 'Deuxième petite boîte (l’autre main)', position: [SECOND_AT[0], 0.03, SECOND_AT[1]], size: [0.06, 0.06, 0.06], color: '#3f9e6b', solid: false, grippable: true } as Entity);
  },
} satisfies ComplexePart;
