import type { Entity } from '../content/room';
import type { SlopeLine } from '../content/slope-line';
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
/** One ride: the lift, the stops it takes it from and to (over the bottom), where it waits for it, and where it gets off; or a `slope` it rolls along. */
export interface Hop { readonly slope?: true; readonly lift: string; readonly from: number; readonly to: number; readonly spot: Point; readonly out: Point }

/** Floors this near are the same one (m). */
const SAME = 0.1;
/** The furthest its middle may be from a floor that bears it (m): the gap between a landing and its cabin. */
export const OVERHANG = 0.15;
/** How far from the platform it may wait (m): right beside it, else behind the landing's door. */
const GAPS = [0.1, 0.3, 0.5, 0.7];
/** Lifts and slopes one after the other, at most; parts of floors looked over for one way. */
const CHAIN = 8, LOOKS = 12;
/** A lift or a slope this far (m) is past what one look tells. */
const FAR = 14.5;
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

/** Beyond the foot and the top of a slope, clear of it: where it starts to climb, and where it is up. */
interface Lane { readonly low: Point; readonly high: Point }
/** The ways up a slope for this body: along its middle, else along one side; none when it does not fit. */
export function lanes(view: Pick<View, 'layers' | 'locate'>, rider: Rider, line: SlopeLine): Lane[] {
  const { half, tall, ids } = rider, spare = line.half - half, lean = half * (line.high - line.low) / line.run;
  if (spare < -0.02) return [];
  const own = (body: Entity) => ids.includes(body.id);
  const point = (along: number, side: number): Point => { const far = line.start + line.rise * along; return line.axis ? [line.middle + side, far] : [far, line.middle + side]; };
  const end = (top: boolean, side: number) => GAPS.map(gap => point(top ? line.run + half + gap : -half - gap, side)).find(([x, z]) => {
    const feet = top ? line.high : line.low, floor = floorUnder(view, ids, x, z, feet);
    return floor !== undefined && Math.abs(floor - feet) < SAME && boxFree(view, [x, half], [z, half], feet + STEP_HEIGHT, feet + tall, own);
  });
  return (spare > 0.15 ? [0, spare, -spare] : [0]).flatMap((side): Lane[] => {
    const low = end(false, side), high = low && end(true, side);
    if (!high) return [];
    for (let along = 0; along <= line.run; along += Math.max(0.1, half)) {
      const [x, z] = point(along, side), feet = line.low + (line.high - line.low) * along / line.run;
      if (!boxFree(view, [x, half], [z, half], feet + lean + STEP_HEIGHT, feet + lean + tall, own)) return [];
    }
    return [{ low, high }];
  });
}

/** What the search of the ways asks: everything reached from a point of a floor, then whether a place is among it. */
export interface Ground { from(at: Point, feet: number): void; reaches(at: Point): boolean }

/**
 * The first ride of the shortest chain of lifts and slopes from (x, z), on the floor `feet`, to a floor that is
 * `wanted` and where `end` is reached. With `guess`, a ride to the right floor will do when none is seen to lead all
 * the way; « here »: no ride is needed. One look over a part of a floor tells every ride that leaves from it: none is looked over twice.
 */
export function planRide(view: View, rider: Rider, from: Vec3, wanted: (feet: number) => boolean, ground: Ground, end: () => boolean, guess: boolean, lines: readonly SlopeLine[] = []): Hop | 'here' | undefined {
  let near: Hop | undefined;
  // Asked for again at the other end of the ride.
  const sides = new Map<string, Point[]>();
  const beside = (lift: Entity, stop: number) => { const key = `${lift.id} ${stop}`, known = sides.get(key) ?? landings(view, rider, lift, stop); sides.set(key, known); return known; };
  const queue: { at: Point; feet: number; first?: Hop; rides: number }[] = [{ at: [from[0], from[2]], feet: from[1], rides: 0 }];
  const used = new Set<string>(), seen: (readonly [Point, number])[] = [];
  const nearest = (at: Point, spots: readonly Point[]) => [...spots].sort((a, b) => Math.hypot(a[0] - at[0], a[1] - at[1]) - Math.hypot(b[0] - at[0], b[1] - at[1]));
  let looks = 0;
  for (const { at, feet, first, rides } of queue) {
    if (seen.some(([spot, level]) => Math.abs(level - feet) < SAME && Math.hypot(spot[0] - at[0], spot[1] - at[1]) < 0.01)) continue;
    if (++looks > LOOKS) break;
    ground.from(at, feet);
    if (wanted(feet)) { if (end()) return first ?? 'here'; near ??= first; }
    const beyond = (x: number, z: number) => Math.max(Math.abs(x - at[0]), Math.abs(z - at[1])) > FAR;
    if (rides >= CHAIN) continue;
    /** The first of `spots` it comes to; the others are the same part of this floor. */
    const reach = (spots: readonly Point[]) => { const met = nearest(at, spots).filter(spot => ground.reaches(spot)); seen.push(...met.map(spot => [spot, feet] as const)); return met[0]; };
    for (const lift of view.lifts.all) {
      const stops = view.lifts.points(lift), here = stops.find(stop => Math.abs(levelAt(view, lift, stop) - feet) < SAME);
      if (here === undefined || beyond(lift.position[0], lift.position[2]) || used.has(`${lift.id} ${here}`)) continue;
      const spot = reach(beside(lift, here));
      if (!spot) continue;
      used.add(`${lift.id} ${here}`);
      for (const stop of stops) if (stop !== here) for (const out of beside(lift, stop)) queue.push({ at: out, feet: levelAt(view, lift, stop), first: first ?? { lift: lift.id, from: here, to: stop, spot, out }, rides: rides + 1 });
    }
    for (const line of lines) for (const top of [false, true]) {
      if (Math.abs((top ? line.high : line.low) - feet) >= SAME || used.has(line.id)) continue;
      const foot = line.start + (top ? line.rise * line.run : 0);
      if (line.axis ? beyond(line.middle, foot) : beyond(foot, line.middle)) continue;
      const ways = lanes(view, rider, line), spot = reach(ways.map(lane => (top ? lane.high : lane.low)));
      const lane = spot && ways.find(way => (top ? way.high : way.low) === spot);
      if (!lane) continue;
      used.add(line.id);
      const out = top ? lane.low : lane.high, level = top ? line.low : line.high;
      queue.push({ at: out, feet: level, first: first ?? { lift: line.id, from: feet, to: level, spot, out, slope: true }, rides: rides + 1 });
    }
  }
  return guess ? near : undefined;
}
