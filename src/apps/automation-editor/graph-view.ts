import type { FoldedGraph } from './boundary';
import { mechanismNames } from '../../content/inspector-profile';
import { inputName, inputPoint, outputPoint, signalPath, WIRING, type WiringEdge, type WiringGraph, type WiringNode } from '../../content/wiring-graph';
import { familyOf } from '../../content/wiring-walk';
import { drawMark } from './family-marks';

/** What the graph asks of the atelier: it draws and reads gestures, it changes nothing itself. */
export interface GraphHooks {
  /** A node was pressed (undefined: the background); `add`: with Maj or Ctrl, to add it to the selection or take it out. */
  node(id: string | undefined, add?: boolean): void;
  /** A frame was drawn on the background with Maj held: the nodes it touches. */
  frame(ids: readonly string[]): void;
  wire(edge: WiringEdge | undefined): void;
  /** A wire pulled from an output was dropped on an input. */
  connect(from: string, to: string, input: string): void;
  /** Why this wire would be refused (undefined: it may be made). */
  refusal(from: string, to: string, input: string): string | undefined;
  hint(text: string): void;
  /** The scale of the drawing changed (1: full size); `fit`: it follows the width of the panel. */
  scaled(scale: number, fit: boolean): void;
  /** The menu of what is under the pointer was asked (right click): a node, a wire, or the background. */
  menu(target: DropTarget, clientX: number, clientY: number): void;
  /** The name of a node was double-clicked: it is to be renamed in place. */
  rename(id: string): void;
  /** What a node is, in one line: the tip shown while the pointer rests on it. */
  describe(id: string): string;
}
/** Where a block dragged from the palette would go: on a wire, at the output of a node, or loose. */
export interface DropTarget { readonly edge?: WiringEdge; readonly node?: string }
/** Values of the level while it plays: shown on the nodes and along the wires. */
export interface LiveValues {
  text(id: string): string | undefined;
  active(id: string): boolean;
  forced(id: string): boolean;
}

const COLORS = {
  back: '#0f1921', band: '#8fa3ad', bandLine: '#22323d', node: '#1a2833', line: '#3d535e', text: '#dfe8ee', muted: '#8fa3ad',
  sensor: '#2c6b62', logic: '#454b78', actuator: '#84572a', chosen: '#f0c27a',
  boolean: '#58c7b5', number: '#83befb', idle: '#3d535e', live: '#a8f5e6', refused: '#c96a5c', detail: '#c8d3b0',
} as const;
const PORT = 5;
const GRAB = 11;
/** The zoom the author may choose (docs/44, B3); « Ajuster » goes no lower than its own floor. */
export const ZOOM = { min: 0.4, max: 1.6, step: 1.2 } as const;
/** How long the pointer rests on a node before what feeds it and what it feeds stand out. */
const DWELL = 220;
/** What is neither found nor on the path of the node under the pointer. */
const DIM = 0.28;

/**
 * The wiring graph on a 2D canvas (docs/41 § 5). Drawn when something changes, never in a loop:
 * a still graph costs nothing. Scrolls and fits; a wire is pulled from an output to an input.
 */
export class GraphView {
  private readonly context: CanvasRenderingContext2D;
  private graph: WiringGraph | FoldedGraph = { nodes: [], edges: [], groups: [], width: 0, height: 0 };
  private byId = new Map<string, WiringNode>();
  private scale = 1;
  private scroll: [number, number] = [0, 0];
  private chosen: string | undefined;
  private chosenWire: WiringEdge | undefined;
  /** The other nodes of a multiple selection (docs/44, B13); `chosen` is the active one. */
  private extra: ReadonlySet<string> = new Set();
  /** The frame being drawn, in the units of the graph. */
  private band: [number, number, number, number] | undefined;
  private live: LiveValues | undefined;
  private editable = true;
  private numbered = false;
  private fit = false;
  private pending = 0;
  private pull: { from: string; at: [number, number]; target?: { id: string; input: string; refusal?: string } } | undefined;
  /** The scale chosen by the author; `fit` overrides it. */
  private zoom = 1;
  private told = '1|false';
  /** The node the pointer rests on, with what feeds it and what it feeds (docs/44, B14). */
  private trace: { id: string; lit: ReadonlySet<string>; up: number; down: number } | undefined;
  private dwell = 0;
  private over: string | undefined;
  /** The nodes a search found (docs/44, B15): the others fade. */
  private found: ReadonlySet<string> | undefined;
  /** Where a block dragged from the palette would go. */
  private drop: DropTarget | undefined;
  private readonly widths = new Map<string, string>();
  /** Milliseconds of the last drawing (diagnostic, read by the measurements). */
  lastDraw = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly hooks: GraphHooks, signal: AbortSignal) {
    this.context = canvas.getContext('2d')!;
    canvas.dataset.trace = canvas.dataset.found = canvas.dataset.selected = canvas.dataset.wire = canvas.dataset.aim = '';
    canvas.addEventListener('pointerdown', event => this.down(event), { signal });
    canvas.addEventListener('wheel', event => {
      // Ctrl + wheel (and a pinch on a touchpad, which arrives the same way) zooms around the pointer.
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const box = canvas.getBoundingClientRect();
        this.zoomBy(event.deltaY < 0 ? ZOOM.step : 1 / ZOOM.step, [event.clientX - box.left, event.clientY - box.top]);
        return;
      }
      const before = [...this.scroll];
      this.scrollBy(event.shiftKey ? event.deltaY : event.deltaX, event.shiftKey ? 0 : event.deltaY);
      // The page keeps the wheel when the graph has nothing more to show that way.
      if (before[0] !== this.scroll[0] || before[1] !== this.scroll[1]) event.preventDefault();
    }, { signal, passive: false });
    canvas.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === '+' || event.key === '=') this.zoomBy(ZOOM.step);
      else if (event.key === '-') this.zoomBy(1 / ZOOM.step);
      else if (event.key === '0') this.zoomTo(1);
      else return;
      event.preventDefault();
    }, { signal });
    // The pointer resting on a node: its upstream and its downstream stand out, the rest fades.
    canvas.addEventListener('pointermove', event => {
      if (event.buttons || this.pull) return this.rest(undefined);
      this.rest(this.nodeAt(this.toGraph(event))?.id);
    }, { signal });
    canvas.addEventListener('pointerleave', () => this.rest(undefined), { signal });
    canvas.addEventListener('contextmenu', event => {
      event.preventDefault();
      const point = this.toGraph(event);
      const node = this.nodeAt(point);
      const edge = node ? undefined : this.edgeAt(point);
      this.rest(undefined);
      canvas.focus();
      this.hooks.menu(node ? { node: node.id } : edge ? { edge } : {}, event.clientX, event.clientY);
    }, { signal });
    canvas.addEventListener('dblclick', event => {
      const node = this.editable ? this.nodeAt(this.toGraph(event)) : undefined;
      if (node) this.hooks.rename(node.id);
    }, { signal });
    // Places of the ports on screen, for tests and tooling (as the 3D editor does for its anchor).
    canvas.addEventListener('diagnostic', () => {
      const ports: Record<string, { out?: number[]; in: Record<string, number[]> }> = {};
      for (const node of this.graph.nodes) {
        ports[node.id] = { ...(node.output ? { out: this.toScreen(outputPoint(node)) } : {}), in: Object.fromEntries(node.inputs.map((input, index) => [input.name, this.toScreen(inputPoint(node, index))])) };
      }
      canvas.dataset.ports = JSON.stringify(ports);
      // What each node writes under its name: the setting of the block.
      canvas.dataset.details = JSON.stringify(Object.fromEntries(this.graph.nodes.flatMap(node => (node.detail ? [[node.id, node.detail]] : []))));
      if (this.live) canvas.dataset.values = JSON.stringify(Object.fromEntries(this.graph.nodes.map(node => [node.id, this.live!.text(node.id) ?? ''])));
      else delete canvas.dataset.values;
    }, { signal });
    new ResizeObserver(() => this.invalidate()).observe(canvas);
  }

  set(graph: WiringGraph, editable: boolean) {
    this.graph = graph;
    this.editable = editable;
    this.numbered = graph.nodes.some(node => node.output === 'number' || node.inputs.some(input => input.type === 'number'));
    this.byId = new Map(graph.nodes.map(node => [node.id, node]));
    if (this.chosenWire && !graph.edges.some(edge => edge.to === this.chosenWire!.to && edge.input === this.chosenWire!.input && edge.from === this.chosenWire!.from)) this.selectWire(undefined);
    this.canvas.dataset.nodes = String(graph.nodes.length);
    this.canvas.dataset.edges = String(graph.edges.length);
    this.canvas.dataset.groups = String(graph.groups.length);
    this.tellSelected();
    // The wiring changed under the pointer: the path shown may no longer be true.
    this.over = undefined;
    this.setTrace(undefined);
    this.invalidate();
  }
  setLive(live: LiveValues | undefined) { this.live = live; this.invalidate(); }
  /** Session navigation only, in drawing pixels. Never move a room entity. */
  snapshot() {
    return { zoom: this.zoom, fit: this.fit, x: this.scroll[0], y: this.scroll[1] };
  }
  restore(state: ReturnType<GraphView['snapshot']>) {
    this.zoom = state.zoom;
    this.fit = state.fit;
    this.scroll = [state.x, state.y];
    this.clamp();
    this.invalidate();
  }
  setFit(fit: boolean) {
    if (this.fit === fit) return;
    this.fit = fit;
    this.invalidate();
  }
  /** The scale shown (1: full size). */
  get shown() { return this.scale; }
  /** Zooms by a factor around a point of the canvas (its middle by default); leaves « Ajuster ». */
  zoomBy(factor: number, around?: readonly [number, number]) { this.zoomTo(this.scale * factor, around); }
  zoomTo(scale: number, around?: readonly [number, number]) {
    const [width, height] = this.size();
    const [sx, sy] = around ?? [width / 2, height / 2];
    const at = [(sx + this.scroll[0]) / this.scale, (sy + this.scroll[1]) / this.scale] as const;
    let next = Math.max(ZOOM.min, Math.min(ZOOM.max, scale));
    // Full size is a stop: a wheel that passes near it lands on it.
    if (Math.abs(next - 1) < 0.06) next = 1;
    this.fit = false;
    this.zoom = next;
    this.scale = next;
    this.scroll = [at[0] * next - sx, at[1] * next - sy];
    this.clamp();
    this.invalidate();
  }
  /** The nodes a search found (undefined: no search); `current` is brought into view. */
  setFound(ids: readonly string[] | undefined, current?: string) {
    this.found = ids ? new Set(ids) : undefined;
    this.canvas.dataset.found = ids ? String(ids.length) : '';
    const node = current ? this.byId.get(current) : undefined;
    if (node) this.reveal(node);
    this.invalidate();
  }
  /** What is under a point of the window, for a block dragged from the palette (undefined: not on the graph). */
  targetAt(clientX: number, clientY: number): DropTarget | undefined {
    const box = this.canvas.getBoundingClientRect();
    if (clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom || !box.width) return undefined;
    const point: [number, number] = [(clientX - box.left + this.scroll[0]) / this.scale, (clientY - box.top + this.scroll[1]) / this.scale];
    const node = this.nodeAt(point);
    if (node) return node.output ? { node: node.id } : {};
    const edge = this.edgeAt(point);
    return edge ? { edge } : {};
  }
  /** Shows where the dragged block would go. */
  setDrop(target: DropTarget | undefined) {
    if (this.drop?.node === target?.node && this.drop?.edge === target?.edge && !this.drop === !target) return;
    this.drop = target;
    this.invalidate();
  }
  private rest(id: string | undefined) {
    if (id === this.over) return;
    this.over = id;
    // The tip of the browser says what the node is; no node, no tip.
    this.canvas.title = id ? this.hooks.describe(id) : '';
    clearTimeout(this.dwell);
    if (!id) return this.setTrace(undefined);
    this.dwell = window.setTimeout(() => { if (this.over === id) this.setTrace(id); }, DWELL);
  }
  private setTrace(id: string | undefined) {
    if (this.trace?.id === id) return;
    const path = id ? signalPath(this.graph, id) : undefined;
    // A node wired to nothing has no path to show: nothing fades.
    this.trace = id && path && path.up.size + path.down.size ? { id, lit: new Set([id, ...path.up, ...path.down]), up: path.up.size, down: path.down.size } : undefined;
    this.canvas.dataset.trace = this.trace ? `${this.trace.id}:${this.trace.up}:${this.trace.down}` : '';
    this.invalidate();
  }
  select(id: string | undefined, reveal = false) {
    if (this.chosen === id && !reveal) return;
    this.chosen = id;
    this.canvas.dataset.chosen = id ?? '';
    this.tellSelected();
    const node = id ? this.byId.get(id) : undefined;
    if (node && reveal) this.reveal(node);
    this.invalidate();
  }
  /** The other nodes selected with the chosen one: outlined like it. */
  setExtra(ids: readonly string[]) {
    if (ids.length === this.extra.size && ids.every(id => this.extra.has(id))) return;
    this.extra = new Set(ids);
    this.tellSelected();
    this.invalidate();
  }
  private tellSelected() {
    this.canvas.dataset.selected = [...new Set([...(this.chosen ? [this.chosen] : []), ...this.extra])].filter(id => this.byId.has(id)).join(' ');
  }
  selectWire(edge: WiringEdge | undefined) {
    this.chosenWire = edge;
    this.canvas.dataset.wire = edge ? `${edge.from}>${edge.to}.${edge.input}` : '';
    const ends = edge ? [this.byId.get(edge.from), this.byId.get(edge.to)] : [];
    // A wire picked without a pointer must be seen: its target comes into view.
    if (ends[1] && this.keyed) this.reveal(ends[1]);
    this.invalidate();
  }
  get wire() { return this.chosenWire; }
  /** The node picked (the active one of a selection). */
  get picked() { return this.chosen; }
  /** True while the graph is driven from the keyboard: what is picked is then brought into view. */
  keyed = false;
  /**
   * A wire pulled without a pointer (docs/44, B17): from the output of `from` towards the input
   * aimed at, drawn as a wire pulled by hand. `undefined` ends it.
   */
  aim(from: string | undefined, target?: { readonly id: string; readonly input: string }) {
    const source = from === undefined ? undefined : this.byId.get(from);
    if (!source) { this.pull = undefined; this.canvas.dataset.aim = ''; return this.invalidate(); }
    const node = target ? this.byId.get(target.id) : undefined;
    const index = node && target ? node.inputs.findIndex(input => input.name === target.input) : -1;
    // An input that is not drawn (the next one of a gate) is aimed at below the last one drawn.
    const at = node ? inputPoint(node, index >= 0 ? index : node.inputs.length) : outputPoint(source);
    this.pull = { from: source.id, at: [at[0], at[1]], ...(target && node ? { target } : {}) };
    this.canvas.dataset.aim = target && node ? `${target.id}.${target.input}` : '';
    if (node) this.reveal(node);
    this.invalidate();
  }
  /** Where a node stands in the window, for a field or a menu laid over the drawing. */
  nodeBox(id: string): { left: number; top: number; width: number; height: number } | undefined {
    const node = this.byId.get(id);
    if (!node) return undefined;
    const box = this.canvas.getBoundingClientRect();
    return { left: box.left + node.x * this.scale - this.scroll[0], top: box.top + node.y * this.scale - this.scroll[1], width: node.w * this.scale, height: node.h * this.scale };
  }
  /** The middle of a wire in the window. */
  wirePoint(wire: Pick<WiringEdge, 'from' | 'to' | 'input'>): [number, number] | undefined {
    const edge = this.graph.edges.find(item => item.from === wire.from && item.to === wire.to && item.input === wire.input);
    const c = edge ? this.curve(edge) : undefined;
    if (!c) return undefined;
    const box = this.canvas.getBoundingClientRect();
    const x = (c[0] + 3 * c[2] + 3 * c[4] + c[6]) / 8;
    const y = (c[1] + 3 * c[3] + 3 * c[5] + c[7]) / 8;
    return [box.left + x * this.scale - this.scroll[0], box.top + y * this.scale - this.scroll[1]];
  }
  /** The height of a row of the drawing on screen: the size of the name of a node. */
  get headHeight() { return WIRING.head * this.scale; }

  /** One drawing at the next frame, however many changes ask for it. */
  invalidate() {
    if (this.pending) return;
    this.pending = requestAnimationFrame(() => { this.pending = 0; this.draw(); });
  }
  dispose() { if (this.pending) cancelAnimationFrame(this.pending); clearTimeout(this.dwell); }

  private size(): [number, number] { return [this.canvas.clientWidth, this.canvas.clientHeight]; }
  private toScreen([x, y]: readonly number[]) { return [Math.round(x! * this.scale - this.scroll[0]), Math.round(y! * this.scale - this.scroll[1])]; }
  private toGraph(event: MouseEvent): [number, number] {
    const box = this.canvas.getBoundingClientRect();
    return [(event.clientX - box.left + this.scroll[0]) / this.scale, (event.clientY - box.top + this.scroll[1]) / this.scale];
  }
  private clamp() {
    const [width, height] = this.size();
    this.scale = this.fit && this.graph.width > 0 ? Math.max(0.5, Math.min(1, width / this.graph.width)) : this.zoom;
    this.scroll = [
      Math.max(0, Math.min(this.graph.width * this.scale - width, this.scroll[0])),
      Math.max(0, Math.min(this.graph.height * this.scale - height, this.scroll[1])),
    ];
  }
  private scrollBy(dx: number, dy: number) {
    this.scroll = [this.scroll[0] + dx, this.scroll[1] + dy];
    this.clamp();
    this.invalidate();
  }
  private reveal(node: WiringNode) {
    const [width, height] = this.size();
    const left = node.x * this.scale;
    const top = node.y * this.scale;
    const inside = left >= this.scroll[0] && left + node.w * this.scale <= this.scroll[0] + width && top >= this.scroll[1] && top + node.h * this.scale <= this.scroll[1] + height;
    if (!inside) {
      this.scroll = [left - (width - node.w * this.scale) / 2, top - (height - node.h * this.scale) / 2];
      // Menus and keyboard navigation read these coordinates before the next animation frame.
      this.clamp();
    }
  }

  // ---- Reading gestures -----------------------------------------------------------------------
  private nodeAt([x, y]: readonly number[]) {
    return this.graph.nodes.find(node => x! >= node.x && x! <= node.x + node.w && y! >= node.y && y! <= node.y + node.h);
  }
  private outputAt(point: readonly number[]) {
    return this.graph.nodes.find(node => node.output && Math.hypot(outputPoint(node)[0] - point[0]!, outputPoint(node)[1] - point[1]!) <= GRAB);
  }
  /** The input a pulled wire would enter: the port under the pointer, else the first input of the node under it that takes the wire. */
  private inputAt(point: readonly number[], from: string) {
    for (const node of this.graph.nodes) {
      const index = node.inputs.findIndex((_, at) => Math.hypot(inputPoint(node, at)[0] - point[0]!, inputPoint(node, at)[1] - point[1]!) <= GRAB);
      if (index >= 0) return { id: node.id, input: node.inputs[index]!.name };
    }
    const node = this.nodeAt(point);
    if (!node || node.id === from || !node.inputs.length) return undefined;
    const accepts = node.inputs.filter(input => !this.hooks.refusal(from, node.id, input.name));
    // A free input first, drawn or not (the next input of a gate), before replacing a wire.
    const input = accepts.find(item => !item.from) ?? node.spare.find(item => !this.hooks.refusal(from, node.id, item.name)) ?? accepts[0] ?? node.inputs[0]!;
    return { id: node.id, input: input.name };
  }
  /** The nodes the frame touches. */
  private framed() {
    const band = this.band;
    return band ? this.graph.nodes.filter(node => node.x <= band[2] && node.x + node.w >= band[0] && node.y <= band[3] && node.y + node.h >= band[1]) : [];
  }
  private curve(edge: WiringEdge): [number, number, number, number, number, number, number, number] | undefined {
    const source = this.byId.get(edge.from);
    const target = this.byId.get(edge.to);
    if (!source || !target) return undefined;
    const [x1, y1] = outputPoint(source);
    const [x2, y2] = inputPoint(target, target.inputs.findIndex(input => input.name === edge.input));
    // A wire going back swings wide below, so it reads as a return and not as a crossing.
    const reach = edge.back ? 90 : Math.max(36, Math.abs(x2 - x1) / 2);
    const drop = edge.back ? 46 : 0;
    return [x1, y1, x1 + reach, y1 + drop, x2 - reach, y2 + drop, x2, y2];
  }
  private edgeAt([x, y]: readonly number[]) {
    for (const edge of this.graph.edges) {
      const c = this.curve(edge);
      if (!c) continue;
      for (let step = 0; step <= 20; step++) {
        const t = step / 20;
        const u = 1 - t;
        const px = u * u * u * c[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6];
        const py = u * u * u * c[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * c[7];
        if (Math.hypot(px - x!, py - y!) <= 7) return edge;
      }
    }
    return undefined;
  }

  private down(event: PointerEvent) {
    if (event.button !== 0) return;
    this.rest(undefined);
    this.canvas.focus();
    this.canvas.setPointerCapture(event.pointerId);
    const start = this.toGraph(event);
    const output = this.editable ? this.outputAt(start) : undefined;
    const node = output ? undefined : this.nodeAt(start);
    const edge = output || node ? undefined : this.edgeAt(start);
    const add = event.shiftKey || event.ctrlKey || event.metaKey;
    // Maj + drag on the background frames nodes; a plain drag still moves the graph.
    const framing = this.editable && event.shiftKey && !output && !node && !edge;
    const origin: [number, number] = [event.clientX, event.clientY];
    const scroll = [...this.scroll] as [number, number];
    let moved = false;
    if (output) {
      this.pull = { from: output.id, at: start };
      this.hooks.hint(`Tirez le fil de « ${output.label} » jusqu’à une entrée.`);
    }
    const move = (moveEvent: PointerEvent) => {
      if (Math.hypot(moveEvent.clientX - origin[0], moveEvent.clientY - origin[1]) > 3) moved = true;
      if (this.pull) {
        const at = this.toGraph(moveEvent);
        const target = this.inputAt(at, this.pull.from);
        const refusal = target ? this.hooks.refusal(this.pull.from, target.id, target.input) : undefined;
        this.pull = { from: this.pull.from, at, ...(target ? { target: { ...target, ...(refusal ? { refusal } : {}) } } : {}) };
        if (target) {
          const name = this.byId.get(target.id)!.label;
          this.hooks.hint(refusal ?? `Relâchez pour relier à « ${name} »${target.input === 'in' ? '' : ` (${inputName(target.input)})`}.`);
        }
        this.invalidate();
      } else if (framing) {
        if (!moved) return;
        const at = this.toGraph(moveEvent);
        this.band = [Math.min(start[0], at[0]), Math.min(start[1], at[1]), Math.max(start[0], at[0]), Math.max(start[1], at[1])];
        const inside = this.framed().length;
        this.hooks.hint(inside ? `Relâchez : ${inside} nœud${inside > 1 ? 's' : ''} dans le cadre s’ajoute${inside > 1 ? 'nt' : ''} à la sélection.` : 'Encadrez des nœuds pour les sélectionner ensemble.');
        this.invalidate();
      } else if (!node && !edge && moved) {
        this.scroll = [scroll[0] - (moveEvent.clientX - origin[0]), scroll[1] - (moveEvent.clientY - origin[1])];
        this.clamp();
        this.invalidate();
      }
    };
    const up = () => {
      this.canvas.removeEventListener('pointermove', move);
      const pulled = this.pull;
      this.pull = undefined;
      if (pulled) {
        if (pulled.target && !pulled.target.refusal) this.hooks.connect(pulled.from, pulled.target.id, pulled.target.input);
        else this.hooks.hint(pulled.target?.refusal ?? 'Fil relâché hors d’une entrée : rien n’est changé.');
        this.invalidate();
        return;
      }
      if (framing) {
        // Maj + click on the background keeps the selection as it is.
        if (!this.band) return;
        const ids = this.framed().map(item => item.id);
        this.band = undefined;
        this.invalidate();
        return this.hooks.frame(ids);
      }
      if (node) this.hooks.node(node.id, add);
      else if (edge) this.hooks.wire(edge);
      else if (!moved) { this.hooks.wire(undefined); this.hooks.node(undefined); }
    };
    this.canvas.addEventListener('pointermove', move);
    this.canvas.addEventListener('pointerup', up, { once: true });
    this.canvas.addEventListener('pointercancel', () => { this.canvas.removeEventListener('pointermove', move); this.pull = this.band = undefined; this.invalidate(); }, { once: true });
  }

  // ---- Drawing --------------------------------------------------------------------------------
  private cut(text: string, width: number) {
    const key = `${width}|${text}`;
    const known = this.widths.get(key);
    if (known !== undefined) return known;
    let shown = text;
    while (shown.length > 1 && this.context.measureText(shown).width > width) shown = `${shown.slice(0, -2).trimEnd()}…`;
    if (this.widths.size > 600) this.widths.clear();
    this.widths.set(key, shown);
    return shown;
  }

  /** A rounded box where the browser has them, a plain one otherwise (older browsers). */
  private box(x: number, y: number, w: number, h: number, radius: number | number[]) {
    if (typeof this.context.roundRect === 'function') this.context.roundRect(x, y, w, h, radius);
    else this.context.rect(x, y, w, h);
  }

  /** Same anchors and grab radius for both shapes, including when aiming a wire. */
  private port(x: number, y: number, type: WiringEdge['type'], radius = PORT) {
    const ctx = this.context;
    ctx.beginPath();
    if (type === 'number') ctx.rect(x - radius, y - radius, radius * 2, radius * 2);
    else ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private draw() {
    const started = performance.now();
    const { canvas, context: ctx, graph } = this;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const [width, height] = this.size();
    if (!width || !height) return;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    this.clamp();
    // The scale may follow the width of the panel: the atelier is told when it changes, not at each drawing.
    const scaling = `${this.scale}|${this.fit}`;
    if (scaling !== this.told) {
      this.told = scaling;
      this.hooks.scaled(this.scale, this.fit);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.back;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const k = ratio * this.scale;
    ctx.setTransform(k, 0, 0, k, -this.scroll[0] * ratio, -this.scroll[1] * ratio);
    const top = this.scroll[1] / this.scale;
    const bottom = top + height / this.scale;
    const live = this.live;

    ctx.textBaseline = 'middle';
    ctx.font = '600 11px system-ui, sans-serif';
    for (const group of graph.groups) {
      if (group.y > bottom || group.y + group.h < top) continue;
      const mid = group.y + WIRING.band / 2 - 2;
      const available = width / this.scale - WIRING.margin * 2;
      const legend = this.numbered && available >= 360;
      const titleWidth = legend ? Math.min(graph.width, available - 180) : graph.width;
      ctx.fillStyle = COLORS.band;
      ctx.fillText(this.cut(group.label.toUpperCase(), Math.max(120, titleWidth - WIRING.margin * 2)), WIRING.margin, mid);
      if (legend) {
        const right = available + this.scroll[0] / this.scale;
        ctx.strokeStyle = COLORS.back;
        ctx.lineWidth = 1;
        ctx.fillStyle = COLORS.boolean;
        this.port(right - 150, mid, 'boolean');
        ctx.fillText('Oui / non', right - 139, mid);
        ctx.fillStyle = COLORS.number;
        this.port(right - 68, mid, 'number');
        ctx.fillText('Nombre', right - 57, mid);
      }
      ctx.fillStyle = COLORS.bandLine;
      ctx.fillRect(WIRING.margin, group.y + WIRING.band - 6, Math.max(width / this.scale, graph.width) - WIRING.margin * 2, 1);
    }

    // What stands out: the nodes a search found, else the path of the node the pointer rests on.
    const lit = this.found ?? this.trace?.lit;
    const drop = this.drop;
    for (const edge of graph.edges) {
      const c = this.curve(edge);
      if (!c) continue;
      const aimed = drop?.edge?.to === edge.to && drop.edge.input === edge.input;
      const chosen = aimed || (this.chosenWire?.to === edge.to && this.chosenWire.input === edge.input);
      const on = live?.active(edge.from) === true;
      const along = lit !== undefined && lit.has(edge.from) && lit.has(edge.to);
      ctx.globalAlpha = lit && !along && !chosen ? DIM : 1;
      ctx.strokeStyle = chosen ? COLORS.chosen : live ? (on ? COLORS.live : COLORS.idle) : COLORS[edge.type];
      ctx.lineWidth = aimed ? 4 : chosen ? 3 : on || (along && this.trace) ? 2.5 : 1.6;
      ctx.setLineDash(edge.back ? [6, 4] : []);
      ctx.beginPath();
      ctx.moveTo(c[0], c[1]);
      ctx.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    const block = 'block' in graph ? graph.block : undefined;
    if (block) {
      ctx.fillStyle = COLORS.logic;
      ctx.fillRect(block.x, block.y, block.w, block.h);
      ctx.fillStyle = COLORS.text;
      ctx.fillText(block.title, block.x + 8, block.y + WIRING.head / 2);
    }
    const pull = this.pull;
    for (const node of graph.nodes) {
      if (node.y > bottom || node.y + node.h < top) continue;
      const row = node.x === block?.x;
      const chosen = node.id === this.chosen || this.extra.has(node.id);
      const landing = drop?.node === node.id;
      const marked = this.found?.has(node.id) === true;
      const base = lit && !lit.has(node.id) && !chosen && !landing ? DIM : 1;
      ctx.globalAlpha = base;
      ctx.fillStyle = COLORS.node;
      ctx.strokeStyle = chosen || landing ? COLORS.chosen : marked ? COLORS.live : COLORS.line;
      // In a multiple selection the active node, whose settings are on the right, has the thicker outline.
      ctx.lineWidth = node.id === this.chosen && this.extra.size ? 3 : chosen || landing || marked ? 2 : 1;
      ctx.setLineDash(landing ? [5, 3] : node.backstage ? [4, 3] : []);
      ctx.beginPath();
      this.box(node.x, node.y, node.w, node.h, row ? 0 : 5);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = row ? COLORS.node : COLORS[node.role];
      ctx.beginPath();
      this.box(node.x + 1, node.y + 1, node.w - 2, WIRING.head - 1, [4, 4, 0, 0]);
      ctx.fill();
      const value = live?.text(node.id);
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillStyle = COLORS.text;
      let room = node.w - 16;
      if (value !== undefined) {
        ctx.textAlign = 'right';
        ctx.fillStyle = live!.active(node.id) ? COLORS.live : COLORS.text;
        ctx.fillText(`${live!.forced(node.id) ? '⚑ ' : ''}${value}`, node.x + node.w - 9, node.y + WIRING.head / 2 + 1);
        room -= ctx.measureText(`${live!.forced(node.id) ? '⚑ ' : ''}${value}`).width + 8;
        ctx.fillStyle = COLORS.text;
        ctx.textAlign = 'left';
      }
      // The mark of the family the block comes from, the same as on the palette.
      const family = node.role === 'logic' ? familyOf(node.type) : undefined;
      if (family) drawMark(ctx, family, node.x + 7, node.y + WIRING.head / 2 - 5, 10);
      const indent = family ? 15 : 0;
      ctx.fillText(this.cut(node.label, Math.max(30, room - indent)), node.x + 8 + indent, node.y + WIRING.head / 2 + 1);
      ctx.font = '11px system-ui, sans-serif';
      if (!row && !node.inputs.length) {
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(this.cut(node.detail ? `${mechanismNames[node.type]} · ${node.detail}` : mechanismNames[node.type], node.w - 16), node.x + 8, node.y + WIRING.head + WIRING.row / 2);
      }
      node.inputs.forEach((input, index) => {
        const [x, y] = inputPoint(node, index);
        const aimed = pull?.target?.id === node.id && pull.target.input === input.name;
        // While a wire is pulled, the inputs that would refuse it fade.
        const open = !pull || (pull.from !== node.id && !this.hooks.refusal(pull.from, node.id, input.name));
        ctx.globalAlpha = open ? base : 0.3;
        ctx.fillStyle = COLORS.muted;
        // One input: the row says what the block does (« pendant 4 s »), its type when it has no setting.
        const alone = index === 0 && node.inputs.length === 1 && input.name === 'in';
        const name = alone ? node.detail ?? mechanismNames[node.type] : inputName(input.name);
        if (alone && node.detail) ctx.fillStyle = COLORS.detail;
        ctx.fillText(this.cut(name, node.w - 20), x + 10, y);
        if (index === 0 && !alone && node.detail) {
          // Several inputs: the setting stands right of the first one.
          const taken = ctx.measureText(name).width + 22;
          ctx.textAlign = 'right';
          ctx.fillStyle = COLORS.detail;
          ctx.fillText(this.cut(node.detail, Math.max(20, node.w - taken - 8)), node.x + node.w - 8, y);
          ctx.textAlign = 'left';
        }
        ctx.fillStyle = aimed ? (pull!.target!.refusal ? COLORS.refused : COLORS.chosen) : input.from ? COLORS[input.type] : COLORS.node;
        ctx.strokeStyle = COLORS[input.type];
        ctx.lineWidth = 1.5;
        this.port(x, y, input.type, aimed ? PORT + 2 : PORT);
        ctx.globalAlpha = base;
      });
      if (node.folded) {
        // Secondary commands nothing drives: one muted row, no port.
        ctx.fillStyle = COLORS.muted;
        ctx.globalAlpha = 0.7 * base;
        ctx.fillText(this.cut(`+ ${node.folded} autre${node.folded > 1 ? 's' : ''} commande${node.folded > 1 ? 's' : ''}`, node.w - 20), node.x + 10, inputPoint(node, node.inputs.length)[1]);
        ctx.globalAlpha = base;
      }
      if (node.output) {
        const [x, y] = outputPoint(node);
        ctx.fillStyle = COLORS[node.output];
        ctx.strokeStyle = COLORS.back;
        ctx.lineWidth = 1.5;
        this.port(x, y, node.output);
      }
      ctx.globalAlpha = 1;
    }

    if (pull) {
      const source = this.byId.get(pull.from);
      if (source) {
        const [x, y] = outputPoint(source);
        ctx.strokeStyle = pull.target?.refusal ? COLORS.refused : COLORS.chosen;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(pull.at[0], pull.at[1]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (this.band) {
      const [x1, y1, x2, y2] = this.band;
      ctx.fillStyle = COLORS.chosen;
      ctx.globalAlpha = 0.1;
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = COLORS.chosen;
      ctx.lineWidth = 1 / this.scale;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      ctx.setLineDash([]);
    }
    // How many nodes carry a signal right now (tests, and a glance at the level's state).
    if (live) canvas.dataset.active = String(graph.nodes.filter(node => live.active(node.id)).length);
    else delete canvas.dataset.active;
    this.lastDraw = performance.now() - started;
    canvas.dataset.drawMs = this.lastDraw.toFixed(2);
    canvas.dataset.scale = this.scale.toFixed(2);
  }
}
