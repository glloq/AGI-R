// Complexe, lot ROBOT (greg 2026-12-16): the dark room's floor is oily, to try the boost (Maj held)
// and its drift. Taken at full boost from the hall through its door, a tight turn on it spins the
// tank out; the humanoid stumbles. Nothing drawn more: the hall is at its « PC modeste » budget of
// objects, so the floor of the room carries the material (its own draw call, unchanged).
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const FLOOR_OIL = 'plan-floor-sombre';

export default {
  finish: room => ({
    ...room,
    entities: room.entities.map(entity => (entity.id === FLOOR_OIL ? { ...entity, label: 'Sol · Pièce sombre (huileux)', physics: { material: 'oily' } } : entity)),
  }),
} satisfies ComplexePart;
