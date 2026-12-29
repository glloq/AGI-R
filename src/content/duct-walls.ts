// Lot CONDUITS-22 (docs/117 § 23, greg 2026-12-29 « une sorte de "snap" pour simplifier la pose d'une
// trappe conduit ou simple ouverture sur un mur ») : a wall pointed at in the view takes the end of a
// duct, brought by itself onto what is already there. Pure (tested in Node).
import { planSegments, type Segment } from './floor-plan';
import { roomFloorY } from './room-rects';
import { DUCT, ductHeight, ductLevels, ductSpan, gateRoom, type PlanDuct } from './floor-plan-ducts';
import { storeyCount, storeyElevation, storeyPlan } from './floor-plan-storeys';
import { joinPoints, sideAt, snapTo } from './duct-edit';
import type { GuideShape } from './duct-glow';
import type { FloorPlan } from './room';

type Point = readonly [number, number];
type Vec3 = readonly [number, number, number];

/** A place of a wall for the end of a duct (or a low passage). */
export interface WallSpot {
  readonly storey: number;
  /** The way the wall runs, and its centre line. */
  readonly axis: 'x' | 'z';
  readonly line: number;
  /** The face pointed at: the side of the line it is on. */
  readonly face: 1 | -1;
  /** The middle of the end along the wall, and its inside floor over the storey's floor. */
  readonly along: number;
  readonly level: number;
  /** Half the wall's thickness, and whether a room stands on each side (−1, then +1). */
  readonly half: number;
  readonly rooms: readonly [boolean, boolean];
  /** What it was brought onto, in the author's words. */
  readonly onto: readonly string[];
}

const EPS = 1e-6;
/** How near the pointer brings an end onto a line of what is already there, along the wall and up it (m). */
const NEAR = 0.15;
const cm = (value: number) => `${Math.round(value * 100)} cm`;

/** The nearest candidate within reach of a value. */
const nearest = (value: number, list: readonly { readonly at: number; readonly name: string }[]) => list
  .filter(item => Math.abs(item.at - value) <= NEAR)
  .sort((a, b) => Math.abs(a.at - value) - Math.abs(b.at - value))[0];

/**
 * The place of a wall under the pointer (`hit`: where the ray met it, and the way that face looks),
 * for an end `width` × `height` inside. Along the wall it is brought onto the ducts that run square to
 * it, onto the last point drawn (`from`), or the wall's middle; up it, onto the floor, the height of
 * a duct next to it or of the point it comes from; else by 5 cm steps. Undefined on an opening, a
 * wall too short, the top of a wall, or its face outside every room.
 */
export function wallSpot(plan: FloorPlan, hit: { readonly at: Vec3; readonly normal: Vec3 }, { width = DUCT.width, height = DUCT.height, grid = 0.05, from, skip }: { readonly width?: number; readonly height?: number; readonly grid?: number; readonly from?: { readonly at: Point; readonly level: number } | undefined; readonly skip?: string | undefined } = {}): WallSpot | undefined {
  if (Math.abs(hit.normal[1]) > 0.5) return undefined;
  const axis = Math.abs(hit.normal[0]) > Math.abs(hit.normal[2]) ? 'z' : 'x';
  let storey = 0;
  for (let next = 1; next < storeyCount(plan); next++) if (hit.at[1] >= storeyElevation(plan, next) - 0.01) storey = next;
  const level = storeyPlan(plan, storey);
  const [value, across] = axis === 'x' ? [hit.at[0], hit.at[2]] : [hit.at[2], hit.at[0]];
  const half = level.wall / 2;
  const wall = planSegments(level).find((item: Segment) => item.axis === axis && item.kind === 'wall' && Math.abs(item.line - across) <= half + 0.06 && value >= item.from - EPS && value <= item.to + EPS);
  const outer = width / 2 + DUCT.shell;
  // Clear of the walls that meet it at both ends.
  const [low, high] = wall ? [wall.from + outer + half, wall.to - outer - half] : [0, -1];
  if (!wall || high < low - EPS) return undefined;
  const face = ((axis === 'x' ? hit.normal[2] : hit.normal[0]) >= 0 ? 1 : -1) as 1 | -1;
  // The outside of the building is no place to aim at: the click goes on to the floor behind it.
  if (!(face > 0 ? wall.after : wall.before)) return undefined;
  const others = level.ducts.filter(duct => duct.id !== skip);
  const alongs = [
    ...(from ? [{ at: axis === 'x' ? from.at[0] : from.at[1], name: 'en face du dernier point' }] : []),
    ...others.flatMap(duct => duct.points.slice(1).flatMap((to, side) => {
      const start = duct.points[side]!;
      const square = axis === 'x' ? Math.abs(start[0] - to[0]) < EPS : Math.abs(start[1] - to[1]) < EPS;
      return square ? [{ at: axis === 'x' ? to[0] : to[1], name: 'dans l’axe d’un conduit' }] : [];
    })),
    { at: (wall.from + wall.to) / 2, name: 'au milieu du mur' },
  ].filter(item => item.at >= low - EPS && item.at <= high + EPS);
  const along = nearest(value, alongs);
  // The pointer aims at the middle of the opening.
  const wanted = hit.at[1] - storeyElevation(plan, storey) - height / 2;
  const floor = roomFloorY(face > 0 ? wall.after : wall.before);
  const levels = [
    { at: floor, name: 'au sol' },
    ...(from ? [{ at: from.level, name: 'à la hauteur du dernier point' }] : []),
    ...others.flatMap(duct => ductLevels(duct).map(at => ({ at, name: 'à la hauteur d’un conduit' }))),
  ].filter(item => item.at >= floor - EPS);
  const up = wanted <= floor + NEAR ? levels[0]! : nearest(wanted, levels);
  const lowest = [wall.before, wall.after].flatMap(room => (room ? [room.height ?? level.height] : []));
  const top = Math.min(...lowest, Infinity) - height - DUCT.shell - 0.1;
  return {
    storey, axis, line: wall.line, face, half, rooms: [Boolean(wall.before), Boolean(wall.after)],
    along: snapTo(Math.min(high, Math.max(low, along?.at ?? snapTo(value, grid))), 0.001),
    level: snapTo(Math.max(floor, Math.min(top, up?.at ?? snapTo(wanted, 0.05))), 0.001),
    onto: [...(along ? [along.name] : []), ...(up ? [up.name] : [])],
  };
}

/** Where a duct that comes from `across` (across the wall) ends on it: flush with the face it opens on; with nothing behind, against the face it meets. */
export function wallEnd(spot: WallSpot, across: number): Point {
  const way = spot.line >= across ? 1 : -1;
  const behind = spot.rooms[way > 0 ? 1 : 0];
  const at = snapTo(spot.line + way * spot.half * (behind ? 1 : -1), 0.001);
  return spot.axis === 'x' ? [spot.along, at] : [at, spot.along];
}

/**
 * A duct begun on a wall, led to `to`: through the wall towards that side, straight out of it, with a
 * corner when `to` is not in front (none when `straight`).
 */
export function leaveWall(spot: WallSpot, to: Point, width: number, straight = false): { start: [number, number]; added: [number, number][] } | { reason: string } {
  const k = spot.axis === 'x' ? 1 : 0;
  const start = wallEnd(spot, to[k]);
  if (Math.abs(to[k] - start[k]) < width - EPS) return { reason: `Cliquez plus loin du mur, d’un côté ou de l’autre : ${cm(width + spot.half * 2)} au moins.` };
  const place = (along: number, across: number): [number, number] => (k ? [along, across] : [across, along]);
  const ahead = straight || Math.abs(to[1 - k]! - spot.along) < width - EPS;
  return { start: [start[0], start[1]], added: ahead ? [place(spot.along, to[k])] : [place(spot.along, to[k]), [to[0], to[1]]] };
}

/** A duct being drawn, led into a wall square to it; or begun on a wall and ended on another. */
export function reachWall(points: readonly Point[], spot: WallSpot, width: number, begun?: WallSpot): { start?: [number, number]; added: [number, number][] } | { reason: string } {
  const last = points.at(-1);
  if (!last) return { reason: 'Commencez par un point.' };
  const k = spot.axis === 'x' ? 1 : 0;
  const near = { reason: `Trop près du mur : ${cm(width)} de conduit au moins avant lui.` };
  if (begun) {
    if (begun.axis === spot.axis) {
      if (Math.abs(begun.line - spot.line) < EPS) return { reason: 'C’est le même mur : cliquez un autre mur, ou le sol.' };
      const start = wallEnd(begun, spot.line);
      const end = wallEnd(spot, begun.line);
      const off = Math.abs(begun.along - spot.along);
      if (Math.abs(start[k] - end[k]) < (off < width ? 1 : 2) * width - EPS) return near;
      // Nearly in front: straight across. Else a bend half way.
      if (off < width) return { start: [start[0], start[1]], added: [k ? [start[0], end[1]] : [end[0], start[1]]] };
      const middle = snapTo((start[k] + end[k]) / 2, 0.05);
      const turn = (along: number): [number, number] => (k ? [along, middle] : [middle, along]);
      return { start: [start[0], start[1]], added: [turn(begun.along), turn(spot.along), [end[0], end[1]]] };
    }
    const corner: [number, number] = k ? [spot.along, begun.along] : [begun.along, spot.along];
    const start = wallEnd(begun, corner[1 - k]!);
    const end = wallEnd(spot, corner[k]!);
    if (Math.abs(corner[1 - k]! - start[1 - k]!) < width - EPS || Math.abs(corner[k]! - end[k]!) < width - EPS) return near;
    return { start: [start[0], start[1]], added: [corner, [end[0], end[1]]] };
  }
  const end = wallEnd(spot, last[k]);
  if (Math.abs(end[k] - last[k]) < width - EPS) return near;
  // Not quite in front: brought in front of it, rather than a bend too short.
  const off = Math.abs(last[1 - k]! - spot.along);
  const along = off < width ? last[1 - k]! : spot.along;
  const face: [Point, Point] = k ? [[along - 1, end[1]], [along + 1, end[1]]] : [[end[0], along - 1], [end[0], along + 1]];
  const added = joinPoints(last, face, k ? [along, end[1]] : [end[0], along], [[along, along]]);
  return added ? { added } : near;
}

/** The place of a wall lit: the frame of the end on the face pointed at, filled, and the lines it is brought onto. */
export function wallGlow(plan: FloorPlan, spot: WallSpot, width: number, height: number, color: readonly [number, number, number], hint: readonly [number, number, number]): GuideShape[] {
  const base = storeyElevation(plan, spot.storey) + spot.level;
  const across = spot.line + spot.face * (spot.half + 0.012);
  const at = (along: number, up: number, out = 0): Vec3 => (spot.axis === 'x' ? [along, up, across + spot.face * out] : [across + spot.face * out, up, along]);
  const [a, b] = [spot.along - width / 2, spot.along + width / 2];
  const [low, top] = [base, base + height];
  const corners = [at(a, low), at(b, low), at(b, top), at(a, top)];
  const ring = (list: readonly Vec3[]) => list.flatMap((corner, index) => [...corner, ...list[(index + 1) % list.length]!]);
  const wide = DUCT.shell;
  const shapes: GuideShape[] = [
    { points: ring(corners), color },
    { points: ring([at(a - wide, low - wide), at(b + wide, low - wide), at(b + wide, top + wide), at(a - wide, top + wide)]), color },
    { points: [corners[0]!, corners[1]!, corners[2]!, corners[0]!, corners[2]!, corners[3]!].flat(), color, fill: true },
  ];
  const floor = storeyElevation(plan, spot.storey);
  // From the floor up to it, and along the wall at its height.
  if (spot.level > 0.02) shapes.push({ points: [...at(spot.along, floor), ...at(spot.along, low)], color: hint });
  if (spot.onto.some(name => name !== 'au sol')) shapes.push({ points: [...at(spot.along, low - 0.25), ...at(spot.along, top + 0.4), ...at(a - 0.5, low), ...at(b + 0.5, low)], color: hint });
  return shapes;
}

/** Where a place of a wall is, in the author’s words. */
export const spotWords = (spot: WallSpot) => `${spot.level > 0.005 ? `à ${cm(spot.level)} du sol` : 'au sol'}${spot.onto.filter(name => name !== 'au sol').map(name => `, ${name}`).join('')}`;
/** The inside of a duct, as a place of a wall takes it. */
export const spotSize = (duct: PlanDuct) => ({ width: ductSpan(duct).WIDTH, height: ductHeight(duct) });

/**
 * Where a hatch goes inside a duct (lot CONDUITS-23) for a pointer over it at `at`: on the side it is
 * over, brought onto the middle of a wall the duct crosses or of the side, else by the grid, and kept
 * where there is room for it. Undefined when that side has none (`skip`: the hatch being moved).
 */
export function gateSpot(plan: FloorPlan, duct: PlanDuct, at: Point, { grid = 0.05, skip }: { readonly grid?: number; readonly skip?: number | undefined } = {}): { readonly side: number; readonly at: number; readonly onto?: string } | undefined {
  const found = sideAt(duct.points, at);
  if (!found) return undefined;
  const level = storeyPlan(plan, duct.storey ?? 0);
  const [a, b] = [duct.points[found.side]!, duct.points[found.side + 1]!];
  const k = Math.abs(a[1] - b[1]) < EPS ? 0 : 1;
  const way = Math.sign(b[k] - a[k]);
  const length = Math.abs(b[k] - a[k]);
  const walls = planSegments(level).filter(item => item.axis === (k ? 'x' : 'z') && a[1 - k]! > item.from && a[1 - k]! < item.to).map(item => ({ at: (item.line - a[k]) * way, name: 'dans l’épaisseur du mur' }));
  const free = gateRoom(duct, found.side, level.ducts, skip);
  if (!free.length) return undefined;
  const onto = nearest(found.at, [...walls, { at: length / 2, name: 'au milieu du côté' }].filter(item => free.some(([low, high]) => item.at >= low && item.at <= high)));
  const wanted = onto?.at ?? snapTo(found.at, grid);
  const held = free.map(([low, high]) => Math.min(high, Math.max(low, wanted))).sort((x, y) => Math.abs(x - wanted) - Math.abs(y - wanted))[0]!;
  return { side: found.side, at: snapTo(held, 0.001), ...(onto ? { onto: onto.name } : {}) };
}
