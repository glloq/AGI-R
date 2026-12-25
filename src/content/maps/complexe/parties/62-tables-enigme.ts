// Complexe, the puzzle tables (lot TABLES-1, docs/tables-d-enigme.md): four of the eleven, to play in
// a few minutes. In the red room, on each side of the components table: the gear table and the
// optical table. In the hall, against the south wall behind the armchairs: the shadow theatre and
// the relay table. E opens a table; its board right, it gives its signal. The seven others are in
// the Lab (Outils › Mini-jeux), or by changing « Table » in the inspector of one of these.
import type { Room } from '../../../room';
import { insertPrefab } from '../../../prefabs';
import { puzzleTablePrefab } from '../../../puzzles';
import { turnedPrefab } from '../../../door-prefabs';
import type { TableKind } from '../../../tables/kinds';
import type { ComplexePart } from '../commun';

/** Each table of the map: its kind, where it stands, its level. */
export const PUZZLE_TABLES: readonly { readonly kind: TableKind; readonly at: readonly [number, number]; readonly level: number }[] = [
  { kind: 'gears', at: [10, 2.97], level: 2 },
  { kind: 'optics', at: [12.3, 2.97], level: 2 },
  { kind: 'shadows', at: [4.55, 6.57], level: 2 },
  { kind: 'relay', at: [5.45, 6.57], level: 1 },
];
/** The table of a kind in the map: the n-th « Table d’énigme » placed. */
export const tableId = (kind: TableKind) => `table-puzzle-${PUZZLE_TABLES.findIndex(table => table.kind === kind) + 1}-table`;

export default {
  finish: (built: Room): Room => PUZZLE_TABLES.reduce((room, { kind, at, level }) => {
    const placed = insertPrefab(room, 'table-puzzle', [at[0], 0, at[1]], turnedPrefab(puzzleTablePrefab(kind)));
    const lamp = tableId(kind).replace(/table$/, 'lamp');
    return { ...placed,
      // No light (a light map), as the components table.
      entities: placed.entities.filter(entity => entity.id !== lamp).map(entity => entity.id !== tableId(kind) || entity.mechanism?.type !== 'terminal' ? entity
        : { ...entity, mechanism: { ...entity.mechanism, table: { kind, level, seed: 4127 } } }),
      links: placed.links.filter(link => link.to !== lamp) };
  }, built),
} satisfies ComplexePart;
