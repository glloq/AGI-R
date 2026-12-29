import { DUCT, ductHeight, ductLevels, ductRoofAt, MAX_DUCT_LEVEL, sideClimb, type PlanDuct } from './floor-plan-ducts';
import { storeyElevation } from './floor-plan-storeys';
import { followedPoints, straightTo, turnsBack } from './points-3d';
import type { FloorPlan } from './room';

/*
 * Ducts edited in the 3D view (lot CD-1, docs/81): the « Conduits » tool of the « Outils » tab moves
 * the points of `floorPlan.ducts` where the author sees them, with the same operations as the floor
 * plan (floor-plan-ops.ts). Pure (tested in Node): where a point's handle stands in the world, where
 * a moved point takes its neighbours, the corner a click adds, and the outline drawn while dragging.
 */

type Vec3 = readonly [number, number, number];
type Point = readonly [number, number];
type Guide = { readonly points: readonly number[]; readonly color: readonly [number, number, number] };

const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000;
/** Lowest and highest inside floor of a point (`ducts[].levels`, 0 to 20 m, lot CONDUITS-15). */
export const DUCT_LEVEL_RANGE = { min: 0, max: MAX_DUCT_LEVEL } as const;
/** How far above a duct's roof its handles float, to be seen and grabbed over it (m). */
export const HANDLE_LIFT = 0.12;

/** `value` on a grid of `step` (none when `step` is 0). */
export const snapTo = (value: number, step: number) => (step > 0 ? round(Math.round(value / step) * step) : round(value));

/** Height of the floor of a duct's storey above the ground. */
export const ductBase = (plan: FloorPlan, duct: Pick<PlanDuct, 'storey'>) => (duct.storey ? storeyElevation(plan, duct.storey) : 0);

/** The handle of each point of a duct, in the world: over its roof at that point's height. */
export function ductHandles(plan: FloorPlan, duct: PlanDuct, points: readonly Point[] = duct.points, levels: readonly number[] = ductLevels(duct)): Vec3[] {
  const base = ductBase(plan, duct);
  const top = ductHeight(duct) + DUCT.shell + HANDLE_LIFT;
  return points.map(([x, z], index) => [x, round(base + (levels[index] ?? levels[0] ?? 0) + top), z]);
}

/**
 * The handle that moves the whole duct (lot CD-5): over the middle of its points, a little higher
 * than its crosses so as not to hide them.
 */
export function ductCentre(handles: readonly Vec3[]): Vec3 {
  const sum = handles.reduce((total, at) => [total[0] + at[0], Math.max(total[1], at[1]), total[2] + at[2]] as Vec3, [0, -Infinity, 0] as Vec3);
  const count = Math.max(1, handles.length);
  return [round(sum[0] / count), round(sum[1] + 0.25), round(sum[2] / count)];
}

/** The « + » handle in the middle of each side, over its roof (at its start's height). */
export function ductMiddles(plan: FloorPlan, duct: PlanDuct, points: readonly Point[] = duct.points, levels: readonly number[] = ductLevels(duct)): Vec3[] {
  const handles = ductHandles(plan, duct, points, levels);
  return handles.slice(0, -1).map((a, index) => {
    const b = handles[index + 1]!;
    return [round((a[0] + b[0]) / 2), a[1], round((a[2] + b[2]) / 2)];
  });
}

/**
 * A point of a duct moved to `to` (as `moveDuctPoint` of the plan does): its sides stay along X or
 * Z, so the neighbour on a side along X takes the new Z, on a side along Z the new X, and the
 * rest of a straight run with it (POINTS-2).
 */
export function movedPoints(points: readonly Point[], index: number, to: Point): [number, number][] {
  return flat(followedPoints(points.map(upright), new Map([[index, upright(to)]])));
}
const upright = ([x, z]: Point): Vec3 => [x, 0, z];
const flat = (points: readonly Vec3[]) => points.map(([x, , z]) => [x, z] as [number, number]);

/**
 * Several points of a duct moved together along one axis (lot CONDUITS-6, the 3-axis handle):
 * along Y their heights change; along X or Z they move, and each neighbour left behind follows
 * across so that its side stays along X or Z (as `movedPoints` does for one point).
 */
export function movedGroup(points: readonly Point[], levels: readonly number[], indices: readonly number[], axis: 'x' | 'y' | 'z', by: number): { points: [number, number][]; levels: number[] } {
  const set = new Set(indices);
  const round = (value: number) => Math.round(value * 1000) / 1000;
  if (axis === 'y') return { points: points.map(point => [point[0], point[1]] as [number, number]), levels: levels.map((value, index) => (set.has(index) ? round(value + by) : value)) };
  const [dx, dz] = axis === 'x' ? [by, 0] : [0, by];
  const moves = new Map([...set].filter(index => points[index]).map(index => [index, [round(points[index]![0] + dx), 0, round(points[index]![1] + dz)] as Vec3]));
  return { points: flat(followedPoints(points.map(upright), moves)), levels: [...levels] };
}

/**
 * What a click at `to` adds to a duct being drawn: the point, after a corner when it is off both
 * axes of the last one (the longer way first), since a duct's sides run along X or Z.
 */
export function squareCorner(last: Point | undefined, to: Point): [number, number][] {
  if (!last) return [[to[0], to[1]]];
  const dx = Math.abs(to[0] - last[0]);
  const dz = Math.abs(to[1] - last[1]);
  if (dx < EPS && dz < EPS) return [];
  if (dx < EPS || dz < EPS) return [[to[0], to[1]]];
  const corner: [number, number] = dx >= dz ? [to[0], last[1]] : [last[0], to[1]];
  return [corner, [to[0], to[1]]];
}

/**
 * The points a click at `to` adds to a duct `width` wide being drawn (docs/190): straight when it is
 * nearly so, the corner on the side that never goes back; or why it adds none, so that a drawing
 * always stays one that can be laid.
 */
export function nextDuctPoints(points: readonly Point[], to: Point, width: number): { added: [number, number][] } | { reason: string } {
  const last = points.at(-1);
  const before = points.at(-2);
  const usual = squareCorner(last, last ? straightTo(last, to, width) : to);
  if (!last || !usual.length) return { added: usual };
  const flat = ([x, z]: Point) => [x, 0, z] as const;
  const short = (added: readonly Point[]) => added.some((point, index) => {
    const from = added[index - 1] ?? last;
    return Math.hypot(point[0] - from[0], point[1] - from[1]) < width - EPS;
  });
  const back = (added: readonly Point[]) => Boolean(before && turnsBack(flat(before), flat(last), flat(added[0]!)));
  if (short(usual)) return { reason: `Trop près du dernier point : ${Math.round(width * 100)} cm au moins par côté.` };
  if (!back(usual)) return { added: usual };
  const [corner, end] = usual;
  if (corner && end) return { added: [corner[0] === last[0] ? [end[0], last[1]] : [last[0], end[1]], end] };
  return { reason: 'Le conduit reviendrait sur lui-même : partez sur le côté d’abord.' };
}

/** The inside floor of a point lifted to `value` (Maj), kept from 0 to 2 m. */
export const clampLevel = (value: number) => Math.min(DUCT_LEVEL_RANGE.max, Math.max(DUCT_LEVEL_RANGE.min, round(value)));

/**
 * The outline of a duct over the view while it is dragged or drawn: its two side walls' tops and
 * its ends, at the heights of its points (`base` its storey's floor), without rebuilding the room.
 */
export function ductOutline(points: readonly Point[], levels: readonly number[], base: number, height: number, color: readonly [number, number, number], { width = DUCT.width, incline = false }: { readonly width?: number; readonly incline?: boolean } = {}): Guide[] {
  const half = width / 2 + DUCT.shell;
  const shape = { points: points.map(([x, z]) => [x, z] as [number, number]), levels: points.map((_, index) => levels[index] ?? levels[0] ?? 0), height, width, ...(incline ? { incline: true as const } : {}) };
  const guides: Guide[] = [];
  for (let side = 0; side < points.length - 1; side++) {
    const a = points[side]!;
    const b = points[side + 1]!;
    const alongX = Math.abs(a[1] - b[1]) < EPS;
    const k = alongX ? 0 : 1;
    // Its slope where it will be (CONDUITS-21), else from point to point (a side too short, drawn on the way).
    const climb = sideClimb(shape, side);
    const [low, high] = [Math.min(a[k], b[k]), Math.max(a[k], b[k])];
    const slopes = climb?.incline && climb.end > climb.start + EPS && climb.start > low - EPS && climb.end < high + EPS;
    const knots: [number, number][] = slopes
      ? [low, climb.start, climb.end, high].map(along => [along, base + ductRoofAt(shape, side, along) + DUCT.shell])
      : [[a[k], base + shape.levels[side]! + height + DUCT.shell], [b[k], base + shape.levels[side + 1]! + height + DUCT.shell]];
    const line = [-half, half, 0].flatMap(across => knots.slice(1).flatMap((to, index) => [knots[index]!, to].flatMap(([along, y]) => (alongX ? [along, y, a[1] + across] : [a[0] + across, y, along]))));
    guides.push({ points: line, color });
  }
  return guides;
}

/**
 * The side of a duct a point of the plan falls on, and how far along it from its start (lot CD-2b:
 * a hole clicked in the view). Within `reach` across the side; undefined when off every side.
 */
export function sideAt(points: readonly Point[], at: Point, reach = DUCT.width / 2 + DUCT.shell): { side: number; at: number } | undefined {
  let best: { side: number; at: number; off: number } | undefined;
  for (let side = 0; side < points.length - 1; side++) {
    const a = points[side]!;
    const b = points[side + 1]!;
    const alongX = Math.abs(a[1] - b[1]) < EPS;
    const [start, end, across, line] = alongX ? [a[0], b[0], at[1], a[1]] : [a[1], b[1], at[0], a[0]];
    const value = alongX ? at[0] : at[1];
    if (value < Math.min(start, end) - EPS || value > Math.max(start, end) + EPS) continue;
    const off = Math.abs(across - line);
    if (off > reach || (best && off >= best.off)) continue;
    best = { side, at: round(Math.abs(value - start)), off };
  }
  return best && { side: best.side, at: best.at };
}

/** The nearest place to `along` in some stretches of a side; undefined when there is none. */
export function nearestSpot(spots: readonly (readonly [number, number])[], along: number): number | undefined {
  const places = spots.map(([from, to]) => round(Math.min(to, Math.max(from, along))));
  return places.sort((p, q) => Math.abs(p - along) - Math.abs(q - along))[0];
}

/**
 * The points that join a duct being drawn to the side `side` of another duct (lot CONDUITS-4,
 * greg 2026-12-19 « raccordements faciles »): its last side square to that side, its end on the
 * other's middle line and clear of its ends (as `junctionAt` wants), straight in front of `last`
 * when it can be, else at the click `at` after a corner. Undefined when the side is too short, or
 * `last` stands on its line. `spots`: where that side may be joined (lot CONDUITS-17, `joinSpots`),
 * else all of it but near its ends.
 */
export function joinPoints(last: Point, side: readonly [Point, Point], at: Point, spots?: readonly (readonly [number, number])[]): [number, number][] | undefined {
  const [a, b] = side;
  const alongX = Math.abs(a[1] - b[1]) < EPS;
  const margin = DUCT.width + DUCT.shell;
  const [low, high] = alongX ? [Math.min(a[0], b[0]) + margin, Math.max(a[0], b[0]) - margin] : [Math.min(a[1], b[1]) + margin, Math.max(a[1], b[1]) - margin];
  const open = spots ?? (high < low - EPS ? [] : [[low, high] as const]);
  if (!open.length) return undefined;
  const line = alongX ? a[1] : a[0];
  const [mine, across] = alongX ? [last[0], last[1]] : [last[1], last[0]];
  if (Math.abs(across - line) < EPS) return undefined;
  const straight = open.some(([from, to]) => mine >= from - EPS && mine <= to + EPS);
  const along = straight ? round(mine) : nearestSpot(open, alongX ? at[0] : at[1])!;
  const target: [number, number] = alongX ? [along, line] : [line, along];
  if (straight) return [target];
  const corner: [number, number] = alongX ? [along, last[1]] : [last[0], along];
  return [corner, target];
}
