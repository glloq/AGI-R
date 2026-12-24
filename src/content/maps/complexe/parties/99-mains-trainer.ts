// Complexe, lot MAINS-5 (greg 2026-12-24): the cones of the hall (75-cones.ts) are dragged as well as
// pushed: arms out (R), G in front of one holds it with one hand; R-01 pulls it, turns it, G lets go.
import type { ComplexePart } from '../commun';
import { CONES } from './75-cones';

export default {
  finish: room => ({ ...room, entities: room.entities.map(entity => ((CONES as readonly string[]).includes(entity.id) ? { ...entity, hold: { how: 'drag' as const } } : entity)) }),
} satisfies ComplexePart;
