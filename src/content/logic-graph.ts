import type { Room } from './room';
import { levelLogic, type LogicLine, type LogicSystem } from './level-logic';
import { planRoomGroups } from './room-groups';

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
  readonly system: LogicSystem | 'object';
  readonly label: string;
  readonly detail: string;
  /** What the object does by itself, when it does something. */
  readonly builtin: readonly string[];
  readonly line?: LogicLine | undefined;
  /** The object, for an object's node (selected in the view when chosen). */
  readonly entity?: string | undefined;
  readonly piece?: string | undefined;
  readonly off?: boolean | undefined;
  readonly column: number;
}
export interface LogicGraphEdge { readonly from: string; readonly to: string; readonly kind: LogicEdgeKind }
export interface LogicGraph { readonly nodes: readonly LogicGraphNode[]; readonly edges: readonly LogicGraphEdge[] }

type GraphRoom = Pick<Room, 'entities' | 'floorPlan'>;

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
  return { nodes: list.map(node => ({ ...node, piece: pieceOf.get(node.id) })), edges };
}

/** The whole level as a graph (tests, and the first drawing before any filter). */
export function logicGraph(room: Parameters<typeof levelLogic>[0] & GraphRoom): LogicGraph {
  const logic = levelLogic(room);
  const lines = logic.sections.flatMap(section => section.lines);
  return linesGraph(room, lines, lines.filter(line => line.system === 'builtin'));
}
