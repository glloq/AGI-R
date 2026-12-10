import type { FloorPlan } from './room';
import { roomHeight } from './floor-plan';
import { roomRects } from './room-rects';
import { storeyCount, storeyElevation } from './floor-plan-storeys';
import { ROUTE_LIMITS, type Pipe } from './route-schema';

/**
 * Sprinklers (lot TR-9, docs/67): from a main fire pipe, one branch into each room of the level's
 * floor plan that the pipe runs through or passes by. A branch rises from the main pipe to just
 * under the room's ceiling, then runs to and fro across the room, a sprinkler head about every
 * `SPACING` metres (one head for about 9 m²). Branches are ordinary pipes marked `from` the main
 * one, so that generating again replaces them and « Retirer » removes them in one step.
 */

type V3 = [number, number, number];

/** Distance between two heads, and between two rows of heads (m). */
export const SPACING = 3;
/** A room is served when the main pipe passes within this distance of it (m, on the ground). */
export const REACH = 3;
/** Branches run this far under the ceiling (m). */
export const UNDER_CEILING = 0.25;
/** Radius of a branch (m): the smallest pipe. */
export const BRANCH_RADIUS = 0.015;

const round = (value: number) => Math.round(value * 1000) / 1000;
const point = (x: number, y: number, z: number): V3 => [round(x), round(y), round(z)];

/** The closest point of a path (its 3D points) to a point of the ground, and its distance on the ground. */
function closest(path: readonly V3[], x: number, z: number) {
  let best = { at: path[0]!, distance: Infinity };
  for (let index = 1; index < path.length; index++) {
    const a = path[index - 1]!;
    const b = path[index]!;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const length = dx * dx + dz * dz;
    const t = length ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / length)) : 0;
    const at: V3 = [a[0] + dx * t, a[1] + (b[1] - a[1]) * t, a[2] + dz * t];
    const distance = Math.hypot(at[0] - x, at[2] - z);
    if (distance < best.distance) best = { at, distance };
  }
  return best;
}

/** Ground distance from a point to a rectangle (0 inside). */
const toRect = (rect: { x: number; z: number; width: number; depth: number }, x: number, z: number) =>
  Math.hypot(Math.max(rect.x - x, 0, x - rect.x - rect.width), Math.max(rect.z - z, 0, z - rect.z - rect.depth));

/** Positions of the heads of a rectangle, row by row (rows along its longer side), to and fro. */
export function headRows(rect: { x: number; z: number; width: number; depth: number }) {
  const alongX = rect.width >= rect.depth;
  const long = alongX ? rect.width : rect.depth;
  const short = alongX ? rect.depth : rect.width;
  const perRow = Math.max(1, Math.round(long / SPACING));
  const rows = Math.max(1, Math.round(short / SPACING));
  const out: [number, number][][] = [];
  for (let row = 0; row < rows; row++) {
    const across = (row + 0.5) * short / rows;
    const heads: [number, number][] = [];
    for (let k = 0; k < perRow; k++) {
      const along = (k + 0.5) * long / perRow;
      heads.push(alongX ? [rect.x + along, rect.z + across] : [rect.x + across, rect.z + along]);
    }
    out.push(row % 2 ? heads.reverse() : heads);
  }
  return out;
}

/** The id of the branch of `main` into a room. */
const branchId = (main: string, index: number) => `${main.slice(0, 58)}-sp${index + 1}`;

/**
 * The branches of a main pipe: one pipe per room it serves (the largest rectangle of the room),
 * starting on the main pipe so that a tee joins them (ADR 0140). Empty without a floor plan.
 */
/** A route of a room as stored (validated or not): its id, and `from` on a generated branch. */
type Stored = { readonly id: string; readonly from?: unknown };

export function sprinklerBranches(main: Pipe, plan: FloorPlan | undefined, routes: readonly Stored[] = []): Pipe[] {
  if (!plan) return [];
  const path = main.points.map(item => [item[0], item[1], item[2]] as V3);
  const others = routes.filter(route => route.id !== main.id && route.from !== main.id).length;
  const room = Math.max(0, ROUTE_LIMITS.routes - others - 1);
  // The main pipe every half metre on the ground: how near it passes each room.
  const samples = path.flatMap((b, index) => {
    if (!index) return [[b[0], b[2]] as const];
    const a = path[index - 1]!;
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.5));
    return Array.from({ length: steps }, (_, k) => [a[0] + (b[0] - a[0]) * (k + 1) / steps, a[2] + (b[2] - a[2]) * (k + 1) / steps] as const);
  });
  // Only the rooms of the main pipe's storey (the highest one whose floor is under its lowest point),
  // their ceiling at that storey's height (Complexe, 2026-12-10: a room upstairs got a branch).
  const lowest = Math.min(...path.map(item => item[1]));
  let storey = 0;
  while (storey + 1 < storeyCount(plan) && storeyElevation(plan, storey + 1) <= lowest + 0.01) storey++;
  const base = storeyElevation(plan, storey);
  const served = plan.rooms
    .filter(item => (item.storey ?? 0) === storey)
    .map(item => ({ item, rect: roomRects(item).reduce((best, rect) => (rect.width * rect.depth > best.width * best.depth ? rect : best)) }))
    .map(entry => ({ ...entry, near: Math.min(...samples.map(([x, z]) => toRect(entry.rect, x, z))) }))
    .filter(entry => entry.near <= REACH)
    .slice(0, room);
  return served.flatMap(({ item, rect }, index) => {
    const y = base + roomHeight(plan, item) - UNDER_CEILING;
    const rows = headRows(rect);
    const first = rows[0]![0]!;
    const start = closest(path, first[0], first[1]).at;
    const points: V3[] = [point(start[0], start[1], start[2])];
    // Up to the ceiling (when the main pipe is lower), then square to the first head.
    if (Math.abs(start[1] - y) > 0.05) points.push(point(start[0], y, start[2]));
    points.push(point(first[0], y, start[2]));
    const heads: V3[] = [];
    rows.forEach((row, r) => {
      const [hx, hz] = row[0]!;
      if (r) {
        const [px, pz] = rows[r - 1]!.at(-1)!;
        // The end of a row turns to the next one at the same height.
        if (Math.abs(px - hx) > 0.01 && Math.abs(pz - hz) > 0.01) points.push(point(rect.width >= rect.depth ? px : hx, y, rect.width >= rect.depth ? hz : pz));
      }
      for (const [x, z] of row) {
        points.push(point(x, y, z));
        heads.push(point(x, y, z));
      }
    });
    // Points one after another at the same place add nothing.
    const kept = points.filter((p, k) => k === 0 || Math.hypot(p[0] - points[k - 1]![0], p[1] - points[k - 1]![1], p[2] - points[k - 1]![2]) > 0.01);
    if (kept.length < 2) return [];
    return [{
      id: branchId(main.id, index),
      profile: 'pipe',
      color: main.color,
      radius: BRANCH_RADIUS,
      clamps: false,
      points: kept.slice(0, ROUTE_LIMITS.tubePoints),
      from: main.id,
      heads: heads.slice(0, ROUTE_LIMITS.tubePoints),
    } as Pipe];
  });
}

/** The room's routes with the branches of `main` generated again (or removed, `generate` false). */
export function withSprinklers<T extends Stored>(routes: readonly T[], main: Pipe, plan: FloorPlan | undefined, generate = true): (T | Pipe)[] {
  const kept = routes.filter(route => route.from !== main.id);
  return generate ? [...kept, ...sprinklerBranches(main, plan, kept)] : kept;
}

/** The branches generated from a main pipe. */
export const branchesOf = <T extends Stored>(routes: readonly T[] | undefined, main: string) => (routes ?? []).filter(route => route.from === main);
