import { random } from '../grid-games';
import { execute, microRound, type MicroRound, type Op } from '../microcode';
import { drawerOf, kept, pick, type Bench, type Puzzle, type Reading, type TableRules } from './bench';

/*
 * Lot TABLES-1: the programming table. Order tiles are laid in a row and a small robot runs them on
 * its board: forward, quarter turns, dash, and « ×2 », « ×3 » that repeat the order before them.
 * The boards, the orders and their run are those of Microcode (content/microcode.ts): here the
 * drawer is counted, and the row is too short without the repeats.
 */
export interface ProgramPuzzle extends Puzzle {
  readonly round: MicroRound;
  /** Places of the row. */
  readonly row: number;
}
export const TILE_WORDS: Readonly<Record<string, string>> = { F: 'Avancer d’une case', L: 'Quart de tour à gauche', R: 'Quart de tour à droite', B: 'Foncer jusqu’à l’obstacle', x2: 'Refaire l’ordre d’avant : 2 fois en tout', x3: 'Refaire l’ordre d’avant : 3 fois en tout' };

/** The orders a row gives, repeats unfolded; empty places are skipped. */
export function unfold(puzzle: ProgramPuzzle, bench: Bench): { ops: Op[]; error: string } {
  const ops: Op[] = [];
  let last: Op | undefined;
  for (let place = 0; place < puzzle.row; place++) {
    const kind = puzzle.tiles[bench.at.indexOf(place)];
    if (!kind) continue;
    if (kind[0] !== 'x') ops.push(last = kind as Op);
    else if (!last) return { ops, error: 'Rien à répéter' };
    else for (let n = 1; n < Number(kind[1]); n++) ops.push(last);
  }
  return { ops, error: '' };
}

function read(puzzle: ProgramPuzzle, bench: Bench): Reading {
  const { ops, error } = unfold(puzzle, bench);
  const ran = error ? undefined : execute(puzzle.round, ops);
  const won = ran?.won === true;
  const rows = [
    { label: 'Arrivée', want: 'sur le but', got: won ? 'sur le but' : error || ran?.error || (ops.length ? 'ailleurs' : '–'), right: won },
    { label: 'Ordres', want: `${puzzle.round.limit} au plus`, got: String(ops.length), right: ops.length <= puzzle.round.limit },
  ];
  return { rows, won };
}

function draw(level: number, seed: number): ProgramPuzzle {
  // Microcode's levels go from −1 (Découverte) to 4 (Maître).
  const { round, witness } = microRound(level - 1, seed);
  const next = random(seed * 16 + level + 1);
  // Runs of the same order fold: two → « ×2 », three → « ×3 ».
  const kinds: string[] = [];
  for (let at = 0; at < witness.length;) {
    let run = 1;
    while (witness[at + run] === witness[at] && run < 3) run++;
    kinds.push(witness[at]!, ...(run > 1 ? [`x${run}`] : []));
    at += run;
  }
  return { round, row: kinds.length, ...drawerOf([...kinds.map((kind, at) => ({ kind, at })), { kind: pick(['F', 'L', 'R'], next) }]) };
}

export const program: TableRules<ProgramPuzzle> = { draw: kept(draw), slots: puzzle => puzzle.row, read };
