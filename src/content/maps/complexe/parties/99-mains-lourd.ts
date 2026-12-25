// Complexe, lot MAINS-4 (greg 2026-12-24): the wide box beside the unboxing station weighs 9 kg. The tall
// tank (2) lifts it just off the floor, slower, without a jump; the humanoid (3) carries it before its chest,
// at its usual speed.
import type { ComplexePart } from '../commun';
import { WIDE_BOX } from './99-prise-objets';

export const WIDE_MASS = 9;

export default {
  finish: room => ({ ...room, entities: room.entities.map(entity => (entity.id === WIDE_BOX ? { ...entity, label: `Grande boîte (deux mains, ${WIDE_MASS} kg)`, physics: { mass: WIDE_MASS } } : entity)) }),
} satisfies ComplexePart;
