// Complexe, lot HABILLAGE-1 (greg 2026-12-18) then MEUBLES-1 (docs/134, greg 2026-12-21): the dark
// room's shelf is the parametric shelving of « Outils › Déco › Garniture » (a heavy rack, closed back,
// three boards), its cartons laid by its garnish, one assembly of the catalogue. In the Lab, one click
// chooses all of it; the inspector sets its width, boards and style, and the cartons follow.
import { dressedEntities } from '../../../dressed-prefabs';
import type { ComplexePart } from '../commun';

export const DRESSED_SHELF = 'sombre-etagere';

export default {
  finish: room => {
    const shelf = room.entities.find(entity => entity.id === DRESSED_SHELF);
    if (!shelf) return room;
    const [w, h, d] = shelf.yaw && shelf.yaw % 2 ? [shelf.size[2], shelf.size[1], shelf.size[0]] : shelf.size;
    const dressed = dressedEntities('dressed-shelving', {
      prefix: DRESSED_SHELF, baseId: DRESSED_SHELF, label: shelf.label, position: [...shelf.position], size: [...shelf.size],
      ...(shelf.yaw ? { yaw: shelf.yaw } : {}), color: shelf.color, assembly: 'dressed-shelving-1',
      params: { w, h, d, n: 3, back: 1, sides: 0, style: 1 },
    });
    return { ...room, entities: room.entities.flatMap(entity => (entity.id === DRESSED_SHELF ? dressed : [entity])) };
  },
} satisfies ComplexePart;
