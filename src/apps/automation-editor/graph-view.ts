import { mechanismNames } from '../../content/inspector-profile';
import { inputName, inputPoint, outputPoint, WIRING, type WiringEdge, type WiringGraph, type WiringNode } from '../../content/wiring-graph';

/** What the graph asks of the atelier: it draws and reads gestures, it changes nothing itself. */
export interface GraphHooks {
  /** A node was pressed (undefined: the background). */
  node(id: string | undefined): void;
  wire(edge: WiringEdge | undefined): void;
  /** A wire pulled from an output was dropped on an input. */
  connect(from: string, to: string, input: string): void;
  /** Why this wire would be refused (undefined: it may be made). */
  refusal(from: string, to: string, input: string): string | undefined;
  hint(text: string): void;
}
/** Values of the level while it plays: shown on the nodes and along the wires. */
export interface LiveValues {
  text(id: string): string | undefined;
  active(id: string): boolean;
  forced(id: string): boolean;
}

const COLORS = {
  back: '#0f1921', band: '#8fa3ad', bandLine: '#22323d', node: '#1a2833', line: '#3d535e', text: '#dfe8ee', muted: '#8fa3ad',
  sensor: '#2c6b62', logic: '#454b78', actuator: '#84572a', chosen: '#f0c27a',
  boolean: '#58c7b5', number: '#d7a464', idle: '#3d535e', live: '#a8f5e6', refused: '#c96a5c', detail: '#c8d3b0',
} as const;
const PORT = 5;
const GRAB = 11;

/**
 * The wiring graph on a 2D canvas (docs/41 § 5). Drawn when something changes, never in a loop:
 * a still graph costs nothing. Scrolls and fits; a wire is pulled from an output to an input.
 */
export class GraphView {
  private readonly context: CanvasRenderingContext2D;
  private graph: WiringGraph = { nodes: [], edges: [], groups: [], width: 0, height: 0 };
  private byId = new Map<string, WiringNode>();
  private scale = 1;
  private scroll: [number, number] = [0, 0];
  private chosen: string | undefined;
  private chosenWire: WiringEdge | undefined;
  private live: LiveValues | undefined;
  private editable = true;
  private fit = false;
  private pending = 0;
  private pull: { from: string; at: [number, number]; target?: { id: string; input: string; refusal?: string } } | undefined;
  private readonly widths = new Map<string, string>();
  /** Milliseconds of the last drawing (diagnostic, read by the measurements). */
  lastDraw = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly hooks: GraphHooks, signal: AbortSignal) {
    this.context = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', event => this.down(event), { signal });
    canvas.addEventListener('wheel', event => {
      const before = [...this.scroll];
      this.scrollBy(event.shiftKey ? event.deltaY : event.deltaX, event.shiftKey ? 0 : event.deltaY);
      // The page keeps the wheel when the graph has nothing more to show that way.
      if (before[0] !== this.scroll[0] || before[1] !== this.scroll[1]) event.preventDefault();
    }, { signal, passive: false });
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
    this.byId = new Map(graph.nodes.map(node => [node.id, node]));
    if (this.chosenWire && !graph.edges.some(edge => edge.to === this.chosenWire!.to && edge.input === this.chosenWire!.input && edge.from === this.chosenWire!.from)) this.chosenWire = undefined;
    this.canvas.dataset.nodes = String(graph.nodes.length);
    this.canvas.dataset.edges = String(graph.edges.length);
    this.canvas.dataset.groups = String(graph.groups.length);
    this.invalidate();
  }
  setLive(live: LiveValues | undefined) { this.live = live; this.invalidate(); }
  setFit(fit: boolean) { this.fit = fit; this.invalidate(); }
  select(id: string | undefined, reveal = false) {
    if (this.chosen === id && !reveal) return;
    this.chosen = id;
    this.canvas.dataset.chosen = id ?? '';
    const node = id ? this.byId.get(id) : undefined;
    if (node && reveal) this.reveal(node);
    this.invalidate();
  }
  selectWire(edge: WiringEdge | undefined) { this.chosenWire = edge; this.invalidate(); }
  get wire() { return this.chosenWire; }

  /** One drawing at the next frame, however many changes ask for it. */
  invalidate() {
    if (this.pending) return;
    this.pending = requestAnimationFrame(() => { this.pending = 0; this.draw(); });
  }
  dispose() { if (this.pending) cancelAnimationFrame(this.pending); }

  private size(): [number, number] { return [this.canvas.clientWidth, this.canvas.clientHeight]; }
  private toScreen([x, y]: readonly number[]) { return [Math.round(x! * this.scale - this.scroll[0]), Math.round(y! * this.scale - this.scroll[1])]; }
  private toGraph(event: PointerEvent): [number, number] {
    const box = this.canvas.getBoundingClientRect();
    return [(event.clientX - box.left + this.scroll[0]) / this.scale, (event.clientY - box.top + this.scroll[1]) / this.scale];
  }
  private clamp() {
    const [width, height] = this.size();
    this.scale = this.fit && this.graph.width > 0 ? Math.max(0.5, Math.min(1, width / this.graph.width)) : 1;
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
    if (!inside) this.scroll = [left - (width - node.w * this.scale) / 2, top - (height - node.h * this.scale) / 2];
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
    this.canvas.focus();
    this.canvas.setPointerCapture(event.pointerId);
    const start = this.toGraph(event);
    const output = this.editable ? this.outputAt(start) : undefined;
    const node = output ? undefined : this.nodeAt(start);
    const edge = output || node ? undefined : this.edgeAt(start);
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
      if (node) this.hooks.node(node.id);
      else if (edge) this.hooks.wire(edge);
      else if (!moved) { this.hooks.wire(undefined); this.hooks.node(undefined); }
    };
    this.canvas.addEventListener('pointermove', move);
    this.canvas.addEventListener('pointerup', up, { once: true });
    this.canvas.addEventListener('pointercancel', () => { this.canvas.removeEventListener('pointermove', move); this.pull = undefined; this.invalidate(); }, { once: true });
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
      ctx.fillStyle = COLORS.band;
      ctx.fillText(this.cut(group.label.toUpperCase(), Math.max(120, graph.width - WIRING.margin * 2)), WIRING.margin, group.y + WIRING.band / 2 - 2);
      ctx.fillStyle = COLORS.bandLine;
      ctx.fillRect(WIRING.margin, group.y + WIRING.band - 6, Math.max(width / this.scale, graph.width) - WIRING.margin * 2, 1);
    }

    for (const edge of graph.edges) {
      const c = this.curve(edge);
      if (!c) continue;
      const chosen = this.chosenWire?.to === edge.to && this.chosenWire.input === edge.input;
      const on = live?.active(edge.from) === true;
      ctx.strokeStyle = chosen ? COLORS.chosen : live ? (on ? COLORS.live : COLORS.idle) : COLORS[edge.type];
      ctx.lineWidth = chosen ? 3 : on ? 2.5 : 1.6;
      ctx.setLineDash(edge.back ? [6, 4] : []);
      ctx.beginPath();
      ctx.moveTo(c[0], c[1]);
      ctx.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const pull = this.pull;
    for (const node of graph.nodes) {
      if (node.y > bottom || node.y + node.h < top) continue;
      const chosen = node.id === this.chosen;
      ctx.fillStyle = COLORS.node;
      ctx.strokeStyle = chosen ? COLORS.chosen : COLORS.line;
      ctx.lineWidth = chosen ? 2 : 1;
      ctx.setLineDash(node.backstage ? [4, 3] : []);
      ctx.beginPath();
      this.box(node.x, node.y, node.w, node.h, 5);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS[node.role];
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
      ctx.fillText(this.cut(node.label, Math.max(30, room)), node.x + 8, node.y + WIRING.head / 2 + 1);
      ctx.font = '11px system-ui, sans-serif';
      if (!node.inputs.length) {
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(this.cut(node.detail ? `${mechanismNames[node.type]} · ${node.detail}` : mechanismNames[node.type], node.w - 16), node.x + 8, node.y + WIRING.head + WIRING.row / 2);
      }
      node.inputs.forEach((input, index) => {
        const [x, y] = inputPoint(node, index);
        const aimed = pull?.target?.id === node.id && pull.target.input === input.name;
        // While a wire is pulled, the inputs that would refuse it fade.
        const open = !pull || (pull.from !== node.id && !this.hooks.refusal(pull.from, node.id, input.name));
        ctx.globalAlpha = open ? 1 : 0.3;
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
        ctx.beginPath();
        ctx.arc(x, y, aimed ? PORT + 2 : PORT, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 1;
      });
      if (node.folded) {
        // Secondary commands nothing drives: one muted row, no port.
        ctx.fillStyle = COLORS.muted;
        ctx.globalAlpha = 0.7;
        ctx.fillText(this.cut(`+ ${node.folded} autre${node.folded > 1 ? 's' : ''} commande${node.folded > 1 ? 's' : ''}`, node.w - 20), node.x + 10, inputPoint(node, node.inputs.length)[1]);
        ctx.globalAlpha = 1;
      }
      if (node.output) {
        const [x, y] = outputPoint(node);
        ctx.fillStyle = COLORS[node.output];
        ctx.strokeStyle = COLORS.back;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, PORT, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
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
    // How many nodes carry a signal right now (tests, and a glance at the level's state).
    if (live) canvas.dataset.active = String(graph.nodes.filter(node => live.active(node.id)).length);
    else delete canvas.dataset.active;
    this.lastDraw = performance.now() - started;
    canvas.dataset.drawMs = this.lastDraw.toFixed(2);
  }
}
