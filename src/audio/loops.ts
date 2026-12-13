import type { SoundLoopKind } from '../content/sound-loops';

/**
 * The recipe of each continuous sound (SO-U6): a looped noise through one filter, a slow swell of
 * its loudness, and for the machines a low tone under it. A few numbers per kind.
 */
export interface LoopRecipe {
  readonly filter: BiquadFilterType;
  readonly cutoff: number;
  readonly q: number;
  /** Loudness at the object, gain 1 (0 to 1). */
  readonly gain: number;
  /** The swell: swings a second and how deep (0 to 1). */
  readonly swell: number;
  readonly depth: number;
  /** A low tone under the noise (Hz), or none. */
  readonly hum?: number;
}

export const LOOP_RECIPES: Record<SoundLoopKind, LoopRecipe> = {
  // Air through a duct: a soft low hiss with a slow breath.
  ventilation: { filter: 'lowpass', cutoff: 650, q: 0.7, gain: 0.22, swell: 0.25, depth: 0.25 },
  // A motor: a narrow rumble over a 50 Hz hum.
  machine: { filter: 'bandpass', cutoff: 220, q: 1.4, gain: 0.25, swell: 6, depth: 0.15, hum: 100 },
  // Running water: a bright, wide hiss that comes and goes fast.
  eau: { filter: 'bandpass', cutoff: 1400, q: 0.6, gain: 0.16, swell: 1.7, depth: 0.35 },
  // Wind in a shaft: a whistle that swells slowly.
  vent: { filter: 'bandpass', cutoff: 420, q: 2.5, gain: 0.2, swell: 0.15, depth: 0.6 },
  // A deep drone: almost only the tone.
  bourdon: { filter: 'lowpass', cutoff: 180, q: 0.7, gain: 0.08, swell: 0.1, depth: 0.2, hum: 55 },
};
