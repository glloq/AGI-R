// Complexe, a Grafcet table that starts a real machine (lot TABLES-2, docs/194): on the empty west of
// ZIA's storey, a drill astride a short belt waits, its cubes behind it. The table in front of it asks
// for its own cycle (jaws, drill bit); right, the machine starts and drills one cube after the other.
import type { Entity } from '../../../../src/content/room';
import { withCycleTable } from '../../../../src/content/line-table';
import { up, type ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const DRILL = 'perceuse-grafcet', DRILL_TABLE = `grafcet-${DRILL}`;
/** All that the line is made of. */
export const DRILL_LINE = ['tapis-perceuse', 'arrivee-perceuse', DRILL, 'enlevement-perceuse', DRILL_TABLE] as const;
const Z = 3.1;
const line = (entity: object) => up(entity as unknown as Entity);

export default {
  entities: ({ add }) => {
    add(line({ id: 'tapis-perceuse', label: 'Tapis de la perceuse', position: [2.1, 0.4, Z], size: [3, 0.2, 0.6], color: '#59636a', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 } }));
    add(line({ id: 'arrivee-perceuse', label: 'Arrivée des cubes à percer', position: [0.95, 2, Z], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
      mechanism: { type: 'part-source', shape: 'cube', colors: ['#4cd9ff', '#f2c230'], count: 4, every: 3, size: 0.24 } }));
    add(line({ id: DRILL, label: 'Perceuse', position: [2.2, 0.9, Z], size: [0.9, 1.8, 1.1], color: '#4f8f6b', solid: true, model: 'part-drill', mechanism: { type: 'part-station', seconds: 2.4, mark: 'hole' }, fittings: [{ kind: 'beacon' }] }));
    add(line({ id: 'enlevement-perceuse', label: 'Enlèvement des cubes percés', position: [3.35, 0.8, Z], size: [0.5, 0.8, 0.8], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } }));
  },
  finish: room => {
    const made = withCycleTable(room, DRILL);
    if (typeof made === 'string') throw new Error(`Table Grafcet de la perceuse : ${made}`);
    return made.room;
  },
} satisfies ComplexePart;
