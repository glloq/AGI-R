import type { Room } from './room';
import { levelLogic, type LogicLine, type LogicSystem } from './level-logic';
import { planRoomGroups } from './room-groups';
import type { Reaction } from './reactions';
import { PLAY_STATS } from './play-stats';
import { aiCast } from './ai-cast';

const plural = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ','));
/** The node of an instant that names no object, or nothing (an object's trigger is drawn by the object). */
function eventOf(trigger: Reaction['when'][number]): { id: string; label: string; detail: string } | undefined {
  if (trigger.on === 'level-starts') return { id: 'event:level-starts', label: 'Début du niveau', detail: 'Une fois, quand la partie commence' };
  if (trigger.on === 'objectives-done') return { id: 'event:objectives-done', label: 'Objectifs atteints', detail: 'Tous les objectifs du niveau sont faits' };
  if (trigger.on === 'every') return { id: 'event:every:' + trigger.seconds, label: `Toutes les ${plural(trigger.seconds)} s`, detail: 'Horloge du niveau' };
  if (trigger.on === 'stat-reaches') return { id: 'event:stat:' + trigger.stat, label: PLAY_STATS[trigger.stat].label, detail: 'Statistique de la partie' };
  if (trigger.on === 'mood-becomes') {
    const who = trigger.who ?? 'zia';
    return { id: 'event:mood:' + who, label: `Humeur de ${aiCast[who].name}`, detail: 'Quand son humeur change' };
  }
  return undefined;
}

/**
 * The level's logic as one graph (AUTO-4, docs/97, greg's answer 921). Each line of « Logique du
 * niveau » is a node (a reaction, a wire's rule, a memory, a message, an objective…) and so is each
 * object they name; arrows go from what starts or is read to the line, and from the line to what it
 * commands or writes. What an object does by itself (« intégré ») is written in its own node.
 * Read from `levelLogic`: nothing stored, the same filters and sheets as the list.
 */
export type LogicEdgeKind = 'when' | 'do' | 'wire' | 'builtin';

export interface LogicGraphNode {
  /** `<system>:<key>` for a line (as `data-mixed-line`), `object:<id>` for an object. */
  readonly id: string;
  /** `event`: ORCH-11, an instant that belongs to no object (the level starts, a clock, a mood, a statistic). */
  readonly system: LogicSystem | 'object' | 'event';
  readonly label: string;
  readonly detail: string;
  /** What the object does by itself, when it does something. */
  readonly builtin: readonly string[];
  readonly line?: LogicLine | undefined;
  /** The object, for an object's node (selected in the view when chosen). */
  readonly entity?: string | undefined;
  readonly piece?: string | undefined;
  /** ORCH-12 (docs/125): for a node of no piece, the puzzle it belongs to (« ZIA », « IA »…), its band. */
  readonly topic?: string | undefined;
  readonly off?: boolean | undefined;
  readonly column: number;
}
export interface LogicGraphEdge { readonly from: string; readonly to: string; readonly kind: LogicEdgeKind }
export interface LogicGraph { readonly nodes: readonly LogicGraphNode[]; readonly edges: readonly LogicGraphEdge[] }

type GraphRoom = Pick<Room, 'entities' | 'floorPlan'> & { readonly reactions?: Room['reactions'] };

/** `extra`: objects shown even when no line names them (the selection, to pull a first wire from it). */
export function linesGraph(room: GraphRoom, lines: readonly LogicLine[], builtins: readonly LogicLine[] = [], extra: readonly string[] = []): LogicGraph {
  const entity = new Map(room.entities.map(item => [item.id, item]));
  const owner = new Map<string, string>();
  for (const group of planRoomGroups(room)?.groups ?? []) for (const id of group.members) owner.set(id, group.id);
  const own = new Map(builtins.map(line => [line.key, line]));
  const nodes = new Map<string, Omit<LogicGraphNode, 'column'>>();
  const edges: LogicGraphEdge[] = [];
  const seen = new Set<string>();
  const edge = (from: string, to: string, kind: LogicEdgeKind) => {
    const key = `${from}>${to}`;
    if (from === to || seen.has(key)) return;
    seen.add(key);
    edges.push({ from, to, kind });
  };
  const object = (id: string) => {
    const key = 'object:' + id;
    if (!nodes.has(key)) {
      const item = entity.get(id);
      const line = own.get(id);
      nodes.set(key, {
        id: key, system: 'object', label: item?.label ?? id, detail: line?.group ?? item?.mechanism?.type ?? 'Objet',
        builtin: line ? line.detail.split(' · ') : [], line, entity: id, piece: owner.get(id),
      });
    }
    return key;
  };
  for (const id of extra) if (entity.has(id)) object(id);
  // ORCH-11 (docs/125): what starts a reaction without any object (the level starts, a clock, an
  // AI's mood, a statistic of the play) is a node of its own in « Quand… », so that column tells
  // every reaction's start, not only the objects'.
  const reactionsById = new Map((room.reactions ?? []).map(item => [item.id, item]));
  const event = (trigger: Reaction['when'][number]) => {
    const made = eventOf(trigger);
    if (!made) return undefined;
    if (!nodes.has(made.id)) nodes.set(made.id, { id: made.id, system: 'event', label: made.label, detail: made.detail, builtin: [] });
    return made.id;
  };
  const lineId = (line: LogicLine) => `${line.system}:${line.key}`;
  const shown = new Map(lines.map(line => [lineId(line), line]));
  for (const line of lines) {
    if (line.system === 'builtin') { object(line.key); continue; }
    const key = lineId(line);
    nodes.set(key, { id: key, system: line.system, label: line.group && line.system === 'reaction' ? `${line.group} · ${line.label}` : line.label, detail: line.detail, builtin: [], line, off: line.off });
  }
  for (const line of lines) {
    const key = line.system === 'builtin' ? object(line.key) : lineId(line);
    const kind: LogicEdgeKind = line.system === 'rule' ? 'wire' : line.system === 'builtin' ? 'builtin' : 'when';
    for (const [id, roles] of line.objects) {
      if (!entity.has(id) || (line.system === 'builtin' && id === line.key)) continue;
      if (roles.has('listens') || (roles.has('reads') && !roles.has('commands'))) edge(object(id), key, kind);
      if (roles.has('commands')) edge(key, object(id), kind === 'when' ? 'do' : kind);
    }
    if (line.system === 'reaction') for (const trigger of reactionsById.get(line.key)?.when ?? []) {
      const from = event(trigger);
      if (from) edge(from, key, 'when');
    }
    // « Lancer le dialogue » (DG-1): the reaction starts the dialogue's node.
    for (const id of line.dialogues ?? []) if (shown.has('dialogue:' + id)) edge(key, 'dialogue:' + id, 'do');
    // Memories and messages shown as their own lines: the arrow goes the way the value flows.
    for (const id of [...line.memories, ...line.messages]) {
      const other = shown.has('memory:' + id) ? 'memory:' + id : shown.has('message:' + id) ? 'message:' + id : undefined;
      if (!other || other === key) continue;
      if (line.writes?.has(id)) edge(key, other, 'do'); else if (line.system !== 'memory' && line.system !== 'message') edge(other, key, 'when');
    }
  }

  // Columns: longest way from a node nothing feeds (a loop is cut where the walk meets itself).
  const feeds = new Map<string, string[]>();
  for (const item of edges) (feeds.get(item.to) ?? feeds.set(item.to, []).get(item.to)!).push(item.from);
  const column = new Map<string, number>();
  const walking = new Set<string>();
  const rank = (id: string): number => {
    const known = column.get(id);
    if (known !== undefined) return known;
    walking.add(id);
    let value = 0;
    for (const source of feeds.get(id) ?? []) if (!walking.has(source)) value = Math.max(value, rank(source) + 1);
    walking.delete(id);
    column.set(id, value);
    return value;
  };
  const list = [...nodes.values()].map(node => ({ ...node, column: rank(node.id) }));
  // A line takes the piece of the objects it names, when they share one.
  const pieceOf = new Map(list.map(node => [node.id, node.piece]));
  for (const node of list) {
    if (node.piece !== undefined) continue;
    const near = new Set(edges.filter(item => item.from === node.id || item.to === node.id).map(item => pieceOf.get(item.from === node.id ? item.to : item.from)).filter(Boolean));
    if (near.size === 1) pieceOf.set(node.id, [...near][0]);
  }
  // ORCH-12: what stays out of every piece is grouped by its puzzle (the reaction's group), and a
  // dialogue, a message or a memory joins the puzzle of the lines it links, when they share one.
  const topicOf = new Map<string, string>();
  for (const node of list) if (pieceOf.get(node.id) === undefined && node.system === 'reaction' && node.line?.group) topicOf.set(node.id, node.line.group);
  for (let pass = 0; pass < 2; pass++) for (const node of list) {
    if (pieceOf.get(node.id) !== undefined || topicOf.has(node.id)) continue;
    const near = new Set(edges.filter(item => item.from === node.id || item.to === node.id).map(item => topicOf.get(item.from === node.id ? item.to : item.from)).filter(Boolean));
    if (near.size === 1) topicOf.set(node.id, [...near][0]!);
  }
  return { nodes: list.map(node => ({ ...node, piece: pieceOf.get(node.id), topic: topicOf.get(node.id) })), edges };
}

/** The whole level as a graph (tests, and the first drawing before any filter). */
export function logicGraph(room: Parameters<typeof levelLogic>[0] & GraphRoom): LogicGraph {
  const logic = levelLogic(room);
  const lines = logic.sections.flatMap(section => section.lines);
  return linesGraph(room, lines, lines.filter(line => line.system === 'builtin'));
}
