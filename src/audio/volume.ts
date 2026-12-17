/**
 * Overall volume of the game's sounds, 0 to 2 (100 % = 1), chosen by the player in « Réglages »
 * and kept by the browser. The sound players read it when they open their context and follow it
 * when it changes. No dependency: the page layout and the players share it without pulling either.
 */
const KEY = 'agi-r-volume';
const listeners = new Set<(volume: number) => void>();
let current: number | undefined;

export const MAX_VOLUME = 2;

function clamp(value: number) {
  return Number.isFinite(value) ? Math.min(MAX_VOLUME, Math.max(0, value)) : 1;
}

/** The overall volume; `set` keeps a new one and tells the players. */
export function masterVolume(set?: number): number {
  if (set !== undefined) {
    current = clamp(set);
    try { localStorage.setItem(KEY, String(current)); } catch { /* this page only */ }
    for (const listener of listeners) listener(playedVolume());
    return current;
  }
  if (current === undefined) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* storage refused */ }
    current = saved === null ? 1 : clamp(Number(saved));
  }
  return current;
}

const MUTED_KEY = 'agi-r-muted';
let muted: boolean | undefined;

/**
 * The sound cut (lot JOUEUR-1, greg 2026-12-16): « Couper le son » in the gear of the game. Kept
 * apart from the volume, so that the sound comes back at the level the player chose.
 */
export function soundMuted(set?: boolean): boolean {
  if (set !== undefined) {
    muted = set;
    try {
      if (set) localStorage.setItem(MUTED_KEY, '1');
      else localStorage.removeItem(MUTED_KEY);
    } catch { /* this page only */ }
    for (const listener of listeners) listener(playedVolume());
    return muted;
  }
  if (muted === undefined) {
    try { muted = localStorage.getItem(MUTED_KEY) === '1'; } catch { muted = false; }
  }
  return muted;
}

/** The volume the game plays at: the overall volume, or 0 while the sound is cut. */
export function playedVolume(): number {
  return soundMuted() ? 0 : masterVolume();
}

/** Follows the volume played (overall volume and sound cut); returns the function that stops following it. */
export function onMasterVolume(listener: (volume: number) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
