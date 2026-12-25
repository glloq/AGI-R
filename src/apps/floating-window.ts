import './floating-window.css';

/**
 * A small window over the 3D view of the Studio, not modal: the view keeps its clicks around it.
 * It is moved by its title bar (pointer or arrow keys on the title), kept inside its stage, and
 * remembered per `key` for the next visit. « − » folds it to its title bar. « Tracés » used it
 * until lot TT-1 (its controls are now in the left panel); kept for the animated assemblies (greg
 * 2026-12-12: a reference key and a far key on an axis, and a slider to try the move between them).
 */
export interface FloatingWindow {
  readonly root: HTMLElement;
  readonly body: HTMLElement;
  readonly title: HTMLElement;
  show(on: boolean): void;
  /** Puts it back inside its stage (after the stage changed size). */
  clamp(): void;
}

const MARGIN = 6;
const STEP = 16;

function stored(key: string): { x: number; y: number; folded: boolean } | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(`agi-r.window.${key}`) ?? 'null') as unknown;
    if (value && typeof value === 'object' && Number.isFinite((value as { x: unknown }).x) && Number.isFinite((value as { y: unknown }).y)) {
      const { x, y, folded } = value as { x: number; y: number; folded?: unknown };
      return { x, y, folded: folded === true };
    }
  } catch {
    // Storage refused (private mode): the window starts at its default place.
  }
  return undefined;
}

export function createFloatingWindow(stage: HTMLElement, options: { key: string; title: string; label: string; x: number; y: number; onClose?: () => void }): FloatingWindow {
  const root = document.createElement('section');
  root.className = 'floating-window';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'false');
  root.setAttribute('aria-label', options.label);
  root.dataset.window = options.key;
  root.innerHTML = `
    <header class="floating-window-head">
      <span class="floating-window-grip" aria-hidden="true">⠿</span>
      <h2 class="floating-window-title" tabindex="0" title="Glisser pour déplacer la fenêtre (ou flèches du clavier)"></h2>
      <button type="button" class="floating-window-fold" data-window-fold aria-label="Replier" title="Replier la fenêtre">−</button>
      <button type="button" class="floating-window-close" data-window-close aria-label="Fermer" title="Fermer (quitte l’outil)">×</button>
    </header>
    <div class="floating-window-body"></div>`;
  stage.append(root);
  const head = root.querySelector<HTMLElement>('.floating-window-head')!;
  const title = root.querySelector<HTMLElement>('.floating-window-title')!;
  const body = root.querySelector<HTMLElement>('.floating-window-body')!;
  const fold = root.querySelector<HTMLButtonElement>('[data-window-fold]')!;
  const close = root.querySelector<HTMLButtonElement>('[data-window-close]')!;
  title.textContent = options.title;
  close.hidden = !options.onClose;
  close.onclick = () => options.onClose?.();

  const saved = stored(options.key);
  let x = saved?.x ?? options.x;
  let y = saved?.y ?? options.y;
  let folded = saved?.folded ?? false;
  const save = () => {
    try {
      localStorage.setItem(`agi-r.window.${options.key}`, JSON.stringify({ x: Math.round(x), y: Math.round(y), folded }));
    } catch {
      // Not kept: nothing else changes.
    }
  };
  const place = () => {
    // A stage not laid out yet would push the window into its corner for good.
    if (!stage.clientHeight) return;
    const maxX = Math.max(MARGIN, stage.clientWidth - root.offsetWidth - MARGIN);
    const maxY = Math.max(MARGIN, stage.clientHeight - head.offsetHeight - MARGIN);
    x = Math.min(maxX, Math.max(MARGIN, x));
    y = Math.min(maxY, Math.max(MARGIN, y));
    root.style.left = `${x}px`;
    root.style.top = `${y}px`;
    // The body never runs off the bottom of the stage: it scrolls instead.
    body.style.maxHeight = `${Math.max(80, stage.clientHeight - y - head.offsetHeight - MARGIN * 2)}px`;
  };
  const setFolded = (on: boolean) => {
    folded = on;
    root.classList.toggle('is-folded', on);
    fold.textContent = on ? '+' : '−';
    fold.setAttribute('aria-label', on ? 'Déplier' : 'Replier');
    fold.title = on ? 'Déplier la fenêtre' : 'Replier la fenêtre';
    place();
  };
  fold.onclick = () => {
    setFolded(!folded);
    save();
  };

  let drag: { pointer: number; dx: number; dy: number } | undefined;
  head.addEventListener('pointerdown', event => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    drag = { pointer: event.pointerId, dx: event.clientX - x, dy: event.clientY - y };
    head.setPointerCapture(event.pointerId);
    root.classList.add('is-dragged');
    event.preventDefault();
  });
  head.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    x = event.clientX - drag.dx;
    y = event.clientY - drag.dy;
    place();
  });
  const drop = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    drag = undefined;
    root.classList.remove('is-dragged');
    save();
  };
  head.addEventListener('pointerup', drop);
  head.addEventListener('pointercancel', drop);
  title.addEventListener('keydown', event => {
    const moves: Record<string, [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };
    const move = moves[event.key];
    if (!move) return;
    x += move[0];
    y += move[1];
    place();
    save();
    event.preventDefault();
    event.stopPropagation();
  });
  // Clicks and keys in the window are the window's: the view behind does not get them.
  for (const type of ['pointerdown', 'wheel', 'contextmenu'] as const) root.addEventListener(type, event => event.stopPropagation());
  root.addEventListener('keydown', event => event.stopPropagation());
  new ResizeObserver(() => { if (!root.hidden) place(); }).observe(stage);
  setFolded(folded);

  return {
    root,
    body,
    title,
    show(on: boolean) {
      if (root.hidden !== on) return;
      root.hidden = !on;
      if (on) place();
    },
    clamp: place,
  };
}
