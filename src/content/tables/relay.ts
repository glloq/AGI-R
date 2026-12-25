import { random } from '../grid-games';
import { drawerOf, kept, pick, type Bench, type Puzzle, type Reading, type TableRules } from './bench';

/*
 * Lot TABLES-1: the relay table. A ladder diagram as in a control cabinet: each rung has two
 * contacts side by side, then one in series, then its coil. Contacts of the drawer read the inputs
 * A and B, the relay K, the timer T or the output Q itself. The result is a timing chart: for the
 * inputs given, the output must follow the line asked. The words and the behaviours are those of
 * the level's own logic (docs/10): memory, delay, self-holding.
 */
export type Coil = 'k' | 't' | 'q';
export interface RelayPuzzle extends Puzzle {
  /** The coil of each rung, from the top; the last one is the output. */
  readonly rungs: readonly Coil[];
  /** Instants the timer's coil must stay fed before its contact closes. */
  readonly delay: number;
  readonly a: readonly boolean[];
  readonly b: readonly boolean[];
  /** The output asked, instant by instant. */
  readonly want: readonly boolean[];
}
export const INSTANTS = 16;
/** The slot of a rung's contact: 0 and 1 side by side, 2 in series. */
export const contactSlot = (rung: number, place: number) => rung * 3 + place;

/** The lines of the chart for a bench: the rungs are read from the top at every instant, as an automaton scans its program. */
export function run(puzzle: Pick<RelayPuzzle, 'rungs' | 'delay' | 'a' | 'b' | 'tiles'>, bench: Bench) {
  const now = { a: false, b: false, k: false, t: false, q: false };
  let fed = 0;
  const lines = { k: [] as boolean[], t: [] as boolean[], q: [] as boolean[] };
  const closed = (slot: number) => {
    const kind = puzzle.tiles[bench.at.indexOf(slot)];
    if (!kind) return false;
    if (kind === 'wire') return true;
    return now[kind[0] as keyof typeof now] !== kind.endsWith('not');
  };
  for (let instant = 0; instant < puzzle.a.length; instant++) {
    now.a = puzzle.a[instant]!;
    now.b = puzzle.b[instant]!;
    puzzle.rungs.forEach((coil, rung) => {
      const on = (closed(contactSlot(rung, 0)) || closed(contactSlot(rung, 1))) && closed(contactSlot(rung, 2));
      if (coil === 't') {
        fed = on ? fed + 1 : 0;
        now.t = fed >= puzzle.delay;
      } else now[coil] = on;
    });
    lines.k.push(now.k); lines.t.push(now.t); lines.q.push(now.q);
  }
  return lines;
}

function read(puzzle: RelayPuzzle, bench: Bench): Reading {
  const { q } = run(puzzle, bench);
  const right = q.filter((on, instant) => on === puzzle.want[instant]).length;
  const rows = [{ label: 'Sortie Q', want: `${INSTANTS} instants`, got: `${right} / ${INSTANTS}`, right: right === INSTANTS }];
  return { rows, won: right === INSTANTS, note: `Instants justes : ${right} / ${INSTANTS}` };
}

/** Rungs, contacts of the drawer the draw may use, contacts laid at least. */
const LEVELS = [
  { rungs: ['q'], kinds: ['a', 'b', 'a-not', 'b-not', 'wire'], least: 2 },
  { rungs: ['q'], kinds: ['a', 'b', 'q', 'b-not', 'a-not'], least: 3 },
  { rungs: ['k', 'q'], kinds: ['a', 'b', 'k', 'k-not', 'a-not', 'b-not', 'wire'], least: 5 },
  { rungs: ['t', 'q'], kinds: ['a', 'b', 't', 't-not', 'a-not', 'wire', 'q'], least: 4 },
  { rungs: ['k', 't', 'q'], kinds: ['a', 'b', 'k', 't', 't-not', 'k-not', 'b-not', 'wire'], least: 6 },
  { rungs: ['k', 't', 'q'], kinds: ['a', 'b', 'k', 't', 'q', 't-not', 'k-not', 'a-not', 'b-not', 'wire'], least: 7 },
] as const;
/** A ladder that always works for its level, when no draw is kept: contacts by slot, '' for none. */
const PLAIN = [
  ['a', '', 'b-not'], ['a', 'q', 'b-not'], ['a', 'k', 'b-not', 'k', '', 'a-not'], ['a', '', 'wire', 't', '', 'wire'],
  ['a', 'k', 't-not', 'k', '', 'wire', 'k', '', 'wire'], ['a', 'k', 't-not', 'k', '', 'b-not', 'k', '', 't-not'],
] as const;

/** Short presses of a button over the chart. */
function presses(next: () => number, count: number, most: number) {
  const line = Array<boolean>(INSTANTS).fill(false);
  for (let n = 0; n < count; n++) {
    const start = 1 + Math.floor(next() * (INSTANTS - 4)), length = 1 + Math.floor(next() * most);
    for (let instant = start; instant < Math.min(INSTANTS - 1, start + length); instant++) line[instant] = true;
  }
  return line;
}

/** The fixed chart of the classics: A is pressed twice, B once in between. */
const PLAIN_A = Array.from({ length: INSTANTS }, (_, instant) => instant === 1 || instant === 2 || (instant >= 9 && instant <= 11));
const PLAIN_B = Array.from({ length: INSTANTS }, (_, instant) => instant === 6);

function make(level: number, contacts: readonly string[], a: readonly boolean[], b: readonly boolean[], delay: number, extra: string): RelayPuzzle {
  const drawn = drawerOf([...contacts.flatMap((kind, at) => kind ? [{ kind, at }] : []), { kind: extra }]);
  const base = { rungs: LEVELS[level]!.rungs, delay, a, b, ...drawn };
  return { ...base, want: run(base, drawn.solution).q };
}
/** The classic of a level (self-holding, delay, timed light…): what is played when no draw is kept. */
export const plainRelay = (level: number, delay = 3) => make(level, PLAIN[level]!, PLAIN_A, PLAIN_B, delay, 'wire');

function draw(level: number, seed: number): RelayPuzzle {
  const { rungs, kinds, least } = LEVELS[level]!;
  const next = random(seed * 16 + level + 1);
  const delay = 2 + Math.floor(next() * 2);
  for (let attempt = 0; attempt < 1500; attempt++) {
    const a = presses(next, 2, 3), b = presses(next, 1 + Math.floor(next() * 2), 2);
    const contacts = Array.from({ length: rungs.length * 3 }, (_, slot) => slot % 3 === 2 || next() < 0.62 ? pick(kinds, next) : '');
    if (contacts.filter(Boolean).length < least) continue;
    const puzzle = make(level, contacts, a, b, delay, pick(kinds, next));
    const { want, solution } = puzzle;
    // The output goes on and off again, and from « Facile » on it remembers: same inputs, another output.
    if (want.filter((on, instant) => instant > 0 && on !== want[instant - 1]).length < 2) continue;
    if (level > 0 && !want.some((on, i) => want.some((other, j) => on !== other && a[i] === a[j] && b[i] === b[j]))) continue;
    // Every contact serves: without it, the chart changes.
    if (solution.at.every((slot, tile) => slot < 0 || !read(puzzle, { ...solution, at: solution.at.map((at, other) => other === tile ? -1 : at) }).won)) return puzzle;
  }
  return plainRelay(level, delay);
}

export const relay: TableRules<RelayPuzzle> = { draw: kept(draw), slots: puzzle => puzzle.rungs.length * 3, read };
