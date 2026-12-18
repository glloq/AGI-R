import './panel-columns.css';

/**
 * The Lab's three parts (list and tools left, the work at the centre, the settings right), the
 * same controls everywhere (q. 800): a splitter to widen a side, a button on the edge of the
 * centre to fold it, both remembered on this machine. The Studio's own panels use it, and the
 * ateliers that lay out their own columns (Meshs, ZIA) too.
 */
export type Side = 'left' | 'right';
export type Remember = (key: string, value?: string) => string | undefined;

/** The Studio's memory of its layout (`agi-r-studio-<key>`); private mode: nothing is kept. */
export const rememberLayout: Remember = (key, value) => {
  try {
    if (value === undefined) return localStorage.getItem(`agi-r-studio-${key}`) ?? undefined;
    localStorage.setItem(`agi-r-studio-${key}`, value);
  } catch {
    // Private mode or blocked storage: the layout simply is not remembered.
  }
  return undefined;
};

export interface SplitterOptions {
  /** Memory key of the width (`<key>-width`). */
  key: string;
  /** The CSS variable on `grid` that holds the side's width. */
  variable: string;
  min: number;
  max: number;
  remember?: Remember;
}

/** The width of a side, read and set (the fold button slides it too: lot BUGS-1). */
export interface SideWidth {
  /** Narrowest width (px): pushed well past it, the side folds. */
  readonly min: number;
  /** The side's drawn width (px). */
  width(): number;
  /** Sets it, clamped to the side's limits, and remembers it. */
  resize(width: number): void;
}

/**
 * A vertical splitter between a side and the centre: dragged or moved with the arrows (20 px).
 * Returns the side's width, for the fold button that also resizes it.
 */
export function bindSplitter(splitter: HTMLElement, grid: HTMLElement, side: Side, options: SplitterOptions): SideWidth {
  const remember = options.remember ?? rememberLayout;
  const saved = Number(remember(`${options.key}-width`));
  if (saved >= options.min && saved <= options.max) grid.style.setProperty(options.variable, `${saved}px`);
  const resize = (width: number) => {
    const clamped = Math.round(Math.max(options.min, Math.min(options.max, width)));
    grid.style.setProperty(options.variable, `${clamped}px`);
    remember(`${options.key}-width`, String(clamped));
  };
  splitter.onpointerdown = event => {
    splitter.setPointerCapture(event.pointerId);
    const rect = grid.getBoundingClientRect();
    splitter.onpointermove = move => resize(side === 'left' ? move.clientX - rect.left : rect.right - move.clientX);
    splitter.onpointerup = () => { splitter.onpointermove = null; };
  };
  // The side's drawn width: its default may be a clamp() the variable does not resolve.
  const width = () => {
    const panel = side === 'left' ? splitter.previousElementSibling : splitter.nextElementSibling;
    return panel instanceof HTMLElement && panel.offsetWidth ? panel.offsetWidth : parseFloat(getComputedStyle(grid).getPropertyValue(options.variable)) || (options.min + options.max) / 2;
  };
  splitter.onkeydown = event => {
    const delta = (event.key === 'ArrowRight' ? 20 : event.key === 'ArrowLeft' ? -20 : 0) * (side === 'left' ? 1 : -1);
    if (!delta) return;
    event.preventDefault();
    resize(width() + delta);
  };
  return { min: options.min, width, resize };
}

/** What a fold button shows: a panel and an arrow (CSS turns it to open or to close). */
const EDGE_MARKUP = '<span class="edge-grip" aria-hidden="true"></span><svg class="edge-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg>';
/** Pixels the button must be slid before a release folds or opens the side. */
export const SLIDE_TO_TOGGLE = 24;

/**
 * A button on the edge of the centre that folds a side (q. 800): `attribute` is set on `target`
 * while the side is hidden; open by default, remembered. A click folds or opens it. Grabbed and
 * slid, it resizes an open side (`size`, lot BUGS-1, greg 2026-12-16: sliding it used to fold the
 * panel), and pulls a folded one out. Its look follows the state (`data-open`): a tab stuck to an
 * open panel with an arrow that closes it, a handle with an arrow that opens it when folded.
 */
export function bindPanelToggle(toggle: HTMLButtonElement, side: Side, target: HTMLElement, attribute: string, key: string, remember: Remember = rememberLayout, size?: SideWidth): void {
  const label = toggle.getAttribute('aria-label') ?? '';
  toggle.classList.add('studio-edge', `studio-edge-${side}`, 'panel-edge');
  toggle.dataset.edgeSide = side;
  toggle.innerHTML = EDGE_MARKUP;
  const isOpen = () => toggle.getAttribute('aria-pressed') === 'true';
  const apply = (visible: boolean) => {
    target.toggleAttribute(attribute, !visible);
    toggle.setAttribute('aria-pressed', String(visible));
    toggle.setAttribute('aria-expanded', String(visible));
    toggle.dataset.open = String(visible);
    toggle.title = visible && size ? `Fermer : ${label} (clic) ; glisser le bouton pour élargir ou réduire`
      : `${visible ? 'Fermer' : 'Ouvrir'} : ${label} (clic, ou glisser le bouton ${(side === 'left') === visible ? 'vers la gauche' : 'vers la droite'})`;
  };
  const set = (visible: boolean) => {
    apply(visible);
    remember(`${key}-hidden`, String(!visible));
  };
  apply(remember(`${key}-hidden`) !== 'true');
  // Grab and slide: the button follows the pointer; past SLIDE_TO_TOGGLE the release decides.
  let start: number | undefined;
  let slid = false;
  /** Width of the open side when the slide began: the slide resizes it. */
  let from: number | undefined;
  toggle.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    start = event.clientX;
    slid = false;
    from = size && isOpen() ? size.width() : undefined;
    toggle.setPointerCapture(event.pointerId);
  });
  toggle.addEventListener('pointermove', event => {
    if (start === undefined) return;
    const dx = event.clientX - start;
    if (Math.abs(dx) > 4) slid = true;
    if (!slid) return;
    if (from !== undefined && size) {
      // Away from the side widens it, towards it narrows it (pushed well past its minimum, it folds).
      size.resize(from + (side === 'left' ? dx : -dx));
      toggle.dataset.resizing = '';
      return;
    }
    toggle.dataset.sliding = '';
    toggle.style.setProperty('--edge-slide', `${Math.max(-64, Math.min(64, dx))}px`);
  });
  const release = (event: PointerEvent) => {
    if (start === undefined) return;
    // « Pull » = away from the side (the panel comes out); negative = pushed back towards it.
    const dx = event.clientX - start;
    const pull = side === 'left' ? dx : -dx;
    start = undefined;
    delete toggle.dataset.sliding;
    delete toggle.dataset.resizing;
    toggle.style.removeProperty('--edge-slide');
    if (!slid) return;
    if (from !== undefined && size) {
      // Pushed well past the narrowest width: the side folds, as a click would.
      if (from + pull < size.min - 2 * SLIDE_TO_TOGGLE) set(false);
      from = undefined;
      return;
    }
    if (isOpen() && pull <= -SLIDE_TO_TOGGLE) set(false);
    else if (!isOpen() && pull >= SLIDE_TO_TOGGLE) set(true);
  };
  toggle.addEventListener('pointerup', release);
  toggle.addEventListener('pointercancel', release);
  toggle.addEventListener('click', event => {
    // A slide is not a click: the release already decided.
    if (slid) { slid = false; event.preventDefault(); return; }
    set(!isOpen());
  });
}

export interface ColumnSide {
  /** Default on first open only, before a saved preference. */
  initiallyCollapsed?: boolean;
  /** Name read by a screen reader on the splitter and the fold button. */
  label: string;
  min: number;
  max: number;
}

export interface ThreeColumnsOptions {
  /** Memory prefix, e.g. `meshs`: `meshs-left-width`, `meshs-right-hidden`… */
  key: string;
  left: ColumnSide;
  right: ColumnSide;
}

/**
 * Lays out an atelier's own three parts like the Studio's: `left`, `center` and `right` become the
 * columns of `grid` (splitters between them), the fold buttons sit on the centre's edges. The
 * grid carries `data-cols-hide-left` / `-right` while a side is folded.
 */
export function threeColumns(grid: HTMLElement, left: HTMLElement, center: HTMLElement, right: HTMLElement, options: ThreeColumnsOptions): void {
  grid.classList.add('panel-columns');
  grid.dataset.panelColumns = options.key;
  left.classList.add('panel-columns-side');
  right.classList.add('panel-columns-side');
  center.classList.add('panel-columns-center');
  const sides = { left, right } as const;
  const widths: Partial<Record<Side, SideWidth>> = {};
  const splitters = (['left', 'right'] as const).map(side => {
    const splitter = document.createElement('div');
    splitter.className = 'studio-splitter panel-columns-splitter';
    splitter.dataset.colsSplitter = side;
    splitter.setAttribute('role', 'separator');
    splitter.setAttribute('aria-orientation', 'vertical');
    splitter.setAttribute('aria-label', `Largeur : ${options[side].label}`);
    splitter.tabIndex = 0;
    widths[side] = bindSplitter(splitter, grid, side, { key: `${options.key}-${side}`, variable: `--cols-${side}`, min: options[side].min, max: options[side].max });
    return splitter;
  });
  grid.replaceChildren(left, splitters[0]!, center, splitters[1]!, right);
  for (const side of ['left', 'right'] as const) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'panel-columns-edge';
    toggle.dataset.colsToggle = side;
    toggle.setAttribute('aria-label', options[side].label);
    center.append(toggle);
    const remember: Remember = (key, value) => rememberLayout(key, value)
      ?? (value === undefined && key.endsWith('-hidden') && options[side].initiallyCollapsed ? 'true' : undefined);
    bindPanelToggle(toggle, side, grid, `data-cols-hide-${side}`, `${options.key}-${side}`, remember, widths[side]);
    sides[side].dataset.colsSide = side;
  }
}
