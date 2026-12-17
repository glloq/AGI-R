import { middleOf, type Axis, type Vec3 } from '../content/points-3d';

/**
 * The look of 3D points in every point editor of the Lab (lot POINTS-1): conduits, tracés and,
 * later, paths of platforms. A point is a ball drawn over everything (View.setHandles, lot CD-6),
 * white, the chosen one larger and orange; a small blue ball in the middle of each part adds a
 * point; the axes through the chosen point are drawn short, the held axis long. Without balls
 * (a host that has none) the same marks are crosses of lines.
 */

type Rgb = readonly [number, number, number];
export interface PointBall { readonly at: Vec3; readonly color: Rgb; readonly size: number }
export interface PointLine { readonly points: readonly number[]; readonly color: Rgb }

export const POINT_COLORS = {
  point: [1, 1, 1] as Rgb,
  hot: [1, 0.55, 0.15] as Rgb,
  plus: [0.35, 0.7, 1] as Rgb,
  axes: [[0.95, 0.35, 0.3], [0.4, 0.85, 0.35], [0.35, 0.55, 1]] as readonly Rgb[],
};

/** The size of a ball for a cross of half-size `half` (the old marks). */
export const ballSize = (half: number) => Math.max(0.06, half * 0.6);

/** Collects the marks of one editor: balls when the view draws them, else crosses. */
export function pointMarks(balls: boolean) {
  const list: PointBall[] = [];
  const lines: PointLine[] = [];
  const mark = (at: Vec3, half: number, color: Rgb) => {
    if (balls) list.push({ at, color, size: ballSize(half) });
    else {
      const [x, y, z] = at;
      lines.push({ points: [x - half, y, z, x + half, y, z, x, y - half, z, x, y + half, z, x, y, z - half, x, y, z + half], color });
    }
  };
  return {
    balls: list,
    lines,
    mark,
    /**
     * The points of a line being edited: `hot` (chosen or dragged) larger and orange, a « + » on
     * each part unless `plus` is false; `half` is the size of a plain point.
     */
    points(points: readonly Vec3[], hot: number | undefined, half: number, plus = true) {
      points.forEach((at, index) => mark(at, index === hot ? half * 1.6 : half, index === hot ? POINT_COLORS.hot : POINT_COLORS.point));
      if (plus) for (let part = 0; part < points.length - 1; part++) mark(middleOf(points, part), half * 0.6, POINT_COLORS.plus);
    },
    /** The three axes through `at` (`reach` long), the held one (`lock`) long. */
    axes(at: Vec3, reach: number, lock?: Axis) {
      for (const axis of [0, 1, 2] as const) {
        const long = lock === axis ? 3 : reach;
        const from: [number, number, number] = [at[0], at[1], at[2]];
        const to: [number, number, number] = [at[0], at[1], at[2]];
        from[axis] -= long;
        to[axis] += long;
        lines.push({ points: [...from, ...to], color: POINT_COLORS.axes[axis]! });
      }
    },
  };
}
