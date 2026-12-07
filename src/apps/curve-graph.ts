import './curve-graph.css';
import { el } from './dom';

/**
 * A graph of curves over time whose keys are points to drag (docs/36 § 12.7, docs/39 § 10.5,
 * docs/53 § 7.6 ter): the gestures of R-01, the keys tracks of « Animer » and the clips of the
 * moving parts of Meshs share it. It draws, it reports; the caller owns the values, the steps,
 * the bounds and the document.
 *
 * - **Curves**: polylines on a 1000 × 100 view box, each on its own scale (`range`: its value at
 *   the bottom and at the top, drawn from 95 % to 5 % of the height); upright lines at the keys.
 * - **Points**: one per key on each curve given. Dragged up or down, the point follows the pointer
 *   (`propose` takes a raw value to the one the key would take, with the curve then); released,
 *   `commit` writes it; released without moving, `choose`. Échap during the drag: `cancel`.
 * - **Keyboard** on a point (one tab stop: the chosen key's points): ↑ ↓ `step`, ← → `move`.
 * - **Graph**: a press moves the play head (`seek`); with `scrub`, a drag goes on moving it.
 *
 * The focus of a point survives the caller's renders: `restore()` after one gives it back to the
 * point of the same name, unless the author has put the focus elsewhere.
 */
export type CurvePoints = readonly (readonly [number, number])[];

export interface GraphCurve {
  readonly id: string;
  readonly colour: string;
  readonly points: CurvePoints;
  /** Values drawn at the bottom and at the top of the graph. */
  readonly range: readonly [number, number];
  /** Shown faded (another curve is shown alone): no points. */
  readonly faded?: boolean;
}

export interface GraphPoint {
  readonly curve: string;
  readonly key: number;
  readonly t: number;
  readonly value: number;
  /** Unique among the points of the graph: the data attribute's value, and what keeps the focus. */
  readonly name: string;
  readonly label: string;
  readonly min?: number;
  readonly max?: number;
  /** Text of a value: unit included (title and screen readers). */
  readonly text: (value: number) => string;
  readonly active: boolean;
  /** Why the point cannot change (a locked track), if it cannot. */
  readonly locked?: string;
}

export interface GraphHandlers {
  /** The value the key would take for a raw value from the pointer (step, bounds), and its curve then. */
  propose(point: GraphPoint, raw: number, fine: boolean): { value: number; points?: CurvePoints };
  /** Pressed on a point, before any move (stop a preview playing, for instance). */
  press?(point: GraphPoint): void;
  /** Shown during the drag (a pose on the robot), nothing written. */
  show?(point: GraphPoint, value: number): void;
  /** Released after a drag that changed the value: write it (one undo step). */
  commit(point: GraphPoint, value: number): void;
  /** Released without a change: the key chosen. */
  choose(point: GraphPoint): void;
  /** Échap during a drag. */
  cancel(point: GraphPoint): void;
  /** ↑ (1) or ↓ (-1), by a step (`fine`: a tenth). */
  step(point: GraphPoint, direction: 1 | -1, fine: boolean): void;
  /** ← (-1) or → (1): the point of the key before or after on the same curve. */
  move(point: GraphPoint, direction: 1 | -1): void;
  /** A locked point was pressed or stepped. */
  refused?(point: GraphPoint): void;
  /** The play head asked at this instant (a press on the graph). */
  seek?(seconds: number): void;
}

export interface CurveGraphOptions {
  /** Seconds the width spans. */
  readonly span: number;
  readonly curves: readonly GraphCurve[];
  readonly points: readonly GraphPoint[];
  /** Instants of the keys (upright lines), and which are chosen. */
  readonly keys: readonly { readonly t: number; readonly active: boolean }[];
  /** Name of the data attribute of the points, camel case (`animCurveDot`: `data-anim-curve-dot`). */
  readonly pointData: string;
  readonly label: string;
  readonly handlers: GraphHandlers;
  /** A drag on the graph keeps moving the play head (else a press only). */
  readonly scrub?: boolean;
  /** A line at 0 on each curve's scale where it is in range (for scales centred on rest). */
  readonly zero?: boolean;
}

const SVG = 'http://www.w3.org/2000/svg';
const toY = (range: readonly [number, number], value: number) => {
  const [low, high] = range;
  const y = high > low ? 95 - ((value - low) / (high - low)) * 90 : 50;
  return Math.min(100, Math.max(0, y));
};
const svgPoints = (points: CurvePoints, span: number, range: readonly [number, number]) =>
  points.map(([t, value]) => `${((t / span) * 1000).toFixed(1)},${toY(range, value).toFixed(2)}`).join(' ');

/** Keeps the focus of a graph's point across the renders of its owner. */
export class CurveFocus {
  private name: string | undefined;
  constructor(private readonly pointData: string, private readonly root: () => ParentNode = () => document) {}

  /** The point to focus after the next renders. */
  keep(name: string) { this.name = name; }
  /** Forgotten (the focus went elsewhere). */
  forget() { this.name = undefined; }
  /** Gives the focus back to the kept point, unless it is on another control. */
  restore() {
    if (!this.name) return;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected && !(active instanceof HTMLElement && active.dataset[this.pointData] !== undefined)) return;
    this.root().querySelector<HTMLElement>(`[data-${this.pointData.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}="${this.name}"]`)?.focus({ preventScroll: true });
  }
}

/** The graph (a plot of a 1000 × 100 SVG with its points over it); `head` moves the play head line. */
export function curveGraph(options: CurveGraphOptions, focus: CurveFocus): { element: HTMLElement; svg: SVGSVGElement; head: (seconds: number | undefined) => void } {
  const { span, handlers } = options;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', options.label);
  svg.classList.add('curve-graph-svg');
  const line = (x1: number, y1: number, x2: number, y2: number, className: string) => {
    const item = document.createElementNS(SVG, 'line');
    for (const [name, value] of [['x1', x1], ['y1', y1], ['x2', x2], ['y2', y2]] as const) item.setAttribute(name, String(value));
    item.setAttribute('class', className);
    svg.append(item);
    return item;
  };
  if (options.zero) {
    for (const range of new Set(options.curves.map(curve => `${curve.range[0]},${curve.range[1]}`))) {
      const [low, high] = range.split(',').map(Number) as [number, number];
      if (low < 0 && high > 0) line(0, toY([low, high], 0), 1000, toY([low, high], 0), 'curve-graph-zero');
    }
  }
  for (const key of options.keys) if (key.t <= span) line((key.t / span) * 1000, 0, (key.t / span) * 1000, 100, key.active ? 'curve-graph-key is-active' : 'curve-graph-key');
  const paths = new Map<string, SVGPolylineElement>();
  for (const curve of options.curves) {
    const path = document.createElementNS(SVG, 'polyline');
    path.setAttribute('points', svgPoints(curve.points, span, curve.range));
    path.setAttribute('class', 'curve-graph-line');
    path.setAttribute('stroke', curve.colour);
    path.dataset.channel = curve.id;
    if (curve.faded) path.setAttribute('opacity', '0.15');
    svg.append(path);
    paths.set(curve.id, path);
  }
  const headLine = line(0, 0, 0, 100, 'curve-graph-head');
  headLine.style.display = 'none';
  const head = (seconds: number | undefined) => {
    headLine.style.display = seconds === undefined ? 'none' : '';
    const x = String((Math.min(seconds ?? 0, span) / span) * 1000);
    headLine.setAttribute('x1', x);
    headLine.setAttribute('x2', x);
  };
  if (handlers.seek) {
    const seek = handlers.seek;
    const at = (clientX: number) => {
      const rect = svg.getBoundingClientRect();
      return Math.round(Math.min(span, Math.max(0, ((clientX - rect.left) / (rect.width || 1)) * span)) * 100) / 100;
    };
    svg.onpointerdown = event => {
      if (event.button !== 0) return;
      event.preventDefault();
      seek(at(event.clientX));
      if (!options.scrub) return;
      svg.setPointerCapture(event.pointerId);
      svg.onpointermove = move => seek(at(move.clientX));
      svg.onpointerup = () => { svg.onpointermove = null; svg.onpointerup = null; };
    };
  }

  const plot = el('div', { className: 'curve-graph' });
  plot.append(svg);
  const curves = new Map(options.curves.map(curve => [curve.id, curve]));
  const tabStop = options.points.find(point => point.active) ?? options.points[0];
  for (const point of options.points) {
    const curve = curves.get(point.curve);
    if (!curve || point.t > span) continue;
    const dot = el('span', { className: 'curve-graph-dot' });
    dot.dataset[options.pointData] = point.name;
    dot.style.setProperty('--curve', curve.colour);
    if (point.active) dot.dataset.active = '';
    const place = (value: number) => {
      dot.style.left = `${(point.t / span) * 100}%`;
      dot.style.top = `${toY(curve.range, value)}%`;
      dot.setAttribute('aria-valuenow', String(value));
      dot.setAttribute('aria-valuetext', point.text(value));
      dot.title = `${point.label} : ${point.text(value)}${point.locked ? ` (${point.locked})` : ' (glisser : changer, Ctrl : plus fin)'}`;
    };
    place(point.value);
    dot.setAttribute('role', 'slider');
    dot.setAttribute('aria-label', point.label);
    if (point.min !== undefined) dot.setAttribute('aria-valuemin', String(point.min));
    if (point.max !== undefined) dot.setAttribute('aria-valuemax', String(point.max));
    if (point.locked) dot.setAttribute('aria-disabled', 'true');
    // One tab stop: the chosen key's points (the first point when no key is chosen).
    dot.tabIndex = point.active || point === tabStop ? 0 : -1;
    const keys = (press: KeyboardEvent) => {
      const vertical = press.key === 'ArrowUp' || press.key === 'ArrowDown';
      if (!vertical && press.key !== 'ArrowLeft' && press.key !== 'ArrowRight') return;
      press.preventDefault();
      press.stopPropagation();
      focus.keep(point.name);
      if (!vertical) handlers.move(point, press.key === 'ArrowLeft' ? -1 : 1);
      else if (point.locked) handlers.refused?.(point);
      else handlers.step(point, press.key === 'ArrowUp' ? 1 : -1, press.ctrlKey || press.metaKey);
      focus.restore();
    };
    dot.onkeydown = keys;
    dot.onblur = event => {
      const next = event.relatedTarget;
      if (next && !(next instanceof HTMLElement && next.dataset[options.pointData] !== undefined)) focus.forget();
    };
    dot.onpointerdown = event => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      focus.keep(point.name);
      if (point.locked) {
        handlers.refused?.(point);
        focus.restore();
        return;
      }
      handlers.press?.(point);
      dot.setPointerCapture(event.pointerId);
      dot.focus({ preventScroll: true });
      const height = plot.getBoundingClientRect().height || 1;
      const [low, high] = curve.range;
      const y0 = event.clientY;
      let value = point.value;
      let moved = false;
      const end = () => {
        dot.onpointermove = null;
        dot.onpointerup = null;
        dot.onpointercancel = null;
        dot.onkeydown = keys;
        delete dot.dataset.dragging;
      };
      dot.onpointermove = move => {
        moved ||= Math.abs(move.clientY - y0) > 2;
        if (!moved) return;
        const proposed = handlers.propose(point, point.value - ((move.clientY - y0) / height) * ((high - low) / 0.9), move.ctrlKey || move.metaKey);
        value = proposed.value;
        place(value);
        if (proposed.points) paths.get(curve.id)?.setAttribute('points', svgPoints(proposed.points, span, curve.range));
        handlers.show?.(point, value);
        dot.dataset.dragging = '';
      };
      dot.onpointerup = () => {
        end();
        if (moved && value !== point.value) handlers.commit(point, value);
        else handlers.choose(point);
        focus.restore();
      };
      dot.onpointercancel = () => { end(); handlers.cancel(point); };
      dot.onkeydown = press => {
        if (press.key !== 'Escape') return;
        press.preventDefault();
        press.stopPropagation();
        if (dot.hasPointerCapture(event.pointerId)) dot.releasePointerCapture(event.pointerId);
        end();
        handlers.cancel(point);
        focus.restore();
      };
    };
    plot.append(dot);
  }
  return { element: plot, svg, head };
}
