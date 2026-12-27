import type { GraphicsProfile } from '../core/graphics-profiles';
import type { Room } from '../content/room';
import type { BootUpdate } from '../loading/browser';
import { warmPlayPrograms, warmupKey } from '../rendering/play-warmup';

/** Without a gesture for this long, the author is thinking (ms). */
const IDLE_MS = 2000;
/** Once started, a gesture holds it for this long only: each step is short (ms). */
const HOLD_MS = 500;
const CHECK_MS = 1000;
/** After a level comes on screen: its robot, pictures and panels are still arriving (ms). */
const SETTLE_MS = 2000;
const GESTURES = ['pointerdown', 'pointermove', 'wheel', 'keydown'] as const;

/**
 * Prepares the first « Tester » while the author does nothing (docs/154): once per level and set of
 * lights, stopped by any scene change, held by any gesture. `room`: the edited room, undefined when
 * the editor is not on screen. Automated browsers go without it (`agi-r-play-warmup` = `on` asks
 * for it): on a machine without a graphics card, it would run between two steps of every test.
 */
export function mountPlayWarmup(stage: HTMLElement, room: () => Room | undefined, profile: () => GraphicsProfile) {
  let asked: string | null = null;
  try { asked = localStorage.getItem('agi-r-play-warmup'); } catch { /* storage refused: the default */ }
  if (asked === 'off' || (navigator.webdriver && asked !== 'on')) return { stop: () => undefined, dispose: () => undefined };
  let last = performance.now();
  let run: AbortController | undefined;
  let seen: Room | undefined;
  let done = '';
  /** The level is on screen: an opening is no rest, preparing under it made it longer (docs/196). */
  let opened = false;
  const gesture = () => { last = Math.max(last, performance.now()); };
  const boot = (event: Event) => {
    opened = (event as CustomEvent<BootUpdate>).detail.state === 'ready';
    if (opened) last = performance.now() + SETTLE_MS;
  };
  stage.addEventListener('agi-boot', boot);
  for (const name of GESTURES) window.addEventListener(name, gesture, { capture: true, passive: true });
  const thinking = (since = IDLE_MS) => performance.now() - last >= since && !document.hidden;
  const pause = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });
  /** A breath for the page, then as long as the author is busy. */
  const idle = async () => {
    do await pause(thinking(HOLD_MS) ? 16 : 200); while (!thinking(HOLD_MS) && run);
  };
  const check = () => {
    const current = room();
    if (run || !opened || !current || current === seen || !thinking()) return;
    seen = current;
    const look = profile();
    const key = warmupKey(current, look);
    if (key === done) return;
    const mine = run = new AbortController();
    stage.dataset.playWarmup = 'running';
    void warmPlayPrograms(current, look, idle, mine.signal)
      .then(programs => {
        if (mine.signal.aborted) return;
        done = key;
        // Diagnostic for the tests: how many programs the first test will not wait for.
        stage.dataset.playWarmup = String(programs);
      })
      // Only a head start: the test links what is missing by itself, as before.
      .catch(error => { console.warn('Préparation de « Tester » abandonnée', error); stage.dataset.playWarmup = 'failed'; done = key; })
      .finally(() => { if (run === mine) run = undefined; });
  };
  const timer = setInterval(check, CHECK_MS);
  const stop = () => {
    if (!run) return;
    run.abort();
    run = undefined;
    seen = undefined;
    delete stage.dataset.playWarmup;
  };
  return {
    /** Another scene, « Tester » or « Éditer »: the view on screen is about to give its renderer back. */
    stop,
    dispose() {
      stop();
      clearInterval(timer);
      stage.removeEventListener('agi-boot', boot);
      for (const name of GESTURES) window.removeEventListener(name, gesture, { capture: true });
    },
  };
}
