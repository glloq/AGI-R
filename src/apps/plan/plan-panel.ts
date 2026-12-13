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
}

export interface PlanPanel {
  readonly element: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  /** Draws again (after a change of the plan or of what is drawn over it). */
  render(): void;
  /** Shows the whole storey again. */
  fit(): void;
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
  let view: PlanView | undefined;
  /** The storey the view was fitted to: an edited plan keeps the view, another storey refits. */
  let fittedTo: { storey: number } | undefined;
  let drag: { x: number; y: number; moved: boolean } | undefined;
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
  storeys.addEventListener('change', () => { storey = Number(storeys.value) || 0; render(); }, { signal });
  fitButton.addEventListener('click', fit, { signal });
  canvas.addEventListener('dblclick', fit, { signal });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.button !== 1 && event.button !== 2) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, moved: event.button !== 0 };
  }, { signal });
  canvas.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  canvas.addEventListener('pointermove', event => {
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
  }, { signal });
  canvas.addEventListener('pointerleave', () => { tip.hidden = true; }, { signal });
  canvas.addEventListener('pointerup', event => {
    const moved = drag?.moved ?? true;
    drag = undefined;
    if (moved || event.button !== 0) return;
    const at = ground(event);
    if (at) host.pick?.(at[0], at[1], storey, event);
  }, { signal });
  canvas.addEventListener('pointercancel', () => { drag = undefined; }, { signal });
  canvas.addEventListener('wheel', event => {
    if (!view) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    view = zoomAt(view, size(), event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, event.clientX - rect.left, event.clientY - rect.top);
    render();
  }, { passive: false, signal });
  // A new size of the panel (the atelier's height changed): drawn again at the new size.
  const resize = new ResizeObserver(() => render());
  resize.observe(canvas);

  return {
    element, canvas, render, fit,
    get storey() { return storey; },
    set storey(value: number) { if (value !== storey) { storey = value; render(); } },
    dispose() { lifetime.abort(); resize.disconnect(); element.remove(); },
  };
}
