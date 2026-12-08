import type { Tube, TubePoint } from './route-schema';

/**
 * Pipe junctions (lot C4, docs/57): a pipe whose end lies on another pipe joins it there, as a tee.
 * Pure (tested in Node), read by the renderer (no cap on that end, a fitting on the joint) and by
 * the Studio (an end clicked or dragged onto a pipe goes to its axis). Nothing is stored: a junction
 * is where the points are, so moving either pipe in the JSON or in the Studio keeps the data simple.
 */

type V3 = [number, number, number];
type Vec3 = readonly [number, number, number];

export interface PipeJunction {
  /** The pipe that ends on the other, and which end (0: first point, 1: last point). */
  readonly branch: string;
  readonly end: 0 | 1;
  /** The pipe it joins, and the part of it the joint is on. */
  readonly host: string;
  readonly segment: number;
  /** The joint, on the host's axis; the host's direction there. */
  readonly at: V3;
  readonly along: V3;
}

const centre = (point: TubePoint): V3 => [point[0], point[1], point[2]];
const sub = (a: Vec3, b: Vec3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** The closest point of the axis of `tube`'s part `segment` to `point`, its share along it, and the distance. */
export function onAxis(tube: Pick<Tube, 'points'>, segment: number, point: Vec3) {
  const a = centre(tube.points[segment]!);
  const b = centre(tube.points[segment + 1]!);
  const ab = sub(b, a);
  const span = dot(ab, ab);
  const share = span > 1e-12 ? Math.min(1, Math.max(0, dot(sub(point, a), ab) / span)) : 0;
  const at: V3 = [a[0] + ab[0] * share, a[1] + ab[1] * share, a[2] + ab[2] * share];
  const gap = sub(point, at);
  const length = Math.sqrt(span);
  return { at, share, distance: Math.sqrt(dot(gap, gap)), along: (length > 1e-9 ? [ab[0] / length, ab[1] / length, ab[2] / length] : [1, 0, 0]) as V3, length };
}

/**
 * Where a pipe's end may join `host`: the closest point of its axis, if `point` is within the
 * host's radius (and a little) of it and not at one of its ends (an end on an end is a joint, not
 * a tee). Rounded as stored points are.
 */
export function joinPoint(host: Pick<Tube, 'points' | 'radius'>, point: Vec3, margin = 0.01): { at: V3; segment: number } | undefined {
  let best: { at: V3; segment: number; distance: number } | undefined;
  for (let segment = 0; segment < host.points.length - 1; segment++) {
    const found = onAxis(host, segment, point);
    const fromEnd = Math.min(found.share, 1 - found.share) * found.length;
    if (found.distance > host.radius + margin || fromEnd < host.radius) continue;
    if (!best || found.distance < best.distance) best = { at: found.at, segment, distance: found.distance };
  }
  return best && { at: best.at.map(round) as V3, segment: best.segment };
}

/** Every pipe end that lies on another pipe: the tees of the level. */
export function pipeJunctions(tubes: readonly Tube[]): PipeJunction[] {
  const pipes = tubes.filter(tube => tube.profile === 'pipe');
  const found: PipeJunction[] = [];
  for (const branch of pipes) {
    for (const end of [0, 1] as const) {
      const tip = centre(end === 0 ? branch.points[0]! : branch.points.at(-1)!);
      for (const host of pipes) {
        if (host.id === branch.id) continue;
        const joint = joinPoint(host, tip, Math.max(0.01, branch.radius * 0.25));
        if (!joint) continue;
        found.push({ branch: branch.id, end, host: host.id, segment: joint.segment, at: joint.at, along: onAxis(host, joint.segment, tip).along });
        break;
      }
    }
  }
  return found;
}
