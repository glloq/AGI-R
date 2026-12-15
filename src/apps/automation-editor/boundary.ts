import type { WiringEdge } from '../../content/wiring-graph';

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
