import { DUCT, DUCT_LEVELS, DUCT_STEEPEST, ductSpan, MAX_DUCT_LEVEL } from './floor-plan-ducts';
import { storeyCount, storeyElevation, storeyLabel } from './floor-plan-storeys';
import { inRoom, roomCeilingY, roomFloorY, roomRects } from './room-rects';
import type { FloorPlan } from './room';

/*
 * The floors a duct may lead to (lot CONDUITS-15, docs/212): a room upstairs or set in the air is
 * reached by a click on its floor, like any other. Pure (tested in Node): the heights offered, how
 * high a duct may go, and where a side climbs to arrive flat through the wall of the higher room.
 */

type Point = readonly [number, number];
type PlanRoom = FloorPlan['rooms'][number];
const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000;
const cm = (value: number) => Math.round(value * 100) / 100;

/** Two floors this far apart are two levels: a click on the other one leads the duct to it (m). */
export const FLOOR_APART = 1;
/** Clear flat length before the wall of the room a duct climbs to (m). */
const LANDING = 0.35;

/** Height of a room's floor over the floor of `storey` (negative: a room of a storey under it). */
export const floorOver = (plan: FloorPlan, storey: number, room: PlanRoom) =>
  round(storeyElevation(plan, room.storey ?? 0) + roomFloorY(room) - storeyElevation(plan, storey));

/** The room with a floor that holds a point `level` over the floor of `storey`: the one a duct there stands in. */
export function roomHolding(plan: FloorPlan, storey: number, [x, z]: Point, level: number): PlanRoom | undefined {
  const base = storeyElevation(plan, storey);
  return plan.rooms.filter(room => !room.open && inRoom(room, x, z) && level >= floorOver(plan, storey, room) - 0.01 && level < storeyElevation(plan, room.storey ?? 0) + roomCeilingY(plan, room) - base)
    .sort((a, b) => floorOver(plan, storey, b) - floorOver(plan, storey, a))[0];
}

/** The floor under a point of a duct: of the room upstairs or set in the air it stands in, else its storey's. */
export function floorUnder(plan: FloorPlan, storey: number, at: Point, level: number): number {
  const room = roomHolding(plan, storey, at, level);
  const floor = room ? floorOver(plan, storey, room) : 0;
  return floor >= FLOOR_APART ? floor : 0;
}

/** The highest a point is taken in the view: the top of the building, 2 m at least. */
export function topLevel(plan: FloorPlan, storey: number): number {
  const base = storeyElevation(plan, storey);
  const top = Math.max(0, ...plan.rooms.map(room => storeyElevation(plan, room.storey ?? 0) + roomCeilingY(plan, room) - base));
  return Math.min(MAX_DUCT_LEVEL, Math.max(2, cm(top - DUCT.height)));
}

/** The heights offered for a point: the usual ones, every metre of a tall building, and its floors by name. */
export function levelOptions(plan: FloorPlan, storey: number, usual: readonly number[] = DUCT_LEVELS): { level: number; name?: string }[] {
  const named = new Map<number, string>();
  for (const room of plan.rooms) {
    const floor = floorOver(plan, storey, room);
    if (room.open || Math.abs(floor) < FLOOR_APART || floor > MAX_DUCT_LEVEL) continue;
    named.set(floor, room.elevation || storeyCount(plan) < 2 ? `sol de « ${room.label} »` : `sol « ${storeyLabel(plan, room.storey ?? 0)} »`);
  }
  const values = new Set([...usual, ...named.keys()]);
  for (let level = 3; level <= topLevel(plan, storey) + EPS; level++) values.add(level);
  return [...values].sort((a, b) => a - b).map(level => ({ level, ...(named.has(level) ? { name: named.get(level)! } : {}) }));
}

/**
 * The points a click adds when it leads from one floor to another (`level`, from `fromLevel`): the
 * duct climbs before the wall of the higher room and goes through it flat, or leaves that room flat
 * before it goes down. `added`: the points of the click, a corner then its end.
 */
export function climbTo(plan: FloorPlan, storey: number, from: Point, fromLevel: number, added: readonly Point[], level: number, width: number): { points: [number, number][]; levels: number[] } {
  const plain = { points: added.map(([x, z]) => [x, z] as [number, number]), levels: added.map(() => level) };
  const end = added.at(-1);
  if (!end || Math.abs(level - fromLevel) < EPS) return plain;
  const up = level > fromLevel;
  const path = up ? [from, ...added] : [...added].reverse().concat([from]);
  const high = Math.max(level, fromLevel);
  const tip = path.at(-1)!;
  const room = roomHolding(plan, storey, tip, high);
  // Walked back from the higher end: the first side that leaves its room holds the landing.
  let landing: { side: number; at: [number, number] } | undefined;
  for (let side = path.length - 2; room && side >= 0 && !landing; side--) {
    const [a, b] = [path[side]!, path[side + 1]!];
    const axis = Math.abs(a[1] - b[1]) < EPS ? 0 : 1;
    const way = Math.sign(a[axis] - b[axis]);
    // As far as the room goes from `b` on that line, its parts included.
    let edge = b[axis];
    for (let moved = true; moved;) {
      moved = false;
      for (const rect of roomRects(room)) {
        const [low, long] = axis === 0 ? [rect.x, rect.width] : [rect.z, rect.depth];
        const [side0, side1] = axis === 0 ? [rect.z, rect.z + rect.depth] : [rect.x, rect.x + rect.width];
        const across = b[axis === 0 ? 1 : 0];
        if (across <= side0 || across >= side1 || edge < low - EPS || edge > low + long + EPS) continue;
        const next = way > 0 ? low + long : low;
        if ((next - edge) * way > EPS) { edge = next; moved = true; }
      }
    }
    if ((a[axis] - edge) * way <= EPS) continue;
    const at = edge + way * (plan.wall / 2 + LANDING);
    const snapped = round((way > 0 ? Math.ceil(at / 0.05 - EPS) : Math.floor(at / 0.05 + EPS)) * 0.05);
    // Too near the corner before it: the corner itself is at the height of the arrival.
    if ((a[axis] - snapped) * way < width - EPS) landing = { side, at: [a[0], a[1]] };
    else landing = { side, at: axis === 0 ? [snapped, a[1]] : [a[0], snapped] };
  }
  if (!landing) return plain;
  const before = path.slice(0, landing.side + 1);
  const last = before.at(-1)!;
  const atCorner = Math.hypot(last[0] - landing.at[0], last[1] - landing.at[1]) < EPS;
  // No side left to climb on: the plan says what is missing.
  if (atCorner && before.length < 2) return plain;
  const slope: Point[] = atCorner ? before : [...before, landing.at];
  const flat = path.slice(landing.side + 1);
  // One grade over the sides that climb, their corners flat for the duct's width.
  const { OUTER } = ductSpan({ width });
  const runs = slope.slice(1).map((to, index) => Math.max(EPS, Math.hypot(to[0] - slope[index]![0], to[1] - slope[index]![1]) - 2 * OUTER));
  const total = runs.reduce((sum, run) => sum + run, 0);
  const low = Math.min(level, fromLevel);
  let gone = 0;
  const heights = [low, ...runs.map((run, index) => { gone += run; return index === runs.length - 1 ? high : round(cm(low + (high - low) * gone / total)); })];
  const points = [...slope, ...flat].map(([x, z]) => [x, z] as [number, number]);
  const levels = [...heights, ...flat.map(() => high)];
  if (!up) { points.reverse(); levels.reverse(); }
  return { points: points.slice(1), levels: levels.slice(1) };
}

/**
 * The same climb for a duct already drawn through several points: when what the click adds is too short
 * for it, the climb begins at an earlier point, as few back as it takes, over the sides laid level
 * (docs/219: three clicks on the ground then the floor upstairs were refused, the ground being laid flat).
 * `kept`: how many of the points drawn stay as they are; `points` come after them.
 */
export function climbAlong(plan: FloorPlan, storey: number, drawn: readonly Point[], heights: readonly number[], added: readonly Point[], level: number, width: number): { kept: number; points: [number, number][]; levels: number[] } {
  const last = drawn.length - 1;
  const from = heights[last]!;
  const { OUTER } = ductSpan({ width });
  const made = (start: number) => ({ kept: start + 1, ...climbTo(plan, storey, drawn[start]!, from, [...drawn.slice(start + 1), ...added], level, width) });
  const holds = ({ kept, points, levels }: ReturnType<typeof made>) => points.every((to, index) => {
    const before = index ? points[index - 1]! : drawn[kept - 1]!;
    const rise = Math.abs(levels[index]! - (index ? levels[index - 1]! : from));
    return rise < EPS || rise <= DUCT_STEEPEST * (Math.hypot(to[0] - before[0], to[1] - before[1]) - 2 * OUTER) + EPS;
  });
  const first = made(last);
  if (Math.abs(level - from) < EPS || holds(first)) return first;
  for (let start = last - 1; start >= 0 && Math.abs(heights[start]! - from) < EPS; start--) {
    const back = made(start);
    if (holds(back)) return back;
  }
  return first;
}
