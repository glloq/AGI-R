/** What the conveyor's frame (kit `conveyor`) and its moving belt agree on (lot TAPIS-2), in metres. */

/** Width of the side rails, which the belt runs between. */
export const CONVEYOR_RAIL = (across: number) => Math.min(0.04, 0.1 * across);

/** Thickness of the bed; undefined for a low conveyor, one block down to the floor. */
export function conveyorBed(height: number, legs: number | undefined, sloped: boolean) {
  if (sloped) return Math.min(0.08, 0.5 * height + 0.04);
  if (legs !== undefined) return height;
  return height < 0.2 ? undefined : Math.min(0.12, 0.3 * height);
}

/**
 * What is not drawn at each end (−, +) of a piece of a line that stops in the middle of a corner:
 * the other piece draws that square alone. Its open side is half the width there, the whole width
 * on the piece that covers the square (`sidesOpen`, content/conveyor-line.ts).
 */
export function conveyorTrim(open: readonly number[] | undefined, across: number): readonly [number, number] {
  const half = across / 2;
  const at = (end: 0 | 1) => (open && [open[end]!, open[end + 2]!].some(value => Math.abs(value - half) < 0.002) ? half : 0);
  return [at(0), at(1)];
}
