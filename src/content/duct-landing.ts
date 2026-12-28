// Lot CONDUITS-19 (docs/117 § 20, greg 2026-12-28): a branch or a shaft from a sloping side. The duct
// needs a flat place there: a landing is cut in the slope, the two slopes left sharing one grade.
// Pure (tested in Node).
import { climbGrade, downOnly, DUCT, DUCT_SLIDE, ductLevels, ductSpan, sideClimb, type PlanDuct } from './floor-plan-ducts';
import { setDuctLayout, withSideExtras } from './floor-plan-ops';
import { DUCT_SLOPE_LEAD } from './room-rects';
import type { FloorPlan } from './room';

type Point = readonly [number, number];
const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000 + 0;
const cm = (value: number) => Math.round(value * 100);
/** The shortest slope left on each side of a landing (m). */
const SLOPE_LEFT = 0.3;

/** A landing cut in side `side` of a duct: its middle, its height, and the duct's points and heights with it. The flat side is `side + 1`. */
export interface DuctLanding { readonly id: string; readonly side: number; readonly at: [number, number]; readonly level: number; readonly points: [number, number][]; readonly levels: number[]; /** Its two ends along the side, from its first point. */ readonly span: readonly [number, number] }

/** How far from a point in a straight line a shaft's middle stands: its walls, and clear of the roof raised before a slope. */
export const straightMargin = (duct: Pick<PlanDuct, 'width'>) => {
  const { HALF, OUTER } = ductSpan(duct);
  return round(Math.max(HALF + DUCT.shell, HALF + DUCT_SLOPE_LEAD - OUTER + 0.02));
};

/** The landing nearest to `at` on a sloping side, or why there is none; undefined on a flat side. */
export function landingOn(duct: PlanDuct, side: number, at: Point): DuctLanding | { reason: string } | undefined {
  const [a, b] = [duct.points[side], duct.points[side + 1]];
  const climb = a && b ? sideClimb(duct, side) : undefined;
  if (!a || !b || !climb) return undefined;
  if (!climb.incline) return { reason: 'Rampe au milieu du côté : partez d’une partie à plat, avant ou après elle.' };
  if (duct.points.length + 2 > 16) return { reason: 'Un conduit a au plus 16 points : pas de palier de plus dans cette pente.' };
  const { OUTER, WIDTH } = ductSpan(duct);
  const k = Math.abs(a[1] - b[1]) < EPS ? 0 : 1;
  const way = Math.sign(b[k] - a[k]);
  const length = Math.abs(b[k] - a[k]);
  const along = (value: number) => (value - a[k]) * way;
  const [start, end] = [Math.min(along(climb.start), along(climb.end)), Math.max(along(climb.start), along(climb.end))];
  const levels = ductLevels(duct);
  const [from, to] = [levels[side]!, levels[side + 1]!];
  // Before the foot of the slope above it, the roof already rises: more room there.
  const margin = straightMargin(duct);
  const above = Math.max(margin, DUCT_SLOPE_LEAD);
  const [before, after] = to > from ? [margin, above] : [above, margin];
  const low = Math.max(start + SLOPE_LEFT + OUTER, WIDTH) + before;
  const high = Math.min(end - SLOPE_LEFT - OUTER, length - WIDTH) - after;
  if (high < low - EPS) return { reason: `Pente trop courte pour y faire un palier : il lui faut ${cm(low + length - high)} cm de long, elle en a ${cm(length)}. Allongez ce côté, ou partez d’une partie à plat.` };
  const middle = round(Math.min(high, Math.max(low, along(at[k]))));
  const [first, last] = [round(middle - before), round(middle + after)];
  const left = first - OUTER - start;
  const right = end - last - OUTER;
  const grade = Math.abs(to - from) / (left + right);
  if (grade > DUCT_SLIDE + EPS || (downOnly(grade) && !downOnly(climbGrade(climb)))) {
    return { reason: `Un palier rendrait cette pente trop raide${grade > DUCT_SLIDE + EPS ? '' : ' pour que R-01 la remonte'} : ${cm(grade)} cm par mètre au lieu de ${cm(climbGrade(climb))}. Allongez ce côté, ou partez d’une partie à plat.` };
  }
  const level = round(from + (to - from) * left / (left + right));
  const point = (value: number): [number, number] => (k ? [a[0], round(a[1] + way * value)] : [round(a[0] + way * value), a[1]]);
  const all = duct.points.map(([x, z]) => [x, z] as [number, number]);
  return {
    id: duct.id, side, at: point(middle), level, span: [first, last],
    points: [...all.slice(0, side + 1), point(first), point(last), ...all.slice(side + 1)],
    levels: [...levels.slice(0, side + 1), level, level, ...levels.slice(side + 1)],
  };
}

/** The duct with that landing, before the plan checks it. */
export const withLanding = (duct: PlanDuct, landing: DuctLanding): PlanDuct => ({ ...duct, points: landing.points, levels: landing.levels });

/** A landing cut in its slope; what the duct carries stays where it is. */
export function layLanding(plan: FloorPlan, { id, side, points, levels, span }: DuctLanding): { plan: FloorPlan } | { reason: string } {
  const duct = plan.ducts.find(item => item.id === id);
  if (!duct || duct.points.length + 2 !== points.length) return { reason: 'Ce conduit a changé : recommencez.' };
  const fans = duct.fans?.map(item => (item > side ? item + 2 : item));
  const openings = duct.openings?.map(item => (item.side > side || (item.side === side && item.at > span[1]) ? { ...item, side: item.side + 2, ...(item.side === side ? { at: round(item.at - span[1]) } : {}) } : item));
  const extras = withSideExtras(plan, id, points.length - 1, next => (next <= side ? next : Math.max(side, next - 2)));
  return setDuctLayout({ ...extras, ducts: extras.ducts.map(item => (item.id === id && openings ? { ...item, openings } : item)) }, id, { points, levels, ...(fans ? { fans } : {}) });
}
