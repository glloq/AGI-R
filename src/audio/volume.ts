/**
 * Overall volume of the game's sounds, 0 to 2 (100 % = 1), chosen by the player in « Réglages »
 * and kept by the browser. The sound players read it when they open their context and follow it
 * when it changes. No dependency: the page layout and the players share it without pulling either.
 */
const KEY = 'agi-r-volume';
const listeners = new Set<(volume: number) => void>();
let current: number | undefined;

export const MAX_VOLUME = 2;

/**
 * Gain of the master at 100 % volume. It was 0.6, which left the recipes (0.06 to 0.2) around
 * −30 dBFS: too quiet on laptop speakers. The limiter after it keeps several sounds from clipping.
 */
export const MASTER_GAIN = 2;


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

const VOICE_KEY = 'agi-r-voice-volume';
let voices: number | undefined;

/**
 * Loudness of the AIs' voices before any setting (VOIX-3, greg 2026-12-20: « très fort par
 * défaut »). The speech is made with peaks at 0.85, then went through the master (×2): about four
 * times louder than the loudest effects. At this level her words sit with the game's sounds.
 */
export const SPEECH_LEVEL = 0.3;

/**
 * « Voix des IA » in « Réglages » (VOIX-3): the player's own volume for the AIs' voices, 0 to 2
 * (100 % = 1), on top of the overall volume, kept by the browser. Read when a message is spoken.
 */
export function voiceVolume(set?: number): number {
  if (set !== undefined) {
    voices = clamp(set);
    try { localStorage.setItem(VOICE_KEY, String(voices)); } catch { /* this page only */ }
    return voices;
  }
  if (voices === undefined) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(VOICE_KEY); } catch { /* storage refused */ }
    voices = saved === null ? 1 : clamp(Number(saved));
  }
  return voices;
}

/** The gain of a spoken message before the master: base level × the player's voice volume × the author's volume of that AI. */
export function speechGain(authorVolume = 1): number {
  return SPEECH_LEVEL * voiceVolume() * Math.max(0, authorVolume);
}

/** The kinds of sounds a volume of their own sets (TEST-1), beside the AIs' voices: triggered sounds, shocks (bumps, landings, crates that knock), R-01's motors and gestures, what rolls or rubs on the floor, loops of the place and its machines, music. */
export type SoundLayer = 'effects' | 'shocks' | 'robot' | 'rolling' | 'ambience' | 'music';
const layers = new Map<SoundLayer, number>();
const layerListeners = new Set<(layer: SoundLayer, volume: number) => void>();

/** The volume of one kind of sounds, 0 to 2 (100 % = 1), on top of the overall volume, kept by the browser. */
export function layerVolume(layer: SoundLayer, set?: number): number {
  const key = `${KEY}-${layer}`;
  if (set !== undefined) {
    const volume = clamp(set);
    layers.set(layer, volume);
    try { localStorage.setItem(key, String(volume)); } catch { /* this page only */ }
    for (const listener of layerListeners) listener(layer, volume);
    return volume;
  }
  let volume = layers.get(layer);
  if (volume === undefined) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(key); } catch { /* storage refused */ }
    layers.set(layer, volume = saved === null ? 1 : clamp(Number(saved)));
  }
  return volume;
}

/** Follows the volumes of the kinds of sounds; returns the function that stops following them. */
export function onLayerVolume(listener: (layer: SoundLayer, volume: number) => void) {
  layerListeners.add(listener);
  return () => { layerListeners.delete(listener); };
}
