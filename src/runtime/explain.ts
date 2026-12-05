import { gatePorts, isOptionalInput, ports, type Mechanism, type Room } from '../content/room';
import { comparesWith } from '../content/signal-migration';
import type { Signal } from './signals';
import type { PathEnd } from './optics/trace';

/**
 * « Why is this door shut? » (docs/engine/08 § 5.2 C, ADR 0050): the signal graph read backwards
 * from one entity, down to the sources, with what each node gives, what the node above needs
 * from it and which ones stand in the way. Pure and out of the tick: it reads the room and the
 * values the world already computed, never changes them, and is not a second evaluator (the
 * values are the world's own). It returns typed data; sentences belong to the apps.
 */
export interface ExplainInput {
  readonly port: string;
  /** Undefined: nothing is linked to this input (it reads as absent). */
  readonly node?: ExplainNode;
  /** Nothing is linked here, and the node needs this input to change. */
  readonly missing?: true;
}

export interface ExplainNode {
  readonly id: string;
  readonly type: Mechanism['type'];
  readonly value: Signal | undefined;
  /**
   * What the node above needs here: a yes/no, or `change` (any other number). Undefined when
   * the node above is satisfied or does not care.
   */
  readonly wanted?: boolean | 'change';
  /** The node does not give what is wanted. */
  readonly blocking: boolean;
  /** A blocking node that nothing upstream explains: where the player or the author must act. */
  readonly cause: boolean;
  /** How many blocking inputs must change for this node to change: all of them, any one, or that many (« at least N »). */
  readonly need?: 'all' | 'any' | number;
  readonly inputs: readonly ExplainInput[];
  /** Already shown higher on this branch (a loop through a memory): not descended again. */
  readonly repeated?: boolean;
  /** How the laser paths that reached this receiver ended; when it is dark and none did, how every path ended. */
  readonly ends?: readonly { readonly source: string; readonly end: PathEnd }[];
}

/**
 * Why a detector that reads the scene gives what it gives (docs/engine/08 § 5.2 D and F): the
 * tests the world already runs, with what they found. Read by the Lab, never by the tick.
 */
export type DetectorReason =
  /**
   * A photo reader: `read` once the right photo landed on it; else the first thing that fails,
   * from the robot to the reader: no projector, no photo, a photo without a clue or of another
   * clue, the projector off, then `aimed-elsewhere` with what the centre of the photo meets.
   * `source`: the fixed projector the reason is about (absent: the robot). Of several sources,
   * the one nearest to being read.
   */
  | { readonly type: 'photo-reader'; readonly reason: 'read' | 'no-projector' | 'projector-off' | 'no-photo' | 'no-code' | 'wrong-code' | 'aimed-elsewhere'; readonly hit?: string; readonly source?: string }
  /** A photo matrix: the cells that differ from the pattern (`want`: lit expected), of `cells` that count. */
  | { readonly type: 'photo-matrix'; readonly projecting: boolean; readonly cells: number; readonly wrong: readonly { readonly row: number; readonly column: number; readonly want: boolean }[] }
  /** A weight plate: what rests on it (stacks included) against what it waits for. */
  | { readonly type: 'weight-plate'; readonly weight: number; readonly threshold: number; readonly blocks: readonly string[] }
  /** A sequence: how many of its steps are recognised, and whether its reset holds it. */
  | { readonly type: 'sequence'; readonly progress: number; readonly steps: readonly string[]; readonly reset: boolean };

type Wanted = boolean | 'change' | undefined;

/** What each input must give for a node that must become `wanted`, and how many must change. */
function needs(mechanism: Mechanism, wanted: boolean | 'change', value: (port: string) => Signal | undefined, wired: (port: string) => boolean): { need?: 'all' | 'any' | number; wanted: Record<string, Wanted> } {
  const yes = wanted === 'change' ? undefined : wanted;
  switch (mechanism.type) {
    case 'not':
      return { wanted: { in: yes === undefined ? 'change' : !yes } };
    case 'and':
    case 'or': {
      // One rule for both: on once `threshold` of the inputs that count are on (all of them for AND).
      const counted = gatePorts(wired);
      const on = counted.filter(port => value(port) === true).length;
      const threshold = mechanism.type === 'and' ? counted.length : Math.min(mechanism.atLeast ?? 1, counted.length);
      const want = yes !== false;
      // To turn on: that many more of those that are off; to turn off: all but `threshold - 1` of those that are on.
      const blocked = want ? counted.length - on : on;
      const change = want ? threshold - on : on - threshold + 1;
      return { need: change >= blocked ? 'all' : change <= 1 ? 'any' : change, wanted: Object.fromEntries(counted.map(port => [port, want])) };
    }
    case 'xor':
      return { need: 'any', wanted: Object.fromEntries(gatePorts(wired).map(port => [port, 'change' as const])) };
    case 'sum':
      return { need: 'any', wanted: { a: 'change', b: 'change' } };
    case 'boolean-select':
    case 'number-select':
      return { wanted: { [value('select') === true ? 'b' : 'a']: wanted } };
    case 'latch':
      return { wanted: yes === false ? { reset: true } : { set: true } };
    case 'sequence':
    case 'photo-reader':
      return { wanted: {} };
    case 'compare':
      // Two numbers compared with each other: either may move.
      return wired('with') && comparesWith(mechanism.mode) ? { need: 'any', wanted: { in: 'change', with: 'change' } } : { wanted: { in: 'change' } };
    case 'to-number':
    case 'gear':
      return { wanted: { in: 'change' } };
    default: {
      // Everything else passes its `in` through (doors, lamps, timers) or turns by it (optics).
      const type = ports[mechanism.type].inputs?.in;
      return { wanted: type === 'boolean' ? { in: wanted } : type === 'number' ? { in: 'change' } : {} };
    }
  }
}

const unmet = (wanted: Wanted, value: Signal | undefined) => wanted !== undefined && (wanted === 'change' || value !== wanted);

export interface ExplainSource {
  readonly entities: Room['entities'];
  readonly links: Room['links'];
}

/**
 * The tree of what feeds entity `id`, for it to give `wanted` (true: open, lit, validated; null:
 * nothing is expected, the tree only shows the values).
 * `value` reads the current signal of an entity (`World.signalValue`); `ends` gives the laser
 * paths of the world (`World.opticalResult.ends`) to say why a receiver is dark.
 */
export function explain(
  room: ExplainSource,
  value: (id: string) => Signal | undefined,
  id: string,
  wanted: boolean | 'change' | null = true,
  ends: readonly { readonly source: string; readonly end: PathEnd }[] = [],
): ExplainNode | undefined {
  const mechanisms = new Map(room.entities.flatMap(entity => entity.mechanism ? [[entity.id, entity.mechanism] as const] : []));
  const sources = new Map<string, Map<string, string>>();
  for (const link of room.links) {
    const inputs = sources.get(link.to) ?? new Map<string, string>();
    // The first link of an input wins, as in the world.
    if (!inputs.has(link.input)) inputs.set(link.input, link.from);
    sources.set(link.to, inputs);
  }
  const path = new Set<string>();

  const visit = (node: string, asked: Wanted): ExplainNode | undefined => {
    const mechanism = mechanisms.get(node);
    if (!mechanism) return undefined;
    const current = value(node);
    // A yes/no that must change must become its contrary: the branch below stays readable.
    const need: Wanted = asked === 'change' && typeof current === 'boolean' ? !current : asked;
    const blocking = unmet(need, current);
    const base = { id: node, type: mechanism.type, value: current, ...(need === undefined ? {} : { wanted: need }), blocking };
    if (path.has(node)) return { ...base, cause: false, inputs: [], repeated: true };
    path.add(node);
    const linked = sources.get(node);
    const read = (port: string) => {
      const from = linked?.get(port);
      return from === undefined ? undefined : value(from);
    };
    const rule: ReturnType<typeof needs> = blocking && need !== undefined ? needs(mechanism, need, read, port => linked?.has(port) === true) : { wanted: {} };
    // An optional input nothing is linked to is not part of the story (a gate's `c` and `d`).
    const inputs: ExplainInput[] = Object.keys(ports[mechanism.type].inputs ?? {}).filter(port => linked?.has(port) || !isOptionalInput(mechanism.type, port)).map(port => {
      const from = linked?.get(port);
      const child = from === undefined ? undefined : visit(from, rule.wanted[port]);
      return child ? { port, node: child } : rule.wanted[port] !== undefined ? { port, missing: true } : { port };
    });
    path.delete(node);
    // A blocking node is a cause when no input below can be blamed: a source, a memory waiting
    // for its inputs' history (sequence), or a gate whose wanted input is not linked at all.
    const blamed = inputs.some(input => input.node?.blocking);
    // A dark receiver no beam reached: every beam's end is a lead (stopped by what, lost where).
    const reached = mechanism.type === 'receiver' ? ends.filter(item => 'entity' in item.end && item.end.entity === node) : [];
    const lit = reached.length || !blocking ? reached : ends;
    return {
      ...base,
      cause: blocking && !blamed,
      ...(rule.need && blamed ? { need: rule.need } : {}),
      inputs,
      ...(mechanism.type === 'receiver' ? { ends: lit } : {}),
    };
  };
  return visit(id, wanted ?? undefined);
}

/** The causes of a tree, in reading order (each once). */
export function causes(root: ExplainNode | undefined) {
  const found: ExplainNode[] = [];
  const seen = new Set<string>();
  const walk = (node: ExplainNode | undefined) => {
    if (!node) return;
    if (node.cause && !seen.has(node.id)) {
      seen.add(node.id);
      found.push(node);
    }
    for (const input of node.inputs) walk(input.node);
  };
  walk(root);
  return found;
}
