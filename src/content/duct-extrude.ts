// Lot EXTRUDE-1 (greg 2026-12-22 « se mettre sur une face et extruder la face pour créer un autre
// conduit »): the face of a duct under the pointer, and where pulling it leads. An end face pulled
// makes the duct longer; a side face pulled lays a branch joined to it (the hole in its wall is made
// by the junction, as for any branch).
import type { FloorPlan } from './room';
import { DUCT, ductHeight, ductLevels, ductSpan, joinSpots, junctionAt, levelAlong, type PlanDuct } from './floor-plan-ducts';
import { storeyPlan } from './floor-plan-storeys';
import { ductBase, nearestSpot, snapTo } from './duct-edit';
import { landingOn, type DuctLanding } from './duct-landing';

type Point = [number, number];
type Vec3 = readonly [number, number, number];

/** A face of a duct that can be pulled: an end (its opening, open or closed), or a side wall. */
export type DuctFace = {
  readonly id: string;
  readonly kind: 'end' | 'side';
  /** The end (0 its start, 1 its last point) or the side (index of its first point). */
  readonly index: number;
  /** Where the pull starts, on the duct's middle line, in the plan. */
  readonly anchor: Point;
  /** The way the pull goes, outward: a unit vector along X or Z. */
  readonly normal: Point;
  /** The duct's floor there above its storey's floor, and its storey's floor in the world. */
  readonly level: number;
  readonly base: number;
  /** How far along the ray the face was met. */
  readonly distance: number;
  /** On a slope (lot CONDUITS-19): the landing a branch pulled there leaves from. */
  readonly landing?: DuctLanding;
  /** Pointed at from above (CONDUITS-21): its roof, or its inside; the pull says on which side it goes. */
  readonly free?: true;
};
/** On a sloping side, a place this near the pointer takes the branch as it is; further, a landing (m). */
const LANDING_FROM = 0.3;

const EPS = 1e-6;

/** Where a ray crosses the opening of an end of `duct` (its plane, its frame), or nothing. */
function endHit(plan: FloorPlan, duct: PlanDuct, end: 0 | 1, origin: Vec3, direction: Vec3): DuctFace | undefined {
  const last = duct.points.length - 1;
  const p = duct.points[end ? last : 0]!;
  const q = duct.points[end ? last - 1 : 1]!;
  const normal: Point = [Math.sign(p[0] - q[0]), Math.sign(p[1] - q[1])];
  const axis = normal[0] ? 0 : 2;
  const along = axis === 0 ? p[0] : p[1];
  const speed = direction[axis]!;
  if (Math.abs(speed) < EPS) return undefined;
  const t = (along - origin[axis]!) / speed;
  if (t <= 0) return undefined;
  const at = [origin[0] + direction[0] * t, origin[1] + direction[1] * t, origin[2] + direction[2] * t];
  const { OUTER } = ductSpan(duct);
  const across = axis === 0 ? at[2]! - p[1] : at[0]! - p[0];
  const base = ductBase(plan, duct);
  const level = ductLevels(duct)[end ? last : 0] ?? 0;
  const bottom = base + level;
  const top = bottom + ductHeight(duct) + DUCT.shell;
  if (Math.abs(across) > OUTER + EPS || at[1]! < bottom - EPS || at[1]! > top + EPS) return undefined;
  return { id: duct.id, kind: 'end', index: end, anchor: [p[0], p[1]], normal, level, base, distance: t };
}

/** Where a ray meets the outer face of a flat side wall of `duct` (`sign` the side of its middle line), or nothing. */
function sideHit(plan: FloorPlan, duct: PlanDuct, side: number, sign: 1 | -1, origin: Vec3, direction: Vec3, grid: number): DuctFace | undefined {
  const a = duct.points[side]!;
  const b = duct.points[side + 1]!;
  const levels = ductLevels(duct);
  const alongX = Math.abs(a[1] - b[1]) < EPS;
  const { OUTER } = ductSpan(duct);
  const axis = alongX ? 2 : 0;
  const plane = (alongX ? a[1] : a[0]) + sign * OUTER;
  const speed = direction[axis]!;
  // Only a face turned toward the eye.
  if (speed * sign >= -EPS) return undefined;
  const t = (plane - origin[axis]!) / speed;
  if (t <= 0) return undefined;
  const at = [origin[0] + direction[0] * t, origin[1] + direction[1] * t, origin[2] + direction[2] * t];
  const value = alongX ? at[0]! : at[2]!;
  const [low, high] = alongX ? [Math.min(a[0], b[0]), Math.max(a[0], b[0])] : [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  const base = ductBase(plan, duct);
  // Its height there: a slope's too (lot CONDUITS-19).
  const level = levels[side] === levels[side + 1] ? levels[side]! : levelAlong(duct, side, value);
  if (value < low - EPS || value > high + EPS || at[1]! < base + level - EPS || at[1]! > base + level + ductHeight(duct) + DUCT.shell + EPS) return undefined;
  const anchor: Point = alongX ? [snapTo(value, grid), a[1]] : [a[0], snapTo(value, grid)];
  return { id: duct.id, kind: 'side', index: side, anchor, normal: alongX ? [0, sign] : [sign, 0], level, base, distance: t };
}

/**
 * The face of a duct a ray points at: an end's opening (of any duct of the plan, not joined to
 * another), else the side wall of `under` (the duct whose shell the ray met at `hit`, `hitDistance`
 * along it). A roof or floor gives nothing. On a side that slopes, the branch leaves a landing (`openFace`, lot CONDUITS-19).
 * The `chosen` duct (its outline drawn over everything) is found through what stands in front.
 */
export function ductFaceAt(plan: FloorPlan, origin: Vec3, direction: Vec3, under?: { id: string; hit: Vec3; distance: number }, grid = 0.05, chosen?: string): DuctFace | undefined {
  let best: DuctFace | undefined;
  const nearer = (face: DuctFace | undefined) => {
    if (!face) return;
    // Something else stands in front of it (a wall, another duct's shell): not that face.
    if (face.id !== chosen && under && under.distance < face.distance - 0.05 && under.id !== face.id) return;
    if (!best || face.distance < best.distance) best = face;
  };
  for (const duct of plan.ducts) {
    const around = storeyPlan(plan, duct.storey ?? 0).ducts;
    for (const end of [0, 1] as const) if (!junctionAt(duct, end, around)) nearer(endHit(plan, duct, end, origin, direction));
    if (duct.id === chosen) for (let side = 0; side < duct.points.length - 1; side++) for (const sign of [1, -1] as const) nearer(sideHit(plan, duct, side, sign, origin, direction, grid));
  }
  const found = best as DuctFace | undefined;
  if (found && (!under || found.id === chosen || found.distance <= under.distance + 0.05)) return found;
  if (!under) return undefined;
  const duct = plan.ducts.find(item => item.id === under.id);
  if (!duct) return undefined;
  const { OUTER, HALF } = ductSpan(duct);
  const levels = ductLevels(duct);
  const at: Point = [under.hit[0], under.hit[2]];
  for (let side = 0; side < duct.points.length - 1; side++) {
    const a = duct.points[side]!;
    const b = duct.points[side + 1]!;
    const alongX = Math.abs(a[1] - b[1]) < EPS;
    const [low, high] = alongX ? [Math.min(a[0], b[0]), Math.max(a[0], b[0])] : [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    const value = alongX ? at[0] : at[1];
    const across = alongX ? at[1] - a[1] : at[0] - a[0];
    if (value < low - EPS || value > high + EPS || Math.abs(across) > OUTER + 0.02 || Math.abs(across) < HALF - 0.02) continue;
    const level = levels[side] === levels[side + 1] ? levels[side]! : levelAlong(duct, side, value);
    const base = ductBase(plan, duct);
    // On the wall's height, not its roof or floor.
    if (under.hit[1] < base + level - EPS || under.hit[1] > base + level + ductHeight(duct) + DUCT.shell + EPS) return undefined;
    const sign = across >= 0 ? 1 : -1;
    const anchor: Point = alongX ? [snapTo(value, grid), a[1]] : [a[0], snapTo(value, grid)];
    return { id: duct.id, kind: 'side', index: side, anchor, normal: alongX ? [0, sign] : [sign, 0], level, base, distance: under.distance };
  }
  return undefined;
}

/** A place of a duct pointed at from above (CONDUITS-21): a side face that goes the way it is pulled, `toward` a point of the plan. */
export function placeFace(plan: FloorPlan, id: string, side: number, at: readonly [number, number], toward?: readonly [number, number], grid = 0.05): DuctFace | undefined {
  const duct = plan.ducts.find(item => item.id === id);
  const [a, b] = [duct?.points[side], duct?.points[side + 1]];
  if (!duct || !a || !b) return undefined;
  const k = Math.abs(a[1] - b[1]) < EPS ? 0 : 1;
  const sign = toward && toward[1 - k]! < a[1 - k]! ? -1 : 1;
  const along = Math.min(Math.max(a[k], b[k]), Math.max(Math.min(a[k], b[k]), snapTo(at[k]!, grid)));
  return openFace(plan, {
    id, kind: 'side', index: side, anchor: k ? [a[0], along] : [along, a[1]], normal: k ? [sign, 0] : [0, sign],
    level: levelAlong(duct, side, along), base: ductBase(plan, duct), distance: 0, ...(toward ? {} : { free: true as const }),
  });
}

/** How far a face is pulled out (m, on the grid, never back) by a ray, along its normal at its middle height. */
export function pullLength(face: DuctFace, duct: Pick<PlanDuct, 'height'>, origin: Vec3, direction: Vec3, grid = 0.05): number | undefined {
  const axis = face.normal[0] ? 0 : 2;
  const y = face.base + face.level + ductHeight(duct) / 2;
  const centre = [face.anchor[0], y, face.anchor[1]] as const;
  // Closest points between the ray and the pull's line.
  const u = axis === 0 ? [1, 0, 0] : [0, 0, 1];
  const w = [origin[0] - centre[0], origin[1] - centre[1], origin[2] - centre[2]];
  const dot = (p: readonly number[], q: readonly number[]) => p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]!;
  const b = dot(direction, u);
  const d = dot(direction, w);
  const e = dot(u, w);
  const denominator = dot(direction, direction) - b * b;
  if (Math.abs(denominator) < 1e-6) return undefined;
  const t = (dot(direction, direction) * e - b * d) / denominator;
  const sign = face.normal[0] || face.normal[1];
  return Math.max(0, snapTo(t * sign, grid));
}

/** Where a pull of `length` reaches, in the plan. */
export const pullTarget = (face: DuctFace, length: number): Point =>
  [snapTo(face.anchor[0] + face.normal[0] * length, 0.001), snapTo(face.anchor[1] + face.normal[1] * length, 0.001)];

/** Where a branch may leave a side of a duct of the plan, towards `way` across it (lot CONDUITS-17). */
export function spotsOn(plan: FloorPlan, id: string, side: number, way: 1 | -1): [number, number][] {
  const storey = plan.ducts.find(item => item.id === id)?.storey ?? 0;
  const ducts = storeyPlan(plan, storey).ducts;
  const duct = ducts.find(item => item.id === id);
  return duct ? joinSpots(duct, side, way, ducts) : [];
}

/** A side face with its pull moved to the nearest place where a branch may leave it (lot CONDUITS-17): near a corner or the end of the duct too. */
export function openFace(plan: FloorPlan, face: DuctFace): DuctFace {
  if (face.kind !== 'side') return face;
  const k = face.normal[0] ? 1 : 0;
  const duct = plan.ducts.find(item => item.id === face.id);
  const along = nearestSpot(spotsOn(plan, face.id, face.index, (face.normal[1 - k]! > 0 ? 1 : -1)), face.anchor[k]);
  // On a slope (lot CONDUITS-19): from the landing it will have there.
  const landing = duct && (along === undefined || Math.abs(along - face.anchor[k]) > LANDING_FROM) ? landingOn(duct, face.index, face.anchor) : undefined;
  if (landing && 'at' in landing) return { ...face, anchor: landing.at, level: landing.level, landing };
  return along === undefined ? face : { ...face, anchor: k ? [face.anchor[0], along] : [along, face.anchor[1]] };
}

/**
 * The way a duct begun at a place of another one goes (lot CONDUITS-17, « Conduit d'ici »): its
 * first point on that duct's middle line, near `at`, then straight out of its wall to `to`, with a
 * corner when it is not in front. Or why it cannot.
 */
export function leavePoints(plan: FloorPlan, id: string, side: number, at: readonly [number, number], to: readonly [number, number]): { start: [number, number]; added: [number, number][] } | { reason: string } {
  const duct = plan.ducts.find(item => item.id === id);
  const [a, b] = [duct?.points[side], duct?.points[side + 1]];
  if (!duct || !a || !b) return { reason: 'Ce côté n’existe plus.' };
  const k = Math.abs(a[1] - b[1]) < EPS ? 0 : 1;
  const away = to[1 - k]! - a[1 - k]!;
  if (Math.abs(away) < branchReach(duct) - EPS) return { reason: `Cliquez plus loin sur le côté du conduit : à ${String(branchReach(duct)).replace('.', ',')} m au moins de son milieu.` };
  const spots = spotsOn(plan, id, side, away > 0 ? 1 : -1);
  const spot = nearestSpot(spots, at[k]!);
  if (spot === undefined) return { reason: 'Pas la place de brancher un conduit sur ce côté : choisissez une partie à plat.' };
  const place = (along: number, across: number): [number, number] => (k ? [across, along] : [along, across]);
  const { WIDTH } = ductSpan(duct);
  // In front of the place, or nearly: straight out.
  if (Math.abs(to[k]! - spot) < WIDTH - EPS) {
    const along = nearestSpot(spots, to[k]!)!;
    return { start: place(along, a[1 - k]!), added: [place(along, to[1 - k]!)] };
  }
  return { start: place(spot, a[1 - k]!), added: [place(spot, to[1 - k]!), [to[0], to[1]]] };
}

/**
 * The points of the branch a side face pulled `length` out lays, from its far end to its end on
 * the duct's middle line (as a drawn duct joined to it, CONDUITS-4); undefined when too short to
 * leave the wall, or when that side has no place for one (a slope, a side too short).
 */
export function branchPoints(plan: FloorPlan, face: DuctFace, length: number): [number, number][] | undefined {
  const duct = plan.ducts.find(item => item.id === face.id);
  if (!duct || face.kind !== 'side') return undefined;
  const { OUTER } = ductSpan(duct);
  if (length < OUTER + DUCT.width - EPS) return undefined;
  if (face.landing) return [pullTarget(face, length), [face.anchor[0], face.anchor[1]]];
  const k = face.normal[0] ? 1 : 0;
  if (!spotsOn(plan, face.id, face.index, face.normal[1 - k]! > 0 ? 1 : -1).length) return undefined;
  const from = openFace(plan, face);
  return [pullTarget(from, length), [from.anchor[0], from.anchor[1]]];
}

/** The shortest pull of a side face that lays a branch (m). */
export const branchReach = (duct: PlanDuct) => ductSpan(duct).OUTER + DUCT.width;
