import { random } from '../grid-games';
import { drawerOf, kept, pick, type Bench, type Puzzle, type Reading, type TableRules } from './bench';

/*
 * Lot TABLES-1: the electric table. A battery, a printed circuit with empty places in series and in
 * parallel, and a drawer of lamps, switches and wires. For every state of the switches, each lamp
 * must shine as asked: off, dim (it shares the current) or bright. A wire across the battery blows
 * the fuse. Lamps all have the same resistance, wires and closed switches none.
 */
/** A place of the circuit (its slot), or parts in series (`s`) or in parallel (`p`). */
export type Net = number | { readonly s: readonly Net[] } | { readonly p: readonly Net[] };
export interface ElectricPuzzle extends Puzzle {
  readonly net: Net;
  readonly places: number;
  /** Switches A, B, C. */
  readonly inputs: number;
  /** For each state of the switches (A is bit 0), the light of each lamp of the drawer, in order: 0 off, 1 dim, 2 bright. */
  readonly want: readonly (readonly number[])[];
}
export const SWITCH_NAMES = 'ABC';
export const LIGHT_SIGNS = ['○', '◐', '●'] as const;
/** The lamps of a drawer: their tiles, in order. */
export const lampsOf = (puzzle: Pick<ElectricPuzzle, 'tiles'>) => puzzle.tiles.flatMap((kind, tile) => kind.startsWith('lamp') ? [tile] : []);

/** The current through every place for a state of the switches (the battery gives 1 through one lamp); `short`: nothing limits it. */
export function currents(puzzle: Pick<ElectricPuzzle, 'net' | 'places' | 'tiles'>, bench: Bench, state: number) {
  const ohms = (slot: number) => {
    const kind = puzzle.tiles[bench.at.indexOf(slot)];
    if (!kind) return Infinity;
    if (kind === 'wire') return 0;
    if (kind.startsWith('lamp')) return 1;
    // « switch-a » closes when A is on, « switch-a-not » when it is off.
    const on = (state >> SWITCH_NAMES.toLowerCase().indexOf(kind[7]!) & 1) === 1;
    return on !== kind.endsWith('not') ? 0 : Infinity;
  };
  const resistance = (net: Net): number => typeof net === 'number' ? ohms(net)
    : 's' in net ? net.s.reduce<number>((sum, part) => sum + resistance(part), 0)
      : net.p.some(part => resistance(part) === 0) ? 0 : 1 / net.p.reduce<number>((sum, part) => sum + 1 / resistance(part), 0);
  const flow = Array<number>(puzzle.places).fill(0);
  const send = (net: Net, current: number): void => {
    if (typeof net === 'number') flow[net] = current;
    else if ('s' in net) for (const part of net.s) send(part, current);
    else {
      const free = net.p.filter(part => resistance(part) === 0);
      // A path without resistance takes everything: the lamps beside it go out.
      const volts = current ? current * resistance(net) : 0;
      for (const part of net.p) send(part, free.length ? (free.includes(part) ? current / free.length : 0) : volts / resistance(part));
    }
  };
  const total = resistance(puzzle.net);
  if (total > 0 && total < Infinity) send(puzzle.net, 1 / total);
  return { flow, short: total === 0 };
}
/** How a lamp shines for a current: off, dim, bright. */
export const lightOf = (current: number) => current >= 0.75 ? 2 : current > 0.01 ? 1 : 0;

/** For each state of the switches: the light of each lamp, or nothing when the fuse blows. */
export function lit(puzzle: Pick<ElectricPuzzle, 'net' | 'places' | 'tiles' | 'inputs'>, bench: Bench) {
  const lamps = lampsOf(puzzle);
  return Array.from({ length: 1 << puzzle.inputs }, (_, state) => {
    const { flow, short } = currents(puzzle, bench, state);
    return short ? undefined : lamps.map(tile => bench.at[tile]! < 0 ? 0 : lightOf(flow[bench.at[tile]!]!));
  });
}

function read(puzzle: ElectricPuzzle, bench: Bench): Reading {
  const now = lit(puzzle, bench);
  const signs = (lights: readonly number[]) => lights.map(light => LIGHT_SIGNS[light]).join(' ');
  const rows = now.map((lights, state) => ({
    label: Array.from({ length: puzzle.inputs }, (_, input) => `${SWITCH_NAMES[input]}${state >> input & 1}`).join(' '),
    want: signs(puzzle.want[state]!), got: lights ? signs(lights) : 'court-circuit', right: lights?.join() === puzzle.want[state]!.join(),
  }));
  return { rows, won: rows.every(row => row.right), ...(now.includes(undefined) ? { note: 'Court-circuit : rien ne limite le courant, le fusible saute.' } : {}) };
}

const s = (...parts: Net[]): Net => ({ s: parts }), p = (...parts: Net[]): Net => ({ p: parts });
/** The printed circuit of each level, its switches and its lamps. */
const LEVELS = [
  { net: s(0, 1), places: 2, inputs: 1, lamps: 1 },
  { net: s(0, 1, 2), places: 3, inputs: 1, lamps: 2 },
  { net: s(0, p(1, 2), 3), places: 4, inputs: 2, lamps: 1 },
  { net: p(s(0, 1), s(2, 3)), places: 4, inputs: 2, lamps: 2 },
  { net: s(0, p(s(1, 2), 3), 4), places: 5, inputs: 2, lamps: 2 },
  { net: s(p(s(0, 1), s(2, 3)), p(4, 5)), places: 6, inputs: 3, lamps: 2 },
] as const;

function draw(level: number, seed: number): ElectricPuzzle {
  const { net, places, inputs, lamps } = LEVELS[level]!;
  const next = random(seed * 16 + level + 1);
  const switches = Array.from({ length: inputs }, (_, input) => `switch-${'abc'[input]}`);
  for (let attempt = 0; attempt < 2000; attempt++) {
    // Lamps and one switch of each letter first, then wires and other switches (opening ones from « Moyen » on).
    const kinds = [...Array.from({ length: lamps }, (_, lamp) => `lamp-${lamp + 1}`), ...switches];
    while (kinds.length < places) kinds.push(next() < 0.4 ? 'wire' : pick(switches, next) + (level >= 2 && next() < 0.5 ? '-not' : ''));
    const order = kinds.map(kind => ({ kind, key: next() })).sort((a, b) => a.key - b.key);
    const extra = next() < 0.5 ? 'wire' : pick(switches, next) + (level >= 1 ? '-not' : '');
    const drawn = drawerOf([...order.map(({ kind }, at) => ({ kind, at })), { kind: extra }]);
    const base = { net, places, inputs, ...drawn };
    const want = lit(base, drawn.solution);
    if (want.includes(undefined)) continue;
    const puzzle: ElectricPuzzle = { ...base, want: want as number[][] };
    // Every lamp shines somewhere, every switch changes something, and every piece serves.
    const shines = puzzle.want[0]!.every((_, lamp) => puzzle.want.some(lights => lights[lamp]! > 0));
    const acts = switches.every((_, input) => puzzle.want.some((lights, state) => lights.join() !== puzzle.want[state ^ 1 << input]!.join()));
    const { solution } = drawn;
    const serves = solution.at.every((slot, tile) => slot < 0 || !read(puzzle, { ...solution, at: solution.at.map((at, other) => other === tile ? -1 : at) }).won);
    if ((shines && acts && serves) || attempt > 300) return puzzle;
  }
  // The table nothing else could be drawn for: a lamp and its switch.
  const drawn = drawerOf([{ kind: 'lamp-1', at: 0 }, { kind: 'switch-a', at: 1 }, { kind: 'wire' }]);
  return { net: s(0, 1), places: 2, inputs: 1, want: [[0], [2]], ...drawn };
}

export const electric: TableRules<ElectricPuzzle> = { draw: kept(draw), slots: puzzle => puzzle.places, read };
