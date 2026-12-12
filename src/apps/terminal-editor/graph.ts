import { layoutDialogue } from '../../content/terminal-edit';
import { nodeOutputs } from '../../content/terminal-nodes';
import { nodeTypeWords } from '../../content/terminal-parts';
import type { Dialogue, DialogueNode } from '../../content/terminals';
import { ZIA_DIRECTIONS, ZIA_INTENTS, type ZiaIntent } from '../../content/zia';

const SVG = 'http://www.w3.org/2000/svg';
const W = 176;
const H = 58;

export interface GraphHandlers {
  /** A click on a node; `add`: Ctrl or Maj held (the node joins or leaves the selection). */
  select(node: string, add: boolean): void;
  /** A node dropped at a new place (one undo step). */
  move(node: string, at: [number, number]): void;
  /** Several selected nodes dragged together by the same offset (one undo step). */
  moveMany(nodes: readonly string[], delta: [number, number]): void;
  /** « Relier »: `output` is the arrow chosen in the fiche, absent from the toolbar. */
  connect(from: string, to: string, output?: string): void;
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
    case 'zia': return `ZIA : ${node.say in ZIA_INTENTS ? ZIA_INTENTS[node.say as ZiaIntent] : node.say}${node.direction ? ` ${ZIA_DIRECTIONS[node.direction].symbol}` : ''}`;
    default: return '';
  }
}

/**
 * The dialogue graph of the « ZIA » page: the same nodes as the list, drawn where their
 * `at` says (or laid out by depth). Drag a node to move it, « Relier » then two clicks to set a
 * node's next, wheel to zoom, drag the background to pan. SVG: a handful of nodes, redrawn only
 * when the dialogue, the selection or the search change.
 */
export class DialogueGraph {
  readonly element: SVGSVGElement;
  private dialogue: Dialogue | undefined;
  private selected: string | undefined;
  private picked = new Set<string>();
  private flagged = new Set<string>();
  private search = '';
  private scale = 1;
  private pan: [number, number] = [40, 30];
  private linking: string | undefined | null = null;
  private linkOutput: string | undefined;
  private fitted: string | undefined;
  private groups = new Map<string, { group: SVGGElement; at: [number, number] }>();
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
    this.fit();
  }

  /** The whole dialogue in view: scale (at most 1) and pan so every node shows. */
  fit() {
    const dialogue = this.dialogue;
    const width = this.element.clientWidth;
    const height = this.element.clientHeight;
    if (!dialogue || !width || !height) {
      this.scale = 1;
      this.pan = [40, 30];
      this.transform();
      return;
    }
    const places = [...layoutDialogue(dialogue).values()];
    const left = Math.min(...places.map(([x]) => x));
    const top = Math.min(...places.map(([, y]) => y));
    // Room on the right for the arrows that loop back up.
    const right = Math.max(...places.map(([x]) => x)) + W + 80;
    const bottom = Math.max(...places.map(([, y]) => y)) + H;
    const margin = 16;
    this.scale = Math.max(0.3, Math.min(1, (width - 2 * margin) / (right - left), (height - 2 * margin) / (bottom - top)));
    this.pan = [margin - left * this.scale + Math.max(0, (width - 2 * margin - (right - left) * this.scale) / 2), margin - top * this.scale];
    this.transform();
  }

  /**
   * Fits the view the first time a dialogue is shown; afterwards the author's zoom and pan stay,
   * unless a node ends outside the view (a node added, or moved by the layout after an edit).
   */
  fitOnce(key: string) {
    if (this.fitted !== key) {
      this.fitted = key;
      this.fit();
      return;
    }
    const width = this.element.clientWidth;
    const height = this.element.clientHeight;
    if (!this.dialogue || !width || !height) return;
    const outside = [...layoutDialogue(this.dialogue).values()].some(([x, y]) => {
      const left = this.pan[0] + x * this.scale;
      const top = this.pan[1] + y * this.scale;
      return left < 0 || top < 0 || left + W * this.scale > width || top + H * this.scale > height;
    });
    if (outside) this.fit();
  }

  /**
   * « Relier »: the next click picks the source, the one after the target. From a fiche, the
   * source and its arrow are known: the next click picks the target only.
   */
  startLinking(from?: string, output?: string, label?: string) {
    this.linking = from;
    this.linkOutput = output;
    this.handlers.hint(from ? `Relier « ${from} »${label ? ` (${label})` : ''} : cliquez le nœud qui suit (Échap : annuler).` : 'Relier : cliquez le nœud de départ, puis celui qui suit.');
    this.draw();
    this.element.scrollIntoView({ block: 'nearest' });
  }

  get isLinking() { return this.linking !== null; }

  private transform() {
    this.layer.setAttribute('transform', `translate(${this.pan[0]} ${this.pan[1]}) scale(${this.scale})`);
  }

  show(dialogue: Dialogue | undefined, selected: string | undefined, flagged: Iterable<string>, search: string, picked: Iterable<string> = []) {
    this.dialogue = dialogue;
    this.selected = selected;
    this.picked = new Set(picked);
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
    this.groups.clear();
    dialogue.nodes.forEach((node, index) => {
      const [x, y] = places.get(node.id)!;
      const outputs = nodeOutputs(dialogue, index);
      for (const exit of outputs) {
        const target = exit.target ?? exit.fallback;
        const to = target === undefined ? undefined : places.get(target);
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
        const path = el('path', { d, class: `${back ? 'term-edge is-back' : 'term-edge'}${exit.target === undefined ? ' is-implicit' : ''}`, 'marker-end': 'url(#term-arrow)' });
        edges.append(path);
        if (outputs.length > 1) {
          const label = el('text', { x: (startX + endX) / 2 + 4, y: (startY + endY) / 2, class: 'term-edge-label' });
          const words = node.type === 'choice' ? node.choices[Number(exit.key.split('.')[1])]?.label ?? exit.label : exit.label;
          label.textContent = words.slice(0, 22);
          edges.append(label);
        }
      }
      const group = el('g', { class: 'term-node', transform: `translate(${x} ${y})`, tabindex: 0, role: 'button', 'data-term-node': node.id, 'aria-label': `Nœud ${node.id}, ${nodeTypeWords[node.type]}` });
      if (node.id === this.selected) group.classList.add('is-selected');
      if (this.picked.has(node.id)) group.classList.add('is-picked');
      if (node.note) {
        const tip = el('title');
        tip.textContent = node.note;
        group.append(tip);
      }
      if (this.flagged.has(node.id)) group.classList.add('is-flagged');
      if (index === 0) group.classList.add('is-start');
      const preview = nodePreview(node);
      if (this.search && !`${node.id} ${node.type} ${nodeTypeWords[node.type]} ${preview}`.toLowerCase().includes(this.search)) group.classList.add('is-dimmed');
      group.append(el('rect', { width: W, height: H, rx: 4 }));
      const title = el('text', { x: 8, y: 18, class: 'term-node-title' });
      title.textContent = `${node.note ? '✎ ' : ''}${node.id} · ${nodeTypeWords[node.type]}`;
      const body = el('text', { x: 8, y: 40, class: 'term-node-text' });
      body.textContent = preview.length > 26 ? `${preview.slice(0, 25)}…` : preview;
      group.append(title, body);
      this.groups.set(node.id, { group, at: [x, y] });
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
      if (!drag.moved) return;
      // A selected node drags the whole selection with it.
      if (this.picked.has(id) && this.picked.size > 1) {
        for (const other of this.picked) {
          const entry = this.groups.get(other);
          entry?.group.setAttribute('transform', `translate(${entry.at[0] + dx} ${entry.at[1] + dy})`);
        }
      } else group.setAttribute('transform', `translate(${start[0] + dx} ${start[1] + dy})`);
    });
    group.addEventListener('pointerup', event => {
      if (!drag) return;
      const moved = drag.moved;
      const dx = (event.clientX - drag.x) / this.scale;
      const dy = (event.clientY - drag.y) / this.scale;
      drag = undefined;
      if (moved && this.picked.has(id) && this.picked.size > 1) this.handlers.moveMany([...this.picked], [dx, dy]);
      else if (moved) this.handlers.move(id, [start[0] + dx, start[1] + dy]);
      else this.click(id, event.ctrlKey || event.metaKey || event.shiftKey);
    });
    group.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.click(id, event.ctrlKey || event.metaKey || event.shiftKey); }
      const step = event.shiftKey ? 50 : 10;
      const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const delta = move[event.key];
      if (delta && event.altKey) { event.preventDefault(); this.handlers.move(id, [start[0] + delta[0], start[1] + delta[1]]); }
    });
  }

  private click(id: string, add = false) {
    if (this.linking === null) return this.handlers.select(id, add);
    if (this.linking === undefined) {
      this.linking = id;
      this.handlers.hint(`Relier : « ${id} » → cliquez le nœud qui suit (Échap : annuler).`);
      return;
    }
    const from = this.linking;
    const output = this.linkOutput;
    this.linking = null;
    this.linkOutput = undefined;
    if (from !== id || output === 'fail') this.handlers.connect(from, id, output);
  }

  cancelLinking() {
    this.linking = null;
    this.linkOutput = undefined;
  }
}
