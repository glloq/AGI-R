import type { BootUpdate, LevelLoading } from './browser';
import { bootTransmissions, shuffleBag } from './transmissions';

/** Duration of the star's revolution; the CSS animations of the letters follow it (index.html). */
const ORBIT_MS = 650;
/** One fictional transmission every 6 s while a load is visible. */
export const TRANSMISSION_INTERVAL_MS = 6000;
/** Compact card: transmissions only once a load lasts this long (never delays the game). */
export const COMPACT_TRANSMISSION_DELAY_MS = 1500;

export type BootScreen = { update(state: BootUpdate['state'], level?: LevelLoading): void };

/**
 * Boot screen of the document (`#boot` of index.html): the approved V5 logo is animated once, at
 * the first start; once the engine is first ready the screen becomes the compact card for every
 * later load (scene, room, test). Real loading states only: no simulated progress, no delay.
 */
export function mountBootScreen(boot: HTMLElement, options: { compact?: boolean } = {}): BootScreen {
  const finishLogo = animateLogo(boot.querySelector<HTMLElement>('.boot-logo-screen')!);
  const transmissions = mountTransmissions(boot);
  let firstStart = true;
  // The game starts behind the Neural Boot (lot NB): this screen is the compact card from the start.
  if (options.compact) {
    firstStart = false;
    finishLogo();
    boot.classList.add('boot--compact');
  }
  return {
    update(state, level) {
      // An error settles the logo at once (no endless twinkle next to the message).
      if (state === 'error') finishLogo();
      if (state === 'ready' && firstStart) {
        firstStart = false;
        finishLogo();
        boot.classList.add('boot--compact');
      }
      transmissions(state, level);
    },
  };
}

/** Starts the intro (star orbit + letters); returns a function that settles the logo at once. */
function animateLogo(screen: HTMLElement): () => void {
  const trace = screen.querySelector<SVGPathElement>('#orbitTrace')!;
  const reveal = screen.querySelector<SVGPathElement>('#orbitMaskStroke')!;
  const star = screen.querySelector<SVGGElement>('#orbitStar')!;
  const arcs = screen.querySelector<SVGGElement>('#orbitArcs')!;
  const length = trace.getTotalLength();
  const end = trace.getPointAtLength(length);
  // The reveal mask uses the very same geometry as the visible trace. The two tapered accents are
  // already in index.html (tools/generate-boot-accents.mjs): sampling them here cost ~70 ms
  // before the game's code was requested.
  reveal.setAttribute('d', trace.getAttribute('d')!);
  for (const path of [trace, reveal]) path.style.strokeDasharray = `${length} ${length}`;

  const render = (fraction: number) => {
    const distance = length * fraction;
    const point = fraction === 1 ? end : trace.getPointAtLength(distance);
    trace.style.strokeDashoffset = reveal.style.strokeDashoffset = String(length - distance);
    star.setAttribute('transform', `translate(${point.x} ${point.y})`);
    star.style.opacity = '1';
    arcs.style.opacity = fraction === 0 ? '0' : '1';
  };
  const settle = () => {
    render(1);
    screen.classList.remove('run');
    screen.classList.add('done');
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    settle();
    return () => {};
  }
  let frame = 0;
  render(0);
  // The class starts the CSS animations in the same frame as the orbit, so both stay in step.
  screen.classList.add('run');
  const begin = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - begin) / ORBIT_MS));
    render(t);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    settle();
  };
}

/**
 * Order of the texts while a level is loading: the level's own texts in the author's order, then
 * (`mix`) the game's shuffled transmissions, or (`level`) the level's texts again. Pure.
 */
export function levelSequence(level: LevelLoading, global: () => string): () => string {
  let index = 0;
  return () => {
    if (!level.texts.length) return global();
    if (index < level.texts.length) return level.texts[index++]!;
    if (level.mode === 'mix') return global();
    index = 1;
    return level.texts[0]!;
  };
}

/**
 * Rotation of the fictional transmissions: first text at once (full screen) or after
 * COMPACT_TRANSMISSION_DELAY_MS (compact card), then every 6 s. Stops when the engine is ready, on
 * an error (the error stays alone) and while the tab is hidden. Never touches the real status.
 * A level with its own loading screen (docs/33 § 5) replaces the label and shows its first text at
 * once, from its very first load, without ever delaying the game.
 */
function mountTransmissions(boot: HTMLElement): (state: BootUpdate['state'], level?: LevelLoading) => void {
  const panel = boot.querySelector<HTMLElement>('.boot-transmission')!;
  const output = panel.querySelector<HTMLElement>('[data-boot-transmission]')!;
  const label = panel.querySelector<HTMLElement>('.boot-transmission-label')!;
  const defaultLabel = label.textContent ?? '';
  const global = shuffleBag(bootTransmissions());
  let next = global;
  let loading = false;
  let timer: number | undefined;

  const stop = () => {
    window.clearTimeout(timer);
    timer = undefined;
  };
  const show = () => {
    output.classList.remove('boot-message-enter');
    output.textContent = next();
    void output.offsetWidth; // restarts the short fade-in
    output.classList.add('boot-message-enter');
  };
  const tick = () => {
    panel.hidden = false;
    show();
    timer = window.setTimeout(tick, TRANSMISSION_INTERVAL_MS);
  };
  const schedule = () => {
    if (!loading || document.hidden || timer !== undefined) return;
    if (!panel.hidden) timer = window.setTimeout(tick, TRANSMISSION_INTERVAL_MS);
    else if (boot.classList.contains('boot--compact')) timer = window.setTimeout(tick, COMPACT_TRANSMISSION_DELAY_MS);
    else tick();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  });
  return (state, level) => {
    const wasLoading = loading;
    loading = state === 'loading';
    if (loading) {
      if (!wasLoading) {
        panel.hidden = true;
        // A new load starts with the game's transmissions until a level declares its own.
        next = global;
        label.textContent = defaultLabel;
        delete boot.dataset.levelLoading;
      }
      if (level) {
        next = levelSequence(level, global);
        label.textContent = level.title ?? defaultLabel;
        boot.dataset.levelLoading = '';
        if (level.texts.length && !document.hidden) {
          stop();
          tick();
          return;
        }
      }
      schedule();
    } else {
      stop();
      panel.hidden = true;
    }
  };
}
