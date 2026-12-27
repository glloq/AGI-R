import { random } from '../grid-games';
import type { CycleMachine } from './kinds';
import { MACHINE_CYCLES, type MachineCycle } from './machine-cycles';
import { drawerOf, kept, pick, type Bench, type Puzzle, type Reading, type TableRules } from './bench';

/*
 * Lot TABLES-1: the Grafcet table. A small machine of pneumatic cylinders (A, B, C), each with its
 * two end sensors, and its sequence chart: steps with one action, transitions with one condition.
 * The player lays the actions and the conditions so that the cylinders move as the diagram asked
 * shows, then come back to the waiting step. A transition that never becomes true blocks the cycle.
 */
export interface GrafcetPuzzle extends Puzzle {
  readonly cylinders: number;
  /** Steps after the waiting one. */
  readonly steps: number;
  /** The diagram asked: at each instant, how far each cylinder is out (0 … TRAVEL). */
  readonly want: readonly (readonly number[])[];
  /** The movements asked, in order (« A+ »: A comes out). */
  readonly moves: readonly string[];
  /** The machine this cycle is that of (lot TABLES-2): its movements are named. */
  readonly machine?: MachineCycle;
}
/** Instants a cylinder takes to cross; instants a timed transition waits. */
export const TRAVEL = 2, WAIT = 3;
/** The slot of the condition under a step (0: the waiting step), and of the action of a step (1 …). */
export const transitionSlot = (step: number) => step;
export const actionSlot = (puzzle: Pick<GrafcetPuzzle, 'steps'>, step: number) => puzzle.steps + step;
export const isAction = (kind: string) => kind[1] === '+' || kind[1] === '-';
const isActionSlot = (puzzle: Pick<GrafcetPuzzle, 'steps'>, slot: number) => slot > puzzle.steps;

/** The cycle a bench gives: the diagram, the movements finished, and the step it is stuck at (−1: back to waiting). */
export function run(puzzle: Pick<GrafcetPuzzle, 'cylinders' | 'steps' | 'tiles'>, bench: Bench) {
  const kind = (slot: number) => puzzle.tiles[bench.at.indexOf(slot)];
  const out = Array<number>(puzzle.cylinders).fill(0);
  const line: number[][] = [], moves: string[] = [];
  let step = 0, waited = 0;
  for (let instant = 0; instant < 80; instant++) {
    const action = step > 0 ? kind(actionSlot(puzzle, step)) : undefined;
    if (action) {
      const cylinder = 'ABC'.indexOf(action[0]!), before = out[cylinder]!;
      out[cylinder] = Math.min(TRAVEL, Math.max(0, before + (action[1] === '+' ? 1 : -1)));
      if (out[cylinder] !== before && out[cylinder]! % TRAVEL === 0) moves.push(action);
    }
    line.push([...out]);
    const condition = kind(transitionSlot(step));
    // « dcy » is the start button, pressed while the machine waits; « t » is true after a wait in the step.
    const fires = condition === 'dcy' ? step === 0 : condition === 't' ? waited >= WAIT - 1
      : condition !== undefined && out['abc'.indexOf(condition[0]!)] === (condition[1] === '1' ? TRAVEL : 0);
    if (!fires) waited++;
    else {
      step = (step + 1) % (puzzle.steps + 1);
      waited = 0;
      if (step === 0) return { line, moves, stuck: -1 };
    }
  }
  return { line, moves, stuck: step };
}

function read(puzzle: GrafcetPuzzle, bench: Bench): Reading {
  const { line, moves, stuck } = run(puzzle, bench);
  const same = stuck < 0 && line.length === puzzle.want.length && line.every((out, instant) => out.join() === puzzle.want[instant]!.join());
  const rows = [
    { label: 'Cycle', want: puzzle.moves.join(' '), got: moves.join(' ') || '–', right: moves.join() === puzzle.moves.join() },
    { label: 'Durée', want: `${puzzle.want.length} instants`, got: stuck < 0 ? `${line.length} instants` : 'bloqué', right: stuck < 0 && line.length === puzzle.want.length },
  ];
  return { rows, won: same, ...(stuck >= 0 ? { note: stuck ? `Bloqué à l’étape ${stuck} : sa transition ne devient jamais vraie.` : 'Le cycle ne démarre pas : il manque la condition de départ.' }
    : !same && rows.every(row => row.right) ? { note: 'Même ordre, même durée, mais pas aux mêmes instants : comparez les deux diagrammes.' } : {}) };
}

/** Cylinders, steps, timed pauses, actions and conditions too many. */
const LEVELS = [
  { cylinders: 1, steps: 2, pauses: 0, actions: 0, conditions: 1 }, { cylinders: 2, steps: 4, pauses: 0, actions: 0, conditions: 1 }, { cylinders: 2, steps: 4, pauses: 0, actions: 1, conditions: 1 },
  { cylinders: 2, steps: 5, pauses: 1, actions: 1, conditions: 1 }, { cylinders: 3, steps: 6, pauses: 0, actions: 1, conditions: 2 }, { cylinders: 3, steps: 7, pauses: 1, actions: 2, conditions: 2 },
] as const;

function draw(level: number, seed: number, cycle?: CycleMachine): GrafcetPuzzle {
  const { pauses, actions, conditions } = LEVELS[level]!;
  const machine = cycle && MACHINE_CYCLES[cycle];
  const cylinders = machine ? machine.names.length : LEVELS[level]!.cylinders;
  const steps = machine ? machine.order.length + pauses : LEVELS[level]!.steps;
  const next = random(seed * 16 + level + 1);
  const names = 'ABC'.slice(0, cylinders);
  // Each cylinder comes out then back in; from « Moyen » on, two are out at the same time at least once.
  let order: string[] = [];
  for (let attempt = 0; attempt < 40 && !machine; attempt++) {
    const left = [...names].map(() => 2), out = [...names].map(() => false);
    order = [];
    let both = false;
    while (left.some(Boolean)) {
      const cylinder = pick([...names].flatMap((_, at) => left[at] ? [at] : []), next);
      order.push(names[cylinder]! + (out[cylinder] ? '-' : '+'));
      out[cylinder] = !out[cylinder];
      left[cylinder]!--;
      both ||= out.filter(Boolean).length > 1;
    }
    if (both || level < 2 || cylinders < 2) break;
  }
  // A machine moves in its own order, and waits where it works: all its movements done, before the first one back.
  if (machine) order = [...machine.order.slice(0, cylinders), ...Array<string>(pauses).fill(''), ...machine.order.slice(cylinders)];
  else for (let pause = 0; pause < pauses; pause++) order.splice(1 + Math.floor(next() * (order.length - 1)), 0, '');
  const pieces = [{ kind: 'dcy', at: transitionSlot(0) }, ...order.flatMap((action, at) => [
    ...(action ? [{ kind: action, at: actionSlot({ steps }, at + 1) }] : []),
    { kind: action ? action[0]!.toLowerCase() + (action[1] === '+' ? '1' : '0') : 't', at: transitionSlot(at + 1) },
  ])];
  const drawn = drawerOf([...pieces,
    ...Array.from({ length: actions }, () => ({ kind: pick([...names], next) + pick(['+', '-'], next) })),
    ...Array.from({ length: conditions }, () => ({ kind: next() < 0.3 ? 't' : pick([...names], next).toLowerCase() + pick(['0', '1'], next) }))]);
  const base = { cylinders, steps, ...drawn };
  const { line, moves } = run(base, drawn.solution);
  return { ...base, want: line, moves, ...(machine ? { machine } : {}) };
}

const refusal = (puzzle: GrafcetPuzzle, _bench: Bench, tile: number, slot: number) => isAction(puzzle.tiles[tile]!) === isActionSlot(puzzle, slot) ? undefined
  : 'Une action va dans une étape, une condition sur une transition.';

export const grafcet: TableRules<GrafcetPuzzle> = { draw: kept(draw), slots: puzzle => 2 * puzzle.steps + 1, refusal, read };
