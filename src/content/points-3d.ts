/**
 * The one model of 3D points of the Lab (lot POINTS-1, greg's notes 30 and 38, 2026-12-16).
 * Conduits, tracés (marquages, câbles, tuyaux, rambardes, balisage) and later the paths of
 * platforms all edit their points the same way:
 * - a point is grabbed within a few pixels of its handle; a point wins over a « + » in the middle
 *   of a part, which adds a point there when dragged;
 * - arrows move the chosen point along X and Z, Page↑ / Page↓ along Y, by 5 cm (Alt: 1 cm);
 * - while dragging, X, Y or Z holds the point on that axis (pressed again: free again);
 * - the pointer's ray is read on an axis line or on a level plane, on a 5 cm grid.
 * Pure (tested in Node); the look of the handles is in src/apps/point-marks.ts.
 */

export type Vec3 = readonly [number, number, number];
export type Axis = 0 | 1 | 2;

/** The grid of a dragged point, and the steps of the keys (Alt: fine). */
export const POINT_STEP = 0.05;
export const FINE_STEP = 0.01;
/** Screen distance (px) within which a handle is grabbed. */
export const GRAB_PX = 14;

const round = (value: number) => Math.round(value * 1e4) / 1e4;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** `value` on a grid of `step` (none when `step` is 0). */
const snap = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value);

/**
 * The key moving the chosen point: its axis and its signed step. Arrows ← → move along X, ↑ ↓
 * along Z (↑ goes away, −Z, as seen from the usual camera), Page↑ Page↓ along Y.
 */
export function nudgeOf(event: { readonly key: string; readonly altKey?: boolean }): { axis: Axis; delta: number } | undefined {
  const found = ({ arrowleft: [0, -1], arrowright: [0, 1], arrowup: [2, -1], arrowdown: [2, 1], pagedown: [1, -1], pageup: [1, 1] } as Record<string, [Axis, number]>)[event.key.toLowerCase()];
  return found && { axis: found[0], delta: found[1] * (event.altKey ? FINE_STEP : POINT_STEP) };
}

/** The axis a key holds a dragged point on (X, Y or Z), else undefined. */
export function lockOf(key: string): Axis | undefined {
  return ({ x: 0, y: 1, z: 2 } as Record<string, Axis>)[key.toLowerCase()];
}

/** The lock after a key: the same axis again frees the point. */
export const toggledLock = (lock: Axis | undefined, axis: Axis): Axis | undefined => (lock === axis ? undefined : axis);

/** Names of the axes, for the hints. */
export const AXIS_NAMES = ['X', 'Y', 'Z'] as const;

/**
 * Where the pointer's ray puts a point moved along a world `axis` through `at`: the point of that
 * line closest to the ray, on a grid of `step`. Undefined when the ray runs along the axis.
 */
export function alongAxis(origin: Vec3, direction: Vec3, at: Vec3, axis: Axis, step = POINT_STEP): number | undefined {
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

/** `at` moved along `axis` to where the ray points (undefined: the ray runs along the axis). */
export function onAxis(origin: Vec3, direction: Vec3, at: Vec3, axis: Axis, step = POINT_STEP): Vec3 | undefined {
  const value = alongAxis(origin, direction, at, axis, step);
  if (value === undefined) return undefined;
  const moved: [number, number, number] = [at[0], at[1], at[2]];
  moved[axis] = value;
  return moved;
}

/**
 * Where the pointer's ray meets the horizontal plane of height `y`, on a grid of `step`; undefined
 * when the ray is nearly level (the point would fly off) or the plane is behind the camera.
 */
export function onLevel(origin: Vec3, direction: Vec3, y: number, step = POINT_STEP): [number, number] | undefined {
  if (Math.abs(direction[1]) < 0.05) return undefined;
  const t = (y - origin[1]) / direction[1];
  if (t <= 0) return undefined;
  return [round(snap(origin[0] + direction[0] * t, step)), round(snap(origin[2] + direction[2] * t, step))];
}

/** `to` held on the axis `lock` through `from`: only that coordinate changes (no lock: `to`). */
export function heldOn(from: Vec3, to: Vec3, lock: Axis | undefined): Vec3 {
  if (lock === undefined) return to;
  const held: [number, number, number] = [from[0], from[1], from[2]];
  held[lock] = to[lock];
  return held;
}

/** Middle of the part after point `segment` (where a « + » handle adds a point). */
export function middleOf(points: readonly Vec3[], segment: number): Vec3 {
  const a = points[segment]!;
  const b = points[segment + 1]!;
  return [round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2), round((a[2] + b[2]) / 2)];
}

/** What a press grabs: a point (`index`), or a « + » adding point `index` after part `insert`. */
export interface Grab { readonly index: number; readonly insert?: number }

/**
 * The handle under a screen point: the nearest point within `radius` px, else the nearest « + »
 * (`middles[i]` sits on part i, between points i and i + 1). A point wins over a « + » at the same
 * place (a short part). `middles` is left out when no point may be added.
 */
export function grabAt(points: readonly Vec3[], middles: readonly (Vec3 | undefined)[] | undefined, project: (at: Vec3) => readonly [number, number], x: number, y: number, radius = GRAB_PX): Grab | undefined {
  const nearest = (list: readonly (Vec3 | undefined)[]) => {
    let best: { index: number; distance: number } | undefined;
    list.forEach((at, index) => {
      if (!at) return;
      const [sx, sy] = project(at);
      const distance = Math.hypot(sx - x, sy - y);
      if (distance <= radius && (!best || distance < best.distance)) best = { index, distance };
    });
    return best?.index;
  };
  const point = nearest(points);
  if (point !== undefined) return { index: point };
  const part = middles ? nearest(middles) : undefined;
  return part === undefined ? undefined : { index: part + 1, insert: part };
}

const SAME = 1e-6;

/**
 * A line at right angles after some of its points moved (`moves`: point → its new place), without
 * any point added or left behind (POINTS-2): each side keeps its direction, so its other end takes
 * the coordinates across it, and so on along a straight run. A point that `stays` refuses to move
 * (it would leave its surface, its object) keeps its place: the caller squares that side.
 */
export function followedPoints(points: readonly Vec3[], moves: ReadonlyMap<number, Vec3>, stays?: (index: number, to: Vec3) => boolean): [number, number, number][] {
  const moved = points.map((point, index) => [...moves.get(index) ?? point].slice(0, 3) as [number, number, number]);
  for (const start of moves.keys()) {
    // On a straight run, a point slides between its two neighbours: past them, the line would turn back.
    const [before, at, after] = [points[start - 1], points[start], points[start + 1]];
    const along = before && at && after && !moves.has(start - 1) && !moves.has(start + 1) ? straightAxis(before, at, after) : undefined;
    if (along !== undefined) {
      const [low, high] = [Math.min(before![along]!, after![along]!) + POINT_STEP, Math.max(before![along]!, after![along]!) - POINT_STEP];
      if (low <= high) moved[start]![along] = Math.round(Math.max(low, Math.min(high, moved[start]![along]!)) * 1e4) / 1e4;
    }
    for (const way of [-1, 1] as const) {
      for (let at = start; ; at += way) {
        const near = at + way;
        const from = points[at];
        const old = points[near];
        if (!from || !old || moves.has(near)) break;
        const to = old.slice(0, 3).map((value, axis) => (Math.abs(value - from[axis]!) < SAME ? moved[at]![axis]! : value)) as [number, number, number];
        if (to.every((value, axis) => Math.abs(value - old[axis]!) < SAME) || stays?.(near, to)) break;
        moved[near] = to;
      }
    }
  }
  return moved;
}

/** The axis of a straight run through `at`, between `before` and `after` (undefined: a corner). */
function straightAxis(before: Vec3, at: Vec3, after: Vec3): number | undefined {
  const [first, ...others] = [0, 1, 2].filter(axis => Math.abs(before[axis]! - after[axis]!) > SAME || Math.abs(at[axis]! - before[axis]!) > SAME);
  if (first === undefined || others.length) return undefined;
  return (at[first]! - before[first]!) * (after[first]! - at[first]!) > 0 ? first : undefined;
}

/**
 * `to`, on the axis of `from` when it is less than `least` off it (seen from above): a click meant
 * straight ahead is laid straight, instead of a corner whose side would be too short (docs/190).
 */
export function straightTo(from: readonly [number, number], to: readonly [number, number], least: number): [number, number] {
  const [dx, dz] = [Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])];
  if (dx >= least && dz < least) return [to[0], from[1]];
  if (dz >= least && dx < least) return [from[0], to[1]];
  return [to[0], to[1]];
}

/** Whether a line turns straight back at `point`: `before` and `after` are on the same side of it. */
export function turnsBack(before: Vec3, point: Vec3, after: Vec3): boolean {
  const u: Vec3 = [point[0] - before[0], point[1] - before[1], point[2] - before[2]];
  const v: Vec3 = [after[0] - point[0], after[1] - point[1], after[2] - point[2]];
  const across = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
  return dot(u, v) < 0 && across <= 1e-6 * Math.hypot(...u) * Math.hypot(...v);
}

/**
 * A right-angled line without its point `index` (POINTS-2). An end or a point of a straight run is
 * just taken off; a corner is folded onto a neighbouring corner, the side between them gone, so
 * that no sloping side and no new corner replaces it.
 */
export function foldedPoints(points: readonly Vec3[], index: number, stays?: (index: number, to: Vec3) => boolean): [number, number, number][] {
  const rest = (list: readonly Vec3[]) => list.filter((_, at) => at !== index).map(([x, y, z]) => [x, y, z] as [number, number, number]);
  const [before, at, after] = [points[index - 1], points[index], points[index + 1]];
  if (!before || !at || !after || [0, 1, 2].filter(axis => Math.abs(before[axis]! - after[axis]!) > SAME).length < 2) return rest(points);
  // Onto a corner rather than onto an end, which would lose its place.
  const onto = index + 2 < points.length || index === 1 ? index + 1 : index - 1;
  return rest(followedPoints(points, new Map([[index, points[onto]!], [onto, points[onto]!]]), stays));
}
