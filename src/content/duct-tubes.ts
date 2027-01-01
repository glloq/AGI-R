import { ductEnds, ductRoofAt, ductRoofBends, ductSides, ductSpan, sideClimb, type PlanDuct } from './floor-plan-ducts';
import { storeyCount, storeyElevation, storeyPlan } from './floor-plan-storeys';
import type { DuctFill } from './duct-fill';
import type { FloorPlan, RouteData } from './room';

/**
 * The cables and pipes inside the ducts (lot CONDUITS-32, greg 2027-01-01 « au plafond ou sur le
 * coté et sans coupures de continuité »): each is one tube (a route of the level, `tube-mesh.ts`)
 * from end to end of its duct, up in the corner of the ceiling, the cables along one wall and the
 * pipes along the other. It turns with the duct, follows its slopes, goes on to the same cable or
 * pipe of the duct it joins, and ends in the roof. Decor: nothing R-01 meets, no object, one mesh.
 */
type Point = readonly [number, number, number];
type Kind = 'cables' | 'pipes';
/** Height of the floor of a storey at a place, from that storey's own. */
type FloorAt = (x: number, z: number) => number;
interface Lane { readonly radius: number; /** From the wall, and under the ceiling, to its centre. */ readonly in: number; readonly under: number; readonly color: string }

/** The pipes hang lower than the cables: one goes over the other where a branch crosses a duct. */
const LANES: Record<Kind, readonly Lane[]> = {
  cables: [
    { radius: 0.012, in: 0.016, under: 0.014, color: 'black' },
    { radius: 0.009, in: 0.042, under: 0.011, color: 'red' },
    { radius: 0.009, in: 0.064, under: 0.011, color: 'blue' },
  ],
  pipes: [
    { radius: 0.022, in: 0.028, under: 0.05, color: 'metal' },
    { radius: 0.015, in: 0.072, under: 0.043, color: 'orange' },
  ],
};
/** Most points of a tube and routes of a level (`ROUTE_LIMITS`, kept out of the game's download). */
const MOST = { points: 32, routes: 128 } as const;
/** From a duct's open or closed end to where its tubes go up into the roof, and how far into it (m). */
const END = { back: 0.12, into: 0.025 } as const;
const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1e4) / 1e4;

const has = (fill: DuctFill | undefined, kind: Kind) => fill === kind || fill === 'both';
const isDuctTubeId = /^plan-duct-.+-(?:cables|pipes)-\d+(?:-\d+)?$/;
/** Whether a route is a cable or a pipe the plan lays in a duct: set on the duct, not by hand. */
export const isDuctTube = (route: { readonly id: string }) => isDuctTubeId.test(route.id);

/** Where a side's ceiling bends, in the way of the duct: `[along, height]`; a step has two at one place. */
function bendsOf(duct: PlanDuct, index: number, lane: Lane): [number, number][] {
  const side = ductSides(duct)[index]!;
  const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
  const [low, high] = [Math.min(a, b), Math.max(a, b)];
  const climb = sideClimb(duct, index);
  const bends: [number, number][] = climb && !climb.incline
    // A ramp or stairs in the middle of a side: the ceiling steps up to its higher end.
    ? climb.shell.flatMap(at => {
      const [before, after] = [ductRoofAt(duct, index, at - 0.01), ductRoofAt(duct, index, at + 0.01)];
      if (Math.abs(before - after) < EPS) return [];
      const inside = at + (after > before ? 1 : -1) * (lane.radius + 0.01);
      return [[inside, before], [inside, after]] as [number, number][];
    })
    : ductRoofBends(duct, index).map(([at, y]) => [at, y]);
  const own = bends.filter(([at]) => at > low + EPS && at < high - EPS);
  return a < b ? own : own.reverse();
}

/** Height of the ceiling at a place of a side, bends of its neighbours in line included. */
function ceilingAt(duct: PlanDuct, index: number, along: number): number {
  const bends = ductRoofBends(duct, index);
  if (!bends.length || (sideClimb(duct, index) && !sideClimb(duct, index)!.incline)) return ductRoofAt(duct, index, along);
  const next = bends.findIndex(([at]) => at >= along);
  if (next <= 0) return (next ? bends.at(-1)! : bends[0]!)[1];
  const [from, to] = [bends[next - 1]!, bends[next]!];
  return from[1] + (to[1] - from[1]) * (along - from[0]) / Math.max(EPS, to[0] - from[0]);
}

/** A lane along the whole duct, corner to corner, its ends at those of the duct. */
function laneRun(duct: PlanDuct, kind: Kind, lane: Lane): Point[] {
  const sides = ductSides(duct);
  // To the left of the way for the cables, to the right for the pipes: the same wall all along.
  const off = (kind === 'cables' ? 1 : -1) * (ductSpan(duct).HALF - lane.in);
  const normal = (index: number): readonly [number, number] => {
    const { axis, from, to } = sides[index]!;
    return axis === 'x' ? [0, -Math.sign(to[0] - from[0]) * off] : [Math.sign(to[1] - from[1]) * off, 0];
  };
  const points: Point[] = [];
  const push = (x: number, y: number, z: number) => points.push([x, y - lane.under, z]);
  sides.forEach((side, index) => {
    const [nx, nz] = normal(index);
    const before = sides[index - 1];
    const turns = before !== undefined && before.axis !== side.axis;
    const [px, pz] = turns ? normal(index - 1) : [0, 0];
    const along = side.axis === 'x' ? side.from[0] : side.from[1];
    push(side.from[0] + nx + px, ceilingAt(duct, index, along), side.from[1] + nz + pz);
    for (const [at, y] of bendsOf(duct, index, lane)) push(...(side.axis === 'x' ? [at, y, side.from[1] + nz] as const : [side.from[0] + nx, y, at] as const));
    if (index === sides.length - 1) push(side.to[0] + nx, ceilingAt(duct, index, side.axis === 'x' ? side.to[0] : side.to[1]), side.to[1] + nz);
  });
  return points;
}

/** `run` cut at `line` along its last part's axis (0: x, 2: z), the way it goes: its points up to there. */
function cutAt(run: readonly Point[], axis: 0 | 2, way: number, line: number): Point[] {
  const points = [...run];
  while (points.length > 1 && (points.at(-2)![axis] - line) * way > -EPS) points.pop();
  const [a, b] = [points.at(-2), points.at(-1)!];
  if (!a || Math.abs(b[axis] - a[axis]) < EPS) return points;
  const t = (line - a[axis]) / (b[axis] - a[axis]);
  points[points.length - 1] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  return points;
}

/** Where `lane` of the duct joined passes across the way of a tube that comes to `at`, if it does. */
function meeting(parent: PlanDuct, kind: Kind, lane: Lane, axis: 0 | 2, at: Point): Point | undefined {
  const run = laneRun(parent, kind, lane);
  const other = axis === 0 ? 2 : 0;
  let best: Point | undefined;
  for (let index = 1; index < run.length; index++) {
    const [a, b] = [run[index - 1]!, run[index]!];
    const span = b[other] - a[other];
    if (Math.abs(span) < EPS) continue;
    const t = (at[other] - a[other]) / span;
    if (t < 0 || t > 1) continue;
    const found: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    if (Math.abs(found[axis] - at[axis]) < ductSpan(parent).HALF && (!best || Math.abs(found[axis] - at[axis]) < Math.abs(best[axis] - at[axis]))) best = found;
  }
  return best;
}

/** The points of a lane of a duct among those of its storey, both ends laid. */
function lanePoints(duct: PlanDuct, ducts: readonly PlanDuct[], kind: Kind, index: number, floorAt: FloorAt): Point[] {
  const lane = LANES[kind][index]!;
  let run = laneRun(duct, kind, lane);
  for (const end of ductEnds(duct, floorAt, ducts)) {
    if (end.end === 0) run.reverse();
    const axis = end.axis === 'x' ? 0 : 2;
    const tip = run.at(-1)!;
    const met = end.parent && has(end.parent.duct.fill, kind) ? meeting(end.parent.duct, kind, lane, axis, tip) : undefined;
    const point = end.point[axis === 0 ? 0 : 1];
    if (met) {
      // Into the duct joined, at its ceiling once there, up to its own cable or pipe.
      const wall = point - end.way * ductSpan(end.parent!.duct).HALF;
      const here = cutAt(run, axis, end.way, wall);
      const edge = here.at(-1)!;
      const gap = met[1] - edge[1];
      here.pop();
      const at = (along: number, y: number): Point => (axis === 0 ? [along, y, edge[2]] : [edge[0], y, along]);
      if (Math.abs(gap) > 1e-3) {
        const step = wall + end.way * (gap > 0 ? 1 : -1) * (lane.radius + 0.012);
        // Before its own, or right at it when it runs along this very wall.
        const near = (step - met[axis]) * end.way > 0 ? met[axis] : step;
        here.push(at(near, edge[1]), at(near, met[1]));
      }
      here.push(met);
      run = here;
    } else {
      // Short of the duct joined, or of the stairs that come out through a floor.
      const stairs = end.exit && (axis === 0 ? [end.exit.rect.x, end.exit.rect.x + end.exit.rect.width] : [end.exit.rect.z, end.exit.rect.z + end.exit.rect.depth]);
      const wall = end.parent ? point - end.way * ductSpan(end.parent.duct).HALF : stairs ? stairs[end.way > 0 ? 0 : 1]! : point;
      run = cutAt(run, axis, end.way, wall - end.way * END.back);
      const last = run.at(-1)!;
      run.push([last[0], last[1] + lane.under + END.into, last[2]]);
    }
    if (end.end === 0) run.reverse();
  }
  return run;
}

/** Points without those doubled or in a straight line. */
function tidy(run: readonly Point[]): Point[] {
  const points: Point[] = [];
  for (const raw of run) {
    const point: Point = [round(raw[0]), round(raw[1]), round(raw[2])];
    const last = points.at(-1);
    if (last && Math.hypot(point[0] - last[0], point[1] - last[1], point[2] - last[2]) < 0.005) continue;
    const before = points.at(-2);
    if (last && before) {
      const [u, v] = [[0, 1, 2].map(axis => last[axis]! - before[axis]!), [0, 1, 2].map(axis => point[axis]! - last[axis]!)] as [number[], number[]];
      const cos = (u[0]! * v[0]! + u[1]! * v[1]! + u[2]! * v[2]!) / (Math.hypot(...u) * Math.hypot(...v));
      if (cos > 0.99999) points.pop();
    }
    points.push(point);
  }
  return points;
}

/** The cables and pipes in the ducts of a plan, `room` routes of them at most: fewer a duct rather than a duct without. */
export function ductTubes(plan: FloorPlan, floorOf: (own: FloorPlan) => FloorAt, room: number = MOST.routes): RouteData[] {
  if (!plan.ducts.some(duct => duct.fill)) return [];
  const found: { lane: number; tubes: RouteData[] }[] = [];
  for (let storey = 0; storey < storeyCount(plan); storey++) {
    const own = storeyPlan(plan, storey);
    const up = storeyElevation(plan, storey);
    const floorAt = floorOf(own);
    for (const duct of own.ducts) for (const kind of ['cables', 'pipes'] as const) {
      if (!has(duct.fill, kind)) continue;
      LANES[kind].forEach((lane, index) => {
        const points = tidy(lanePoints(duct, own.ducts, kind, index, floorAt)).map(([x, y, z]) => [x, round(y + up), z]);
        if (points.length < 2) return;
        // A very long one in two, end to end.
        const tubes: RouteData[] = [];
        for (let start = 0; start < points.length - 1; start += MOST.points - 1) {
          tubes.push({
            id: `plan-duct-${duct.id}-${kind}-${index + 1}${start ? `-${start / (MOST.points - 1) + 1}` : ''}`,
            ...(kind === 'cables' ? { profile: 'cable', look: 'bare', sag: 0 } : { profile: 'pipe', clamps: false }),
            color: lane.color, radius: lane.radius, points: points.slice(start, start + MOST.points),
          } as RouteData);
        }
        found.push({ lane: index, tubes });
      });
    }
  }
  let left = room;
  const kept = new Set(found.map((item, index) => ({ ...item, index })).sort((a, b) => a.lane - b.lane || a.index - b.index)
    .filter(item => (left -= item.tubes.length) >= 0 || (left += item.tubes.length, false)).map(item => item.index));
  return found.flatMap((item, index) => (kept.has(index) ? item.tubes : []));
}

/** The routes of a level with the cables and pipes of its ducts as the plan has them now. */
export function withDuctTubes(routes: readonly RouteData[] | undefined, plan: FloorPlan, floorOf: (own: FloorPlan) => FloorAt): RouteData[] | undefined {
  const others = (routes ?? []).filter(route => !isDuctTube(route));
  const all = [...others, ...ductTubes(plan, floorOf, MOST.routes - others.length)];
  return all.length || routes ? all : undefined;
}
