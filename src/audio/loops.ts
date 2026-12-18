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
  // A server room (SONS-1, note 62): the high hiss of many small fans over a steady hum.
  serveurs: { filter: 'bandpass', cutoff: 2600, q: 0.5, gain: 0.12, swell: 0.07, depth: 0.12, hum: 120 },
  // A conveyor (SONS-1, note 64; SONS-2: no drone any more, greg found it far too harsh): only the
  // soft rub of the belt on its rollers, a muted « chhh » that breathes slowly.
  tapis: { filter: 'lowpass', cutoff: 450, q: 0.5, gain: 0.16, swell: 0.6, depth: 0.25 },
};

/**
 * Small differences between two voices of the same loop (SONS-1, note 63): each voice draws its
 * swell's pace, its filter's centre and its drift once, so two machines side by side do not sound
 * cloned and one machine does not repeat the same breath exactly. `random` returns 0 to 1.
 */
export function loopVariation(random: () => number = Math.random) {
  const spread = (amount: number) => 1 + (random() * 2 - 1) * amount;
  return {
    /** Factor of the swell's pace (± 15 %). */
    swell: spread(0.15),
    /** Factor of the filter's centre (± 8 %). */
    cutoff: spread(0.08),
    /** A very slow drift of the filter's centre (0,03 to 0,08 Hz), how deep (share of the centre). */
    drift: 0.03 + random() * 0.05,
    driftDepth: 0.05,
    /** Detune of a looped bank sound (cents, ± 25). */
    detune: (random() * 2 - 1) * 25,
  };
}
