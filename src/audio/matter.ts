import type { SoundFamily } from '../content/material-sounds';

/**
 * What each material sounds like (lot MATIERES-1, docs/237): one table for its knock, the tracks
 * rolling on it and the crate rubbing on it, so the three are heard as one and the same matter.
 * A struck body rings on a few frequencies of its own that are no multiples of each other, and
 * each dies in its own time; what rolls or rubs over it makes the same body ring.
 */
export interface Matter {
  /** The ring of an object of about 40 cm: frequency (Hz), time to die away (s), loudness (0 to 1); the lowest first. */
  readonly ring: readonly (readonly [hz: number, seconds: number, gain: number])[];
  /** The contact itself: a very short noise, its top (Hz), length (s) and loudness. */
  readonly contact: { readonly top: number; readonly seconds: number; readonly gain: number };
  /** How hard it is (0: padding, 1: steel): a soft matter muffles what it meets. */
  readonly hard: number;
}

export const MATTERS: Readonly<Record<SoundFamily, Matter>> = {
  // A slab does not ring: a dull thump and a little grit.
  concrete: { ring: [[96, 0.11, 0.3], [171, 0.09, 0.22], [304, 0.06, 0.14], [497, 0.04, 0.08]], contact: { top: 1300, seconds: 0.04, gain: 0.55 }, hard: 0.95 },
  // Sheet steel: hollow, it rings low for a moment, its highs die first.
  metal: { ring: [[172, 0.34, 0.16], [391, 0.5, 0.16], [668, 0.4, 0.12], [1093, 0.26, 0.07]], contact: { top: 2200, seconds: 0.03, gain: 0.28 }, hard: 1 },
  // Bars: short, dry, a little higher than a sheet.
  grate: { ring: [[236, 0.16, 0.13], [547, 0.22, 0.15], [874, 0.18, 0.11], [1382, 0.12, 0.06]], contact: { top: 2400, seconds: 0.035, gain: 0.3 }, hard: 1 },
  // Tiles on a screed: a thump under a dry, brief clack.
  tile: { ring: [[138, 0.08, 0.26], [612, 0.07, 0.18], [1015, 0.085, 0.14], [1680, 0.05, 0.06]], contact: { top: 2200, seconds: 0.022, gain: 0.42 }, hard: 1 },
  // Boards: hollow and warm.
  wood: { ring: [[112, 0.16, 0.2], [226, 0.16, 0.28], [401, 0.1, 0.18], [683, 0.065, 0.1]], contact: { top: 1300, seconds: 0.03, gain: 0.36 }, hard: 0.75 },
  // Pile over a slab: a muffled thump.
  carpet: { ring: [[78, 0.1, 0.14], [139, 0.07, 0.12]], contact: { top: 380, seconds: 0.08, gain: 0.5 }, hard: 0.2 },
  // Rubber gives, then pushes back: a round, short bump.
  rubber: { ring: [[98, 0.12, 0.24], [176, 0.09, 0.26], [309, 0.05, 0.12]], contact: { top: 620, seconds: 0.05, gain: 0.5 }, hard: 0.4 },
};
