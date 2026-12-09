import type { TubePoint } from './route-schema';

/**
 * Moving a point of a cable or pipe in 3D (docs/60 § 1, lot TR-1). Pure (tested in Node), used by
 * the Studio's tube tool: a point on a surface lifts off it along its normal, a point in the air
 * slides in its horizontal plane or along an axis, and the arrow keys nudge it.
 */

type Vec3 = readonly [number, number, number];

const round = (value: number) => Math.round(value * 1e4) / 1e4;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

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

/** `value` on a grid of `step` (none when `step` is 0). */
const snap = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value);

/**
 * Where the pointer's ray puts a point moved along a world `axis` through `at`: the point of that
 * line closest to the ray, on a grid of `step`. Undefined when the ray runs along the axis.
 */
export function alongAxis(origin: Vec3, direction: Vec3, at: Vec3, axis: 0 | 1 | 2, step = 0.05): number | undefined {
  const line: Vec3 = [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
  // Closest points of two lines: at + s·line and origin + t·direction.
  const w: Vec3 = [at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]];
  const b = dot(line, direction);
  const c = dot(direction, direction);
  const d = dot(line, w);
  const e = dot(direction, w);
  const denominator = c - b * b;
  if (Math.abs(denominator) < 1e-6 * c) return undefined;
  const s = (b * e - c * d) / denominator;
  return round(snap(at[axis] + s, step));
}

/**
 * Where the pointer's ray meets the horizontal plane of height `y`, on a grid of `step`; undefined
 * when the ray is nearly level (the point would fly off) or the plane is behind the camera.
 */
export function onLevel(origin: Vec3, direction: Vec3, y: number, step = 0.05): [number, number] | undefined {
  if (Math.abs(direction[1]) < 0.05) return undefined;
  const t = (y - origin[1]) / direction[1];
  if (t <= 0) return undefined;
  return [round(snap(origin[0] + direction[0] * t, step)), round(snap(origin[2] + direction[2] * t, step))];
}

/** Middle of the part of a tube after point `segment` (where a « + » handle adds a point). */
export function middleOf(points: readonly TubePoint[], segment: number): Vec3 {
  const a = points[segment]!;
  const b = points[segment + 1]!;
  return [round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2), round((a[2] + b[2]) / 2)];
}
