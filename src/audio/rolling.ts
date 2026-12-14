import type { RollSound } from '../content/surface-presets';
import { surfaceFamily } from '../content/material-sounds';

/**
 * The rolling noise of R-01's tracks on each kind of floor (lot MS-4, docs/78): one filtered noise,
 * pulsed by the floor's joints (tiles, planks, bars) as fast as the robot goes over them. One voice
 * for the whole game, nothing downloaded: a few numbers per floor.
 */
export interface RollRecipe {
  /** Filter of the noise: its kind, centre (Hz) and sharpness. */
  readonly filter: BiquadFilterType;
  readonly cutoff: number;
  readonly q: number;
  /** Loudness at full speed (0 to 1). */
  readonly gain: number;
  /** Joints crossed per metre (pulses of the noise), and how deep the pulses go (0 to 1). */
  readonly joints: number;
  readonly depth: number;
}

export const ROLL_RECIPES: Record<RollSound, RollRecipe> = {
  // A smooth slab: a low rumble, no joints.
  concrete: { filter: 'lowpass', cutoff: 380, q: 0.7, gain: 0.2, joints: 0, depth: 0 },
  // Tread plate and riveted panels: a ringing middle, the studs under the tracks.
  metal: { filter: 'bandpass', cutoff: 900, q: 2, gain: 0.15, joints: 9, depth: 0.35 },
  // Grating and perforated sheet: a bright rattle, bar after bar.
  grate: { filter: 'bandpass', cutoff: 1500, q: 1.2, gain: 0.16, joints: 14, depth: 0.8 },
  // Tiles, checker, marble: a clack at each joint (every 30 cm or so).
  tile: { filter: 'lowpass', cutoff: 720, q: 0.8, gain: 0.16, joints: 3.3, depth: 0.6 },
  // Planks: a hollow knock at each board.
  wood: { filter: 'lowpass', cutoff: 320, q: 1.5, gain: 0.2, joints: 7, depth: 0.35 },
  // Carpet: hardly a hush.
  carpet: { filter: 'lowpass', cutoff: 160, q: 0.5, gain: 0.1, joints: 0, depth: 0 },
  // Rubber and jointed plastic mats: a dull rub.
  rubber: { filter: 'lowpass', cutoff: 230, q: 0.6, gain: 0.13, joints: 0, depth: 0 },
};

/** Speed (m/s) at which the noise is at its loudest. */
export const ROLL_FULL_SPEED = 1.2;
/** Below this speed (m/s) the tracks make no sound. */
export const ROLL_QUIET_SPEED = 0.04;

/** The noise of the floor whose material this is: its family (A9, `content/material-sounds.ts`). */
export const rollOf = (material: string | undefined): RollSound => surfaceFamily(material);

/** How much a full climb (1: straight up the slope) lowers the noise, in octaves (A9, answer 623). */
export const ROLL_CLIMB_OCTAVES = 0.5;

/**
 * What the rolling voice plays at a speed: loudness (0 to 1), filter centre (Hz), joints per
 * second. `climb` (−1 to 1): going up a slope lowers the noise, going down raises it (A9).
 */
export function rollLevel(kind: RollSound, speed: number, climb = 0) {
  const recipe = ROLL_RECIPES[kind];
  const pace = Math.abs(speed);
  const level = pace < ROLL_QUIET_SPEED ? 0 : Math.min(1, pace / ROLL_FULL_SPEED);
  return { gain: recipe.gain * level, cutoff: recipe.cutoff * (0.8 + 0.4 * level) * climbPitch(climb), pulses: recipe.joints * pace, level };
}

/** Pitch factor of a climb: below 1 going up, above 1 going down. */
export function climbPitch(climb: number) {
  const slope = Math.max(-1, Math.min(1, climb || 0));
  return 2 ** (-ROLL_CLIMB_OCTAVES * slope);
}
