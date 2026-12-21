import type { LogicGraph, LogicGraphNode } from '../../content/logic-graph';

/** Width of a node: the columns share the panel's width, between these bounds. */
const NODE = { min: 160, max: 230 } as const;
const GAP_X = 36;
const GAP_Y = 12;
/** Height of a piece's band (its name, its count, « Ne montrer que cette pièce »). */
const LANE_HEAD = 30;
const LANE_GAP = 18;

/**
 * ORCH-3 (docs/125, greg 2026-12-20): the steps of the flow are fixed columns, named at the top —
 * what starts, the logic, the signals and dialogues, what is commanded — and the graph is cut in
 * bands, one per piece of the plan (« Tout le niveau » first: what is not in one piece), as the
 * tree and the plan sort the level elsewhere.
 */
export const LOGIC_COLUMNS = ['Quand… (ce qui déclenche)', 'Logique', 'Signaux et dialogues', 'Agit sur'] as const;
export function logicColumn(node: Pick<LogicGraphNode, 'id' | 'system'>, graph: LogicGraph): number {
  if (node.system === 'event') return 0;
  if (node.system === 'object') return graph.edges.some(edge => edge.to === node.id) ? 3 : 0;
  if (node.system === 'memory' || node.system === 'message' || node.system === 'dialogue') return 2;
  return 1;
}

export interface LogicLanes {
  /** The pieces of the plan, in the plan's order: id → name. */
  readonly pieces: ReadonlyMap<string, string>;
  /** The band's button: shows that piece only (or the whole level again). */
  readonly onPiece?: ((piece: string) => void) | undefined;
  /** The piece shown alone, when one is. */
  readonly only?: string | undefined;
  /** Bands folded to their name (a click on the name folds or unfolds); '' is « Tout le niveau ». */
  readonly folded?: ReadonlySet<string> | undefined;
  readonly onFold?: ((piece: string) => void) | undefined;
}

/**
 * Draws a `LogicGraph` (AUTO-4, docs/97; ORCH-3, docs/125). The nodes are the cards given by `card`
 * (so a line keeps its `data-mixed-line` and its click), placed in a scrolled plane; « tant que »
 * wires plain, reactions dashed, built-in dotted. A chosen object lights its chain; the rest is
 * dimmed but stays a click away (ORCH-4): a click on any node goes on from there.
 */
export function drawLogicGraph(root: HTMLElement, graph: LogicGraph, card: (id: string) => HTMLElement, chosen?: string, lanes?: LogicLanes) {
  const plane = document.createElement('div');
  plane.className = 'logic-graph';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('logic-graph-wires');
  svg.setAttribute('aria-hidden', 'true');
  plane.append(svg);
  // ORCH-G1 (docs/131): the panel that scrolls is an ancestor; a redraw keeps its place (a click no longer
  // sends the graph back to its top).
  const scroller = scrollingParent(root);
  const kept = scroller.scrollTop;
  root.replaceChildren(plane);
  const order = new Map(graph.nodes.map((node, index) => [node.id, index]));
  const chain = new Set<string>();
  if (chosen) {
    chain.add(chosen);
    for (const edge of graph.edges) if (edge.from === chosen || edge.to === chosen) { chain.add(edge.from); chain.add(edge.to); }
  }
  plane.toggleAttribute('data-focused', !!chosen);
  // Only the columns used, so a level without dialogues has no empty gap.
  const columnOf = new Map(graph.nodes.map(node => [node.id, logicColumn(node, graph)]));
  const used = [...new Set(columnOf.values())].sort();
  const room = (root.clientWidth || 900) - 12;
  const W = Math.round(Math.max(NODE.min, Math.min(NODE.max, (room - (used.length - 1) * GAP_X) / Math.max(1, used.length))));
  const x = (column: number) => used.indexOf(column) * (W + GAP_X);
  const width = Math.max(W, used.length * W + (used.length - 1) * GAP_X);
  const heads = document.createElement('div');
  heads.className = 'logic-columns';
  heads.style.width = width + 'px';
  for (const column of used) {
    const head = document.createElement('span');
    head.textContent = LOGIC_COLUMNS[column]!;
    head.title = LOGIC_COLUMNS[column]!;
    head.style.left = x(column) + 'px';
    head.style.width = W + 'px';
    heads.append(head);
  }
  plane.append(heads);
  // Bands: « Tout le niveau » (no piece) first, then the pieces in the plan's order.
  const known = lanes?.pieces ?? new Map<string, string>();
  // ORCH-12 (docs/125): « Tout le niveau » is cut by puzzle (« ZIA », « IA »…), each band foldable.
  const laneOf = (node: LogicGraphNode) => node.piece !== undefined && known.has(node.piece) ? node.piece : node.topic ? 'topic:' + node.topic : '';
  const topics = [...new Set(graph.nodes.map(laneOf).filter(id => id.startsWith('topic:')))];
  const bandName = (id: string) => id.startsWith('topic:') ? `Tout le niveau · ${id.slice(6)}` : id ? known.get(id)! : 'Tout le niveau';
  const bands = ['', ...topics, ...known.keys()].map(id => ({ id, nodes: graph.nodes.filter(node => laneOf(node) === id) })).filter(band => band.nodes.length);
  const banded = bands.length > 1 || (bands.length === 1 && bands[0]!.id !== '');
  const box = new Map<string, { x: number; y: number; h: number }>();
  let top = heads.offsetHeight || 24;
  for (const band of bands) {
    if (banded) {
      const head = document.createElement('div');
      head.className = 'logic-lane';
      head.dataset.graphLane = band.id;
      head.style.top = top + 'px';
      head.style.width = width + 'px';
      const shut = !!lanes?.folded?.has(band.id);
      const name = document.createElement('strong');
      name.textContent = (shut ? '▸ ' : '▾ ') + bandName(band.id);
      if (lanes?.onFold) {
        name.setAttribute('role', 'button');
        name.tabIndex = 0;
        name.dataset.graphLaneFold = band.id;
        name.setAttribute('aria-expanded', String(!shut));
        name.title = shut ? 'Déplier cette partie du graphe' : 'Replier cette partie du graphe';
        name.onclick = () => lanes.onFold!(band.id);
        name.onkeydown = event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); lanes.onFold!(band.id); } };
      }
      if (shut) head.dataset.folded = '';
      const count = document.createElement('small');
      const lit = chosen ? band.nodes.filter(node => chain.has(node.id)).length : 0;
      count.textContent = `${band.nodes.length} nœud${band.nodes.length > 1 ? 's' : ''}${lit ? ` · ${lit} liés à la sélection` : ''}`;
      head.append(name, count);
      if (band.id && !band.id.startsWith('topic:') && lanes?.onPiece) {
        const alone = lanes.only === band.id;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.graphLaneOnly = band.id;
        button.setAttribute('aria-pressed', String(alone));
        button.textContent = alone ? 'Tout le niveau' : 'Seulement cette pièce';
        button.title = alone ? 'Revoir la logique de tout le niveau' : 'Ne montrer que la logique de cette pièce';
        button.onclick = () => lanes.onPiece!(band.id);
        head.append(button);
      }
      if (chosen && !lit) head.dataset.dim = '';
      plane.append(head);
      top += LANE_HEAD;
      if (shut) { top += LANE_GAP / 2; continue; }
    }
    let bottom = top;
    for (const column of used) {
      // The chosen object's chain first in every column, so it shows without scrolling.
      const rank = (id: string) => chain.has(id) ? 0 : 1;
      const list = band.nodes.filter(node => columnOf.get(node.id) === column).sort((a, b) => rank(a.id) - rank(b.id) || order.get(a.id)! - order.get(b.id)!);
      let y = top;
      for (const node of list) {
        const element = card(node.id);
        element.classList.add('logic-node');
        element.dataset.graphNode = node.id;
        if (chosen && !chain.has(node.id)) element.dataset.dim = '';
        if (node.id === chosen) element.dataset.chosen = '';
        element.style.left = x(column) + 'px';
        element.style.top = y + 'px';
        element.style.width = W + 'px';
        plane.append(element);
        const h = element.offsetHeight || 60;
        box.set(node.id, { x: x(column), y, h });
        y += h + GAP_Y;
      }
      bottom = Math.max(bottom, y);
    }
    top = bottom + (banded ? LANE_GAP : 0);
  }
  const height = top;
  plane.style.width = width + 'px';
  plane.style.height = height + 'px';
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  const paths: string[] = [];
  for (const edge of graph.edges) {
    const a = box.get(edge.from), b = box.get(edge.to);
    if (!a || !b) continue;
    let x1 = a.x + W; const y1 = a.y + Math.min(22, a.h / 2); let x2 = b.x; const y2 = b.y + Math.min(22, b.h / 2);
    let d: string;
    if (a.x === b.x) {
      // Same column (a message read back by a reaction…): a loop by the right side.
      x2 = b.x + W;
      d = `M${x1} ${y1} C${x1 + 40} ${y1},${x2 + 40} ${y2},${x2} ${y2}`;
    } else if (x2 < x1) {
      // Backwards (a signal back to the logic): from the left side of the source to the right of the target.
      x1 = a.x;
      x2 = b.x + W;
      const dx = Math.max(30, (x1 - x2) / 2);
      d = `M${x1} ${y1} C${x1 - dx} ${y1},${x2 + dx} ${y2},${x2} ${y2}`;
    } else {
      const dx = Math.max(30, (x2 - x1) / 2);
      d = `M${x1} ${y1} C${x1 + dx} ${y1},${x2 - dx} ${y2},${x2} ${y2}`;
    }
    const dim = chosen && !(edge.from === chosen || edge.to === chosen) ? ' data-dim=""' : '';
    paths.push(`<path data-kind="${edge.kind}"${dim} d="${d}"/>`);
  }
  svg.innerHTML = paths.join('');
  root.scrollLeft = 0;
  scroller.scrollTop = kept;
  // ORCH-4: the chosen node in view, wherever its band is; it only scrolls when the node is off screen.
  const at = chosen ? plane.querySelector<HTMLElement>(`[data-graph-node="${CSS.escape(chosen)}"]`) : undefined;
  if (at) {
    const frame = scroller.getBoundingClientRect(), node = at.getBoundingClientRect();
    if (node.top < frame.top || node.bottom > frame.bottom) scroller.scrollTop += node.top - frame.top - 60;
  }
  return { width, height };
}

/** The nearest box that scrolls the graph vertically (itself, or the panel around it). */
function scrollingParent(root: HTMLElement) {
  for (let node: HTMLElement | null = root; node; node = node.parentElement) {
    const style = getComputedStyle(node).overflowY;
    if ((style === 'auto' || style === 'scroll') && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return root;
}
