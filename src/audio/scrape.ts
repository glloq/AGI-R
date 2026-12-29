import type { SoundFamily } from '../content/material-sounds';
import { MATTERS } from './matter';
import { ROLL_FULL_SPEED, type RubRecipe } from './rolling';

/**
 * The rub of an object R-01 pushes or drags, or that glides on, on each kind of floor (POUSSEE-SON,
 * docs/228, redone in MATIERES-1, docs/237): the relief of the floor, as for the tracks, but it is
 * the object that rings. Kept low and dull on purpose (greg dislikes shrill or insistent sounds).
 */
export const SCRAPE_RECIPES: Readonly<Record<SoundFamily, RubRecipe>> = {
  concrete: { cutoff: 800, gain: 0.043, ring: 6 },
  metal: { cutoff: 950, gain: 0.057, ring: 8 },
  grate: { cutoff: 980, gain: 0.07, ring: 8 },
  tile: { cutoff: 900, gain: 0.065, ring: 6 },
  wood: { cutoff: 650, gain: 0.046, ring: 7 },
  carpet: { cutoff: 340, gain: 0.042, ring: 2 },
  rubber: { cutoff: 420, gain: 0.056, ring: 4 },
};

/** Speed (m/s) at which the rub is at its loudest: that of a light crate being pushed. */
export const SCRAPE_FULL_SPEED = 0.45;
/** Below this speed (m/s) a crate makes no rub. */
export const SCRAPE_QUIET_SPEED = 0.03;

/** What the rub plays at a speed; `near` (0 to 1): how much of it reaches R-01; `object`: its matter, a soft one rubs duller. */
export function scrapeLevel(floor: SoundFamily, speed: number, near = 1, object: SoundFamily = floor) {
  const recipe = SCRAPE_RECIPES[floor];
  const level = speed < SCRAPE_QUIET_SPEED ? 0 : Math.min(1, speed / SCRAPE_FULL_SPEED);
  const soft = 0.55 + 0.45 * MATTERS[object].hard;
  return { gain: recipe.gain * level * near, cutoff: recipe.cutoff * (0.7 + 0.3 * level) * soft, rate: speed / ROLL_FULL_SPEED, level: level * near };
}
