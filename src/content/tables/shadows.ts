import { random } from '../grid-games';
import { kept, type Bench, type Puzzle, type Reading, type TableRules } from './bench';

/*
 * Lot TABLES-1: the shadow theatre. Cubes are stacked on a floor between two lamps and two walls;
 * the shadow on the back wall and the one on the side wall must be the two outlines asked. The
 * drawer holds just enough cubes: a stack must often cast both shadows at once.
 */
export interface ShadowsPuzzle extends Puzzle {
  /** Columns (across the back wall) and rows (along the side wall) of the floor. */
  readonly w: number;
  readonly d: number;
  /** The highest stack. */
  readonly max: number;
  /** Cells where nothing stands. */
  readonly blocked: readonly number[];
  /** The outline asked on the back wall, a height per column; on the side wall, a height per row. */
  readonly front: readonly number[];
  readonly side: readonly number[];
}

/** The height of each cell (row × w + column). */
export const heightsOf = (puzzle: Pick<ShadowsPuzzle, 'w' | 'd'>, bench: Bench) => {
  const heights = Array<number>(puzzle.w * puzzle.d).fill(0);
  for (const slot of bench.at) if (slot >= 0) heights[slot]!++;
  return heights;
};
/** The two shadows of a floor: the highest stack of each column, of each row. */
export function shadowsOf(w: number, d: number, heights: readonly number[]) {
  return {
    front: Array.from({ length: w }, (_, x) => Math.max(...Array.from({ length: d }, (_, z) => heights[z * w + x]!))),
    side: Array.from({ length: d }, (_, z) => Math.max(...Array.from({ length: w }, (_, x) => heights[z * w + x]!))),
  };
}

/**
 * The fewest cubes that cast two outlines. A column and a row of the same height share one stack
 * where their cell is free: as many such pairs as possible (a matching), then one stack for each
 * column and each row left. Nothing when an outline cannot be cast at all.
 */
export function fewest(w: number, d: number, blocked: readonly number[], front: readonly number[], side: readonly number[]) {
  const open = (x: number, z: number) => !blocked.includes(z * w + x);
  const columnOf = Array<number>(d).fill(-1);
  const pair = (x: number, tried: Set<number>): boolean => {
    for (let z = 0; z < d; z++) {
      if (side[z] !== front[x] || !open(x, z) || tried.has(z)) continue;
      tried.add(z);
      if (columnOf[z]! < 0 || pair(columnOf[z]!, tried)) { columnOf[z] = x; return true; }
    }
    return false;
  };
  for (let x = 0; x < w; x++) if (front[x]! > 0) pair(x, new Set());
  const heights = Array<number>(w * d).fill(0);
  const raise = (x: number, z: number, height: number) => { heights[z * w + x] = Math.max(heights[z * w + x]!, height); };
  columnOf.forEach((x, z) => { if (x >= 0) raise(x, z, side[z]!); });
  for (let x = 0; x < w; x++) {
    if (!front[x] || columnOf.includes(x)) continue;
    const z = side.findIndex((height, row) => height >= front[x]! && open(x, row));
    if (z < 0) return undefined;
    raise(x, z, front[x]!);
  }
  for (let z = 0; z < d; z++) {
    if (!side[z] || columnOf[z]! >= 0) continue;
    const x = front.findIndex((height, column) => height >= side[z]! && open(column, z));
    if (x < 0) return undefined;
    raise(x, z, side[z]!);
  }
  const cast = shadowsOf(w, d, heights);
  return cast.front.join() === front.join() && cast.side.join() === side.join() ? { heights, cubes: heights.reduce((sum, height) => sum + height, 0) } : undefined;
}

function read(puzzle: ShadowsPuzzle, bench: Bench): Reading {
  const cast = shadowsOf(puzzle.w, puzzle.d, heightsOf(puzzle, bench));
  const row = (label: string, want: readonly number[], got: readonly number[]) => ({ label, want: want.join(' '), got: got.join(' '), right: want.join() === got.join() });
  const rows = [row('Mur du fond', puzzle.front, cast.front), row('Mur de côté', puzzle.side, cast.side)];
  const left = bench.at.filter(slot => slot < 0).length;
  return { rows, won: rows.every(line => line.right), note: `Ombres justes : ${rows.filter(line => line.right).length} / 2 · ${left} cube${left > 1 ? 's' : ''} au tiroir` };
}

/** Floor, highest stack, blocked cells, stacks of the draw, cubes too many. */
const LEVELS = [
  { w: 2, d: 2, max: 2, blocked: 0, stacks: 2, extra: 1 }, { w: 3, d: 3, max: 2, blocked: 0, stacks: 3, extra: 1 }, { w: 3, d: 3, max: 3, blocked: 1, stacks: 4, extra: 0 },
  { w: 4, d: 4, max: 3, blocked: 2, stacks: 5, extra: 0 }, { w: 4, d: 4, max: 4, blocked: 3, stacks: 6, extra: 0 }, { w: 5, d: 4, max: 4, blocked: 4, stacks: 7, extra: 0 },
] as const;

function draw(level: number, seed: number): ShadowsPuzzle {
  const { w, d, max, blocked: closed, stacks, extra } = LEVELS[level]!;
  const next = random(seed * 16 + level + 1);
  for (let attempt = 0; ; attempt++) {
    const blocked = new Set<number>();
    while (blocked.size < closed) blocked.add(Math.floor(next() * w * d));
    const heights = Array<number>(w * d).fill(0);
    for (let n = 0; n < stacks; n++) {
      const cell = Math.floor(next() * w * d);
      if (!blocked.has(cell)) heights[cell] = 1 + Math.floor(next() * max);
    }
    const { front, side } = shadowsOf(w, d, heights);
    const least = fewest(w, d, [...blocked], front, side);
    if (!least?.cubes) continue;
    const loose = front.reduce((sum, height) => sum + height, 0) + side.reduce((sum, height) => sum + height, 0);
    // From « Moyen » on, a stack must serve both walls, and the outlines have more than one height.
    const worth = level < 2 || (least.cubes < loose && new Set([...front, ...side].filter(Boolean)).size > 1);
    const wide = front.filter(Boolean).length > 1 && side.filter(Boolean).length > 1;
    if (attempt < 200 && (!worth || !wide || least.cubes > 18 || least.cubes < level + 2)) continue;
    const at = least.heights.flatMap((height, cell) => Array<number>(height).fill(cell));
    const tiles = Array.from({ length: at.length + extra }, () => 'cube');
    return { w, d, max, blocked: [...blocked], front, side, tiles, solution: { at: tiles.map((_, tile) => at[tile] ?? -1), turn: tiles.map(() => 0), marks: [] } };
  }
}

export const shadows: TableRules<ShadowsPuzzle> = {
  draw: kept(draw),
  slots: puzzle => puzzle.w * puzzle.d,
  room: puzzle => puzzle.max,
  refusal: (puzzle, _bench, _tile, slot) => puzzle.blocked.includes(slot) ? 'Case condamnée : rien ne tient ici.' : undefined,
  read,
};
