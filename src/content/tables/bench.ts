/*
 * Lot TABLES-1: what every puzzle table shares. A puzzle has a drawer of tiles and slots on its
 * board; the bench is where the player put each tile and how it is turned. Pure rules: the game
 * window, the Lab's sheet and the tests use the same ones.
 */
import type { CycleMachine } from './kinds';

export interface Bench {
  /** The slot of each tile of the drawer, −1 while it waits in the drawer. */
  readonly at: readonly number[];
  /** How each tile is turned (0 … turns − 1). */
  readonly turn: readonly number[];
  /** What the player asked of the table beside laying tiles (the rays shot into the mirror box). */
  readonly marks: readonly number[];
}

/** What every puzzle carries: its tiles by kind (same kind, same tile) and a bench that wins. */
export interface Puzzle {
  readonly tiles: readonly string[];
  readonly solution: Bench;
}

/** A line of « Résultat à obtenir »: what is asked, what the board gives now. */
export interface Row {
  readonly label: string;
  readonly want: string;
  readonly got: string;
  readonly right: boolean;
  /** Colour chips beside the words (the light tables). */
  readonly wantColor?: string;
  readonly gotColor?: string;
}
export interface Reading {
  readonly rows: readonly Row[];
  readonly won: boolean;
  /** What the status line says instead of the count of right rows. */
  readonly note?: string;
}

export interface TableRules<P extends Puzzle> {
  /** The puzzle of a level (0 … 5) and a draw: always solvable, the same for the same numbers. `cycle`: the machine whose cycle a Grafcet asks. */
  draw(level: number, seed: number, cycle?: CycleMachine): P;
  slots(puzzle: P): number;
  /** How many tiles a slot holds (1 when absent). */
  room?(puzzle: P, slot: number): number;
  /** How many ways a tile can be turned (1 when absent). */
  turns?(puzzle: P, tile: number): number;
  /** Why a tile cannot go there, in words; nothing when it can. */
  refusal?(puzzle: P, bench: Bench, tile: number, slot: number): string | undefined;
  read(puzzle: P, bench: Bench): Reading;
}

export const emptyBench = (puzzle: Puzzle): Bench => ({ at: puzzle.tiles.map(() => -1), turn: puzzle.tiles.map(() => 0), marks: [] });
/** The tiles of a slot, the last laid last. */
export const tilesAt = (bench: Bench, slot: number) => bench.at.flatMap((at, tile) => at === slot ? [tile] : []);
/** The tile one takes from a slot, −1 when it is empty. */
export const topAt = (bench: Bench, slot: number) => bench.at.lastIndexOf(slot);
/** The first tile of a kind still in the drawer, −1 when none is left. */
export const spare = (puzzle: Puzzle, bench: Bench, kind: string) => puzzle.tiles.findIndex((name, tile) => name === kind && bench.at[tile] === -1);
/** The kinds of the drawer, each once, in the order of the tiles. */
export const kindsOf = (puzzle: Puzzle) => [...new Set(puzzle.tiles)];

const replaced = <T>(list: readonly T[], at: number, value: T) => list.map((item, index) => index === at ? value : item);

/** Back to the drawer, straightened. */
export const takeOff = (bench: Bench, tile: number): Bench => bench.at[tile] === -1 ? bench
  : { ...bench, at: replaced(bench.at, tile, -1), turn: replaced(bench.turn, tile, 0) };

export function turned<P extends Puzzle>(rules: TableRules<P>, puzzle: P, bench: Bench, tile: number, by = 1): Bench {
  const turns = rules.turns?.(puzzle, tile) ?? 1;
  return turns < 2 ? bench : { ...bench, turn: replaced(bench.turn, tile, (bench.turn[tile]! + by + turns) % turns) };
}

/**
 * Lays a tile on a slot. On the slot it is already on, it turns. On a full slot, it takes the place
 * of the tile there, which goes where this one came from (the drawer if it cannot). Refused: nothing changes.
 */
export function put<P extends Puzzle>(rules: TableRules<P>, puzzle: P, bench: Bench, tile: number, slot: number): Bench {
  const from = bench.at[tile]!;
  if (from === slot) return turned(rules, puzzle, bench, tile);
  const lifted: Bench = { ...bench, at: replaced(bench.at, tile, -1) };
  const there = tilesAt(lifted, slot);
  if (there.length < (rules.room?.(puzzle, slot) ?? 1)) {
    return rules.refusal?.(puzzle, lifted, tile, slot) ? bench : { ...lifted, at: replaced(lifted.at, tile, slot) };
  }
  // Full: the two swap places.
  const other = there.at(-1)!;
  const without: Bench = { ...lifted, at: replaced(lifted.at, other, -1) };
  if (rules.refusal?.(puzzle, without, tile, slot)) return bench;
  const laid: Bench = { ...without, at: replaced(without.at, tile, slot) };
  if (from < 0 || rules.refusal?.(puzzle, laid, other, from)) return { ...laid, turn: replaced(laid.turn, other, 0) };
  return { ...laid, at: replaced(laid.at, other, from) };
}

/** Why a tile cannot be laid on a slot, as {@link put} finds it (the tile of a full slot leaves it first); nothing when it can. */
export function whyNot<P extends Puzzle>(rules: TableRules<P>, puzzle: P, bench: Bench, tile: number, slot: number): string | undefined {
  if (bench.at[tile] === slot) return undefined;
  let lifted: Bench = { ...bench, at: replaced(bench.at, tile, -1) };
  const there = tilesAt(lifted, slot);
  if (there.length >= (rules.room?.(puzzle, slot) ?? 1)) lifted = { ...lifted, at: replaced(lifted.at, there.at(-1)!, -1) };
  return rules.refusal?.(puzzle, lifted, tile, slot);
}

/** A mark more (a ray shot): the same bench when it is already there. */
export const marked = (bench: Bench, ...marks: number[]): Bench => {
  const more = marks.filter(mark => !bench.marks.includes(mark));
  return more.length ? { ...bench, marks: [...bench.marks, ...more] } : bench;
};

/**
 * The drawer of a draw: the tiles of the solution where they go, the tiles too many in the drawer,
 * sorted by kind so that the same pieces stand together.
 */
export function drawerOf(pieces: readonly { readonly kind: string; readonly at?: number; readonly turn?: number }[]): Puzzle {
  const order = pieces.map((piece, index) => ({ piece, index })).sort((a, b) => a.piece.kind < b.piece.kind ? -1 : a.piece.kind > b.piece.kind ? 1 : a.index - b.index);
  return {
    tiles: order.map(({ piece }) => piece.kind),
    solution: { at: order.map(({ piece }) => piece.at ?? -1), turn: order.map(({ piece }) => piece.turn ?? 0), marks: [] },
  };
}

/** A level kept between 0 and 5. */
export const levelOf = (level: number) => Math.min(5, Math.max(0, Math.round(level)));
/** One of a list, by a draw of 0 … 1. */
export const pick = <T>(list: readonly T[], next: () => number): T => list[Math.floor(next() * list.length)]!;
/** The draws kept: the window, the sheet and the tests ask for the same ones. */
export function kept<P>(draw: (level: number, seed: number, cycle?: CycleMachine) => P): (level: number, seed: number, cycle?: CycleMachine) => P {
  const drawn = new Map<string, P>();
  return (level, seed, cycle) => {
    const key = `${levelOf(level)}:${seed}:${cycle ?? ''}`;
    let puzzle = drawn.get(key);
    if (!puzzle) {
      if (drawn.size > 24) drawn.clear();
      drawn.set(key, puzzle = draw(levelOf(level), seed, cycle));
    }
    return puzzle;
  };
}
