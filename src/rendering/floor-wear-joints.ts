import type { FloorLine } from '../content/route-schema';
import { FADE, nearestOn, roundedPath, wearBend, type P2 } from './floor-wear';

/**
 * Where wears meet (docs/149). Worn passages simply melt into each other; the tracks of a robot turn
 * into the other tracks as at a railway switch: one curve at 45°, one each way at 90°.
 */

/** A wear ready to be cut on the ground: its path, how each end melts, and where it starts in the picture. */
export interface WornPath {
  readonly route: FloorLine;
  readonly path: readonly P2[];
  readonly fades: readonly [number, number];
  /** Second curve of a 90° branch: how far along the wear it starts (m), so that the bars of both agree. */
  readonly from: number;
}

/** The curve of a switch starts this much further from the junction than the corners of the same wear. */
const SWITCH_REACH = 1.8;
/** A shorter curve would not be seen. */
const SWITCH_LEAST = 0.15;
/** Both wears run together over this length (m), where the branch melts. */
const SHARED = 0.3;
/** Cosine from which a branch leans to one side (about 70° to the other way): below, it turns both ways. */
const LEAN = 0.35;
/** Cosine from which the branch only carries the other way on: no curve. */
const STRAIGHT = 0.97;

const apart = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (path: readonly P2[]) => path.slice(1).reduce((sum, point, i) => sum + apart(path[i]!, point), 0);
/** Unit vector from a to b. */
const heading = (a: P2, b: P2): P2 => {
  const length = apart(a, b) || 1;
  return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
};
const ahead = (point: P2, way: P2, by: number): P2 => [point[0] + way[0] * by, point[1] + way[1] * by];

/** The part of a path between two distances along it, turned round when `to` comes before `from`. */
function part(path: readonly P2[], from: number, to: number): P2[] {
  if (to < from) return part(path, to, from).reverse();
  const inside: P2[] = [];
  let first = path[0]!;
  let last = path.at(-1)!;
  let s = 0;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const length = apart(a, b);
    if (from >= s && from <= s + length) first = ahead(a, heading(a, b), from - s);
    if (to >= s && to <= s + length) last = ahead(a, heading(a, b), to - s);
    if (s + length > from + 1e-6 && s + length < to - 1e-6) inside.push(b);
    s += length;
  }
  return [first, ...inside, last];
}

/** A curve into another wear: how far before its end the branch leaves its line, and what it follows instead. */
interface Turn { readonly reach: number; readonly points: readonly P2[] }

/** The curves by which `path` turns at its last point into the tracks it lies on. */
function turnsInto(path: readonly P2[], reach: number, others: readonly { readonly path: readonly P2[]; readonly width: number }[]): Turn[] {
  const end = path.at(-1)!;
  const way = heading(path.at(-2)!, end);
  const found: (Turn & { readonly lean: number })[] = [];
  for (const other of others) {
    const near = nearestOn(other.path, end);
    if (near.distance > other.width / 2) continue;
    const total = lengthOf(other.path);
    for (const side of [1, -1] as const) {
      const room = side > 0 ? total - near.s : near.s;
      const turn = Math.min(reach, room);
      if (turn < SWITCH_LEAST) continue;
      const shared = part(other.path, near.s + side * turn, near.s + side * Math.min(room, turn + SHARED));
      const to = shared[0]!;
      const out = heading(...(part(other.path, near.s + side * turn * 0.9, near.s + side * turn) as [P2, P2]));
      const lean = way[0] * out[0] + way[1] * out[1];
      if (lean < -LEAN || lean > STRAIGHT) continue;
      // The curve leaves along the branch and arrives along the other way: it aims where both lines cross.
      const start = ahead(end, way, -turn);
      const cross = way[0] * out[1] - way[1] * out[0];
      const along = ((to[0] - start[0]) * out[1] - (to[1] - start[1]) * out[0]) / cross;
      const back = (way[0] * (to[1] - start[1]) - way[1] * (to[0] - start[0])) / cross;
      if (!(along > 0 && back > 0)) continue;
      const aim = ahead(start, way, along);
      const steps = 10;
      const curve = Array.from({ length: steps + 1 }, (_, k): P2 => {
        const t = k / steps;
        const u = 1 - t;
        return [u * u * start[0] + 2 * u * t * aim[0] + t * t * to[0], u * u * start[1] + 2 * u * t * aim[1] + t * t * to[1]];
      });
      found.push({ reach: turn, lean, points: [...curve, ...(apart(to, shared.at(-1)!) > 0.01 ? shared.slice(1) : [])] });
    }
  }
  const best = Math.max(...found.map(turn => turn.lean));
  return found.filter(turn => best < LEAN || turn.lean >= LEAN).sort((a, b) => b.lean - a.lean).slice(0, 2);
}

/** How a wear ends: on its line, `past` its end (negative: before it), or by curves. */
interface End { readonly past: number; readonly fade: number; readonly turns: readonly Turn[] }

/**
 * The paths of the wears. An end that lies on another wear (or on the start of its own) does not fade
 * before the junction: it goes a little past the middle of the other and melts there; tracks turn into
 * the other tracks. A wear gives one path, and one more for each second curve.
 */
export function wornPaths(routes: readonly FloorLine[]): WornPath[] {
  const paths = routes.map(route => roundedPath(route.points, wearBend(route)));
  /** The path as seen arriving at its end `tail`. */
  const arriving = (index: number, tail: boolean) => (tail ? paths[index]! : [...paths[index]!].reverse());
  const isTracks = (index: number) => routes[index]!.style === 'tracks';
  /** Of two tracks that meet end to end, the last drawn turns into the first. */
  const meets = (index: number, end: P2) => routes.flatMap((other, i) => (i !== index && other.style === 'tracks'
    ? [false, true].filter(tail => apart(arriving(i, tail).at(-1)!, end) <= other.width / 2).map(tail => ({ i, tail })) : []));

  const turnsOf = (index: number, tail: boolean): Turn[] => {
    if (!isTracks(index)) return [];
    const path = arriving(index, tail);
    const end = path.at(-1)!;
    const last = apart(path.at(-2)!, end);
    const reach = Math.min(wearBend(routes[index]!) * SWITCH_REACH, last * (path.length === 2 ? 0.49 : 0.98));
    const later = new Set(meets(index, end).filter(({ i }) => i > index).map(({ i }) => i));
    return turnsInto(path, reach, routes.flatMap((other, i) => (i !== index && isTracks(i) && !later.has(i) ? [{ path: paths[i]!, width: other.width }] : [])));
  };

  const endOf = (index: number, tail: boolean): End => {
    const route = routes[index]!;
    const path = arriving(index, tail);
    const end = path.at(-1)!;
    const turns = turnsOf(index, tail);
    if (turns.length) return { past: 0, fade: SHARED, turns };
    // The other one turns into this one: the corner they made is left to its curve.
    const met = isTracks(index) ? meets(index, end) : [];
    if (met.length === 1) {
      const [turn] = turnsOf(met[0]!.i, met[0]!.tail);
      if (turn) return { past: -Math.min(turn.reach * 0.7, lengthOf(path) / 3), fade: SWITCH_LEAST, turns };
    }
    const loop = path.length > 3 && apart(path[0]!, end) < 0.05;
    const past = routes.reduce((most, other, i) => (i !== index && nearestOn(paths[i]!, end).distance <= other.width / 2
      ? Math.max(most, (other.style === 'tracks' ? 0.5 : 0.3) * other.width) : most), loop ? 0.3 * route.width : 0);
    return { past, fade: past ? Math.max(0.12, past * 0.9) : FADE, turns };
  };

  return routes.flatMap((route, index) => {
    const path = paths[index]!;
    const total = lengthOf(path);
    const [head, tail] = [endOf(index, false), endOf(index, true)];
    /** What is cut from the line at an end, and what is put there instead. */
    const cut = ({ past, turns }: End) => (turns[0] ? turns[0].reach : Math.max(0, -past));
    const line = part(path, cut(head), total - cut(tail));
    const more = ({ past, turns }: End, end: P2, before: P2) => (turns[0] ? turns[0].points.slice(1) : past > 0 ? [ahead(end, heading(before, end), past)] : []);
    const first = more(head, line[0]!, line[1]!).reverse();
    const last = more(tail, line.at(-1)!, line.at(-2)!);
    // Past its end, the line itself is longer: no point where it does not turn.
    const middle = line.slice(head.past > 0 ? 1 : 0, tail.past > 0 ? -1 : undefined);
    const body = [...first, ...middle, ...last];
    const worn: WornPath[] = [{ route, path: body, fades: [head.fade, tail.fade], from: 0 }];

    // The second curves start on the line, a little before they leave it.
    const lead = lengthOf([...first, line[0]!]);
    const run = lengthOf(line);
    const shared = Math.min(SHARED, run / 2);
    for (const turn of tail.turns.slice(1)) {
      const at = total - turn.reach;
      worn.push({ route, path: [...part(path, at - shared, at), ...turn.points.slice(1)], fades: [shared, SHARED], from: lead + at - cut(head) - shared });
    }
    for (const turn of head.turns.slice(1)) {
      const curve = [...turn.points].reverse();
      worn.push({ route, path: [...curve, ...part(path, turn.reach, turn.reach + shared).slice(1)], fades: [SHARED, shared], from: lead + turn.reach - cut(head) - lengthOf(curve) });
    }
    return worn;
  });
}
