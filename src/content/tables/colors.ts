import { random } from '../grid-games';
import { drawerOf, kept, pick, type Bench, type Puzzle, type Reading, type TableRules } from './bench';
import { COLOR_HEX, COLOR_WORDS } from './light';

/*
 * Lot TABLES-1: the colour table. Each lane starts at a lamp and ends at a receiver that asks for a
 * colour. Filters keep the channels of their colour; a mixer joins two lanes, which both carry the
 * sum of their lights. The components table again, with three bits a wire: a filter is an AND,
 * a mixer an OR.
 */
export interface ColorsPuzzle extends Puzzle {
  readonly lanes: number;
  readonly cols: number;
  /** The colour of each lane's lamp. */
  readonly lamps: readonly number[];
  /** The colour asked at the end of each lane, −1 for a lane without a receiver. */
  readonly sensors: readonly number[];
}
/** The slot of a lane and a column. */
export const cellOf = (puzzle: Pick<ColorsPuzzle, 'cols'>, lane: number, col: number) => lane * puzzle.cols + col;
const kindAt = (puzzle: ColorsPuzzle, bench: Bench, slot: number) => puzzle.tiles[bench.at.indexOf(slot)];

/** The colour of every lane before the first column, then after each one. */
export function lights(puzzle: ColorsPuzzle, bench: Bench): number[][] {
  const steps = [[...puzzle.lamps]];
  for (let col = 0; col < puzzle.cols; col++) {
    const now = [...steps.at(-1)!];
    for (let lane = 0; lane < puzzle.lanes; lane++) {
      const kind = kindAt(puzzle, bench, cellOf(puzzle, lane, col));
      if (kind === 'mix') now[lane] = now[lane + 1] = now[lane]! | now[lane + 1]!;
      else if (kind) now[lane]! &= Number(kind.slice(7));
    }
    steps.push(now);
  }
  return steps;
}

function refusal(puzzle: ColorsPuzzle, bench: Bench, tile: number, slot: number) {
  const lane = Math.floor(slot / puzzle.cols);
  if (lane > 0 && kindAt(puzzle, bench, slot - puzzle.cols) === 'mix') return 'Case prise par le mélangeur du dessus.';
  if (puzzle.tiles[tile] !== 'mix') return undefined;
  if (lane === puzzle.lanes - 1) return 'Un mélangeur relie sa ligne à celle du dessous : pas sur la dernière.';
  return bench.at.includes(slot + puzzle.cols) ? 'Un mélangeur prend aussi la case du dessous : libérez-la.' : undefined;
}

function read(puzzle: ColorsPuzzle, bench: Bench): Reading {
  const last = lights(puzzle, bench).at(-1)!;
  const rows = puzzle.sensors.flatMap((want, lane) => want < 0 ? [] : [{ label: `Capteur ${lane + 1}`, want: COLOR_WORDS[want]!, got: COLOR_WORDS[last[lane]!]!, right: last[lane] === want,
    wantColor: COLOR_HEX[want]!, gotColor: COLOR_HEX[last[lane]!]! }]);
  return { rows, won: rows.every(row => row.right) };
}

/** Lanes, columns, pieces of the solution. */
const LEVELS = [{ lanes: 2, cols: 2, need: 1 }, { lanes: 2, cols: 2, need: 2 }, { lanes: 3, cols: 3, need: 3 }, { lanes: 3, cols: 3, need: 4 }, { lanes: 4, cols: 3, need: 5 }, { lanes: 4, cols: 4, need: 6 }] as const;

function draw(level: number, seed: number): ColorsPuzzle {
  const { lanes, cols, need } = LEVELS[level]!;
  const next = random(seed * 16 + level + 1);
  const filter = () => `filter-${1 + Math.floor(next() * 6)}`;
  const empty: Bench = { at: [], turn: [], marks: [] };
  for (let attempt = 0; attempt < 120; attempt++) {
    // Red, green and blue lamps in any order, a white one on a fourth lane. « Découverte » has no mixer: one lamp is white, to be filtered.
    const lamps = [1, 2, 4, 7].map(color => ({ color, order: color === 7 ? (level === 0 ? -1 : lanes < 4 ? 2 : next()) : next() })).sort((a, b) => a.order - b.order).slice(0, lanes).map(({ color }) => color);
    if (level === 0 && next() < 0.5) lamps.reverse();
    const base = { lanes, cols, lamps, sensors: lamps.map(() => -1) };
    const pieces: { kind: string; at: number; turn: number }[] = [];
    const lit = (list: typeof pieces) => lights({ ...base, tiles: list.map(piece => piece.kind), solution: empty }, { ...empty, at: list.map(piece => piece.at) }).at(-1)!;
    // Each piece is kept only where it changes the light that arrives, without putting a lane out.
    for (let tries = 0; pieces.length < need && tries < 60; tries++) {
      const kind = level > 0 && (!pieces.length || next() < 0.35) ? 'mix' : filter();
      const so: ColorsPuzzle = { ...base, tiles: [...pieces.map(piece => piece.kind), kind], solution: empty };
      const bench: Bench = { ...empty, at: [...pieces.map(piece => piece.at), -1] };
      const cells = Array.from({ length: lanes * cols }, (_, slot) => slot).filter(slot => !bench.at.includes(slot) && !refusal(so, bench, pieces.length, slot));
      if (!cells.length) break;
      const with_ = [...pieces, { kind, at: pick(cells, next), turn: 0 }], after = lit(with_);
      if (!after.includes(0) && after.join() !== lit(pieces).join()) pieces.push(with_.at(-1)!);
    }
    if (pieces.length < need) continue;
    const drawn = drawerOf([...pieces, { kind: next() < 0.5 || level === 0 ? filter() : 'mix' }]);
    const sensors = [...lights({ ...base, ...drawn }, drawn.solution).at(-1)!];
    // From « Difficile » on, one lane has no receiver: its light is only there to be mixed.
    if (level >= 3) sensors[Math.floor(next() * lanes)] = -1;
    const puzzle: ColorsPuzzle = { ...base, ...drawn, sensors };
    const { solution } = puzzle;
    // Every piece serves: without it, a receiver sees another colour.
    if (solution.at.every((slot, tile) => slot < 0 || !read(puzzle, { ...solution, at: solution.at.map((at, other) => other === tile ? -1 : at) }).won)) return puzzle;
  }
  // The table nothing else could be drawn for: a white lamp, a red receiver.
  return { lanes: 2, cols: 2, lamps: [7, 2], sensors: [1, 2], ...drawerOf([{ kind: 'filter-1', at: 0 }, { kind: 'filter-4' }]) };
}

export const colors: TableRules<ColorsPuzzle> = { draw: kept(draw), slots: puzzle => puzzle.lanes * puzzle.cols, refusal, read };
