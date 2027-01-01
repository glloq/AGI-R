// Complexe, the puzzle tables (lot TABLES-1, docs/194): the eleven of them, to play in turn, all « Facile ».
// Eight round the red room, empty since the components table was validated (docs/178), three in the
// hall against the south wall behind the armchairs. E opens a table; its board right, it gives its signal.
import type { Room } from '../../../../src/content/room';
import { insertPrefab } from '../../../../src/content/prefabs';
import { puzzleTablePrefab } from '../../../../src/content/puzzles';
import type { TableKind } from '../../../../src/content/tables/kinds';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

/** Quarter turns of a bench: its player stands south of it, west of it, north of it. */
const SOUTH = 0, WEST = 3, NORTH = 2;
/** Each table of the map: its kind, where it stands, which way it is turned. */
export const PUZZLE_TABLES: readonly { readonly kind: TableKind; readonly at: readonly [number, number]; readonly yaw: 0 | 2 | 3 }[] = [
  // Red room: north wall, east wall, south wall, from the door round.
  { kind: 'optics', at: [9.6, 0.4], yaw: SOUTH },
  { kind: 'mirror-box', at: [10.55, 0.4], yaw: SOUTH },
  { kind: 'colors', at: [11.5, 0.4], yaw: SOUTH },
  { kind: 'light-table', at: [12.6, 1.2], yaw: WEST },
  { kind: 'electric', at: [12.6, 2.2], yaw: WEST },
  { kind: 'gears', at: [11.5, 2.97], yaw: NORTH },
  { kind: 'grafcet', at: [10.55, 2.97], yaw: NORTH },
  { kind: 'program', at: [9.6, 2.97], yaw: NORTH },
  // Hall, south wall.
  { kind: 'shadows', at: [3.65, 6.57], yaw: NORTH },
  { kind: 'relay', at: [4.55, 6.57], yaw: NORTH },
  { kind: 'neural', at: [5.45, 6.57], yaw: NORTH },
];
/** Where R-01 stands to use a table: in front of it. */
export const standAt = ({ at: [x, z], yaw }: typeof PUZZLE_TABLES[number]): [number, number] => yaw === WEST ? [x - 0.62, z] : [x, z + (yaw === SOUTH ? 0.62 : -0.62)];
/** The table of a kind in the map: the n-th « Table d’énigme » placed. */
export const tableId = (kind: TableKind) => `table-puzzle-${PUZZLE_TABLES.findIndex(table => table.kind === kind) + 1}-table`;

export default {
  finish: (built: Room): Room => PUZZLE_TABLES.reduce((room, { kind, at, yaw }) => {
    const placed = insertPrefab(room, 'table-puzzle', [at[0], 0, at[1]], puzzleTablePrefab(kind));
    const id = tableId(kind), lamp = id.replace(/table$/, 'lamp');
    return { ...placed,
      // No light (a light map), as the components table.
      entities: placed.entities.filter(entity => entity.id !== lamp).map(entity => entity.id !== id || entity.mechanism?.type !== 'terminal' ? entity
        // The box of a quarter-turned object is the one it takes in the world.
        : { ...entity, ...(yaw ? { yaw } : {}), size: yaw === WEST ? [entity.size[2], entity.size[1], entity.size[0]] : entity.size,
          mechanism: { ...entity.mechanism, table: { kind, level: 1, seed: 4127 } } }),
      links: placed.links.filter(link => link.to !== lamp) };
  }, built),
} satisfies ComplexePart;
