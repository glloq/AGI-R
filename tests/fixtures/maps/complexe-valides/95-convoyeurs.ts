// Complexe, lot TAPIS-1: two industrial conveyors of the hall, laid end to end across its middle,
// one « Petit » (1 m × 40 cm) feeding a « Standard » (2 m × 60 cm), both 40 cm high, carrying east.
// The place to try the conveyor's sheet (Industrie › Convoyeur): select one, pick a ready size or
// slide its length, width, height; the model follows (legs every 1,6 m at most, the belt scrolling
// on top, nothing under it). In play, jump on one: it carries R-01 towards the side rooms.
// Lot TAPIS-2: the small one wears steel slats, the standard one rollers; the line beside, chevrons.
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const SMALL_CONVEYOR = 'convoyeur-petit';
export const STANDARD_CONVEYOR = 'convoyeur-standard';

export default {
  entities: ({ put }) => {
    put('conveyor', STANDARD_CONVEYOR, 'Convoyeur standard', [6.9, 3], { mechanism: { type: 'conveyor', axis: 'x', speed: 0.6, acceleration: 2, on: true, look: 'rollers' } });
    put('conveyor', SMALL_CONVEYOR, 'Convoyeur petit', [5.4, 3], { size: [1, 0.4, 0.4], mechanism: { type: 'conveyor', axis: 'x', speed: 0.6, acceleration: 2, on: true, look: 'slats' } });
  },
} satisfies ComplexePart;
