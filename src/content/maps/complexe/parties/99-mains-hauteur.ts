// Complexe, lot MAINS-3 (greg 2026-12-24): the carton on the low table of the hall can be taken. Its
// middle is 52 cm up: standing (3), R-01 takes it with both hands and puts it back on the table, or on the
// floor; the tall tank's arms are too short for it, but they put the small boxes on the table.
import type { ComplexePart } from '../commun';

export const TABLE_BOX = 'accueil-carton';
export const TABLE = 'accueil-table';

export default {
  finish: room => ({
    ...room,
    entities: room.entities.map(entity => {
      if (entity.id !== TABLE_BOX) return entity;
      // Held, it is no solid any more: its physical material goes with its collision.
      const { physics: _physics, ...box } = entity;
      void _physics;
      return { ...box, solid: false, grippable: true as const, hold: { how: 'both' as const } };
    }),
  }),
} satisfies ComplexePart;
