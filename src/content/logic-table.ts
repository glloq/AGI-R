import { random } from './grid-games';

/*
 * Lot LOGIQUE-1 (docs/164, ADR 0236; greg 2026-12-23): the components table. A drawer of logic
 * gates, sockets on a board, wires from an output to an input: the player builds the circuit whose
 * output gives the result asked for every state of the inputs. Pure rules: the game window, the Lab
 * sheet and the tests share them. The gates are those of the level's own logic (Orchestrer).
 */

export const GATES = ['and', 'or', 'xor', 'not'] as const;
export type Gate = typeof GATES[number];

/** What each gate is called on the table, and what it does, in words. */
export const GATE_WORDS: Readonly<Record<Gate, { readonly name: string; readonly rule: string }>> = {
  and: { name: 'ET', rule: 'donne 1 si ses deux entrées sont à 1' },
  or: { name: 'OU', rule: 'donne 1 si au moins une entrée est à 1' },
  xor: { name: 'OU EX', rule: 'donne 1 si une seule entrée est à 1' },
  not: { name: 'NON', rule: 'inverse son entrée' },
};
export const INPUT_NAMES = 'ABCD';

export interface LogicTable {
  /** Inputs A, B… (at most 4). */
  readonly inputs: number;
  /** Places for a component on the board. */
  readonly sockets: number;
  /** The components of the drawer, in order: those of the solution and a few more. */
  readonly drawer: readonly Gate[];
  /** The result asked: bit r = the output when the inputs are the bits of r. */
  readonly target: number;
  /** A circuit that gives it: each gate, and the sources of its inputs (inputs first, then gates). */
  readonly solution: readonly { readonly gate: Gate; readonly from: readonly number[] }[];
}

/** Levels 0 (Découverte) to 5 (Maître): inputs, gates of the solution, sockets, components too many. */
const LEVELS = [
  { inputs: 2, gates: 1, sockets: 1, extra: 1 },
  { inputs: 2, gates: 2, sockets: 2, extra: 1 },
  { inputs: 3, gates: 2, sockets: 3, extra: 1 },
  { inputs: 3, gates: 3, sockets: 4, extra: 1 },
  { inputs: 3, gates: 4, sockets: 6, extra: 1 },
  { inputs: 4, gates: 5, sockets: 6, extra: 1 },
] as const;
export const TABLE_LEVELS = LEVELS.length;

/** The outputs of an input over every row, one bit per row. */
export const inputColumn = (input: number, rows: number) => {
  let bits = 0;
  for (let row = 0; row < rows; row++) if (row >> input & 1) bits |= 1 << row;
  return bits;
};
export const applyGate = (gate: Gate, a: number, b: number, full: number) =>
  gate === 'and' ? a & b : gate === 'or' ? a | b : gate === 'xor' ? a ^ b : ~a & full;

/** Whether `target` can be made from `signals` with at most `most` components of the stock. */
export function reaches(signals: readonly number[], stock: Readonly<Record<Gate, number>>, target: number, most: number, full: number): boolean {
  if (signals.includes(target)) return true;
  if (most <= 0) return false;
  for (const gate of GATES) {
    if (!stock[gate]) continue;
    const left = { ...stock, [gate]: stock[gate] - 1 };
    for (let i = 0; i < signals.length; i++) {
      for (let j = gate === 'not' ? i : i + 1; j < (gate === 'not' ? i + 1 : signals.length); j++) {
        const made = applyGate(gate, signals[i]!, signals[j]!, full);
        if (made === target) return true;
        if (most === 1 || made === 0 || made === full || signals.includes(made)) continue;
        if (reaches([...signals, made], left, target, most - 1, full)) return true;
      }
    }
  }
  return false;
}
const count = (gates: readonly Gate[]) => {
  const stock: Record<Gate, number> = { and: 0, or: 0, xor: 0, not: 0 };
  for (const gate of gates) stock[gate]++;
  return stock;
};

/** The last draws: the game, the sheet and the 3D table ask for the same ones. */
const drawn = new Map<string, LogicTable>();
/** The table of a level and a draw: always solvable, never with fewer components than announced. */
export function logicTable(level: number, seed: number): LogicTable {
  const key = `${level}:${seed}`;
  let table = drawn.get(key);
  if (!table) {
    if (drawn.size > 50) drawn.clear();
    drawn.set(key, table = draw(level, seed));
  }
  return table;
}
function draw(level: number, seed: number): LogicTable {
  const { inputs, gates, sockets, extra } = LEVELS[Math.min(TABLE_LEVELS - 1, Math.max(0, Math.round(level)))]!;
  const next = random(seed * 8 + level + 1);
  const pick = (n: number) => Math.floor(next() * n);
  const rows = 1 << inputs, full = 2 ** rows - 1;
  for (;;) {
    const signals = Array.from({ length: inputs }, (_, i) => inputColumn(i, rows));
    const unused = new Set(signals.keys());
    const solution: { gate: Gate; from: number[] }[] = [];
    while (solution.length < gates) {
      // Two inverters at most: the rest of the circuit decides.
      const inverters = solution.filter(step => step.gate === 'not').length;
      const gate = GATES[pick(inverters < 2 && gates > 1 ? 4 : 3)]!;
      // What nothing reads yet goes first: every part of the circuit serves.
      const draw = () => unused.size && next() < 0.75 ? [...unused][pick(unused.size)]! : pick(signals.length);
      const a = draw();
      let b = a;
      if (gate !== 'not') while (b === a) b = draw();
      const made = applyGate(gate, signals[a]!, signals[b]!, full);
      if (made === 0 || made === full || signals.includes(made)) break;
      unused.delete(a);
      unused.delete(b);
      unused.add(signals.length);
      signals.push(made);
      solution.push({ gate, from: gate === 'not' ? [a] : [Math.min(a, b), Math.max(a, b)] });
    }
    // Kept when only the last gate is left to read, and no shorter circuit does it.
    if (solution.length < gates || unused.size !== 1) continue;
    const drawer = solution.map(step => step.gate);
    for (let i = 0; i < extra; i++) {
      const missing = GATES.filter(gate => !drawer.includes(gate) && (gate !== 'not' || inputs > 2));
      drawer.push(missing.length ? missing[pick(missing.length)]! : GATES[pick(3)]!);
    }
    const target = signals.at(-1)!;
    if (reaches(signals.slice(0, inputs), count(drawer), target, gates - 1, full)) continue;
    drawer.sort((a, b) => GATES.indexOf(a) - GATES.indexOf(b));
    return { inputs, sockets, drawer, target, solution };
  }
}

/** CIRCUIT-2: the most components a drawer holds, and the most sockets a board has. */
export const MAX_DRAWER = 7;
export const MAX_SOCKETS = 6;
/** What the author wrote instead of a draw: the column « voulu », top to bottom, and the drawer. */
export interface OwnCircuit {
  readonly result: string;
  readonly drawer: readonly Gate[];
}
export interface TableSettings {
  readonly level: number;
  readonly seed: number;
  readonly own?: OwnCircuit | undefined;
}
/** The column « voulu » of a table, as it is read and saved. */
export const resultOf = (table: LogicTable) => rowsOf(table).map(row => wanted(table, row)).join('');
/** The table of a level: the author's, or the draw. The author's has no solution here (logic-solver.ts looks for it). */
export function tableOf(settings: TableSettings): LogicTable {
  const { own } = settings;
  if (!own) return logicTable(settings.level, settings.seed);
  const inputs = Math.log2(own.result.length);
  const target = rowsOf({ inputs }).reduce((bits, row, at) => own.result[at] === '1' ? bits | 1 << row : bits, 0);
  return { inputs, sockets: Math.min(MAX_SOCKETS, own.drawer.length), drawer: own.drawer, target, solution: [] };
}
/** The same result with one input more (it changes nothing yet) or fewer (the rows where the last one is at 0). */
export function resized(result: string, inputs: number): string {
  let next = result;
  while (next.length < 1 << inputs) next = [...next].map(value => value + value).join('');
  while (next.length > 1 << inputs) next = [...next].filter((_, at) => at % 2 === 0).join('');
  return next;
}

/*
 * The board being wired. A source is an input (0 … inputs − 1) or the output of a socket
 * (inputs + socket); a pin is an input of a socket (2 × socket, + 1 for the second) or, last, the
 * output lamp. `wires[pin]` is the source it reads, −1 for none.
 */
export interface Wiring {
  /** The component (its place in the drawer) of each socket, −1 for none. */
  readonly chips: readonly number[];
  readonly wires: readonly number[];
}
export const lampPin = (table: LogicTable) => table.sockets * 2;
export const emptyWiring = (table: LogicTable): Wiring => ({ chips: Array(table.sockets).fill(-1), wires: Array(table.sockets * 2 + 1).fill(-1) });
export const gateAt = (table: LogicTable, wiring: Wiring, socket: number): Gate | undefined => table.drawer[wiring.chips[socket]!];
/** Whether a pin exists now: the lamp always; those of the component of its socket (NON has one). */
export function hasPin(table: LogicTable, wiring: Wiring, pin: number) {
  if (pin === lampPin(table)) return true;
  const gate = gateAt(table, wiring, pin >> 1);
  return gate !== undefined && (gate !== 'not' || pin % 2 === 0);
}
export const hasSource = (table: LogicTable, wiring: Wiring, source: number) => source < table.inputs || gateAt(table, wiring, source - table.inputs) !== undefined;

/** Wires of pins or sources that are gone fall off. */
const tidy = (table: LogicTable, wiring: Wiring): Wiring => ({
  chips: wiring.chips,
  wires: wiring.wires.map((source, pin) => source >= 0 && hasPin(table, wiring, pin) && hasSource(table, wiring, source) ? source : -1),
});

/** Puts a component on a socket. From another socket, the two swap places and keep their wires; one put on another replaces it and takes its wires. */
export function place(table: LogicTable, wiring: Wiring, chip: number, socket: number): Wiring {
  const from = wiring.chips.indexOf(chip);
  if (from === socket) return wiring;
  const chips = [...wiring.chips];
  if (from < 0) {
    chips[socket] = chip;
    return tidy(table, { chips, wires: wiring.wires });
  }
  chips[from] = chips[socket]!;
  chips[socket] = chip;
  const moved = (at: number) => at === from ? socket : at === socket ? from : at;
  const wires = wiring.wires.map((_, pin) => {
    const source = wiring.wires[pin === lampPin(table) ? pin : moved(pin >> 1) * 2 + pin % 2]!;
    return source < table.inputs ? source : table.inputs + moved(source - table.inputs);
  });
  return tidy(table, { chips, wires });
}

/** Puts the component of a socket back in the drawer. */
export const remove = (table: LogicTable, wiring: Wiring, socket: number): Wiring => tidy(table, { chips: wiring.chips.map((chip, at) => at === socket ? -1 : chip), wires: wiring.wires });

/** Whether the output of `socket` reads `source`, directly or not. */
function depends(table: LogicTable, wiring: Wiring, socket: number, source: number): boolean {
  return [0, 1].some(k => {
    const read = wiring.wires[socket * 2 + k]!;
    return read >= 0 && (read === source || (read >= table.inputs && depends(table, wiring, read - table.inputs, source)));
  });
}
/** Why a wire cannot go there, in words; nothing when it can. */
export function refusal(table: LogicTable, wiring: Wiring, source: number, pin: number): string | undefined {
  if (!hasSource(table, wiring, source) || !hasPin(table, wiring, pin)) return 'Il faut d’abord un composant à cet endroit.';
  if (pin === lampPin(table) || source < table.inputs) return undefined;
  const at = source - table.inputs;
  return at === pin >> 1 || depends(table, wiring, at, table.inputs + (pin >> 1)) ? 'Pas de boucle : un composant ne peut pas se lire lui-même.' : undefined;
}
/** The wire from `source` to `pin` (−1: none any more); a pin reads one source, a source may feed several pins. */
export function connect(table: LogicTable, wiring: Wiring, source: number, pin: number): Wiring {
  if (source >= 0 && refusal(table, wiring, source, pin)) return wiring;
  return { chips: wiring.chips, wires: wiring.wires.map((read, at) => at === pin ? source : read) };
}

/** What a source gives for a row of the inputs: 0, 1, or nothing while a pin it needs is free. */
export function valueOf(table: LogicTable, wiring: Wiring, source: number, row: number): 0 | 1 | undefined {
  if (source < 0) return undefined;
  if (source < table.inputs) return row >> source & 1 ? 1 : 0;
  const socket = source - table.inputs, gate = gateAt(table, wiring, socket);
  if (!gate) return undefined;
  const a = valueOf(table, wiring, wiring.wires[socket * 2]!, row);
  const b = gate === 'not' ? 0 : valueOf(table, wiring, wiring.wires[socket * 2 + 1]!, row);
  return a === undefined || b === undefined ? undefined : applyGate(gate, a, b, 1) as 0 | 1;
}
export const wanted = (table: LogicTable, row: number) => (table.target >> row & 1) as 0 | 1;
/** Rows in the order they are read: A is the first digit, 00, 01, 10, 11. */
export const rowsOf = (table: Pick<LogicTable, 'inputs'>) => Array.from({ length: 1 << table.inputs }, (_, n) => {
  let row = 0;
  for (let i = 0; i < table.inputs; i++) if (n >> (table.inputs - 1 - i) & 1) row |= 1 << i;
  return row;
});
/** Rows where the lamp gives what is asked. */
export const rightRows = (table: LogicTable, wiring: Wiring) => rowsOf(table).filter(row => valueOf(table, wiring, wiring.wires[lampPin(table)]!, row) === wanted(table, row)).length;
export const solved = (table: LogicTable, wiring: Wiring) => rightRows(table, wiring) === 1 << table.inputs;

/** The solution laid on the board, gate by gate. */
export function solutionWiring(table: LogicTable): Wiring {
  let wiring = emptyWiring(table);
  table.solution.forEach(({ gate, from }, socket) => {
    wiring = place(table, wiring, table.drawer.findIndex((kind, chip) => kind === gate && !wiring.chips.includes(chip)), socket);
    from.forEach((source, k) => { wiring = connect(table, wiring, source, socket * 2 + k); });
  });
  // No component at all: the input that gives the result goes straight to the lamp.
  const last = table.solution.length ? table.inputs + table.solution.length - 1 : Array.from({ length: table.inputs }, (_, i) => inputColumn(i, 1 << table.inputs)).indexOf(table.target);
  return connect(table, wiring, last, lampPin(table));
}
/** The solution in words, for the author: « 1 : A ET B ». */
export function solutionWords(table: LogicTable): string[] {
  const name = (source: number) => source < table.inputs ? INPUT_NAMES[source]! : `(${source - table.inputs + 1})`;
  return table.solution.map(({ gate, from }, at) => `${at + 1} : ${gate === 'not' ? `NON ${name(from[0]!)}` : `${name(from[0]!)} ${GATE_WORDS[gate].name} ${name(from[1]!)}`}`);
}
