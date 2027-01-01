// Complexe, lot PORTER-1 (greg 2026-12-25, docs/193): a dressed table R-01 drags or pushes, everything
// laid on it going along. It is set exactly as the Lab does it (« Porter, traîner, pousser › Traîner »).
// Lot PORTER-2: its lamp, the switch of that lamp and a small sign go along too, and still work.
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { dressedEntities } from '../../../../src/content/dressed-prefabs';
import { withHandling, withRiders } from '../../../../src/content/handling';
import { createPiece } from '../../../../src/content/pieces';
import type { Entity } from '../../../../src/content/room';

export const DRAGGED_TABLE = 'trainer-table';
export const DRAGGED_LAMP = 'trainer-lampe';
export const DRAGGED_SWITCH = 'trainer-interrupteur';

export default {
  finish: room => {
    const [table, ...laid] = dressedEntities('dressed-coffee-table', {
      prefix: DRAGGED_TABLE, baseId: DRAGGED_TABLE, label: 'Table à traîner', position: [7.2, 0.21, 5], assembly: 'dressed-coffee-table-1',
    });
    const on = (kit: string, id: string, label: string, x: number, z: number): Entity => {
      const piece = createPiece({ entities: [] }, `kit:${kit}`, x, z);
      return { ...piece, id, label, parent: DRAGGED_TABLE, position: [x, 0.42 + piece.size[1] / 2, z] } as Entity;
    };
    const lamp = on('desk-lamp', DRAGGED_LAMP, 'Lampe de la table', 7.25, 4.84);
    const sign = {
      id: 'trainer-panneau', label: 'Panneau de la table', color: '#1c2a33', solid: false, parent: DRAGGED_TABLE, position: [6.9, 0.48, 5.2], size: [0.3, 0.12, 0.012],
      mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'TOUT SUIT', textStyle: { font: 'condensed', bold: true, align: 'center', background: '#e8ecef' }, support: 'plate', frame: 'none', clue: false, reveal: 'always' },
    } as Entity;
    return withRiders({
      ...room,
      entities: [...room.entities, withHandling(table!, 'drag'), ...laid, lamp, on('toggle-switch', DRAGGED_SWITCH, 'Interrupteur de la table', 7.6, 5.17), sign],
      links: [...room.links, { from: DRAGGED_SWITCH, to: DRAGGED_LAMP, input: 'in' }],
    }, DRAGGED_TABLE);
  },
} satisfies ComplexePart;
