import type { TubePoint } from './route-schema';

/**
 * Moving a point of a cable or pipe in 3D (docs/60 § 1, lot TR-1). Pure (tested in Node), used by
 * the Studio's tube tool: a point on a surface lifts off it along its normal, a point in the air
 * slides in its horizontal plane or along an axis, and the arrow keys nudge it.
 */

type Vec3 = readonly [number, number, number];

const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** The world axis (0: X, 1: Y, 2: Z) a point is lifted along: its surface's normal, else the vertical. */
export const liftAxis = (point: TubePoint): 0 | 1 | 2 => (point.length === 4 ? Math.floor((point[3] - 1) / 2) as 0 | 1 | 2 : 1);

/**
 * `point` with its coordinate `axis` set to `value`: moved along its surface's normal, it leaves the
 * surface (a point in the air); moved across, it stays on it. Back exactly on the surface, it keeps it.
 */
export function withCoordinate(point: TubePoint, axis: 0 | 1 | 2, value: number): TubePoint {
  const centre: [number, number, number] = [point[0], point[1], point[2]];
  centre[axis] = round(value);
  if (point.length !== 4) return centre;
  const off = Math.floor((point[3] - 1) / 2) === axis && Math.abs(centre[axis] - point[axis]) > 1e-6;
  return off ? centre : [...centre, point[3]];
}

/** A point nudged by `delta` along a world axis (arrow keys, Page↑ / Page↓). */
export const nudged = (point: TubePoint, axis: 0 | 1 | 2, delta: number): TubePoint => withCoordinate(point, axis, point[axis] + delta);

// The ray readings are the Lab's one model of 3D points (lot POINTS-1).
export { alongAxis, onLevel } from './points-3d';

/** Middle of the part of a tube after point `segment` (where a « + » handle adds a point). */
export function middleOf(points: readonly TubePoint[], segment: number): Vec3 {
  const a = points[segment]!;
  const b = points[segment + 1]!;
  return [round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2), round((a[2] + b[2]) / 2)];
}
