import type { SoundFamily } from '../content/material-sounds';
import type { RollRecipe } from './rolling';

/**
 * The rub of a crate R-01 pushes or drags, or that glides on, on each kind of floor (lot POUSSEE-SON,
 * docs/228): the same single voice as the tracks' rolling noise, with its own numbers. Kept low and
 * dull on purpose (greg dislikes shrill or insistent sounds): nothing above 1 kHz, soft joints.
 */
export const SCRAPE_RECIPES: Readonly<Record<SoundFamily, RollRecipe>> = {
  // A slab: a grainy, dull rub.
  concrete: { filter: 'lowpass', cutoff: 460, q: 0.6, gain: 0.085, joints: 0, depth: 0 },
  // Tread plate: hollow, it rings a little.
  metal: { filter: 'bandpass', cutoff: 640, q: 2.2, gain: 0.09, joints: 9, depth: 0.25 },
  // Grating: bar after bar.
  grate: { filter: 'bandpass', cutoff: 820, q: 1.2, gain: 0.07, joints: 14, depth: 0.7 },
  // Tiles: smooth, a soft bump at each joint.
  tile: { filter: 'lowpass', cutoff: 760, q: 0.6, gain: 0.065, joints: 3.3, depth: 0.55 },
  // Planks: lower, board after board.
  wood: { filter: 'lowpass', cutoff: 340, q: 1.5, gain: 0.13, joints: 7, depth: 0.4 },
  // Carpet: a muffled hush.
  carpet: { filter: 'lowpass', cutoff: 270, q: 0.5, gain: 0.075, joints: 0, depth: 0 },
  // Rubber and plastic mats: a dull drag.
  rubber: { filter: 'lowpass', cutoff: 300, q: 0.6, gain: 0.1, joints: 0, depth: 0 },
};

/** Speed (m/s) at which the rub is at its loudest: that of a light crate being pushed. */
export const SCRAPE_FULL_SPEED = 0.45;
/** Below this speed (m/s) a crate makes no rub. */
export const SCRAPE_QUIET_SPEED = 0.03;

/** What the rub plays at a speed; `near` (0 to 1): how much of it reaches R-01. */
export function scrapeLevel(floor: SoundFamily, speed: number, near = 1) {
  const recipe = SCRAPE_RECIPES[floor];
  const level = speed < SCRAPE_QUIET_SPEED ? 0 : Math.min(1, speed / SCRAPE_FULL_SPEED);
  return { gain: recipe.gain * level * near, cutoff: recipe.cutoff * (0.85 + 0.15 * level), pulses: recipe.joints * speed, level: level * near };
}
