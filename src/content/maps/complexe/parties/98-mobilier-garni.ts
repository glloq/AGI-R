// Complexe, lot HABILLAGE-1 (greg 2026-12-18): the dark room's dry store shelf is now bare in the
// kit; its crates, cartons and drum are kit objects placed on it, one assembly of
// the catalogue (« Mobilier garni »). In the Lab, one click on the shelf chooses all of it, a
// double-click one carton; « Ouvrir l'assemblage dans Meshs » makes it an editable asset.
import { dressedEntities } from '../../../dressed-prefabs';
import type { ComplexePart } from '../commun';

export const DRESSED_SHELF = 'sombre-etagere';

export default {
  finish: room => {
    const shelf = room.entities.find(entity => entity.id === DRESSED_SHELF);
    if (!shelf) return room;
    const dressed = dressedEntities('dressed-dry-store-shelf', {
      prefix: DRESSED_SHELF, baseId: DRESSED_SHELF, label: shelf.label, position: [...shelf.position], size: [...shelf.size],
      ...(shelf.yaw ? { yaw: shelf.yaw } : {}), color: shelf.color, assembly: 'dressed-dry-store-shelf-1',
    });
    // The shelf keeps what the level gave it (colliders, finish…); only the assembly is added.
    return { ...room, entities: room.entities.flatMap(entity => (entity.id === DRESSED_SHELF ? [{ ...entity, assembly: 'dressed-dry-store-shelf-1' }, ...dressed.slice(1)] : [entity])) };
  },
} satisfies ComplexePart;
