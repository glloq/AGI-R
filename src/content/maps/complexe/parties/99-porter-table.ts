// Complexe, lot PORTER-1 (greg 2026-12-25, docs/193): a dressed table R-01 drags or pushes, everything
// laid on it going along. It is set exactly as the Lab does it (« Porter, traîner, pousser › Traîner »).
import type { ComplexePart } from '../commun';
import { dressedEntities } from '../../../dressed-prefabs';
import { withHandling, withRiders } from '../../../handling';

export const DRAGGED_TABLE = 'trainer-table';

export default {
  finish: room => {
    const [table, ...laid] = dressedEntities('dressed-coffee-table', {
      prefix: DRAGGED_TABLE, baseId: DRAGGED_TABLE, label: 'Table à traîner', position: [7.2, 0.21, 5], assembly: 'dressed-coffee-table-1',
    });
    return withRiders({ ...room, entities: [...room.entities, withHandling(table!, 'drag'), ...laid] }, DRAGGED_TABLE);
  },
} satisfies ComplexePart;
