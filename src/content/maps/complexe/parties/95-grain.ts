// Démonstration du grain 64² sans objet ni lumière ajoutés : la résine de l'étage de ZIA.
import type { ComplexePart } from '../commun';

export default {
  finish(room) {
    if (!room.floorPlan) return room;
    const floorPlan = { ...room.floorPlan, rooms: room.floorPlan.rooms.map(item =>
      item.id === 'zia' && item.floor.material === 'resin' ? { ...item, floor: { ...item.floor, grain: 'medium' as const } } : item) };
    // Update the editable plan and its stable floor entities, without rebuilding the other parts.
    return { ...room, floorPlan, entities: room.entities.map(entity =>
      /^plan-floor-zia(?:-|$)/.test(entity.id) && entity.surface?.material === 'resin'
        ? { ...entity, surface: { ...entity.surface, grain: 'medium' } } : entity) };
  },
} satisfies ComplexePart;
