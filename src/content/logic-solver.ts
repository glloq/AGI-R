import { GATES, MAX_SOCKETS, applyGate, inputColumn, type Gate, type LogicTable } from './logic-table';

/*
 * Lot CIRCUIT-2 (docs/164): the shortest circuit that gives a result the author wrote, with the
 * components of the drawer. Used by the Lab (is it possible, with how many components?) and by the
 * game only to show a table already solved in a saved game.
 */
export type Step = LogicTable['solution'][number];
export interface Verdict {
  /** The shortest circuit, when there is one; empty when a wire from an input to the output is enough. */
  readonly solution?: readonly Step[];
  /** False when the search stopped before trying everything: nothing found, but nothing proved. */
  readonly sure: boolean;
}
/** Circuits tried at most: a third of a second at worst, reached with four inputs only. */
const BUDGET = 600_000;

/**
 * The shortest circuit with at most `most` components of `drawer`. Circuits are built gate by gate,
 * one more at a time; two steps that do not depend on each other are tried in one order only, and
 * a circuit with more loose ends than the gates left can gather is dropped.
 */
export function solve(inputs: number, drawer: readonly Gate[], target: number, most: number, budget = BUDGET): Verdict {
  const rows = 1 << inputs, full = 2 ** rows - 1;
  const signals = Array.from({ length: inputs }, (_, i) => inputColumn(i, rows));
  if (signals.includes(target)) return { solution: [], sure: true };
  const stock = GATES.map(gate => drawer.filter(kind => kind === gate).length);
  const steps: { gate: Gate; from: number[] }[] = [];
  const reads: number[] = signals.map(() => 1);
  let tried = 0;
  const build = (left: number, before: number): boolean => {
    const count = signals.length;
    const loose: number[] = [];
    for (let at = inputs; at < count; at++) if (!reads[at]) loose.push(at);
    if (loose.length > left + 1) return false;
    for (let kind = 0; kind < GATES.length; kind++) {
      if (!stock[kind]) continue;
      const gate = GATES[kind]!;
      for (let i = 0; i < count; i++) {
        // NON reads one signal; OU EX of a signal with itself makes a 0.
        const last = gate === 'not' ? i + 1 : count;
        // The last gate gives the target: ET needs both its inputs to cover it, OU to stay inside it.
        if (left === 1 && ((gate === 'and' && (signals[i]! & target) !== target) || (gate === 'or' && (signals[i]! | target) !== target))) continue;
        for (let j = gate === 'not' || gate === 'xor' ? i : i + 1; j < last; j++) {
          if (left === 1 && loose.some(at => at !== i && at !== j)) continue;
          const code = kind * 256 + i * 16 + j;
          if (steps.length && i !== count - 1 && j !== count - 1 && code <= before) continue;
          if (++tried > budget) return false;
          const made = applyGate(gate, signals[i]!, signals[j]!, full);
          if (left === 1 ? made !== target : signals.includes(made)) continue;
          steps.push({ gate, from: gate === 'not' ? [i] : [i, j] });
          if (left === 1) return true;
          stock[kind]!--;
          signals.push(made);
          reads.push(0);
          reads[i]!++;
          if (j !== i) reads[j]!++;
          if (build(left - 1, code)) return true;
          reads[i]!--;
          if (j !== i) reads[j]!--;
          reads.pop();
          signals.pop();
          stock[kind]!++;
          steps.pop();
          if (tried > budget) return false;
        }
      }
    }
    return false;
  };
  for (let size = 1; size <= Math.min(most, drawer.length); size++) {
    if (build(size, -1)) return { solution: steps, sure: true };
    if (tried > budget) return { sure: false };
  }
  return { sure: true };
}

/** The last results looked for: the sheet, the check of the level and the picture ask the same one. */
const known = new Map<string, Verdict>();
/** What the search says of a table whose result was written by the author. */
export function verdictOf(table: Pick<LogicTable, 'inputs' | 'drawer' | 'target' | 'sockets'>): Verdict {
  const key = `${table.inputs}:${table.target}:${table.sockets}:${[...table.drawer].sort().join()}`;
  let verdict = known.get(key);
  if (!verdict) {
    if (known.size > 50) known.clear();
    known.set(key, verdict = solve(table.inputs, table.drawer, table.target, table.sockets));
  }
  return verdict;
}
/** The table with its shortest solution; a drawn one has its own already. */
export function withSolution(table: LogicTable): LogicTable | undefined {
  if (table.solution.length) return table;
  const { solution } = verdictOf(table);
  return solution && { ...table, solution };
}
/** The components of the shortest circuit when the drawer may hold any: a drawer that works. */
export function drawerFor(table: LogicTable): Gate[] | undefined {
  const any = GATES.flatMap(gate => Array<Gate>(MAX_SOCKETS).fill(gate));
  return verdictOf({ ...table, drawer: any, sockets: MAX_SOCKETS }).solution?.map(step => step.gate);
}
