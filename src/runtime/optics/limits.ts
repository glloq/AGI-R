// Kept apart from the photo path (lot OPTIM-2d, docs/119): the game reads them before the photo
// and optics family arrives.
/** Bounds of the photo path, the same in every graphics profile (docs/27 § 3, point 1). */
export const PHOTO_LIMITS = {
  /** Mirror images of the projector rendered and used by the logic: 3 projections at most. */
  reflections: 2,
  /** Reach of the projected light (metres), like the photo surface search. */
  range: 6,
  /** Share of the light a plane mirror sends back. */
  reflectance: 0.9,
} as const;
