import type { LogicGraph } from '../../content/logic-graph';

const W = 220;
const GAP_X = 70;
const GAP_Y = 12;

/**
 * Draws a `LogicGraph` (AUTO-4, docs/97): one column per step of the flow, arrows between nodes.
 * The nodes are the cards given by `card` (so a line keeps its `data-mixed-line` and its click),
 * placed in a scrolled plane; « tant que » wires plain, reactions dashed, built-in dotted.
 * A chosen object lights its chain and dims the rest. Zoom with Ctrl + molette or the buttons.
 */
export function drawLogicGraph(root: HTMLElement, graph: LogicGraph, card: (id: string) => HTMLElement, chosen?: string) {
  const plane = document.createElement('div');
  plane.className = 'logic-graph';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('logic-graph-wires');
  svg.setAttribute('aria-hidden', 'true');
  plane.append(svg);
  root.replaceChildren(plane);
  const order = new Map(graph.nodes.map((node, index) => [node.id, index]));
  const columns = new Map<number, typeof graph.nodes[number][]>();
  for (const node of graph.nodes) (columns.get(node.column) ?? columns.set(node.column, []).get(node.column)!).push(node);
  const chain = new Set<string>();
  if (chosen) {
    chain.add(chosen);
    for (const edge of graph.edges) if (edge.from === chosen || edge.to === chosen) { chain.add(edge.from); chain.add(edge.to); }
  }
  const box = new Map<string, { x: number; y: number; h: number }>();
  let height = 0;
  const count = Math.max(0, ...columns.keys()) + 1;
  for (let at = 0; at < count; at++) {
    // The chosen object's chain first in every column, so it shows without scrolling.
    const rank = (id: string) => chain.has(id) ? 0 : 1;
    const list = (columns.get(at) ?? []).sort((a, b) => rank(a.id) - rank(b.id) || (a.piece ?? '').localeCompare(b.piece ?? '') || order.get(a.id)! - order.get(b.id)!);
    let y = 0;
    for (const node of list) {
      const element = card(node.id);
      element.classList.add('logic-node');
      element.dataset.graphNode = node.id;
      if (chosen && !chain.has(node.id)) element.dataset.dim = '';
      if (node.id === chosen) element.dataset.chosen = '';
      element.style.left = at * (W + GAP_X) + 'px';
      element.style.top = y + 'px';
      element.style.width = W + 'px';
      plane.append(element);
      const h = element.offsetHeight || 60;
      box.set(node.id, { x: at * (W + GAP_X), y, h });
      y += h + GAP_Y;
    }
    height = Math.max(height, y);
  }
  const width = count * W + (count - 1) * GAP_X;
  plane.style.width = width + 'px';
  plane.style.height = height + 'px';
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  const paths: string[] = [];
  for (const edge of graph.edges) {
    const a = box.get(edge.from), b = box.get(edge.to);
    if (!a || !b) continue;
    const x1 = a.x + W, y1 = a.y + Math.min(22, a.h / 2), x2 = b.x, y2 = b.y + Math.min(22, b.h / 2);
    const back = x2 <= x1;
    const dx = back ? 60 : Math.max(30, (x2 - x1) / 2);
    const dim = chosen && !(edge.from === chosen || edge.to === chosen) ? ' data-dim=""' : '';
    paths.push(`<path data-kind="${edge.kind}"${dim} d="M${x1} ${y1} C${x1 + dx} ${y1},${x2 - dx} ${y2},${x2} ${y2}"/>`);
  }
  svg.innerHTML = paths.join('');
  // The chosen object in view.
  root.scrollLeft = 0;
  return { width, height };
}
