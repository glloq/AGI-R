import type { CameraView } from './schema';

/**
 * Where a view of the cinematic camera stands and looks now (docs/144), shared by the game and by
 * the Studio's camera tool so both read a view the same way. Pure; `out` is written, not allocated.
 */
type Vec3 = [number, number, number];
/** Where a thing is now: `robot`, or an entity of the room (undefined: absent). */
export type Locate = (id: string) => readonly number[] | undefined;
export interface Placed { position: Vec3; target: Vec3 }

/** Aiming R-01 looks at its body, not at the floor under it. */
const ROBOT_AIM = 0.3;

/** The point a camera that follows `id` looks at, if it is there. */
export function aimPoint(id: string, locate: Locate): Vec3 | undefined {
  const at = locate(id);
  return at && [at[0]!, at[1]! + (id === 'robot' ? ROBOT_AIM : 0), at[2]!];
}

/**
 * A view that rides with something (`ride`) keeps its position from it, and its target too unless
 * that target is a fixed point (`pin`). `follow` wins over the target. The orbit is not applied.
 */
export function placeView(view: CameraView, locate: Locate, out: Placed): Placed {
  const base = view.ride === undefined ? undefined : locate(view.ride);
  const aimed = view.follow === undefined ? undefined : aimPoint(view.follow, locate);
  for (let axis = 0; axis < 3; axis++) {
    const shift = base?.[axis] ?? 0;
    out.position[axis] = view.position[axis]! + shift;
    out.target[axis] = aimed ? aimed[axis]! : view.target[axis]! + (view.pin ? 0 : shift);
  }
  return out;
}

/** Heading, height angle and distance of a line of sight (heading NaN when it is vertical). */
export function sight(from: readonly number[], to: readonly number[]): Vec3 {
  const [x, y, z] = [to[0]! - from[0]!, to[1]! - from[1]!, to[2]! - from[2]!];
  const flat = Math.hypot(x, z);
  return [flat < 1e-5 ? NaN : Math.atan2(x, z), Math.atan2(y, flat), Math.hypot(x, y, z)];
}

/** The point a line of sight reaches from `from`. */
export function sighted(from: readonly number[], [yaw, pitch, reach]: readonly number[]): Vec3 {
  const flat = Math.cos(pitch!) * reach!;
  const heading = Number.isNaN(yaw!) ? 0 : yaw!;
  return [from[0]! + Math.sin(heading) * flat, from[1]! + Math.sin(pitch!) * reach!, from[2]! + Math.cos(heading) * flat];
}

/**
 * Value of a channel between `b` and `c` (times `tb`, `tc`), going through the keys without
 * stopping at them: a cubic whose slopes come from the neighbours `a` and `d` (undefined: the move
 * starts or ends there, softly). Slopes are bounded, so it never overshoots a key: a held key
 * holds.
 */
export function flowing(a: number | undefined, b: number, c: number, d: number | undefined, times: readonly [number, number, number, number], share: number): number {
  const [ta, tb, tc, td] = times;
  const span = tc - tb;
  const rise = (c - b) / span;
  const slope = (before: number, after: number, mean: number) => (before * after <= 0 ? 0 : Math.sign(mean) * Math.min(Math.abs(mean), 3 * Math.abs(before), 3 * Math.abs(after)));
  const start = a === undefined ? 0 : slope((b - a) / (tb - ta), rise, (c - a) / (tc - ta));
  const end = d === undefined ? 0 : slope(rise, (d - c) / (td - tc), (d - b) / (td - tb));
  const s2 = share * share;
  const s3 = s2 * share;
  return (2 * s3 - 3 * s2 + 1) * b + (s3 - 2 * s2 + share) * span * start + (3 * s2 - 2 * s3) * c + (s3 - s2) * span * end;
}
