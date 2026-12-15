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
