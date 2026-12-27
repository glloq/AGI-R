import { random } from '../grid-games';
import { kept, type Bench, type Puzzle, type Reading, type TableRules } from './bench';

/*
 * Lot TABLES-1: the light table. Punched plates from the drawer are stacked on a lit glass, each
 * turned by quarter turns: light passes only where every plate has a hole. The pattern asked needs
 * the right plates, the right way up. As the superposed images of the rooms (docs/10, « secrets
 * visuels »): light multiplies.
 */
export interface LightTablePuzzle extends Puzzle {
  /** Side of the plates, in holes. */
  readonly n: number;
  /** Plates the frame holds. */
  readonly stack: number;
  /** The holes of each tile, a bit per cell (row × n + column). */
  readonly plates: readonly number[];
  readonly target: number;
}

/** A plate turned clockwise by quarter turns. */
export function rotated(mask: number, n: number, quarters: number): number {
  let now = mask;
  for (let turn = 0; turn < (quarters & 3); turn++) {
    let next = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (now >> ((n - 1 - c) * n + r) & 1) next |= 1 << (r * n + c);
    now = next;
  }
  return now;
}
/** Where light still passes through the plates laid. */
export const through = (puzzle: LightTablePuzzle, bench: Bench) =>
  bench.at.reduce((light, slot, tile) => slot < 0 ? light : light & rotated(puzzle.plates[tile]!, puzzle.n, bench.turn[tile]!), 2 ** (puzzle.n * puzzle.n) - 1);

function read(puzzle: LightTablePuzzle, bench: Bench): Reading {
  const { n, target } = puzzle, light = through(puzzle, bench);
  const line = (mask: number, r: number) => Array.from({ length: n }, (_, c) => mask >> (r * n + c) & 1 ? '■' : '·').join('');
  const rows = Array.from({ length: n }, (_, r) => ({ label: `Rang ${r + 1}`, want: line(target, r), got: line(light, r), right: line(target, r) === line(light, r) }));
  return { rows, won: light === target };
}

/** Side, plates to stack, plates in the drawer, share of holes. */
const LEVELS = [
  { n: 3, stack: 1, plates: 2, holes: 0.5 }, { n: 3, stack: 2, plates: 3, holes: 0.7 }, { n: 4, stack: 2, plates: 3, holes: 0.7 },
  { n: 4, stack: 3, plates: 4, holes: 0.76 }, { n: 5, stack: 3, plates: 5, holes: 0.78 }, { n: 5, stack: 4, plates: 6, holes: 0.84 },
] as const;

/** Whether fewer than `most` + 1 of the plates, turned any way, give the pattern. */
function reached(plates: readonly number[], n: number, target: number, most: number, from = 0, light = 2 ** (n * n) - 1): boolean {
  if (light === target) return true;
  if (!most) return false;
  for (let tile = from; tile < plates.length; tile++) {
    for (let quarters = 0; quarters < 4; quarters++) if (reached(plates, n, target, most - 1, tile + 1, light & rotated(plates[tile]!, n, quarters))) return true;
  }
  return false;
}

function draw(level: number, seed: number): LightTablePuzzle {
  const { n, stack, plates: count, holes } = LEVELS[level]!;
  const next = random(seed * 16 + level + 1);
  const cells = n * n;
  for (let attempt = 0; ; attempt++) {
    const plates = Array.from({ length: count }, () => {
      let mask = 0;
      for (let cell = 0; cell < cells; cell++) if (next() < holes) mask |= 1 << cell;
      return mask;
    });
    // No plate looks the same after a turn: the way up always matters.
    if (plates.some(mask => [1, 2, 3].some(quarters => rotated(mask, n, quarters) === mask))) continue;
    // The plates of the solution are the first ones; the drawer shows them in another order below.
    const turn = plates.map((_, tile) => tile < stack ? Math.floor(next() * 4) : 0);
    const target = plates.slice(0, stack).reduce((light, mask, tile) => light & rotated(mask, n, turn[tile]!), 2 ** cells - 1);
    const lit = target.toString(2).split('1').length - 1;
    if (attempt < 300 && (lit < 2 || lit > cells - 2 || reached(plates, n, target, stack - 1))) continue;
    const order = plates.map((_, tile) => ({ tile, key: next() })).sort((a, b) => a.key - b.key).map(({ tile }) => tile);
    return { n, stack, target, plates: order.map(tile => plates[tile]!), tiles: order.map((_, at) => `plate-${'ABCDEF'[at]}`),
      solution: { at: order.map(tile => tile < stack ? tile : -1), turn: order.map(tile => turn[tile]!), marks: [] } };
  }
}

export const lightTable: TableRules<LightTablePuzzle> = { draw: kept(draw), slots: puzzle => puzzle.stack, turns: () => 4, read };
