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
  | { state: 'loading'; text: string; level?: LevelLoading }
  | { state: 'ready' }
  | { state: 'error'; text: string };

export function reportBoot(host: HTMLElement, detail: BootUpdate) {
  host.dispatchEvent(new CustomEvent<BootUpdate>('agi-boot', { detail, bubbles: true }));
}

const robotDetailKey = 'agi-r-robot-detail-v1';
let localRobotDetail: boolean | undefined;

export function robotDetail() {
  if (localRobotDetail !== undefined) return localRobotDetail;
  // The low-poly R-01 is the default; the detailed GLB (4 777 triangles) is opt-in.
  try { return localStorage.getItem(robotDetailKey) === 'detailed'; } catch { return false; }
}

export function saveRobotDetail(detailed: boolean) {
  localRobotDetail = detailed;
  try { localStorage.setItem(robotDetailKey, detailed ? 'detailed' : 'light'); } catch { /* storage unavailable */ }
}

/**
 * Resolves once the browser has painted a frame (docs/32 § 6, C1): a loading card shown just
 * before a long synchronous step (freeing a session, building a scene, compiling shaders) is then
 * on screen during that step instead of being shown and hidden inside one frozen task. A hidden
 * tab paints nothing: a short timer then lets the load go on.
 */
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
