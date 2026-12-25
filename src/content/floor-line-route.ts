import { followedPoints } from './points-3d';
import type { FloorLine } from './route-schema';

/**
 * Copy of `LINE_LIMITS` (room.ts): a value import would add exports to the game's room chunk for
 * an editor tool. tests/floor-line-route.test.ts keeps both equal.
 */
export const LINE_LIMITS = { routes: 128, points: 64, anchors: 16, segment: 0.02 } as const;

/**
 * The path of a floor line from its anchors (docs/54 § 5.3, lot L1), for the Studio: the game reads
 * `points` only. Between two anchors a leg is either an L — one corner, along the axes, like the
 * markings of a workshop floor — or straight (Maj while drawing). With the avoidance of furniture
 * (lot L2, `floor-line-avoid.ts`, a `Router`), a leg that is not straight is a computed path round
 * the obstacles instead of the L; the anchors and the legs stay the same. A leg with no point
 * between its anchors that are not aligned is straight; any other leg is computed again.
 */

export type P2 = readonly [number, number];

/** Millimetre rounding: the file stays readable and two equal clicks give equal points. */
const mm = (value: number) => Math.round(value * 1000) / 1000;
const same = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < LINE_LIMITS.segment;
const aligned = (a: P2, b: P2) => Math.abs(a[0] - b[0]) < 1e-6 || Math.abs(a[1] - b[1]) < 1e-6;

/** The legs of a route: its anchors (its points when it has none) and which legs are straight. */
export interface Legs {
  readonly anchors: readonly P2[];
  /** `straight[i]`: the leg from anchor i to anchor i + 1 is a straight segment (never an L). */
  readonly straight: readonly boolean[];
}

/**
 * The points after `from` up to `to`: `to` alone when the leg is straight or the two are aligned,
 * otherwise an L whose first side follows `first` (the axis the line arrives on, so that it goes
 * on without a U-turn), or the longer side.
 */
export function legPoints(from: P2, to: P2, straight: boolean, first?: 'x' | 'z'): P2[] {
  if (straight || aligned(from, to)) return [to];
  const alongX = first ? first === 'x' : Math.abs(to[0] - from[0]) >= Math.abs(to[1] - from[1]);
  const corner: P2 = alongX ? [to[0], from[1]] : [from[0], to[1]];
  // A corner within 2 cm of an end would make a segment too short: the leg goes straight.
  return same(corner, from) || same(corner, to) ? [to] : [corner, to];
}

/**
 * Computes a leg that is not straight (the avoidance of furniture, lot L2): the points after
 * `from`, ending at `to`; undefined to keep the L. `first` is the axis the line arrives on.
 */
export type Router = (from: P2, to: P2, first?: 'x' | 'z') => readonly P2[] | undefined;

/**
 * Axis the line goes on along after `points.at(-1)`: the one of its last segment, or the other one
 * when `to` is behind it, so that the line never runs back over itself (POINTS-2).
 */
export function arrival(points: readonly P2[], to?: P2): 'x' | 'z' | undefined {
  const [a, b] = [points.at(-2), points.at(-1)];
  if (!a || !b) return undefined;
  const axis = Math.abs(a[1] - b[1]) < 1e-6 ? 0 : Math.abs(a[0] - b[0]) < 1e-6 ? 1 : undefined;
  if (axis === undefined) return undefined;
  const back = to !== undefined && (b[axis] - a[axis]) * (to[axis] - b[axis]) < 0;
  return (axis === 0) !== back ? 'x' : 'z';
}

/** The points of a route through its anchors, leg by leg (avoiding legs through `router`). */
export function routePoints({ anchors, straight }: Legs, router?: Router): [number, number][] {
  const points: P2[] = anchors.length ? [anchors[0]!] : [];
  for (let i = 1; i < anchors.length; i++) {
    const [from, to, line] = [anchors[i - 1]!, anchors[i]!, straight[i - 1] ?? false];
    const routed = !line && router ? router(from, to, arrival(points, to)) : undefined;
    points.push(...(routed ?? legPoints(from, to, line, arrival(points, to))));
  }
  return points.map(([x, z]) => [mm(x), mm(z)]);
}

/** The anchors and legs of a stored route. A route written by hand (no anchors): every point is one. */
export function legsOf(route: Pick<FloorLine, 'points' | 'anchors'>): Legs {
  const anchors = route.anchors ?? route.points;
  const straight: boolean[] = [];
  let at = 0;
  for (let i = 1; i < anchors.length; i++) {
    const start = at;
    while (at < route.points.length - 1 && !same(route.points[at]!, anchors[i]!)) at++;
    // No point between two anchors that are not aligned: that leg was drawn straight.
    straight.push(at - start === 1 && !aligned(anchors[i - 1]!, anchors[i]!));
  }
  return { anchors, straight };
}

/** A route with these legs: its anchors and the points they give. */
export function withLegs<T extends Pick<FloorLine, 'points' | 'anchors'>>(route: T, legs: Legs, router?: Router): T {
  return { ...route, anchors: legs.anchors.map(([x, z]) => [mm(x), mm(z)] as [number, number]), points: routePoints(legs, router) };
}

/** Why a new anchor cannot follow these ones, or undefined when it can. */
export function anchorProblem(anchors: readonly P2[], point: P2): string | undefined {
  if (anchors.length >= LINE_LIMITS.anchors) return `Une ligne a au plus ${LINE_LIMITS.anchors} points de passage : terminez-la avec Entrée.`;
  const last = anchors.at(-1);
  if (last && same(last, point)) return 'Ce point est déjà le dernier de la ligne.';
  return undefined;
}

/** Distance from a point to a segment, and where along it (0..1). */
function toSegment(p: P2, a: P2, b: P2) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = dx * dx + dz * dz;
  const t = length > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / length)) : 0;
  return { distance: Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz), t };
}

/** Distance from a ground point to the band of a route (0 on it). */
export function routeDistance(route: Pick<FloorLine, 'points' | 'width'>, point: P2) {
  let best = Infinity;
  for (let i = 1; i < route.points.length; i++) best = Math.min(best, toSegment(point, route.points[i - 1]!, route.points[i]!).distance);
  return Math.max(0, best - route.width / 2);
}

/** The route under a ground point, within `tolerance` of its band (the nearest one). */
export function routeAt(routes: readonly FloorLine[], point: P2, tolerance = 0.03): FloorLine | undefined {
  let best: { route: FloorLine; distance: number } | undefined;
  for (const route of routes) {
    const distance = routeDistance(route, point);
    if (distance <= tolerance && (!best || distance < best.distance)) best = { route, distance };
  }
  return best?.route;
}

/** The leg of a route nearest a ground point (where an anchor clicked on the line goes). */
export function legAt(route: Pick<FloorLine, 'points' | 'anchors'>, point: P2): number {
  const legs = legsOf(route);
  let best = { leg: 0, distance: Infinity };
  let at = 0;
  for (let leg = 0; leg + 1 < legs.anchors.length; leg++) {
    const start = at;
    while (at < route.points.length - 1 && !same(route.points[at]!, legs.anchors[leg + 1]!)) at++;
    for (let i = Math.max(1, start + 1); i <= at; i++) {
      const { distance } = toSegment(point, route.points[i - 1]!, route.points[i]!);
      if (distance < best.distance) best = { leg, distance };
    }
  }
  return best.leg;
}

/** Half-way along each leg, on the line itself (where its « + » stands, POINTS-2). */
export function legMiddles(route: Pick<FloorLine, 'points' | 'anchors'>): P2[] {
  const { anchors } = legsOf(route);
  let at = 0;
  return anchors.slice(1).map((anchor, leg) => {
    const path: P2[] = [anchors[leg]!];
    while (at < route.points.length - 1 && !same(route.points[at]!, anchor)) path.push(route.points[++at]!);
    const lengths = path.slice(1).map((point, i) => Math.hypot(point[0] - path[i]![0], point[1] - path[i]![1]));
    let left = lengths.reduce((sum, length) => sum + length, 0) / 2;
    for (const [i, length] of lengths.entries()) {
      if (left <= length && length > 0) return [mm(path[i]![0] + (path[i + 1]![0] - path[i]![0]) * left / length), mm(path[i]![1] + (path[i + 1]![1] - path[i]![1]) * left / length)];
      left -= length;
    }
    return [mm((anchors[leg]![0] + anchor[0]) / 2), mm((anchors[leg]![1] + anchor[1]) / 2)];
  });
}

/** Inserts an anchor in leg `leg`: both halves keep the leg's kind. */
export function insertAnchor(legs: Legs, leg: number, point: P2): Legs {
  const anchors = [...legs.anchors];
  const straight = [...legs.straight];
  anchors.splice(leg + 1, 0, point);
  straight.splice(leg, 0, straight[leg] ?? false);
  return { anchors, straight };
}

/** Removes an anchor (at least two remain); its two legs become one, straight if both were. */
export function removeAnchor(legs: Legs, index: number): Legs | undefined {
  if (legs.anchors.length <= 2) return undefined;
  const anchors = legs.anchors.filter((_, i) => i !== index);
  const straight = [...legs.straight];
  if (index === 0) straight.shift();
  else if (index === legs.anchors.length - 1) straight.pop();
  else straight.splice(index - 1, 2, Boolean(legs.straight[index - 1] && legs.straight[index]));
  return { anchors, straight };
}

/** Moves an anchor; its legs keep their kinds. */
export function moveAnchor(legs: Legs, index: number, point: P2): Legs {
  return { anchors: legs.anchors.map((anchor, i) => (i === index ? point : anchor)), straight: legs.straight };
}

/**
 * Moves an anchor as every 3D point of the Lab (POINTS-2, docs/191): the anchors across its aligned
 * legs follow it, so that a corner moved stays one corner and leaves no end of line behind. An
 * anchor for which `stays` answers true keeps its place, as the other end of a line of two.
 */
export function pullAnchor(legs: Legs, index: number, point: P2, stays?: (index: number, to: P2) => boolean): Legs {
  if (legs.anchors.length <= 2) return moveAnchor(legs, index, point);
  const flat = legs.anchors.map(([x, z]) => [x, 0, z] as const);
  const moved = followedPoints(flat, new Map([[index, [point[0], 0, point[1]] as const]]), (at, to) => stays?.(at, [to[0], to[2]]) ?? false);
  return { anchors: moved.map(([x, , z]) => [mm(x), mm(z)] as const), straight: legs.straight };
}

/** A free id for a new line: `ligne-1`, `ligne-2`… (or `usure-1`, with that name). */
export function newRouteId(routes: readonly Pick<FloorLine, 'id'>[], name = 'ligne') {
  const taken = new Set(routes.map(route => route.id));
  let n = 1;
  while (taken.has(`${name}-${n}`)) n++;
  return `${name}-${n}`;
}

/** Whether two consecutive points of a path are too close (an anchor dropped on its neighbour). */
export const tooClose = (points: readonly P2[]) => points.some((point, i) => i > 0 && same(points[i - 1]!, point));
