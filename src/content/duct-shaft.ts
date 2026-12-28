// Lot CONDUITS-18 (greg 2026-12-28 « il manque la capacité de faire des conduits vers le haut ou vers
// le bas ») : the place clicked on a duct, pulled straight up or down, lays a shaft, and what a tracing led from the
// end of that shaft joins to it. Pure (tested in Node).
import { DUCT, DUCT_SLAB, ductHeight, ductLevels, ductSpan, FALL_CLEAR, insideUnder, shaftEnd, type PlanDuct, type PlanOpening } from './floor-plan-ducts';
import { interpretDuct, setDuctOpenings } from './floor-plan-ops';
import { floorUnder } from './duct-floors';
import { storeyPlan } from './floor-plan-storeys';
import type { FloorPlan } from './room';

type Point = readonly [number, number];
const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000 + 0;
/** The shortest shaft (m). */
const SHORTEST = 0.1;
/** This near the end of a duct over or under it, a shaft pulled reaches it (m). */
const SNAP = 0.25;

/** A place of a duct where a shaft may stand, and the heights it starts from there. */
export interface ShaftPlace { readonly id: string; readonly side: number; readonly at: Point; readonly along: number; readonly level: number; readonly roof: number }

/** The nearest place to `at` for a shaft on a side of a duct: flat, inside its ends; nothing on a slope or a side too short. */
export function shaftPlace(duct: PlanDuct, side: number, at: Point): ShaftPlace | undefined {
  const [a, b] = [duct.points[side], duct.points[side + 1]];
  const levels = ductLevels(duct);
  const level = levels[side];
  if (!a || !b || level === undefined || Math.abs(levels[side + 1]! - level) > EPS) return undefined;
  const k = Math.abs(a[1] - b[1]) < EPS ? 0 : 1;
  const length = Math.abs(b[k] - a[k]);
  // Clear of the corners: a whole duct's width; of an end, its closing wall.
  const { HALF, OUTER } = ductSpan(duct);
  const margin = (end: boolean) => (end ? HALF + DUCT.shell : HALF + OUTER);
  const [low, high] = [margin(side === 0), length - margin(side === duct.points.length - 2)];
  if (high < low - EPS) return undefined;
  const along = round(Math.min(high, Math.max(low, Math.abs(at[k] - a[k]))));
  const value = round(a[k] + Math.sign(b[k] - a[k]) * along);
  return { id: duct.id, side, at: k ? [a[0], value] : [value, a[1]], along, level, roof: round(level + ductHeight(duct) + DUCT.shell) };
}

/** A shaft pulled: its opening, the heights it stands between, and the inside floor of a duct led from its end. */
export interface PulledShaft { readonly opening: PlanOpening; readonly low: number; readonly high: number; readonly level: number; /** Whether it may stay as it is: joined to a duct, or its lower end clear of the floor. */ readonly stands: boolean }

/**
 * The shaft of a place pulled `by` metres, up (positive) or down: as far as the next duct on its way
 * (joined to it), else to where a duct may go on; down, never under the floor. Undefined: too short.
 */
export function pulledShaft(plan: FloorPlan, place: ShaftPlace, by: number): PulledShaft | undefined {
  const ducts = storeyPlan(plan, plan.ducts.find(item => item.id === place.id)?.storey ?? 0).ducts;
  const duct = ducts.find(item => item.id === place.id);
  if (!duct || Math.abs(by) < SHORTEST - EPS) return undefined;
  const up = by > 0;
  const { HALF, WIDTH } = ductSpan(duct);
  const height = ductHeight(duct);
  const [x, z] = place.at;
  const square = { x: round(x - HALF), z: round(z - HALF), width: WIDTH, depth: WIDTH };
  const from = up ? place.roof : place.level;
  const start = up ? from + SHORTEST : from - DUCT_SLAB - SHORTEST;
  const storey = duct.storey ?? 0;
  const floor = up ? 0 : floorUnder(plan, storey, place.at, place.level);
  let end = up ? Math.max(start, from + by) : Math.max(floor + height + DUCT.shell, Math.min(start, from + by));
  // The nearest duct on the way, once the pull is near it or past it.
  const met = ducts.filter(item => item.id !== duct.id).flatMap(item => {
    const inside = insideUnder(item, square);
    const reach = inside && shaftEnd(up, inside.level, ductHeight(item));
    return inside && reach !== undefined && (up ? reach >= from + 0.05 - EPS && reach <= end + SNAP : reach <= from - DUCT_SLAB - 0.05 + EPS && reach >= end - SNAP) ? [{ id: item.id, reach, level: inside.level }] : [];
  }).sort((p, q) => (up ? p.reach - q.reach : q.reach - p.reach))[0];
  if (met) end = met.reach;
  if (!up && end > start + EPS && !met) return undefined;
  end = round(end);
  return {
    opening: { side: place.side, at: place.along, face: up ? 'top' : 'bottom', length: WIDTH, shaft: round(Math.abs(end - from)), ...(met ? { to: met.id } : {}) },
    low: Math.min(from, end), high: Math.max(from, end),
    level: met ? met.level : Math.max(0, round(up ? end + DUCT_SLAB : end - height - DUCT.shell)),
    stands: Boolean(met) || up || end >= floor + FALL_CLEAR - EPS,
  };
}

/** A shaft laid on its duct, in the place of the one that stood there. */
export function layShaft(plan: FloorPlan, id: string, opening: PlanOpening): { plan: FloorPlan } | { reason: string } {
  const duct = plan.ducts.find(item => item.id === id);
  return setDuctOpenings(plan, id, [...(duct?.openings ?? []).filter(item => !(item.shaft !== undefined && item.side === opening.side && item.face === opening.face && Math.abs(item.at - opening.at) < EPS)), opening]);
}

/** The first point of a duct led from the end of a shaft towards `next`: its closed end is just behind the shaft. */
export function shaftStart(duct: PlanDuct, at: Point, next: Point): [number, number] {
  const { OUTER } = ductSpan(duct);
  return [round(at[0] - Math.sign(next[0] - at[0]) * OUTER), round(at[1] - Math.sign(next[1] - at[1]) * OUTER)];
}

/** A duct led from the end of a shaft, and that shaft joined to it. */
export function leadShaft(plan: FloorPlan, id: string, opening: PlanOpening, points: readonly [number, number][], levels: readonly number[], style: NonNullable<Parameters<typeof interpretDuct>[5]>, extra: Partial<PlanDuct>): { plan: FloorPlan; id: string } | { reason: string } {
  const duct = plan.ducts.find(item => item.id === id);
  if (!duct) return { reason: 'Ce conduit n’existe plus.' };
  // Its shaft aside while the new duct is checked: it ends where that one stands.
  const before = new Set(plan.ducts.map(item => item.id));
  const bare = { ...plan, ducts: plan.ducts.map(item => (item.id === id ? { ...item, openings: (item.openings ?? []).filter(other => !(other.shaft !== undefined && other.side === opening.side && other.face === opening.face && Math.abs(other.at - opening.at) < EPS)) } : item)) };
  const made = interpretDuct(bare, points, undefined, ductHeight(duct), 0, { ...style, levels, capped: [true, false], storey: duct.storey ?? 0 });
  if (made.kind !== 'duct') return { reason: made.kind === 'invalid' ? made.reason : 'Conduit impossible ainsi.' };
  const added = made.plan.ducts.find(item => !before.has(item.id));
  if (!added) return { reason: 'Conduit impossible ainsi.' };
  const next = { ...made.plan, ducts: made.plan.ducts.map(item => (item.id === added.id ? { ...item, ...extra } : item)) };
  const laid = layShaft(next, id, { ...opening, to: added.id });
  return 'reason' in laid ? laid : { plan: laid.plan, id: added.id };
}
