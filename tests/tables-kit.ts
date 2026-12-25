// Helpers of the tests of the puzzle tables (lot TABLES-1).
import type { Puzzle, TableRules } from '../src/content/tables/bench';
import { colors } from '../src/content/tables/colors';
import { electric } from '../src/content/tables/electric';
import { gears } from '../src/content/tables/gears';
import { grafcet } from '../src/content/tables/grafcet';
import { TABLE_KINDS, type TableKind } from '../src/content/tables/kinds';
import { lightTable } from '../src/content/tables/light-table';
import { mirrorBox } from '../src/content/tables/mirror-box';
import { neural } from '../src/content/tables/neural';
import { optics } from '../src/content/tables/optics';
import { program } from '../src/content/tables/program';
import { relay } from '../src/content/tables/relay';
import { shadows } from '../src/content/tables/shadows';

export const TABLE_RULES = { optics, 'mirror-box': mirrorBox, shadows, colors, 'light-table': lightTable, electric, relay, grafcet, program, gears, neural } as unknown as Record<TableKind, TableRules<Puzzle>>;
/** What the drawer and the board of the window hold at most: the pieces of a drawer, the places of a board. */
export const MOST_TILES = 20, MOST_SLOTS = 30;
/** The most places a solution takes, for each kind, over every level and a few draws: what the 3D table must be able to show. */
export const TABLE_VIEW_SLOTS: Record<string, number> = Object.fromEntries(TABLE_KINDS.map(kind => {
  let most = 0;
  for (let level = 0; level < 6; level++) for (const seed of [1, 2, 3, 7, 42]) {
    const { solution } = TABLE_RULES[kind].draw(level, seed);
    most = Math.max(most, new Set(solution.at.filter(slot => slot >= 0)).size);
  }
  return [kind, most];
}));
