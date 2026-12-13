import { planBounds } from '../../content/floor-plan';
import { storeyCount, storeyLabel, storeyPlan } from '../../content/floor-plan-storeys';
import type { FloorPlan } from '../../content/room';
import './plan-panel.css';
import { drawPlan, type PlanOverlay } from './render';
import { fitView, panBy, toGround, toScreen, zoomAt, type CanvasSize, type PlanView } from './view';

/*
 * A plan of the level in a panel of an atelier (lot PV-1, docs/91): the plan of one storey drawn
 * on demand (never per frame), dragged to slide, the wheel to zoom, a double click to see it all,
 * and the storeys in a list when there are several. What the atelier shows over it (objects,
 * wires, a selection) is its own drawing (`draw`); a click without a drag gives it the ground point
 * (`pick`). The 2D plan is the Lab's light view: an atelier that only needs to point at things
 * shows this instead of the 3D view (greg, 2026-12-13).
 */

export interface PlanPanelHost {
  /** The plan of the whole building (undefined: the room has none, the panel says so). */
  plan(): FloorPlan | undefined;
  /** More of the overlay of `drawPlan` for a storey (objects, selection…). */
  overlay?(storey: number): Partial<PlanOverlay>;
  /** Drawn over the plan, in CSS pixels; `at` turns a ground point into a point of the canvas. */
  draw?(ctx: CanvasRenderingContext2D, storey: number, at: (x: number, z: number) => [number, number], view: PlanView): void;
  /** A click without a drag at a ground point of a storey. */
  pick?(x: number, z: number, storey: number, event: PointerEvent): void;
  /** The text of the tip under the pointer (undefined: no tip). */
  tip?(x: number, z: number, storey: number): string | undefined;
  /**
   * A press at a ground point (PV-3): true when the host takes it (an object to drag): the pointer
   * then goes to `move` and `drop` instead of sliding the plan. Without a drag, `drop` gets `moved` false.
   */
  grab?(x: number, z: number, storey: number, event: PointerEvent): boolean;
  move?(x: number, z: number, event: PointerEvent): void;
  drop?(x: number, z: number, moved: boolean, event: PointerEvent): void;
}

export interface PlanPanel {
  readonly element: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  /** Draws again (after a change of the plan or of what is drawn over it). */
  render(): void;
  /** Shows the whole storey again. */
  fit(): void;
  /** The ground point under a point of the page (client pixels), on the storey shown. */
  groundAt(clientX: number, clientY: number): [number, number] | undefined;
  /** Shows a ground point of a storey: its storey, and the plan slid to it when it is out of sight. */
  reveal(x: number, z: number, storey: number): void;
  storey: number;
  dispose(): void;
}

const ZOOM_STEP = 1.15;

export function mountPlanPanel(host: PlanPanelHost, className = ''): PlanPanel {
  const element = document.createElement('div');
  element.className = `plan-panel ${className}`.trim();
  element.dataset.planPanel = '';
  const canvas = document.createElement('canvas');
  canvas.className = 'plan-panel-canvas';
  canvas.setAttribute('role', 'img');
  // Focusable: the keys of the view (R, arrows, Suppr, Ctrl+Z) reach the editor from the plan.
  canvas.tabIndex = 0;
  const bar = document.createElement('div');
  bar.className = 'plan-panel-bar';
  const storeys = document.createElement('select');
  storeys.dataset.planPanelStorey = '';
  storeys.setAttribute('aria-label', 'Étage montré');
  storeys.title = 'Étage montré sur le plan';
  const fitButton = document.createElement('button');
  fitButton.type = 'button';
  fitButton.dataset.planPanelFit = '';
  fitButton.textContent = 'Tout voir';
  fitButton.title = 'Voir tout l’étage (double clic sur le plan)';
  bar.append(storeys, fitButton);
  const tip = document.createElement('div');
  tip.className = 'plan-panel-tip';
  tip.hidden = true;
  const empty = document.createElement('p');
  empty.className = 'plan-panel-empty';
  empty.textContent = 'Cette salle n’a pas de plan d’étage : ouvrez le plan 2D (bouton Plan en haut) pour en créer un.';
  empty.hidden = true;
  element.append(canvas, bar, tip, empty);

  let storey = 0;
  let drawnOnce = false;
  let view: PlanView | undefined;
  /** The storey the view was fitted to: an edited plan keeps the view, another storey refits. */
  let fittedTo: { storey: number } | undefined;
  let drag: { x: number; y: number; moved: boolean; held?: boolean } | undefined;
  const size = (): CanvasSize => ({ width: canvas.clientWidth || 400, height: canvas.clientHeight || 260 });

  function storeyShown(plan: FloorPlan) {
    return storeyCount(plan) > 1 ? storeyPlan(plan, storey) : plan;
  }

  function syncStoreys(plan: FloorPlan | undefined) {
    const count = plan ? storeyCount(plan) : 1;
    if (storey >= count) storey = 0;
    storeys.hidden = count < 2;
    const key = plan ? Array.from({ length: count }, (_, index) => storeyLabel(plan, index)).join('|') : '';
    if (storeys.dataset.key !== key) {
      storeys.dataset.key = key;
      storeys.replaceChildren(...(plan ? Array.from({ length: count }, (_, index) => new Option(storeyLabel(plan, index), String(index))) : []));
    }
    storeys.value = String(storey);
  }

  function render() {
    const plan = host.plan();
    syncStoreys(plan);
    empty.hidden = plan !== undefined;
    canvas.hidden = plan === undefined;
    canvas.dataset.planStorey = String(storey);
    if (!plan || !element.isConnected) return;
    drawnOnce = true;
    const { width, height } = size();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const shown = storeyShown(plan);
    if (!view || fittedTo?.storey !== storey) {
      view = fitView({ width, height }, shown.rooms.length ? planBounds(shown) : planBounds(plan), 0.6);
    }
    fittedTo = { storey };
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawPlan(ctx, { width, height }, view, shown, { step: 0, ...(host.overlay?.(storey) ?? {}) });
    const current = view;
    host.draw?.(ctx, storey, (x, z) => toScreen(current, { width, height }, x, z), current);
  }

  function fit() {
    view = undefined;
    render();
  }

  const ground = (event: PointerEvent | MouseEvent): [number, number] | undefined => {
    if (!view) return undefined;
    const rect = canvas.getBoundingClientRect();
    return toGround(view, size(), event.clientX - rect.left, event.clientY - rect.top);
  };

  const lifetime = new AbortController();
  const { signal } = lifetime;
  /**
   * The canvas's own gestures, taken on the window before anything else: the panel may sit in the
   * stage of the 3D view, whose editor listens to every canvas of the stage (a 3D pick under a
   * plan click). The plan answers its pointer alone; its keys still reach the editor (R, arrows…).
   */
  const on = <K extends 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel' | 'pointerleave' | 'wheel' | 'dblclick' | 'contextmenu'>(type: K, handler: (event: WindowEventMap[K]) => void, passive = true) => {
    window.addEventListener(type, event => {
      // A panel dropped with its page (a tab of a dialog drawn again) lets go of the window.
      if (drawnOnce && !element.isConnected) { dispose(); return; }
      if (event.target !== canvas) return;
      event.stopPropagation();
      handler(event);
    }, { capture: true, passive, signal });
  };
  storeys.addEventListener('change', () => { storey = Number(storeys.value) || 0; render(); }, { signal });
  fitButton.addEventListener('click', fit, { signal });
  on('dblclick', fit);
  on('pointerdown', event => {
    if (event.button !== 0 && event.button !== 1 && event.button !== 2) return;
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
    const at = event.button === 0 ? ground(event) : undefined;
    const held = at !== undefined && host.grab?.(at[0], at[1], storey, event) === true;
    drag = { x: event.clientX, y: event.clientY, moved: event.button !== 0, held };
  });
  on('contextmenu', event => event.preventDefault(), false);
  on('pointermove', event => {
    if (drag?.held) {
      if (Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y) > 3) drag.moved = true;
      const at = drag.moved ? ground(event) : undefined;
      if (at) host.move?.(at[0], at[1], event);
      return;
    }
    if (drag && view) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      if (drag.moved) {
        view = panBy(view, dx, dy);
        drag.x = event.clientX;
        drag.y = event.clientY;
        tip.hidden = true;
        render();
      }
      return;
    }
    const at = ground(event);
    const text = at && host.tip?.(at[0], at[1], storey);
    tip.hidden = !text;
    if (!text) return;
    const rect = canvas.getBoundingClientRect();
    tip.textContent = text;
    tip.style.left = `${event.clientX - rect.left + 14}px`;
    tip.style.top = `${event.clientY - rect.top + 10}px`;
  });
  canvas.addEventListener('pointerleave', () => { tip.hidden = true; }, { signal });
  on('pointerup', event => {
    const moved = drag?.moved ?? true;
    const held = drag?.held === true;
    drag = undefined;
    if (held) {
      const at = ground(event);
      if (at) host.drop?.(at[0], at[1], moved, event);
      return;
    }
    if (moved || event.button !== 0) return;
    const at = ground(event);
    if (at) host.pick?.(at[0], at[1], storey, event);
  });
  on('pointercancel', event => {
    const held = drag?.held === true;
    drag = undefined;
    // A drag given up: the host puts the object back where it was.
    if (held) host.drop?.(Number.NaN, Number.NaN, false, event);
  });
  on('wheel', event => {
    if (!view) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    view = zoomAt(view, size(), event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, event.clientX - rect.left, event.clientY - rect.top);
    render();
  }, false);
  // A new size of the panel (the atelier's height changed): drawn again at the new size.
  const resize = new ResizeObserver(() => render());
  resize.observe(canvas);
  function dispose() { lifetime.abort(); resize.disconnect(); element.remove(); }

  function groundAt(clientX: number, clientY: number): [number, number] | undefined {
    if (!view) return undefined;
    const rect = canvas.getBoundingClientRect();
    return toGround(view, size(), clientX - rect.left, clientY - rect.top);
  }
  function reveal(x: number, z: number, onStorey: number) {
    if (onStorey !== storey) {
      storey = onStorey;
      // The new storey is fitted first, then slid to the point if it is still out of sight.
      render();
    }
    if (!view) return render();
    const { width, height } = size();
    const [px, pz] = toScreen(view, { width, height }, x, z);
    const margin = 40;
    if (px < margin || pz < margin || px > width - margin || pz > height - margin) view = { ...view, x, z };
    render();
  }

  return {
    element, canvas, render, fit, groundAt, reveal,
    get storey() { return storey; },
    set storey(value: number) { if (value !== storey) { storey = value; render(); } },
    dispose,
  };
}
