import type { BootUpdate } from './browser';
import { bootTransmissions, shuffleBag } from './transmissions';

/** Duration of the star's revolution; the CSS animations of the letters follow it (index.html). */
const ORBIT_MS = 650;
/** One fictional transmission every 6 s while a load is visible. */
export const TRANSMISSION_INTERVAL_MS = 6000;
/** Compact card: transmissions only once a load lasts this long (never delays the game). */
export const COMPACT_TRANSMISSION_DELAY_MS = 1500;

export type BootScreen = { update(state: BootUpdate['state']): void };

/**
 * Boot screen of the document (`#boot` of index.html): the approved V5 logo is animated once, at
 * the first start; once the engine is first ready the screen becomes the compact card for every
 * later load (scene, room, test). Real loading states only: no simulated progress, no delay.
 */
export function mountBootScreen(boot: HTMLElement): BootScreen {
  const finishLogo = animateLogo(boot.querySelector<HTMLElement>('.boot-logo-screen')!);
  const transmissions = mountTransmissions(boot);
  let firstStart = true;
  return {
    update(state) {
      // An error settles the logo at once (no endless twinkle next to the message).
      if (state === 'error') finishLogo();
      if (state === 'ready' && firstStart) {
        firstStart = false;
        finishLogo();
        boot.classList.add('boot--compact');
      }
      transmissions(state);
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
  // The reveal mask uses the very same geometry as the visible trace.
  reveal.setAttribute('d', trace.getAttribute('d')!);
  arcs.append(accent(trace, length, 0.19, 0.51, 12), accent(trace, length, 0.68, 0.995, 12));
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

/** One of the two tapered accents of the logo, sampled along the orbit between two fractions. */
function accent(route: SVGPathElement, length: number, start: number, end: number, maxWidth: number) {
  const left: string[] = [];
  const right: string[] = [];
  const count = 64;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const d = (start + (end - start) * t) * length;
    const p = route.getPointAtLength(d);
    const before = route.getPointAtLength(Math.max(0, d - 0.25));
    const after = route.getPointAtLength(Math.min(length, d + 0.25));
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const l = Math.hypot(dx, dy) || 1;
    const w = maxWidth * 0.5 * Math.pow(Math.sin(Math.PI * t), 0.75);
    left.push(`${(p.x - dy / l * w).toFixed(2)} ${(p.y + dx / l * w).toFixed(2)}`);
    right.push(`${(p.x + dy / l * w).toFixed(2)} ${(p.y - dx / l * w).toFixed(2)}`);
  }
  const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  shape.setAttribute('d', `M${[...left, ...right.reverse()].join(' L')} Z`);
  return shape;
}

/**
 * Rotation of the fictional transmissions: first text at once (full screen) or after
 * COMPACT_TRANSMISSION_DELAY_MS (compact card), then every 6 s. Stops when the engine is ready, on
 * an error (the error stays alone) and while the tab is hidden. Never touches the real status.
 */
function mountTransmissions(boot: HTMLElement): (state: BootUpdate['state']) => void {
  const panel = boot.querySelector<HTMLElement>('.boot-transmission')!;
  const output = panel.querySelector<HTMLElement>('[data-boot-transmission]')!;
  const next = shuffleBag(bootTransmissions());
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
  return state => {
    const wasLoading = loading;
    loading = state === 'loading';
    if (loading) {
      if (!wasLoading) panel.hidden = true;
      schedule();
    } else {
      stop();
      panel.hidden = true;
    }
  };
}
