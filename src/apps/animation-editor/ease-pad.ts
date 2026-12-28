import { addCurvePoint, curveGrid, fitCurve, moveCurvePoint, removeCurvePoint, strokeGrid } from '../../content/animation/draw-curve';
import { ease, type DrawnCurve } from '../../content/animation/easing';
import { el } from '../dom';
import { spoken } from './fields';

/** What the pad shows of the way: below the start, above the end (a longer curve widens it). */
const LOW = -0.4;
const HIGH = 1.4;
const SVG = 'http://www.w3.org/2000/svg';
/** A press that moves less than this (px) is a click. */
const CLICK = 4;
const STEP = 0.02;

/**
 * The pad where a curve is drawn (docs/227): time to the right, the way upwards, from the previous
 * key (lower line) to this one (upper line). A stroke in the frame draws the curve over the time it
 * covers; a click adds a point; a point is dragged, removed by a double click or « Suppr ». Each
 * gesture is one change (one undo step), Échap gives a gesture up.
 */
export function easePad(points: DrawnCurve, change: (points: DrawnCurve) => void, say: (text: string) => void): HTMLElement {
  const low = Math.min(LOW, ...points.map(point => point[1] - 0.1));
  const high = Math.max(HIGH, ...points.map(point => point[1] + 0.1));
  const x = (t: number) => t * 100;
  const y = (v: number) => (high - v) / (high - low) * 100;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const guides = document.createElementNS(SVG, 'path');
  guides.setAttribute('class', 'anim-curve-guides');
  guides.setAttribute('d', `M0 ${y(0)}H100M0 ${y(1)}H100`);
  const line = document.createElementNS(SVG, 'path');
  line.setAttribute('class', 'anim-curve-line');
  svg.append(guides, line);
  const trace = (values: readonly number[]) => line.setAttribute('d', values.map((value, index) => `${index ? 'L' : 'M'}${x(index / (values.length - 1)).toFixed(1)} ${y(value).toFixed(2)}`).join(''));
  const draw = (curve: DrawnCurve) => trace(Array.from({ length: 101 }, (_, index) => ease(curve, index / 100)));
  draw(points);

  const pad = el('div', { className: 'anim-ease-pad' });
  pad.dataset.animEasePad = String(points.length);
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'Courbe dessinée');
  pad.append(svg);
  const at = (event: PointerEvent): [number, number] => {
    const box = pad.getBoundingClientRect();
    const share = (value: number, size: number) => Math.max(0, Math.min(1, value / (size || 1)));
    return [share(event.clientX - box.left, box.width), high - share(event.clientY - box.top, box.height) * (high - low)];
  };
  const put = (next: DrawnCurve | string) => (typeof next === 'string' ? say(next) : change(next));
  const remove = (index: number) => {
    const next = removeCurvePoint(points, index);
    // The panel drawn again gives the focus back by its key: to a point that is still there.
    if (typeof next !== 'string') dots[Math.min(index, next.length - 1)]!.focus({ preventScroll: true });
    put(next);
  };

  /** Follows one press until its release; Échap or a lost pointer gives it up. */
  function follow(event: PointerEvent, move: (event: PointerEvent) => void, done: (moved: boolean) => void) {
    event.preventDefault();
    event.stopPropagation();
    // Held by what was pressed: a double click on a point stays the point's.
    const held = event.currentTarget as HTMLElement;
    held.setPointerCapture(event.pointerId);
    const listening = new AbortController();
    const { signal } = listening;
    let moved = false;
    const giveUp = () => { listening.abort(); draw(points); place(points); };
    held.addEventListener('pointermove', next => {
      moved ||= Math.hypot(next.clientX - event.clientX, next.clientY - event.clientY) >= CLICK;
      if (moved) move(next);
    }, { signal });
    held.addEventListener('pointerup', () => { listening.abort(); done(moved); }, { signal });
    held.addEventListener('pointercancel', giveUp, { signal });
    window.addEventListener('keydown', key => {
      if (key.key !== 'Escape') return;
      key.preventDefault();
      key.stopPropagation();
      giveUp();
    }, { signal, capture: true });
  }

  pad.onpointerdown = event => {
    if (event.button !== 0) return;
    let last = at(event);
    let grid = curveGrid(points);
    follow(event, move => {
      const next = at(move);
      grid = strokeGrid(grid, last, next);
      last = next;
      trace(grid);
    }, moved => {
      if (moved) put(fitCurve(grid));
      else put(addCurvePoint(points, ...last));
    });
  };

  const dots = points.map((point, index) => {
    const dot = el('span', { className: 'anim-ease-dot', tabIndex: 0 });
    dot.dataset.animEaseDot = String(index);
    dot.dataset.key = `ease.point.${index}`;
    dot.setAttribute('role', 'slider');
    dot.setAttribute('aria-label', `Point ${index + 1} de la courbe`);
    dot.setAttribute('aria-valuemin', String(Math.round(low * 100)));
    dot.setAttribute('aria-valuemax', String(Math.round(high * 100)));
    dot.onpointerdown = event => {
      if (event.button !== 0) return;
      let next = points;
      dot.focus({ preventScroll: true });
      follow(event, move => {
        next = moveCurvePoint(points, index, ...at(move));
        draw(next);
        place(next);
      }, moved => { if (moved) put(next); });
    };
    dot.ondblclick = event => { event.stopPropagation(); remove(index); };
    dot.onkeydown = event => {
      const [right, up] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key] ?? [0, 0];
      const out = event.key === 'Delete' || event.key === 'Backspace';
      if (!right && !up && !out) return;
      // The timeline has its own arrows and « Suppr ».
      event.preventDefault();
      event.stopPropagation();
      if (out) remove(index);
      else put(moveCurvePoint(points, index, point[0] + right! * STEP, point[1] + up! * STEP));
    };
    return dot;
  });
  function place(curve: DrawnCurve) {
    dots.forEach((dot, index) => {
      const [t, v] = curve[index]!;
      dot.style.left = `${x(t)}%`;
      dot.style.top = `${y(v)}%`;
      dot.setAttribute('aria-valuenow', String(Math.round(v * 100)));
      const text = `${spoken(Math.round(t * 100))} % du temps, ${spoken(Math.round(v * 100))} % du chemin`;
      dot.setAttribute('aria-valuetext', text);
      dot.title = `${text} (tirer : déplacer, double-clic ou Suppr : retirer)`;
    });
  }
  place(points);
  pad.append(...dots);
  return pad;
}
