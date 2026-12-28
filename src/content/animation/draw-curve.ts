import { DRAWN, ease, type DrawnCurve, type EaseShape } from './easing';

/**
 * Making a drawn curve (docs/227): from a named interpolation, from a line drawn by hand, or point
 * by point. Pure; only the Lab uses it (the game reads the points with `ease`).
 */
const GRID = 100;
/** Two points are never closer than this in time. */
export const CURVE_GAP = 0.01;
/** A fitted curve stays within this share of the way of what was drawn. */
const TOLERANCE = 0.025;

const round = (value: number) => Math.round(value * 1000) / 1000;
const within = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** The curve read at regular instants, 0 and 1 included: what a hand-drawn line is written over. */
export function curveGrid(shape: EaseShape): number[] {
  return Array.from({ length: GRID + 1 }, (_, index) => ease(shape, index / GRID));
}

/** `grid` with the stroke from one place to the next written over it (in either direction). */
export function strokeGrid(grid: readonly number[], from: readonly [number, number], to: readonly [number, number]): number[] {
  const [left, right] = from[0] <= to[0] ? [from, to] : [to, from];
  const next = [...grid];
  const first = Math.max(1, Math.round(left[0] * GRID));
  const last = Math.min(GRID - 1, Math.round(right[0] * GRID));
  for (let index = first; index <= last; index++) {
    const share = right[0] > left[0] ? within((index / GRID - left[0]) / (right[0] - left[0]), 0, 1) : 1;
    next[index] = left[1] + (right[1] - left[1]) * share;
  }
  return next;
}

/** The fewest points whose curve follows the grid: each new one goes where the gap is the largest. */
export function fitCurve(grid: readonly number[]): DrawnCurve {
  const points: DrawnCurve = [];
  while (points.length < DRAWN.points) {
    let worst = points.length ? TOLERANCE : -1;
    let at = 0;
    for (let index = 1; index < GRID; index++) {
      if (points.some(point => Math.round(point[0] * GRID) === index)) continue;
      const gap = Math.abs(ease(points.length ? points : 'linear', index / GRID) - grid[index]!);
      if (gap > worst) { worst = gap; at = index; }
    }
    if (!at) break;
    points.push([at / GRID, round(within(grid[at]!, DRAWN.low, DRAWN.high))]);
    points.sort((a, b) => a[0] - b[0]);
  }
  return points;
}

/** The curve as points: itself when it is drawn already. */
export const drawnFrom = (shape: EaseShape): DrawnCurve => (typeof shape === 'object' ? shape : fitCurve(curveGrid(shape)));

/** Point `index` elsewhere: it never passes its neighbours. */
export function moveCurvePoint(points: DrawnCurve, index: number, t: number, v: number): DrawnCurve {
  const low = (points[index - 1]?.[0] ?? 0) + CURVE_GAP;
  const high = (points[index + 1]?.[0] ?? 1) - CURVE_GAP;
  return points.map((point, i) => (i === index ? [round(within(t, low, high)), round(within(v, DRAWN.low, DRAWN.high))] : point));
}

/** One more point, or the reason why not. */
export function addCurvePoint(points: DrawnCurve, t: number, v: number): DrawnCurve | string {
  if (points.length >= DRAWN.points) return `${DRAWN.points} points au plus : retirez-en un, ou redessinez d’un trait.`;
  if ([0, 1, ...points.map(point => point[0])].some(other => Math.abs(other - t) < CURVE_GAP)) return 'Un point est déjà là : tirez-le.';
  const made: DrawnCurve = [...points, [round(t), round(within(v, DRAWN.low, DRAWN.high))]];
  return made.sort((a, b) => a[0] - b[0]);
}

/** One point less (at least one stays), or the reason why not. */
export function removeCurvePoint(points: DrawnCurve, index: number): DrawnCurve | string {
  return points.length > 1 ? points.filter((_, i) => i !== index) : 'Le dernier point reste. Pour une allure droite, choisissez « Linéaire » dans la liste.';
}
