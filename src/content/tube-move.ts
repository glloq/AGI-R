import { foldedPoints, followedPoints, turnsBack } from './points-3d';
import type { Tube, TubePoint } from './route-schema';
import { rigidTube } from './tube-follow';
import { joinPoint } from './tube-junctions';
import { faceAxis, squareTube } from './tube-route';

/**
 * A point of a cable or pipe moved in the Lab (POINTS-2, docs/191). A bare cable goes through its
 * points: only that one moves. A pipe, a conduit or a busbar stays at right angles: the points
 * across its two sides follow it, so that a corner moved is still one corner. A follower that
 * would leave its surface, its object or the pipe it joins stays; only that side then gets a
 * corner. Pure.
 */

export interface TubeMove { readonly points: TubePoint[]; /** Where the moved point is now in the list. */ readonly index: number }

const same = (a: TubePoint, b: TubePoint) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/** What keeps a follower where it is. */
function anchored(tube: Tube, points: readonly TubePoint[], others: readonly Tube[]) {
  const held = new Set(points === tube.points ? tube.attach?.map(item => item.point) : []);
  return (index: number, to: readonly [number, number, number]) => {
    const at = points[index]!;
    if (held.has(index)) return true;
    // Off its surface: along the surface's normal.
    if (at.length === 4 && Math.abs(to[faceAxis(at[3])]! - at[faceAxis(at[3])]!) > 1e-6) return true;
    const end = index === 0 || index === points.length - 1;
    return end && tube.profile === 'pipe' && others.some(other => other.id !== tube.id && other.profile === 'pipe' && joinPoint(other, [at[0], at[1], at[2]]) !== undefined);
  };
}

/** The followers' new places, each with the face it had. */
const faced = (moved: readonly (readonly [number, number, number])[], from: readonly TubePoint[]) =>
  moved.map(([x, y, z], index) => (from[index]!.length === 4 ? [x, y, z, from[index]![3]] : [x, y, z]) as TubePoint);

/** At right angles again, without the parts that turn straight back on themselves; `kept` never goes. */
function tidy(points: readonly TubePoint[], kept?: TubePoint): TubePoint[] {
  const list = [...squareTube(points)];
  for (let index = 1; index < list.length - 1; index++) {
    const [a, b, c] = [list[index - 1]!, list[index]!, list[index + 1]!];
    if (b === kept || !turnsBack([a[0], a[1], a[2]], [b[0], b[1], b[2]], [c[0], c[1], c[2]])) continue;
    list.splice(index, 1);
    index = Math.max(0, index - 2);
  }
  return list;
}

const found = (points: TubePoint[], at: TubePoint, near: number): TubeMove => {
  const exact = points.indexOf(at);
  const index = exact >= 0 ? exact : points.findIndex(item => same(item, at));
  return { points, index: index >= 0 ? index : Math.min(near, points.length - 1) };
};

/** `base` (the tube's points, or with one just added) with point `index` moved to `to`. */
export function movedTube(tube: Tube, index: number, to: TubePoint, others: readonly Tube[] = [], base: readonly TubePoint[] = tube.points): TubeMove {
  const placed = base.map((item, at) => (at === index ? to : item));
  if (!rigidTube(tube)) return { points: placed, index };
  // A point just added by its « + » makes a bend of its own: its neighbours do not follow it.
  if (base !== tube.points) return found(tidy(placed, to), to, index);
  const moved = faced(followedPoints(base.map(([x, y, z]) => [x, y, z]), new Map([[index, [to[0], to[1], to[2]]]]), anchored(tube, base, others)), base);
  const [x, y, z] = moved[index]!;
  const kept: TubePoint = to.length === 4 ? [x, y, z, to[3]] : [x, y, z];
  moved[index] = kept;
  return found(tidy(moved, kept), kept, index);
}

/** The tube without point `index` (at least two stay): a corner is folded onto the next one. */
export function tubeWithout(tube: Tube, index: number, others: readonly Tube[] = []): TubePoint[] | undefined {
  if (tube.points.length <= 2) return undefined;
  const rest = tube.points.filter((_, at) => at !== index);
  if (!rigidTube(tube)) return rest;
  return tidy(faced(foldedPoints(tube.points.map(([x, y, z]) => [x, y, z]), index, anchored(tube, tube.points, others)), rest));
}
