import type { LoadingMode } from '../core/loading';
export type { LoadingMode } from '../core/loading';

const preference = 'agi-r-loading-v1';
let localMode: LoadingMode | undefined;

export function loadingMode(): LoadingMode {
  if (localMode) return localMode;
  try {
    const value = localStorage.getItem(preference);
    return value === 'eco' || value === 'fast' ? value : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveLoadingMode(mode: LoadingMode) {
  localMode = mode;
  try { localStorage.setItem(preference, mode); } catch { /* private or restricted browsing */ }
}

// Returns false on cancellation. Hidden documents wait for visibility before admitting optional work.
export function loadingSlot(signal: AbortSignal, economy: boolean): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false);
  return new Promise(resolve => {
    let cancel: (() => void) | undefined;
    function finish(allowed: boolean) {
      cancel?.();
      document.removeEventListener('visibilitychange', schedule);
      signal.removeEventListener('abort', abort);
      resolve(allowed);
    }
    function abort() { finish(false); }
    function schedule() {
      cancel?.();
      cancel = undefined;
      if (document.hidden) return;
      const ready = () => {
        if (document.hidden) return;
        finish(true);
      };
      if (economy && typeof window.requestIdleCallback === 'function') {
        const id = window.requestIdleCallback(ready, { timeout: 350 });
        cancel = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(ready, 0);
        cancel = () => window.clearTimeout(id);
      }
    }
    document.addEventListener('visibilitychange', schedule);
    signal.addEventListener('abort', abort, { once: true });
    schedule();
  });
}

/**
 * Loading screen of a level (`room.settings.loading`, docs/33 § 5): sent by the session as soon
 * as the room is known, so it shows from the level's first load. Plain texts only.
 */
export type LevelLoading = { readonly title?: string; readonly mode: 'mix' | 'level'; readonly texts: readonly string[] };

export type BootUpdate =
  | { state: 'loading'; text: string; level?: LevelLoading; /** How far this step is, 0 to 1, when it is known. */ progress?: number }
  | { state: 'ready' }
  | { state: 'error'; text: string };

export function reportBoot(host: HTMLElement, detail: BootUpdate) {
  host.dispatchEvent(new CustomEvent<BootUpdate>('agi-boot', { detail, bubbles: true }));
}

/**
 * Resolves once the browser has painted a frame (docs/32 § 6, C1): a loading card shown just
 * before a long synchronous step (freeing a session, building a scene, compiling shaders) is then
 * on screen during that step instead of being shown and hidden inside one frozen task. A hidden
 * tab paints nothing: a short timer then lets the load go on.
 */
/**
 * Breathing room for the Neural Boot (greg, 2026-12-13): a heavy synchronous step (building the
 * room, compiling its shaders, drawing it first) freezes the page, the mini-world with it. While a
 * boot asks for it (`data-neural-pace` on <html>), the load leaves it this long between two such
 * steps, so the player can move the ball between the freezes. Kept short (greg, 2026-12-25, docs/196): at
 * 450 ms, with gaps of 110 ms between slices, these waits were two thirds of a level's opening.
 */
export const BOOT_BREATH_MS = 120;
export const bootPacing = () => document.documentElement.dataset.neuralPace !== undefined;
/** Resolves after BOOT_BREATH_MS of boot frames, at once without a boot asking for it. */
export function breathe(): Promise<void> {
  if (!bootPacing() || document.hidden) return Promise.resolve();
  return new Promise(resolve => setTimeout(resolve, BOOT_BREATH_MS));
}

/**
 * Work cut in slices behind the boot (shaders linked one by one, textures sent one by one): a
 * slice runs this long at most, then the page gives the boot BOOT_SLICE_GAP_MS (two animation frames
 * at 60 Hz: one of the boot's, and the player's keys) before the next one.
 */
export const BOOT_SLICE_MS = 40;
export const BOOT_SLICE_GAP_MS = 35;
/** Resolves after one gap between two slices of work, at once without a boot asking for it. */
export function sliceGap(): Promise<void> {
  if (!bootPacing() || document.hidden) return Promise.resolve();
  return new Promise(resolve => setTimeout(resolve, BOOT_SLICE_GAP_MS));
}

export function nextPaint(): Promise<void> {
  return new Promise(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    // The frame callback runs before the paint; the task after it runs once the frame is out.
    requestAnimationFrame(() => setTimeout(finish, 0));
    setTimeout(finish, document.hidden ? 0 : 250);
  });
}
