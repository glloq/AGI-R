import { WIRING, type WiringGraph, type WiringEdge } from '../../content/wiring-graph';

/** Partition, never rewire. Each connected input owns one native endpoint.
 * All outside consumers of one output stay together, in original link order. */
export function boundary(edges: readonly WiringEdge[], selected: readonly string[]) {
  const members = new Set(selected);
  const incoming: WiringEdge[] = [];
  const internal: WiringEdge[] = [];
  const outgoing = new Map<string, WiringEdge[]>();
  for (const edge of edges) {
    if (members.has(edge.to)) {
      (members.has(edge.from) ? internal : incoming).push(edge);
    } else if (members.has(edge.from)) {
      const branches = outgoing.get(edge.from) ?? [];
      branches.push(edge);
      outgoing.set(edge.from, branches);
    }
  }
  return { incoming, internal, outgoing };
}

/** One hop on either side. Keep real inputs (including occupied off-screen ones)
 * and native endpoints. Only drawing coordinates and the visible subset change. */
export function montageView(graph: WiringGraph, ids: readonly string[]): WiringGraph | undefined {
  const members = new Set(ids);
  if (members.size < 2) return;
  const visible = new Set(members);
  for (const { from, to } of graph.edges) {
    if (members.has(from)) visible.add(to);
    if (members.has(to)) visible.add(from);
  }
  const subset = graph.nodes.filter(node => visible.has(node.id));
  if (subset.length !== visible.size) return;
  const columns = new Map([...new Set(subset.map(node => node.column))].sort((a, b) => a - b).map((key, i) => [key, i]));
  const next = new Map<number, number>();
  const nodes = subset.map(node => {
    const column = columns.get(node.column)!;
    const y = next.get(column) ?? WIRING.margin + WIRING.band;
    next.set(column, y + node.h + WIRING.rowGap);
    return { ...node, group: 0, column, x: WIRING.margin + column * (WIRING.node + WIRING.columnGap), y };
  });
  const h = Math.max(...next.values()) - WIRING.rowGap - WIRING.margin;
  const label = 'Montage · ' + members.size + ' nœuds · voisins directs ' + (nodes.length - members.size);
  return {
    nodes, edges: graph.edges.filter(edge => visible.has(edge.from) && visible.has(edge.to)),
    groups: [{ id: 'montage', label, nodes: nodes.map(node => node.id), y: WIRING.margin, h }],
    width: WIRING.margin * 2 + columns.size * (WIRING.node + WIRING.columnGap) - WIRING.columnGap,
    height: h + WIRING.margin * 2,
  };
}

/** Geometry belongs to the canvas. A port row still belongs to its native entity.
 * A neighbour on both sides of a feedback loop appears once, on the left. */
export interface FoldedGraph extends WiringGraph {
  readonly block: { x: number; y: number; w: number; h: number; title: string };
}

export function foldMontage(graph: WiringGraph, ids: readonly string[]): FoldedGraph {
  const members = new Set(ids);
  const { incoming, internal, outgoing } = boundary(graph.edges, ids);
  const sources = new Set(incoming.map(edge => edge.from));
  const edges = graph.edges.filter(edge => members.has(edge.from) !== members.has(edge.to));
  const inputs = new Map<string, Set<string>>();
  for (const edge of edges) {
    const names = inputs.get(edge.to) ?? new Set<string>();
    names.add(edge.input);
    inputs.set(edge.to, names);
  }
  const left = sources.size ? 1 : 0;
  const x = (column: number) => WIRING.margin + column * (WIRING.node + WIRING.columnGap);
  const top = WIRING.margin + WIRING.band;
  const next = new Map<number, number>([[left, top + WIRING.head]]);
  const nodes = [];
  for (const node of graph.nodes) {
    const member = members.has(node.id);
    const names = inputs.get(node.id);
    const emits = member ? outgoing.has(node.id) : sources.has(node.id);
    if (!names && !emits) continue;
    const column = member ? left : sources.has(node.id) ? 0 : left + 1;
    const y = next.get(column) ?? top;
    const ports = node.inputs.filter(input => names?.has(input.name));
    const h = member ? WIRING.head + ports.length * WIRING.row + WIRING.foot : node.h;
    const { output, ...base } = node;
    nodes.push({ ...base, x: x(column), y, h, group: 0, column, inputs: ports, spare: [], folded: 0,
      ...(emits && output ? { output } : {}) });
    next.set(column, y + h + (member ? 0 : WIRING.rowGap));
  }
  const block = { x: x(left), y: top, w: WIRING.node, h: next.get(left)! - top, title: 'Montage · ' + members.size + ' nœuds' };
  const height = Math.max(...next.values()) + WIRING.margin;
  const label = 'Entrées ' + incoming.length + ' · Sorties ' + outgoing.size + ' · Fils internes ' + internal.length;
  return { nodes, edges, block, height, width: x(Math.max(...next.keys())) + WIRING.node + WIRING.margin,
    groups: [{ id: 'montage', label, nodes: nodes.map(node => node.id), y: WIRING.margin, h: height - WIRING.margin * 2 }] };
}
