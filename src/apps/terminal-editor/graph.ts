import { layoutDialogue } from '../../content/terminal-edit';
import { nodeExits, type Dialogue, type DialogueNode } from '../../content/terminals';

const SVG = 'http://www.w3.org/2000/svg';
const W = 176;
const H = 58;

export interface GraphHandlers {
  select(node: string): void;
  /** A node dropped at a new place (one undo step). */
  move(node: string, at: [number, number]): void;
  connect(from: string, to: string): void;
  hint(text: string): void;
}

function el<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number> = {}) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/** What a node says in one line, in the graph. */
export function nodePreview(node: DialogueNode): string {
  switch (node.type) {
    case 'message': return node.text[0] ?? '';
    case 'choice': return node.text ?? node.choices.map(choice => choice.label).join(' / ');
    case 'input': return node.text ?? `attend : ${node.accept.accept.join(', ')}`;
    case 'condition': return 'si… alors / sinon';
    case 'branch': return `${node.branches.length} branche(s)`;
    case 'action': return `${node.effects.length} effet(s)`;
    case 'emit': return `envoie ${node.message}`;
    case 'wait-signal': return `attend ${node.message}`;
    case 'wait': return `${node.seconds} s`;
    case 'animation': return node.face ?? node.clip ?? '';
    case 'sound': return node.cue;
    case 'set-var': return `${node.var} = ${String(node.value)}`;
    case 'mode': return node.mode;
    case 'call': return `appelle ${node.dialogue}`;
    default: return '';
  }
}

/**
 * The dialogue graph of the « Terminaux » page: the same nodes as the list, drawn where their
 * `at` says (or laid out by depth). Drag a node to move it, « Relier » then two clicks to set a
 * node's next, wheel to zoom, drag the background to pan. SVG: a handful of nodes, redrawn only
 * when the dialogue, the selection or the search change.
 */
export class DialogueGraph {
  readonly element: SVGSVGElement;
  private dialogue: Dialogue | undefined;
  private selected: string | undefined;
  private flagged = new Set<string>();
  private search = '';
  private scale = 1;
  private pan: [number, number] = [40, 30];
  private linking: string | undefined | null = null;
  private readonly layer: SVGGElement;

  constructor(private readonly handlers: GraphHandlers) {
    this.element = el('svg', { class: 'term-graph', role: 'application', 'aria-label': 'Graphe du dialogue : glisser un nœud pour le déplacer, molette pour zoomer, glisser le fond pour se déplacer' });
    const defs = el('defs');
    const marker = el('marker', { id: 'term-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
    marker.append(el('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#7fb8a0' }));
    defs.append(marker);
    this.layer = el('g');
    this.element.append(defs, this.layer);
    this.element.addEventListener('wheel', event => {
      event.preventDefault();
      this.zoom(event.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });
    let dragging: { x: number; y: number; pan: [number, number] } | undefined;
    this.element.addEventListener('pointerdown', event => {
      if (event.target !== this.element) return;
      dragging = { x: event.clientX, y: event.clientY, pan: [...this.pan] as [number, number] };
      this.element.setPointerCapture(event.pointerId);
    });
    this.element.addEventListener('pointermove', event => {
      if (!dragging) return;
      this.pan = [dragging.pan[0] + event.clientX - dragging.x, dragging.pan[1] + event.clientY - dragging.y];
      this.transform();
    });
    this.element.addEventListener('pointerup', () => { dragging = undefined; });
  }

  get zoomLevel() { return this.scale; }

  zoom(factor: number) {
    this.scale = Math.max(0.3, Math.min(2.5, this.scale * factor));
    this.transform();
  }

  resetView() {
    this.scale = 1;
    this.pan = [40, 30];
    this.transform();
  }

  /** « Relier »: the next click picks the source, the one after the target. */
  startLinking() {
    this.linking = undefined;
    this.handlers.hint('Relier : cliquez le nœud de départ, puis celui qui suit.');
    this.draw();
  }

  get isLinking() { return this.linking !== null; }

  private transform() {
    this.layer.setAttribute('transform', `translate(${this.pan[0]} ${this.pan[1]}) scale(${this.scale})`);
  }

  show(dialogue: Dialogue | undefined, selected: string | undefined, flagged: Iterable<string>, search: string) {
    this.dialogue = dialogue;
    this.selected = selected;
    this.flagged = new Set(flagged);
    this.search = search.trim().toLowerCase();
    this.draw();
  }

  private draw() {
    this.layer.replaceChildren();
    this.transform();
    const dialogue = this.dialogue;
    if (!dialogue) return;
    const places = layoutDialogue(dialogue);
    const edges = el('g', { class: 'term-edges' });
    const nodes = el('g', { class: 'term-nodes' });
    this.layer.append(edges, nodes);
    dialogue.nodes.forEach((node, index) => {
      const [x, y] = places.get(node.id)!;
      for (const [order, target] of nodeExits(dialogue, index).entries()) {
        const to = places.get(target);
        if (!to || target === node.id) continue;
        // Forward: bottom to top. Backward (a loop back up): right side to right side, around.
        const back = to[1] <= y;
        const startX = back ? x + W : x + W / 2;
        const startY = back ? y + H / 2 : y + H;
        const endX = back ? to[0] + W : to[0] + W / 2;
        const endY = back ? to[1] + H / 2 : to[1];
        const bend = Math.max(30, Math.abs(endY - startY) / 2);
        const d = back
          ? `M${startX} ${startY} C${Math.max(startX, endX) + 70} ${startY} ${Math.max(startX, endX) + 70} ${endY} ${endX} ${endY}`
          : `M${startX} ${startY} C${startX} ${startY + bend} ${endX} ${endY - bend} ${endX} ${endY}`;
        const path = el('path', { d, class: back ? 'term-edge is-back' : 'term-edge', 'marker-end': 'url(#term-arrow)' });
        edges.append(path);
        if (node.type === 'choice' && node.choices[order]) {
          const label = el('text', { x: (startX + endX) / 2 + 4, y: (startY + endY) / 2, class: 'term-edge-label' });
          label.textContent = node.choices[order]!.label.slice(0, 22);
          edges.append(label);
        }
      }
      const group = el('g', { class: 'term-node', transform: `translate(${x} ${y})`, tabindex: 0, role: 'button', 'data-term-node': node.id, 'aria-label': `Nœud ${node.id}, ${node.type}` });
      if (node.id === this.selected) group.classList.add('is-selected');
      if (this.flagged.has(node.id)) group.classList.add('is-flagged');
      if (index === 0) group.classList.add('is-start');
      const preview = nodePreview(node);
      if (this.search && !`${node.id} ${node.type} ${preview}`.toLowerCase().includes(this.search)) group.classList.add('is-dimmed');
      group.append(el('rect', { width: W, height: H, rx: 4 }));
      const title = el('text', { x: 8, y: 18, class: 'term-node-title' });
      title.textContent = `${node.id} · ${node.type}`;
      const body = el('text', { x: 8, y: 40, class: 'term-node-text' });
      body.textContent = preview.length > 26 ? `${preview.slice(0, 25)}…` : preview;
      group.append(title, body);
      this.wireNode(group, node.id, [x, y]);
      nodes.append(group);
    });
  }

  private wireNode(group: SVGGElement, id: string, start: [number, number]) {
    let drag: { x: number; y: number; moved: boolean } | undefined;
    group.addEventListener('pointerdown', event => {
      event.stopPropagation();
      drag = { x: event.clientX, y: event.clientY, moved: false };
      group.setPointerCapture(event.pointerId);
    });
    group.addEventListener('pointermove', event => {
      if (!drag) return;
      const dx = (event.clientX - drag.x) / this.scale;
      const dy = (event.clientY - drag.y) / this.scale;
      if (Math.hypot(dx, dy) > 3) drag.moved = true;
      if (drag.moved) group.setAttribute('transform', `translate(${start[0] + dx} ${start[1] + dy})`);
    });
    group.addEventListener('pointerup', event => {
      if (!drag) return;
      const moved = drag.moved;
      const dx = (event.clientX - drag.x) / this.scale;
      const dy = (event.clientY - drag.y) / this.scale;
      drag = undefined;
      if (moved) this.handlers.move(id, [start[0] + dx, start[1] + dy]);
      else this.click(id);
    });
    group.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.click(id); }
      const step = event.shiftKey ? 50 : 10;
      const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const delta = move[event.key];
      if (delta && event.altKey) { event.preventDefault(); this.handlers.move(id, [start[0] + delta[0], start[1] + delta[1]]); }
    });
  }

  private click(id: string) {
    if (this.linking === null) return this.handlers.select(id);
    if (this.linking === undefined) {
      this.linking = id;
      this.handlers.hint(`Relier : « ${id} » → cliquez le nœud qui suit (Échap : annuler).`);
      return;
    }
    const from = this.linking;
    this.linking = null;
    if (from !== id) this.handlers.connect(from, id);
  }

  cancelLinking() {
    this.linking = null;
  }
}
