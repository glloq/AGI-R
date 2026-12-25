import { random } from '../grid-games';
import { INPUT_NAMES, rowsOf } from '../logic-table';
import { drawerOf, kept, pick, type Bench, type Puzzle, type Reading, type TableRules } from './bench';

/*
 * Lot TABLES-1: the neural table. Threshold neurons: each adds its inputs times the weights laid on
 * its links, and fires when the sum reaches its threshold. With the weights and thresholds of the
 * drawer, the output must give the column « voulu » for every state of the inputs: the components
 * table (docs/164) told from the AI's side. The level's own OR « at least N » is such a neuron.
 */
export interface NeuralPuzzle extends Puzzle {
  readonly inputs: number;
  /** Neurons between the inputs and the output one: none, or two. */
  readonly hidden: 0 | 2;
  /** The result asked: bit r = the output when the inputs are the bits of r. */
  readonly target: number;
}
/** The neurons of a table, the output one last: the slots of their weights (one per thing they read) and of their threshold. */
export function neurons(puzzle: Pick<NeuralPuzzle, 'inputs' | 'hidden'>): { readonly weights: readonly number[]; readonly threshold: number }[] {
  const n = puzzle.inputs, span = (from: number, count: number) => Array.from({ length: count }, (_, at) => from + at);
  return puzzle.hidden ? [{ weights: span(0, n), threshold: 2 * n }, { weights: span(n, n), threshold: 2 * n + 1 }, { weights: [2 * n + 2, 2 * n + 3], threshold: 2 * n + 4 }]
    : [{ weights: span(0, n), threshold: n }];
}
export const slotCount = (puzzle: Pick<NeuralPuzzle, 'inputs' | 'hidden'>) => puzzle.hidden ? 2 * puzzle.inputs + 5 : puzzle.inputs + 1;
/** The number a tile carries: « w-1 » → −1, « s2 » → 2. */
export const numberOf = (kind: string) => Number(kind.slice(1));

/** What each neuron gives for a state of the inputs: 0, 1, or nothing while it has no threshold. */
export function fired(puzzle: Pick<NeuralPuzzle, 'inputs' | 'hidden' | 'tiles'>, bench: Bench, row: number): (0 | 1 | undefined)[] {
  const laid = (slot: number) => { const kind = puzzle.tiles[bench.at.indexOf(slot)]; return kind === undefined ? undefined : numberOf(kind); };
  const all = neurons(puzzle), bits = Array.from({ length: puzzle.inputs }, (_, input) => row >> input & 1);
  const fire = ({ weights, threshold }: typeof all[number], reads: readonly (number | undefined)[]): 0 | 1 | undefined => {
    const level = laid(threshold);
    if (level === undefined || reads.includes(undefined)) return undefined;
    return weights.reduce((sum, slot, at) => sum + (laid(slot) ?? 0) * reads[at]!, 0) >= level ? 1 : 0;
  };
  if (!puzzle.hidden) return [fire(all[0]!, bits)];
  const first = [fire(all[0]!, bits), fire(all[1]!, bits)];
  return [...first, fire(all[2]!, first)];
}

function read(puzzle: NeuralPuzzle, bench: Bench): Reading {
  const rows = rowsOf(puzzle).map(row => {
    const got = fired(puzzle, bench, row).at(-1), want = puzzle.target >> row & 1;
    return { label: Array.from({ length: puzzle.inputs }, (_, input) => `${INPUT_NAMES[input]}${row >> input & 1}`).join(' '), want: String(want), got: got === undefined ? '–' : String(got), right: got === want };
  });
  return { rows, won: rows.every(row => row.right) };
}

const refusal = (puzzle: NeuralPuzzle, _bench: Bench, tile: number, slot: number) =>
  (puzzle.tiles[tile]![0] === 's') === neurons(puzzle).some(neuron => neuron.threshold === slot) ? undefined : 'Un seuil va dans un neurone, un poids sur une liaison.';

/** Whether one neuron alone gives a result (weights −2 … 2, any threshold). */
export function oneNeuron(inputs: number, target: number): boolean {
  const rows = 1 << inputs;
  for (let code = 0; code < 5 ** inputs; code++) {
    const weights = Array.from({ length: inputs }, (_, input) => Math.floor(code / 5 ** input) % 5 - 2);
    for (let threshold = -4; threshold <= 6; threshold++) {
      let bits = 0;
      for (let row = 0; row < rows; row++) if (weights.reduce((sum, weight, input) => sum + weight * (row >> input & 1), 0) >= threshold) bits |= 1 << row;
      if (bits === target) return true;
    }
  }
  return false;
}

/** Inputs, hidden neurons, weights and thresholds of the draw, whether one neuron must not be enough. */
const LEVELS = [
  { inputs: 2, hidden: 0, weights: [1], thresholds: [1, 2], deep: false }, { inputs: 2, hidden: 0, weights: [1, -1], thresholds: [0, 1], deep: false },
  { inputs: 3, hidden: 0, weights: [1, -1, 2], thresholds: [1, 2, 3], deep: false }, { inputs: 2, hidden: 2, weights: [1, -1], thresholds: [1, 2], deep: true },
  { inputs: 3, hidden: 2, weights: [1, -1, 2], thresholds: [1, 2, 3], deep: false }, { inputs: 3, hidden: 2, weights: [1, -1, 2, -2], thresholds: [0, 1, 2, 3], deep: true },
] as const;
const weightKind = (weight: number) => `w${weight > 0 ? '+' : ''}${weight}`;

function draw(level: number, seed: number): NeuralPuzzle {
  const { inputs, hidden, weights, thresholds, deep } = LEVELS[level]!;
  const next = random(seed * 16 + level + 1);
  const shape = { inputs, hidden }, all = neurons(shape), rows = 1 << inputs;
  for (let attempt = 0; attempt < 600; attempt++) {
    const pieces = all.flatMap(neuron => [
      // With hidden neurons, a link may stay bare.
      ...neuron.weights.flatMap(slot => hidden && next() < 0.2 ? [] : [{ kind: weightKind(pick(weights, next)), at: slot }]),
      { kind: `s${pick(thresholds, next)}`, at: neuron.threshold },
    ]);
    const drawn = drawerOf([...pieces, { kind: weightKind(pick(weights, next) * (next() < 0.5 ? -1 : 1)) }, ...(level >= 2 ? [{ kind: `s${pick(thresholds, next)}` }] : [])]);
    const base = { ...shape, ...drawn };
    let target = 0;
    for (let row = 0; row < rows; row++) if (fired(base, drawn.solution, row).at(-1)) target |= 1 << row;
    // The output changes with every input, and from « Facile » on never looks like a single one of them.
    const feels = Array.from({ length: inputs }, (_, input) => input).every(input => Array.from({ length: rows }, (_, row) => row).some(row => (target >> row & 1) !== (target >> (row ^ 1 << input) & 1)));
    if (!feels || (deep && oneNeuron(inputs, target))) continue;
    const puzzle: NeuralPuzzle = { ...base, target };
    const { solution } = drawn;
    if (solution.at.every((slot, tile) => slot < 0 || !read(puzzle, { ...solution, at: solution.at.map((at, other) => other === tile ? -1 : at) }).won)) return puzzle;
  }
  // The classics, when no draw is kept: AND for one neuron, the exclusive OR for three.
  const n = inputs;
  const classic = hidden ? [{ kind: 'w+1', at: 0 }, { kind: 'w+1', at: 1 }, { kind: 'w+1', at: n }, { kind: 'w+1', at: n + 1 }, { kind: 's1', at: 2 * n }, { kind: 's2', at: 2 * n + 1 },
    { kind: 'w+1', at: 2 * n + 2 }, { kind: 'w-1', at: 2 * n + 3 }, { kind: 's1', at: 2 * n + 4 }]
    : [{ kind: 'w+1', at: 0 }, { kind: 'w+1', at: 1 }, { kind: 's2', at: n }];
  const drawn = drawerOf([...classic, { kind: 'w-1' }]);
  let target = 0;
  for (let row = 0; row < rows; row++) if (fired({ ...shape, ...drawn }, drawn.solution, row).at(-1)) target |= 1 << row;
  return { ...shape, ...drawn, target };
}

export const neural: TableRules<NeuralPuzzle> = { draw: kept(draw), slots: slotCount, refusal, read };
