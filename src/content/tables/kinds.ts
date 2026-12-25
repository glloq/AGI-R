/*
 * Lot TABLES-1 (docs/194; greg 2026-12-25): the puzzle tables, the family of the
 * components table (docs/164). A drawer of pieces, a board, a result asked and the one obtained.
 * Only what the schema of the rooms and the 3D table read is here: nothing heavy, no rule.
 */
import type { Wiring } from '../logic-table';

export const TABLE_KINDS = ['optics', 'mirror-box', 'shadows', 'colors', 'light-table', 'electric', 'relay', 'grafcet', 'program', 'gears', 'neural'] as const;
export type TableKind = typeof TABLE_KINDS[number];
/** Levels 0 (Découverte) to 5 (Maître), as the components table. */
export const TABLE_KIND_LEVELS = 6;
/** The machines of a line whose own cycle a Grafcet table can ask (lot TABLES-2): their movements are in `machine-cycles.ts`. */
export const CYCLE_MACHINES = ['part-drill', 'dice-stamper', 'cube-press', 'cube-molder', 'carton-packer'] as const;
export type CycleMachine = typeof CYCLE_MACHINES[number];

/** A piece seen from above on the 3D table: its centre and size in board units (0 … 1 across, 0 … 1 up the slope), its colour, how many are stacked there. */
export type TableBlock = readonly [x: number, y: number, w: number, h: number, color: string, stack?: number];
/** What a puzzle table shows once played: the pieces laid ({@link MAX_BLOCKS} at most), those left in the tray ({@link MAX_TRAY}): the table stays within the kit's triangles. */
export interface TableBoard {
  readonly laid: readonly TableBlock[];
  readonly tray: readonly string[];
}
export const MAX_BLOCKS = 28, MAX_TRAY = 8;
/** What the player laid on a table of the family: the wiring of a components table (CIRCUIT-3), or the board of a puzzle table. */
export type LaidBoard = Wiring | TableBoard;
/** The lacquer of each table's board, in the game window and on the 3D table. */
export const TABLE_COLORS: Readonly<Record<TableKind, string>> = {
  optics: '#16324f', 'mirror-box': '#2a2540', shadows: '#3a3327', colors: '#1f2b3a', 'light-table': '#33313a', electric: '#3b2a1c',
  relay: '#12403f', grafcet: '#27364a', program: '#1d3a2a', gears: '#40342a', neural: '#2c2148',
};
