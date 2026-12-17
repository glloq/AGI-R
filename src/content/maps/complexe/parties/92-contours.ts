// Complexe, the ink outline by assembly (lot RENDU-1): a box laid on the hall's low table, attached
// to it (`parent`, like a paper on a table). Table and box take one black line around them both,
// none between them; the chairs round the table keep theirs.
import type { ComplexePart } from '../commun';
import type { Entity, Room } from '../../../room';

const SIZE = [0.34, 0.2, 0.26] as const;

export default {
  entities: ({ put }) => {
    put('kit:cardboard-box', 'accueil-carton', 'Carton posé sur la table', [4.62, 5.28], { size: [...SIZE], parent: 'accueil-table' } as Partial<Entity>);
  },
  // Laid on the table's top, whatever height the table has.
  finish: (room: Room) => {
    const table = room.entities.find(entity => entity.id === 'accueil-table');
    if (!table) return room;
    const top = table.position[1] + table.size[1] / 2;
    return { ...room, entities: room.entities.map(entity => entity.id === 'accueil-carton' ? { ...entity, position: [entity.position[0], top + SIZE[1] / 2, entity.position[2]] } : entity) };
  },
} satisfies ComplexePart;
