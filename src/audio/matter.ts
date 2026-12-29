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
  /** The same contact again, weaker: loose parts that clatter (delay in s, share of the loudness). */
  readonly rattle?: readonly (readonly [delay: number, gain: number])[];
  /** How hard it is (0: padding, 1: steel): a soft matter muffles what it meets. */
  readonly hard: number;
}

export const MATTERS: Readonly<Record<SoundFamily, Matter>> = {
  // A slab does not ring: a dull thump and a little grit.
  concrete: { ring: [[96, 0.11, 0.3], [171, 0.09, 0.22], [304, 0.06, 0.14], [497, 0.04, 0.08]], contact: { top: 1300, seconds: 0.04, gain: 0.55 }, hard: 0.95 },
  // Sheet steel: hollow, it rings low for a moment, its highs die first.
  metal: { ring: [[143, 0.3, 0.12], [331, 0.55, 0.17], [597, 0.46, 0.14], [963, 0.32, 0.08]], contact: { top: 2200, seconds: 0.03, gain: 0.28 }, hard: 1 },
  // Loose bars in a frame: no note, a dry clatter that knocks twice more.
  grate: { ring: [[318, 0.07, 0.16], [655, 0.065, 0.13], [1130, 0.05, 0.08]], contact: { top: 2400, seconds: 0.022, gain: 0.34 }, rattle: [[0.03, 0.7], [0.068, 0.4]], hard: 1 },
  // Tiles on a screed: a thump under a dry, brief clack.
  tile: { ring: [[138, 0.07, 0.2], [612, 0.07, 0.18], [1055, 0.09, 0.17], [1730, 0.055, 0.08]], contact: { top: 2300, seconds: 0.02, gain: 0.42 }, hard: 1 },
  // Boards: hollow and warm.
  wood: { ring: [[112, 0.18, 0.2], [226, 0.19, 0.3], [401, 0.11, 0.18], [683, 0.06, 0.08]], contact: { top: 1100, seconds: 0.028, gain: 0.32 }, hard: 0.75 },
  // Pile over a slab: a muffled thump.
  carpet: { ring: [[78, 0.1, 0.14], [139, 0.07, 0.12]], contact: { top: 380, seconds: 0.08, gain: 0.5 }, hard: 0.2 },
  // Rubber gives, then pushes back: a round, short bump.
  rubber: { ring: [[98, 0.12, 0.24], [176, 0.09, 0.26], [309, 0.05, 0.12]], contact: { top: 620, seconds: 0.05, gain: 0.5 }, hard: 0.4 },
};

/**
 * The metals an object is struck as (greg, 2026-12-29: « plus de diversité pour le métal »), told by
 * its shape alone: a thin plate rings like a sheet, a cabinet booms, a long bar sounds like a tube,
 * a small lump clicks. A wall or a floor of metal is a sheet.
 */
export type MetalShape = 'sheet' | 'hollow' | 'tube' | 'solid';
export const METALS: Readonly<Record<MetalShape, Matter>> = {
  sheet: MATTERS.metal,
  hollow: { ring: [[116, 0.24, 0.24], [257, 0.28, 0.22], [438, 0.2, 0.17], [792, 0.1, 0.08]], contact: { top: 1300, seconds: 0.035, gain: 0.3 }, hard: 1 },
  tube: { ring: [[236, 0.18, 0.13], [547, 0.26, 0.16], [874, 0.2, 0.11], [1382, 0.12, 0.05]], contact: { top: 2000, seconds: 0.025, gain: 0.24 }, hard: 1 },
  solid: { ring: [[287, 0.07, 0.26], [1184, 0.2, 0.09], [2090, 0.13, 0.035]], contact: { top: 2400, seconds: 0.02, gain: 0.36 }, hard: 1 },
};

/** The metal of an object of this size (m). */
export function metalShape(size: readonly number[] | undefined): MetalShape {
  if (!size) return 'sheet';
  const [thin, middle, long] = [...size].sort((a, b) => a - b) as [number, number, number];
  if (long > 3.5 * middle) return 'tube';
  if (thin < 0.2 * middle) return 'sheet';
  return thin * middle * long < 0.012 ? 'solid' : 'hollow';
}
