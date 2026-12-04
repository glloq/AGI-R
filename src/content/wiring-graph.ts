import { logicMechanisms } from './asset-kit';
import { comparisonSummary, mechanismSummary } from './mechanism-summary';
import { isOptionalInput, ports, signalOrder, type Entity, type Room, type SignalType } from './room';

/**
 * The wiring of a room as a graph read from left to right (docs/41 § 5): one node per entity that
 * has a port, one wire per link. It is a *view* of `entities` and `links`: nothing here is stored,
 * the places are computed, so a room needs no extra data to be shown — and every change made in
 * the graph is an ordinary change of `links` or of a logic block.
 */
export type WiringRole = 'sensor' | 'logic' | 'actuator';
export interface WiringInput { readonly name: string; readonly type: SignalType; readonly from?: string }
export interface WiringNode {
  readonly id: string;
  readonly label: string;
  readonly type: NonNullable<Entity['mechanism']>['type'];
  readonly role: WiringRole;
  readonly backstage: boolean;
  /** Its setting in a few characters (« ≥ 3 », « pendant 4 s »), when the type has one to say. */
  readonly detail?: string;
  readonly inputs: readonly WiringInput[];
  /** Inputs left out of the drawing: secondary commands nothing drives (shown by `all`). */
  readonly folded: number;
  /** Free inputs not drawn that a wire dropped on the node may still take: the next input of a gate. */
  readonly spare: readonly WiringInput[];
  readonly output?: SignalType;
  /** Index in `groups`. */
  readonly group: number;
  readonly column: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export interface WiringEdge {
  readonly from: string;
  readonly to: string;
  readonly input: string;
  readonly type: SignalType;
  /** A wire that goes back to an earlier column (into a memory, a timer): drawn around, not across. */
  readonly back: boolean;
}
export interface WiringGroup {
  /** Stable while the group keeps its first entity: `free` for what is linked to nothing. */
  readonly id: string;
  readonly label: string;
  readonly nodes: readonly string[];
  readonly y: number;
  readonly h: number;
}
export interface WiringGraph {
  readonly nodes: readonly WiringNode[];
  readonly edges: readonly WiringEdge[];
  readonly groups: readonly WiringGroup[];
  readonly width: number;
  readonly height: number;
}

/** Sizes of the drawing, in CSS pixels at scale 1. */
export const WIRING = { node: 172, head: 24, row: 17, foot: 5, columnGap: 76, rowGap: 14, band: 26, margin: 16, groupGap: 18 } as const;

/** Names of the input ports, as an author reads them. */
const inputNames: Readonly<Record<string, string>> = {
  in: 'entrée', a: 'a', b: 'b', c: 'c', d: 'd', with: 'comparé à', select: 'choix', set: 'mémoriser', reset: 'remettre à zéro', toggle: 'inverser', up: 'compter +1', down: 'compter −1', tilt: 'inclinaison', angle: 'angle', value: 'valeur',
  start: 'démarrer', stop: 'arrêter', pause: 'pause', enable: 'autoriser', reverse: 'inverser', speed: 'vitesse', progress: 'avancement',
};
export const inputName = (name: string) => inputNames[name] ?? name;

type RoomLike = Pick<Room, 'entities' | 'links'>;

const isLogic = (type: string) => (logicMechanisms as readonly string[]).includes(type);
const nodeHeight = (rows: number) => WIRING.head + Math.max(1, rows) * WIRING.row + WIRING.foot;
/**
 * Commands an author rarely wires: left out of a node until something drives them, so a
 * controller of animation reads « démarrer, arrêter » and not eight rows. The rule sentence and
 * « toutes les entrées » still reach them.
 */
const secondary: Readonly<Record<string, readonly string[]>> = { animation: ['reset', 'pause', 'enable', 'reverse', 'speed', 'progress'] };

/**
 * Inputs a node does not show while nothing drives them (docs/44, A9): the third and fourth
 * inputs of a gate, the second number of a comparator, the inputs of an « Ordre » block its steps
 * do not name. A wire dropped on the node still takes the next free one (`spare`), and « toutes
 * les entrées » shows them all: the node simply grows as it is wired.
 */
function unused(mechanism: NonNullable<Entity['mechanism']>, input: string) {
  if (mechanism.type === 'sequence') return input !== 'reset' && !(mechanism.steps as readonly string[]).includes(input);
  return isOptionalInput(mechanism.type, input);
}

/**
 * The graph of a room, laid out. `only`: a group id, to lay out that group alone from the top.
 * Columns follow the signal: a node stands right of everything that feeds it (a wire into a
 * delayed block may go back). Rows follow the nodes they are wired to, so wires cross little.
 * Linked nodes form one group per puzzle (a set of nodes wired together); what is wired to
 * nothing waits in the group `free`: sensors left, logic in the middle, actuators right.
 * `all`: every input of every node, secondary commands included.
 */
export function wiringGraph(room: RoomLike, only?: string, all = false): WiringGraph {
  const members = room.entities.flatMap(entity => {
    if (!entity.mechanism) return [];
    const descriptor = ports[entity.mechanism.type];
    const inputs = Object.entries(descriptor.inputs ?? {});
    if (!descriptor.output && !inputs.length) return [];
    const role: WiringRole = isLogic(entity.mechanism.type) ? 'logic' : inputs.length ? 'actuator' : 'sensor';
    const every = inputs.map(([name, type]) => ({ name, type, from: room.links.find(link => link.to === entity.id && link.input === name)?.from }));
    const rare = all ? undefined : secondary[entity.mechanism.type];
    const kept = rare ? every.filter(input => input.from !== undefined || !rare.includes(input.name)) : every;
    const shown = all ? kept : kept.filter(input => input.from !== undefined || !unused(entity.mechanism!, input.name));
    const spare = kept.filter(input => !shown.includes(input) && isOptionalInput(entity.mechanism!.type, input.name));
    return [{ entity, role, output: descriptor.output, inputs: shown, folded: every.length - kept.length, spare }];
  });
  const byId = new Map(members.map(member => [member.entity.id, member]));
  const links = room.links.filter(link => byId.get(link.from)?.output && byId.get(link.to)?.inputs.some(input => input.name === link.input));

  // Groups: connected parts, in document order of their first entity.
  const parent = new Map<string, string>(members.map(member => [member.entity.id, member.entity.id]));
  const root = (id: string): string => {
    let at = id;
    while (parent.get(at) !== at) at = parent.get(at)!;
    parent.set(id, at);
    return at;
  };
  for (const link of links) parent.set(root(link.to), root(link.from));
  const linked = new Set(links.flatMap(link => [link.from, link.to]));
  const parts = new Map<string, string[]>();
  const free: string[] = [];
  for (const { entity } of members) {
    if (!linked.has(entity.id)) { free.push(entity.id); continue; }
    const key = root(entity.id);
    const list = parts.get(key);
    if (list) list.push(entity.id); else parts.set(key, [entity.id]);
  }

  // Columns: longest way from a node nothing feeds. A wire into a delayed block (memory, timer)
  // counts only when it closes no loop: the one that would is a wire going back.
  const delayed = new Set(members.filter(member => ports[member.entity.mechanism!.type].delayed).map(member => member.entity.id));
  const feeds = new Map<string, string[]>();
  const feed = (from: string, to: string) => {
    const list = feeds.get(to);
    if (list) list.push(from); else feeds.set(to, [from]);
  };
  /** True when `to` is fed, directly or not, by `from`. */
  const fedBy = (to: string, from: string, seen = new Set<string>()): boolean => {
    if (to === from) return true;
    if (seen.has(to)) return false;
    seen.add(to);
    return (feeds.get(to) ?? []).some(source => fedBy(source, from, seen));
  };
  const goesBack = new Set<(typeof links)[number]>();
  for (const link of links) if (!delayed.has(link.to)) feed(link.from, link.to);
  for (const link of links) {
    if (!delayed.has(link.to)) continue;
    if (fedBy(link.from, link.to)) goesBack.add(link); else feed(link.from, link.to);
  }
  const column = new Map<string, number>();
  const walking = new Set<string>();
  const rank = (id: string): number => {
    const known = column.get(id);
    if (known !== undefined) return known;
    // An invalid room may hold a loop without delay: the walk still ends.
    walking.add(id);
    let value = 0;
    for (const source of feeds.get(id) ?? []) if (!walking.has(source)) value = Math.max(value, rank(source) + 1);
    walking.delete(id);
    column.set(id, value);
    return value;
  };
  for (const id of linked) rank(id);

  const nodes: WiringNode[] = [];
  const groups: WiringGroup[] = [];
  let top = WIRING.margin;
  let width = 0;
  const place = (id: string, label: string, columns: readonly (readonly string[])[]) => {
    if (only !== undefined && only !== id) return;
    const index = groups.length;
    let height = 0;
    const ids: string[] = [];
    columns.forEach((list, at) => {
      let y = top + WIRING.band;
      for (const node of list) {
        const member = byId.get(node)!;
        const h = nodeHeight(member.inputs.length + (member.folded ? 1 : 0));
        // A comparator fed a second number says its name in place of its value.
        const other = member.entity.mechanism!.type === 'compare' ? member.inputs.find(input => input.name === 'with')?.from : undefined;
        const detail = other !== undefined && member.entity.mechanism!.type === 'compare' ? comparisonSummary(member.entity.mechanism, byId.get(other)?.entity.label ?? other) : mechanismSummary(member.entity.mechanism);
        nodes.push({
          id: node, label: member.entity.label, type: member.entity.mechanism!.type, role: member.role, backstage: member.entity.backstage === true, ...(detail ? { detail } : {}),
          inputs: member.inputs, folded: member.folded, spare: member.spare, ...(member.output ? { output: member.output } : {}), group: index, column: at,
          x: WIRING.margin + at * (WIRING.node + WIRING.columnGap), y, w: WIRING.node, h,
        });
        ids.push(node);
        y += h + WIRING.rowGap;
      }
      height = Math.max(height, y - WIRING.rowGap - top);
    });
    width = Math.max(width, WIRING.margin * 2 + columns.length * WIRING.node + (columns.length - 1) * WIRING.columnGap);
    groups.push({ id, label, nodes: ids, y: top, h: height });
    top += height + WIRING.groupGap;
  };

  let number = 0;
  for (const ids of parts.values()) {
    const count = Math.max(...ids.map(id => column.get(id)!)) + 1;
    const columns: string[][] = Array.from({ length: count }, () => []);
    for (const id of ids) columns[column.get(id)!]!.push(id);
    // Two sweeps: each column is ordered by the mean row of what it is wired to in the column before.
    const row = new Map<string, number>();
    const settle = () => columns.forEach(list => list.forEach((id, at) => row.set(id, at)));
    settle();
    const mean = (id: string, others: readonly string[]) => (others.length ? others.reduce((sum, other) => sum + (row.get(other) ?? 0), 0) / others.length : row.get(id)!);
    for (let pass = 0; pass < 2; pass++) {
      for (let at = 1; at < count; at++) {
        const weight = new Map(columns[at]!.map(id => [id, mean(id, (feeds.get(id) ?? []).filter(source => column.get(source)! < at))]));
        columns[at]!.sort((a, b) => weight.get(a)! - weight.get(b)!);
        settle();
      }
      for (let at = count - 2; at >= 0; at--) {
        const weight = new Map(columns[at]!.map(id => [id, mean(id, links.filter(link => link.from === id && column.get(link.to)! > at).map(link => link.to))]));
        columns[at]!.sort((a, b) => weight.get(a)! - weight.get(b)!);
        settle();
      }
    }
    // Named after what it commands: the nodes that feed nothing.
    const ends = ids.filter(id => !links.some(link => link.from === id)).map(id => byId.get(id)!.entity.label);
    const names = ends.length ? ends : [byId.get(ids[0]!)!.entity.label];
    // Numbered: two puzzles often command objects of the same name.
    place(ids[0]!, `${++number} · ${names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ')}`, columns);
  }
  if (free.length) {
    const of = (role: WiringRole) => free.filter(id => byId.get(id)!.role === role);
    place('free', 'Non reliés', [of('sensor'), of('logic'), of('actuator')]);
  }

  const shown = new Set(nodes.map(node => node.id));
  const edges = links.filter(link => shown.has(link.from) && shown.has(link.to)).map(link => ({
    from: link.from, to: link.to, input: link.input, type: byId.get(link.from)!.output!, back: goesBack.has(link) || column.get(link.from)! >= column.get(link.to)!,
  }));
  return { nodes, edges, groups, width: Math.max(width, WIRING.margin * 2 + WIRING.node), height: Math.max(top - WIRING.groupGap + WIRING.margin, WIRING.margin * 2) };
}

/** Where a wire leaves a node, and where it enters its input of that rank. */
/**
 * What a node depends on and what depends on it, by following the wires both ways (docs/44, B14).
 * A wire going back is followed like the others; the node itself is in neither set.
 */
export function signalPath(graph: Pick<WiringGraph, 'edges'>, id: string): { readonly up: ReadonlySet<string>; readonly down: ReadonlySet<string> } {
  const walk = (next: (edge: WiringEdge) => readonly [from: string, to: string]) => {
    const seen = new Set<string>();
    const queue = [id];
    for (let index = 0; index < queue.length; index += 1) {
      for (const edge of graph.edges) {
        const [here, there] = next(edge);
        if (here !== queue[index] || there === id || seen.has(there)) continue;
        seen.add(there);
        queue.push(there);
      }
    }
    return seen;
  };
  return { up: walk(edge => [edge.to, edge.from]), down: walk(edge => [edge.from, edge.to]) };
}

/** Lower case, accents dropped: « Énigme » is found by « enigme ». */
const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * The nodes a search finds (docs/44, B15), in reading order (top to bottom, then left to right):
 * every word typed must be in the node's name, its setting or the name of its type (`typeName`).
 * An empty search finds nothing.
 */
export function findNodes(graph: Pick<WiringGraph, 'nodes'>, text: string, typeName: (type: WiringNode['type']) => string = type => type): string[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return graph.nodes
    .filter(node => { const hay = plain(`${node.label} ${node.detail ?? ''} ${typeName(node.type)}`); return words.every(word => hay.includes(word)); })
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map(node => node.id);
}

export const outputPoint = (node: Pick<WiringNode, 'x' | 'y' | 'w'>): [number, number] => [node.x + node.w, node.y + WIRING.head / 2];
export const inputPoint = (node: Pick<WiringNode, 'x' | 'y'>, index: number): [number, number] => [node.x, node.y + WIRING.head + index * WIRING.row + WIRING.row / 2];

/**
 * Why `from` cannot drive the input `input` of `to` (undefined: it can). The same rules as the
 * schema, said before the gesture ends: signal types, no loop without a delayed block.
 */
export function refusal(room: RoomLike, from: string, to: string, input: string): string | undefined {
  const source = room.entities.find(entity => entity.id === from);
  const target = room.entities.find(entity => entity.id === to);
  const output = source?.mechanism ? ports[source.mechanism.type].output : undefined;
  const wanted = target?.mechanism ? ports[target.mechanism.type].inputs?.[input] : undefined;
  if (!source || !target || !output) return 'Cet objet n’émet pas de signal.';
  if (!wanted) return 'Cet objet n’a pas cette entrée.';
  if (from === to) return 'Un objet ne se commande pas lui-même.';
  if (output !== wanted) return wanted === 'boolean' ? 'Cette entrée attend un oui/non, la source émet un nombre : passez par un comparateur.' : 'Cette entrée attend un nombre, la source émet un oui/non : passez par un bloc « Valeur ».';
  const links = [...room.links.filter(link => link.to !== to || link.input !== input), { from, to, input }];
  if (!signalOrder(room.entities, links)) return 'Ce fil fermerait une boucle sans mémoire ni délai.';
  return undefined;
}

/** `from` drives the input (it replaces what drove it: one wire per input). */
export function connect<T extends RoomLike>(room: T, from: string, to: string, input: string): T {
  return { ...room, links: [...room.links.filter(link => link.to !== to || link.input !== input), { from, to, input }] };
}

/** Nothing drives the input any more. */
export function disconnect<T extends RoomLike>(room: T, to: string, input: string): T {
  return { ...room, links: room.links.filter(link => link.to !== to || link.input !== input) };
}

/**
 * `from` *and* (or *or*) what already drives the input: `gate`, a new AND or OR block not yet in
 * the room, takes both and drives the input instead. Yes/no signals only.
 */
export function combine<T extends RoomLike>(room: T, from: string, to: string, input: string, gate: Entity): T {
  const current = room.links.find(link => link.to === to && link.input === input);
  if (!current) return connect(room, from, to, input);
  return {
    ...room,
    entities: [...room.entities, gate],
    links: [...room.links.filter(link => link !== current), { from: current.from, to: gate.id, input: 'a' }, { from, to: gate.id, input: 'b' }, { from: gate.id, to, input }],
  };
}

/** The rule a wire states, in words: « Plaque → Porte », « Levier → Somme (a) ». */
export function wireText(room: RoomLike, edge: Pick<WiringEdge, 'from' | 'to' | 'input'>) {
  const name = (id: string) => room.entities.find(entity => entity.id === id)?.label ?? id;
  return `${name(edge.from)} → ${name(edge.to)}${edge.input === 'in' ? '' : ` (${inputName(edge.input)})`}`;
}
