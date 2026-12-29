import type { Entity } from '../content/room';
import type { MeshRegistry } from './mesh-registry';
import { STEP_HEIGHT, surfaceUnder } from './terrain';

type Vec3 = [number, number, number];
type Point = [number, number];

/** The lifts of the level, as a robot uses them (docs/232). */
export interface CourierLifts {
  readonly all: readonly Entity[];
  /** The heights it stops at, over its bottom, and how high it is now. */
  points(lift: Entity): number[];
  offset(lift: Entity): number;
  /** Waiting at a stop, called nowhere else. */
  idle(lift: Entity): boolean;
  /** Sends it to a stop, or keeps it there a while longer; false when it answers no call. */
  call(lift: Entity, offset: number): boolean;
  /** The walls and doors that ride it. */
  cabin(lift: Entity): readonly Entity[];
}
interface View { readonly layers: MeshRegistry; readonly lifts: CourierLifts; locate(entity: Entity): Vec3 }

/** The body that rides: `ids`: itself and what it carries. */
export interface Rider { readonly ids: readonly string[]; readonly half: number; readonly tall: number }
/** One ride: the lift, the stops it takes it from and to (over the bottom), where it waits for it, and where it gets off. */
export interface Hop { readonly lift: string; readonly from: number; readonly to: number; readonly spot: Point; readonly out: Point }

/** Floors this near are the same one (m). */
const SAME = 0.1;
/** The furthest its middle may be from a floor that bears it (m): the gap between a landing and its cabin. */
export const OVERHANG = 0.15;
/** How far from the platform it may wait (m): right beside it, else behind the landing's door. */
const GAPS = [0.1, 0.3, 0.5, 0.7];
/** Lifts one after the other, at most. */
const CHAIN = 3;
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

/** The floor of a lift at one of its stops. */
export const levelAt = ({ lifts, locate }: View, lift: Entity, stop: number) => locate(lift)[1] - lifts.offset(lift) + stop + lift.size[1] / 2;
/** Whether a square body at (x, z) stands on a platform with all of it, or with a part of it only. */
export function onDeck({ locate }: Pick<View, 'locate'>, lift: Entity, x: number, z: number, half: number): 'all' | 'part' | undefined {
  const at = locate(lift), dx = Math.abs(x - at[0]), dz = Math.abs(z - at[2]), w = lift.size[0] / 2, d = lift.size[2] / 2;
  return dx <= w - half + 0.02 && dz <= d - half + 0.02 ? 'all' : dx < w + half - 1e-3 && dz < d + half - 1e-3 ? 'part' : undefined;
}

/** The floor that bears it at (x, z), a step around `feet`; undefined over a void. */
export function floorUnder({ layers, locate }: Pick<View, 'layers' | 'locate'>, ids: readonly string[], x: number, z: number, feet: number): number | undefined {
  let floor = feet - SAME <= 0 && feet + STEP_HEIGHT >= 0 ? 0 : undefined;
  for (const body of layers.ground) {
    if (ids.includes(body.id)) continue;
    const top = surfaceUnder(body, locate(body), x, z, OVERHANG);
    if (top !== undefined && top <= feet + STEP_HEIGHT + 1e-9 && top >= feet - SAME && (floor === undefined || top > floor)) floor = top;
  }
  return floor;
}

/** Whether a box (`x`, `z`: half widths) from `low` to `high` meets no solid but those of `skip`. */
export function boxFree({ layers, locate }: Pick<View, 'layers' | 'locate'>, x: Point, z: Point, low: number, high: number, skip: (body: Entity) => boolean) {
  return !layers.robot.some(body => {
    if (body.slime || skip(body)) return false;
    const at = locate(body), { size } = body;
    return Math.abs(at[0] - x[0]) < x[1] + size[0] / 2 - 1e-3 && Math.abs(at[2] - z[0]) < z[1] + size[2] / 2 - 1e-3 &&
      at[1] - size[1] / 2 < high - 1e-3 && at[1] + size[1] / 2 > low + 1e-3;
  });
}

/** Where it may wait for a lift at a stop, or get off: beside the platform, or behind its landing's doors. */
export function landings(view: View, rider: Rider, lift: Entity, stop: number): Point[] {
  const { half, tall, ids } = rider, { locate, lifts } = view;
  const [cx, , cz] = locate(lift), feet = levelAt(view, lift, stop), low = feet + STEP_HEIGHT, high = feet + tall, up = stop - lifts.offset(lift);
  const cabin = new Set(lifts.cabin(lift).map(body => body.id));
  const doors = new Set(lift.mechanism?.type === 'elevator' ? lift.mechanism.landings?.flat() : []);
  if (Math.min(lift.size[0], lift.size[2]) / 2 < half - 0.02) return [];
  // The cabin's own walls, where they will be once it is there.
  const walled = (x: Point, z: Point) => lifts.cabin(lift).some(wall => {
    const at = locate(wall), { size } = wall;
    return !doors.has(wall.id) && Math.abs(at[0] - x[0]) < x[1] + size[0] / 2 - 1e-3 && Math.abs(at[2] - z[0]) < z[1] + size[2] / 2 - 1e-3 &&
      at[1] + up - size[1] / 2 < high && at[1] + up + size[1] / 2 > low;
  });
  const out = (body: Entity) => body.id === lift.id || cabin.has(body.id) || ids.includes(body.id);
  return SIDES.flatMap(([nx, nz]): Point[] => {
    const edge = (nx ? lift.size[0] : lift.size[2]) / 2 + half;
    for (const gap of GAPS) {
      const far = edge + gap, x = cx + nx * far, z = cz + nz * far;
      if (floorUnder(view, [...ids, lift.id], x, z, feet) === undefined || !boxFree(view, [x, half], [z, half], low, high, out)) continue;
      const wayX: Point = [cx + nx * far / 2, half + Math.abs(nx) * far / 2], wayZ: Point = [cz + nz * far / 2, half + Math.abs(nz) * far / 2];
      if (walled(wayX, wayZ) || !boxFree(view, wayX, wayZ, low, high, body => out(body) || doors.has(body.id.replace('plan-leaf-', 'plan-door-')))) continue;
      return [[x, z]];
    }
    return [];
  });
}

/**
 * The first ride of the shortest chain of lifts from (x, z), on the floor `feet`, to a floor that is `wanted`:
 * `way`: whether there is a way between two points of a floor; `end`: whether the target is reached from there.
 * With `guess`, a ride to the right floor will do when none is seen to lead all the way.
 */
export function planRide(view: View, rider: Rider, from: Vec3, wanted: (feet: number) => boolean, way: (a: Point, b: Point, feet: number) => boolean, end: (a: Point, feet: number) => boolean, guess: boolean): Hop | undefined {
  let near: Hop | undefined;
  const spots = new Map<string, Point[]>();
  const sides = (lift: Entity, stop: number) => {
    const key = `${lift.id} ${stop}`;
    if (!spots.has(key)) spots.set(key, landings(view, rider, lift, stop));
    return spots.get(key)!;
  };
  const search = (at: Point, feet: number, left: number, first: Hop | undefined, used: readonly string[]): Hop | undefined => {
    for (const lift of view.lifts.all) {
      if (used.includes(lift.id)) continue;
      const stops = view.lifts.points(lift), here = stops.find(stop => Math.abs(levelAt(view, lift, stop) - feet) < SAME);
      if (here === undefined) continue;
      const others = stops.filter(stop => stop !== here && (left > 1 || wanted(levelAt(view, lift, stop))));
      if (!others.some(stop => sides(lift, stop).length)) continue;
      const spot = [...sides(lift, here)].sort((a, b) => Math.hypot(a[0] - at[0], a[1] - at[1]) - Math.hypot(b[0] - at[0], b[1] - at[1])).find(place => way(at, place, feet));
      if (!spot) continue;
      for (const stop of others) for (const out of sides(lift, stop)) {
        const hop = first ?? { lift: lift.id, from: here, to: stop, spot, out }, level = levelAt(view, lift, stop);
        if (wanted(level) ? left === 1 && end(out, level) : false) return hop;
        if (left === 1) { if (guess) near ??= hop; continue; }
        if (wanted(level)) continue;
        const found = search(out, level, left - 1, hop, [...used, lift.id]);
        if (found) return found;
      }
    }
    return undefined;
  };
  for (let rides = 1; rides <= CHAIN; rides++) {
    const found = search([from[0], from[2]], from[1], rides, undefined, []);
    if (found || (rides >= view.lifts.all.length && near)) return found ?? near;
  }
  return near;
}
