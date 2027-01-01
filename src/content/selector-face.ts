/**
 * A rotary selector (docs/195): where each position stands around its knob. Shared by what turns the
 * knob (`runtime/world.ts`), the marks of its plate (kit lot 32) and the names painted around it.
 */

/** Widest turn between two positions, and the whole fan: the bottom stays free, as on a real one. */
const STEP = Math.PI / 4;
const FAN = 1.5 * Math.PI;

/** The side a position points to: 0 upwards, clockwise as seen from the front (radians). */
export const selectorAngle = (count: number, index: number) => (index - (count - 1) / 2) * Math.min(STEP, FAN / Math.max(1, count - 1));

/** With its names around it: radii of the knob, its marks and the names, in halves of the plate's smaller side. */
export const FACE = { knob: 0.34, marks: 0.47, names: 0.56 } as const;
