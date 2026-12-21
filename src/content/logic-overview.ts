import type { LogicLine } from './level-logic';
import type { FloorPlan } from './room';

/**
 * The overview of the logic (ORCH-G6, docs/131): the rooms of the plan, storey by storey, each with
 * what its chains do, and the arrows of what goes from one room to another (a message sent here and
 * heard there, a memory written here and read there). Pure: a view of the level, nothing is written.
 */
export interface OverviewRoom {
  readonly id: string;
  readonly label: string;
  readonly storey: number;
  /** The rectangle of the room on its storey's plan, in metres. */
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  /** Reactions and « tant que » links standing in the room. */
  readonly chains: number;
  /** Logic built into its objects (traps, moving platforms…). */
  readonly builtin: number;
  /** Chains switched off. */
  readonly off: number;
}
export interface OverviewArrow {
  readonly from: string;
  readonly to: string;
  /** What passes, as the author reads it: `✉ message` or `▣ mémoire`. */
  readonly via: readonly string[];
}
export interface LogicOverview {
  readonly rooms: readonly OverviewRoom[];
  readonly arrows: readonly OverviewArrow[];
  /** The storeys with rooms, from the ground up. */
  readonly storeys: readonly number[];
  /** Chains standing in no room (level start, AIs, puzzles across the level). */
  readonly elsewhere: number;
}

const isChain = (line: LogicLine) => line.system === 'reaction' || line.system === 'rule';

/** `places`: the rooms a line stands in (by the objects it names). */
export function logicOverview(plan: FloorPlan | undefined, lines: readonly LogicLine[], places: (line: LogicLine) => ReadonlySet<string>): LogicOverview {
  const chains = lines.filter(isChain);
  const rooms: OverviewRoom[] = (plan?.rooms ?? []).map(item => {
    const inside = (line: LogicLine) => places(line).has(item.id);
    const own = chains.filter(inside);
    return {
      id: item.id, label: item.label, storey: item.storey ?? 0, x: item.x, z: item.z, width: item.width, depth: item.depth,
      chains: own.length, builtin: lines.filter(line => line.system === 'builtin' && inside(line)).length, off: own.filter(line => line.off).length,
    };
  });
  // Who writes and who reads each message and memory, by room.
  const writers = new Map<string, Set<string>>();
  const readers = new Map<string, Set<string>>();
  const note = (map: Map<string, Set<string>>, key: string, at: ReadonlySet<string>) => {
    const set = map.get(key) ?? new Set<string>();
    for (const id of at) set.add(id);
    map.set(key, set);
  };
  for (const line of chains) {
    const at = places(line);
    if (!at.size) continue;
    for (const message of line.messages) note(line.writes?.has(message) ? writers : readers, '✉ ' + message, at);
    for (const memory of line.memories) note(line.writes?.has(memory) ? writers : readers, '▣ ' + memory, at);
  }
  const arrows = new Map<string, { from: string; to: string; via: string[] }>();
  for (const [via, from] of writers) for (const a of from) for (const b of readers.get(via) ?? []) {
    if (a === b) continue;
    const key = a + '>' + b;
    const arrow = arrows.get(key) ?? { from: a, to: b, via: [] };
    arrow.via.push(via);
    arrows.set(key, arrow);
  }
  return {
    rooms,
    arrows: [...arrows.values()],
    storeys: [...new Set(rooms.map(item => item.storey))].sort((a, b) => a - b),
    elsewhere: chains.filter(line => !places(line).size).length,
  };
}
