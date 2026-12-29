import type { RollSound } from '../content/surface-presets';
import { MATTERS } from './matter';

/**
 * The noise of R-01's tracks on each kind of floor (MS-4, redone in MATIERES-1, docs/237): the
 * relief of the floor (`floor-grain.ts`) read as fast as the robot goes, through a low-pass and the
 * first rings of the floor's matter. One voice for the whole game, nothing downloaded.
 */
export interface RubRecipe {
  /** Low-pass over the relief (Hz) at full speed: how bright the contact is. */
  readonly cutoff: number;
  /** Loudness at full speed (0 to 1). */
  readonly gain: number;
  /** How much the matter rings under the contact (dB). */
  readonly ring: number;
}

export const ROLL_RECIPES: Record<RollSound, RubRecipe> = {
  concrete: { cutoff: 750, gain: 0.14, ring: 4 },
  metal: { cutoff: 1500, gain: 0.13, ring: 11 },
  grate: { cutoff: 2000, gain: 0.15, ring: 10 },
  tile: { cutoff: 1300, gain: 0.13, ring: 7 },
  wood: { cutoff: 650, gain: 0.125, ring: 8 },
  carpet: { cutoff: 300, gain: 0.125, ring: 0 },
  rubber: { cutoff: 420, gain: 0.13, ring: 3 },
};

/** Rings of a matter heard under what rolls or rubs, and how much lower a floor rings than a small object. */
export const RINGS = 3;
export const FLOOR_RING = 0.8;

/** Pitch (Hz) and sharpness of a matter's ring `index`; what weighs on it damps it, so it never whistles. */
export function rubRing(matter: RollSound, index: number, pitch = 1) {
  const ring = MATTERS[matter].ring[index];
  if (!ring) return undefined;
  return { hz: ring[0] * pitch, q: Math.max(1, Math.min(7, ring[0] * ring[1] * 0.05)) };
}

/** Speed (m/s) at which the noise is at its loudest. */
export const ROLL_FULL_SPEED = 1.2;
/** Below this speed (m/s) the tracks make no sound. */
export const ROLL_QUIET_SPEED = 0.04;

/** How much a full climb (1: straight up the slope) lowers the noise, in octaves (A9, answer 623). */
export const ROLL_CLIMB_OCTAVES = 0.5;

/**
 * What the rolling voice plays at a speed: loudness (0 to 1), low-pass (Hz), and how fast the relief
 * is read (1 at full speed). `climb` (−1 to 1): going up a slope lowers the noise, going down raises it (A9).
 */
export function rollLevel(kind: RollSound, speed: number, climb = 0) {
  const recipe = ROLL_RECIPES[kind];
  const pace = Math.abs(speed);
  const level = pace < ROLL_QUIET_SPEED ? 0 : Math.min(1, pace / ROLL_FULL_SPEED);
  return { gain: recipe.gain * level, cutoff: recipe.cutoff * (0.7 + 0.3 * level) * climbPitch(climb), rate: pace / ROLL_FULL_SPEED, level };
}

/** Pitch factor of a climb: below 1 going up, above 1 going down. */
export function climbPitch(climb: number) {
  const slope = Math.max(-1, Math.min(1, climb || 0));
  return 2 ** (-ROLL_CLIMB_OCTAVES * slope);
}
