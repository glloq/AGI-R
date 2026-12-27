// Complexe, the components table (lot LOGIQUE-1, docs/164): against the south wall of the red room.
// E opens its board: lay the logic gates, pull the wires, give the result asked. ZIA comments.
import type { Room } from '../../../../src/content/room';
import { insertPrefab, prefabLibrary } from '../../../../src/content/prefabs';
import { turnedPrefab } from '../../../../src/content/door-prefabs';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const TABLE = 'logic-table-1-table';

export default {
  finish: (built: Room): Room => {
    const placed = insertPrefab(built, 'logic-table', [11.2, 0, 2.97], turnedPrefab(prefabLibrary['logic-table']!));
    const said = { id: 'zia-circuit', label: 'ZIA : circuit câblé', group: 'ZIA', once: true, when: [{ on: 'turns-on', entity: TABLE }],
      do: [{ do: 'zia', text: 'Ton circuit est juste. Je n’aurais pas câblé mieux, et je n’ai pas de mains.', mood: 'happy' }] } as unknown as NonNullable<Room['reactions']>[number];
    return { ...placed,
      // No light (a light map), as the arcade cabinet.
      // CIRCUIT-2: a result written by hand, « A ou B, mais jamais avec C », instead of a draw.
      entities: placed.entities.filter(entity => entity.id !== 'logic-table-1-lamp').map(entity => entity.id !== TABLE ? entity
        : { ...entity, mechanism: { type: 'terminal' as const, prompt: 'Allumer avec A ou B, mais jamais avec C', answers: ['circuit'], circuit: { level: 1, seed: 1, own: { result: '00101010', drawer: ['and', 'or', 'xor', 'not'] } } } }),
      links: placed.links.filter(link => link.to !== 'logic-table-1-lamp'),
      reactions: [...(placed.reactions ?? []), said] };
  },
} satisfies ComplexePart;
