import { isWindow } from './windows';
import { doorBase, planSegments, roomAtPoint, roomHeight, type Segment } from './floor-plan';
import { storeyElevation, storeyOf, storeyPlan } from './floor-plan-storeys';
import { outlineSides } from './floor-plan-voids';
import { FRAME_SIZES } from './opening-frame';
import { inRoom, roomFloorY, roomRects } from './room-rects';
import type { FloorPlan, Room } from './room';
import { ROUTE_LIMITS, routesOf, type Glow, type TubePoint } from './route-schema';
import type { WallSide } from './wall-bases';

/**
 * Shapes of light (question 3194, docs/206): a circle on a surface, the outline of an opening, the tour of
 * a room. The author gives the shape and its size; this module gives the points of the glowing line, and
 * again whenever the plan changes. A line whose points are then moved by hand is no longer a shape. Pure.
 */
export type LightShape = NonNullable<Glow['shape']>;
type Vec3 = readonly [number, number, number];
type Run = ReturnType<typeof outlineSides>[number];

/** Smallest and largest circles (radius, m), how far a line stands off its opening and its corners, and under the ceiling at first. */
export const LIGHT_SHAPE = { least: 0.05, most: 5, radius: 0.4, around: 0.03, corner: 0.04, under: 0.12, off: 0.004 } as const;
const EPS = 1e-4;
const round = (value: number) => Math.round(value * 1e4) / 1e4;
const same = (a: readonly TubePoint[], b: readonly TubePoint[]) => a.length === b.length && a.every((point, index) => point.every((value, axis) => Math.abs(value - b[index]![axis]!) < 2e-3));

/** A closed circle flat on a face (1 to 6: ±x, ±y, ±z): the larger, the smoother. */
export function circlePoints(centre: Vec3, face: number, radius: number): TubePoint[] {
  const across = Math.floor((face - 1) / 2), [u, v] = [0, 1, 2].filter(axis => axis !== across) as [number, number];
  const sides = Math.min(28, Math.max(10, 2 * Math.round(radius * 24)));
  return Array.from({ length: sides + 1 }, (_, k) => {
    const at: [number, number, number] = [...centre], angle = (k % sides) * 2 * Math.PI / sides;
    at[u] = centre[u]! + radius * Math.cos(angle);
    at[v] = centre[v]! + radius * Math.sin(angle);
    return [...at.map(round), face] as unknown as TubePoint;
  });
}
/** The middle of a circle, from its points. */
export function circleCentre(points: readonly TubePoint[]): Vec3 {
  const ring = points.slice(1);
  return [0, 1, 2].map(axis => round(ring.reduce((sum, point) => sum + point[axis]!, 0) / ring.length)) as unknown as Vec3;
}

/** An opening in its wall, seen from a room: along the wall, its foot and its top (frame counted) over the storey's floor. */
interface Opening { readonly door: string; readonly axis: 'x' | 'z'; readonly line: number; readonly from: number; readonly to: number; readonly base: number; readonly top: number; readonly rooms: readonly (string | undefined)[] }
function openingsOf(own: FloorPlan, segments: readonly Segment[] = planSegments(own)): Opening[] {
  return own.doors.flatMap(door => {
    const pieces = segments.filter(item => item.door === door), first = pieces[0];
    if (!first) return [];
    const { jamb, head } = door.frame && door.frame !== 'none' && !isWindow(door) ? FRAME_SIZES[door.kind === 'crawl' ? 'crawl' : 'door'] : { jamb: 0, head: 0 };
    const base = doorBase(door, segments);
    return [{ door: door.id, axis: first.axis, line: first.line, base, top: base + door.height + head, rooms: [first.before?.id, first.after?.id],
      from: Math.min(...pieces.map(item => item.from)) - jamb, to: Math.max(...pieces.map(item => item.to)) + jamb }];
  });
}
/** A point on the face of a wall, `inward` its side (+1: towards larger coordinates). */
const onWall = (axis: 'x' | 'z', line: number, half: number, inward: 1 | -1, floor: number, along: number, y: number): TubePoint => {
  const face = line + inward * (half + LIGHT_SHAPE.off);
  return (axis === 'x' ? [round(along), round(floor + y), round(face), inward > 0 ? 5 : 6] : [round(face), round(floor + y), round(along), inward > 0 ? 1 : 2]) as unknown as TubePoint;
};

/** Up one side of an opening, over it and down the other, on the wall of `room`. */
export function doorOutline(plan: FloorPlan, doorId: string, roomId: string): TubePoint[] | undefined {
  const door = plan.doors.find(item => item.id === doorId);
  if (!door) return undefined;
  const own = storeyPlan(plan, storeyOf(door)), opening = openingsOf(own).find(item => item.door === doorId);
  if (!opening || !opening.rooms.includes(roomId)) return undefined;
  const { axis, line, base } = opening, inward = opening.rooms[1] === roomId ? 1 : -1;
  const [from, to, top] = [opening.from - LIGHT_SHAPE.around, opening.to + LIGHT_SHAPE.around, opening.top + LIGHT_SHAPE.around];
  const at = (along: number, y: number) => onWall(axis, line, plan.wall / 2, inward, storeyElevation(plan, storeyOf(door)), along, y);
  // All round a window, over its sill; a door stands on the floor.
  if (isWindow(door)) return [[from, base - LIGHT_SHAPE.around], [from, top], [to, top], [to, base - LIGHT_SHAPE.around], [from, base - LIGHT_SHAPE.around]].map(([along, y]) => at(along!, y!));
  return [at(from, base + LIGHT_SHAPE.around), at(from, top), at(to, top), at(to, base + LIGHT_SHAPE.around)];
}

const sideOf = (room: FloorPlan['rooms'][number], run: Run): { side: WallSide; inward: 1 | -1 } => {
  const middle = (run.from + run.to) / 2, after = run.axis === 'x' ? inRoom(room, middle, run.line + 0.01) : inRoom(room, run.line + 0.01, middle);
  return { side: run.axis === 'x' ? (after ? 'north' : 'south') : (after ? 'west' : 'east'), inward: after ? 1 : -1 };
};
/** The runs of a room's outline, one after the other round it. */
function around(room: FloorPlan['rooms'][number]) {
  // Two parts of a room on one line make one wall.
  const left: Run[] = [];
  for (const run of [...outlineSides(roomRects(room))].sort((a, b) => a.axis.localeCompare(b.axis) || a.line - b.line || a.from - b.from)) {
    const last = left.at(-1);
    if (last && last.axis === run.axis && Math.abs(last.line - run.line) < EPS && Math.abs(last.to - run.from) < EPS && sideOf(room, last).side === sideOf(room, run).side) left[left.length - 1] = { ...last, to: run.to };
    else left.push(run);
  }
  const made: { run: Run; forward: boolean }[] = [];
  const ends = (run: Run) => (run.axis === 'x' ? [[run.from, run.line], [run.to, run.line]] : [[run.line, run.from], [run.line, run.to]]) as [number, number][];
  let at: [number, number] | undefined;
  while (left.length) {
    const next = at ? left.findIndex(run => ends(run).some(end => Math.hypot(end[0] - at![0], end[1] - at![1]) < EPS)) : 0;
    if (next < 0) break;
    const [run] = left.splice(next, 1), [a, b] = ends(run!) as [[number, number], [number, number]];
    const forward = !at || Math.hypot(a[0] - at[0], a[1] - at[1]) < EPS;
    made.push({ run: run!, forward });
    at = forward ? b : a;
  }
  return made;
}

/**
 * A line round a room at `height` over its floor, or along some of its walls that follow one another. Over
 * an opening it meets, it goes up one side and down the other, while it has points left for that.
 */
export function roomTour(plan: FloorPlan, roomId: string, height: number, sides?: readonly WallSide[]): TubePoint[] | undefined {
  const room = plan.rooms.find(item => item.id === roomId);
  if (!room) return undefined;
  const storey = storeyOf(room), own = storeyPlan(plan, storey), half = plan.wall / 2;
  const floor = storeyElevation(plan, storey) + roomFloorY(room), ceiling = roomHeight(own, room) - (room.raise ?? 0);
  const y = Math.min(height, ceiling - 0.02);
  const runs = around(room).map(item => ({ ...item, ...sideOf(room, item.run) })), kept = runs.map(item => !sides || sides.includes(item.side));
  if (!kept.includes(true)) return undefined;
  // Starts after a wall left out, so that the walls kept follow one another; stops at the next one left out.
  const whole = !kept.includes(false), first = whole ? 0 : kept.findIndex((on, index) => on && !kept[(index + kept.length - 1) % kept.length]);
  const order = Array.from({ length: runs.length }, (_, k) => (first + k) % runs.length), end = order.findIndex(index => !kept[index]);
  const walls = (whole ? order : order.slice(0, end)).map(index => runs[index]!);
  const openings = openingsOf(own).filter(item => item.rooms.includes(roomId));
  const lay = (detours: boolean) => {
    const points: TubePoint[] = [];
    for (const { run, forward, inward } of walls) {
      // At a corner of the room the line stops short of the other wall; at one jutting into it, it goes past.
      const inside = (along: number) => (run.axis === 'x' ? inRoom(room, along, run.line + inward * 0.01) : inRoom(room, run.line + inward * 0.01, along));
      const gap = half + LIGHT_SHAPE.corner, [a, b] = [inside(run.from - 0.01) ? run.from - half : run.from + gap, inside(run.to + 0.01) ? run.to + half : run.to - gap];
      const at = (along: number, up: number) => onWall(run.axis, run.line, half, inward, floor, along, up);
      const path: TubePoint[] = [at(a, y)];
      for (const hole of !detours ? [] : openings.filter(item => item.axis === run.axis && Math.abs(item.line - run.line) < EPS).sort((p, q) => p.from - q.from)) {
        // Heights of the opening are over the storey's floor, those of the line over the room's.
        const [low, top] = [hole.base - roomFloorY(room), hole.top - roomFloorY(room) + LIGHT_SHAPE.around], [from, to] = [hole.from - LIGHT_SHAPE.around, hole.to + LIGHT_SHAPE.around];
        if (y > top - 0.02 || y < low - 0.05 || top > ceiling - 0.02 || from < a + 0.03 || to > b - 0.03) continue;
        path.push(at(from, y), at(from, top), at(to, top), at(to, y));
      }
      path.push(at(b, y));
      points.push(...(forward ? path : path.reverse()));
    }
    if (whole) points.push(points[0]!);
    return points;
  };
  const detoured = lay(true);
  return detoured.length <= ROUTE_LIMITS.tubePoints ? detoured : lay(false).slice(0, ROUTE_LIMITS.tubePoints);
}

/** The walls that may be kept: they follow one another round the room. */
export function sidesFollow(room: FloorPlan['rooms'][number], sides: readonly WallSide[]) {
  const kept = around(room).map(item => sides.includes(sideOf(room, item.run).side));
  return kept.filter((on, index) => on && !kept[(index + kept.length - 1) % kept.length]).length <= 1 && kept.includes(true);
}
/** Where the tour of a room starts: just under its ceiling. */
export function tourHeight(plan: FloorPlan, roomId: string) {
  const room = plan.rooms.find(item => item.id === roomId);
  return Math.round((roomHeight(room ? storeyPlan(plan, storeyOf(room)) : plan, room) - (room?.raise ?? 0) - LIGHT_SHAPE.under) * 100) / 100;
}

/** A line of light written in a level's code, in a shape of the plan: `at` is the middle of a circle. */
export function shapedLight(plan: FloorPlan | undefined, id: string, shape: LightShape, look: Partial<Pick<Glow, 'color' | 'radius' | 'spacing'>>, at?: Vec3) {
  const points = shape.kind === 'circle' ? circlePoints(at!, shape.face, shape.radius) : shapePoints(plan, shape, []);
  if (!points) throw new Error(`${id} : la porte ou la pièce de cette forme lumineuse n’existe pas`);
  return { id, profile: 'glow' as const, kind: look.spacing ? 'dots' as const : 'strip' as const, ...look, points, shape };
}

/** The points of a shape in a level; a circle keeps its middle (`points`: where it is). */
export function shapePoints(plan: FloorPlan | undefined, shape: LightShape, points: readonly TubePoint[]): TubePoint[] | undefined {
  if (shape.kind === 'circle') return circlePoints(circleCentre(points), shape.face, shape.radius);
  if (!plan) return undefined;
  return shape.kind === 'door' ? doorOutline(plan, shape.door, shape.room) : roomTour(plan, shape.room, shape.height, shape.sides);
}

/** Boxes over the openings of the plan, for a click: `door`, and the room on each side. */
export function openingBoxes(plan: FloorPlan) {
  const storeys = new Set(plan.doors.map(door => storeyOf(door)));
  return [...storeys].flatMap(storey => openingsOf(storeyPlan(plan, storey)).map(item => {
    const thick = plan.wall + 0.1, along = (item.from + item.to) / 2, wide = item.to - item.from, y = storeyElevation(plan, storey) + (item.base + item.top) / 2;
    return { ...item, position: (item.axis === 'x' ? [along, y, item.line] : [item.line, y, along]) as Vec3, size: (item.axis === 'x' ? [wide, item.top - item.base, thick] : [thick, item.top - item.base, wide]) as Vec3 };
  }));
}
export const roomOfPoint = (plan: FloorPlan, [x, y, z]: Vec3) => roomAtPoint(plan, x, y, z);

/**
 * The level with every shape of light where the plan now wants it. A line moved by hand (its points no longer
 * its shape's, the plan unchanged) stays as it is and forgets its shape; so does one whose door or room went.
 * Called by the Studio at every change, like the gates of the walls. The same room when nothing changes.
 */
export function withLightShapes(room: Room, before?: Pick<Room, 'floorPlan'>): Room {
  if (!routesOf(room.routes).some(route => route.profile === 'glow' && route.shape)) return room;
  const moved = before !== undefined && before.floorPlan !== room.floorPlan;
  let changed = false;
  const routes = routesOf(room.routes).map(route => {
    if (route.profile !== 'glow' || !route.shape) return route;
    const points = shapePoints(room.floorPlan, route.shape, route.points);
    if (points && same(points, route.points)) return route;
    changed = true;
    if (points && moved && route.shape.kind !== 'circle') return { ...route, points };
    const { shape: _shape, ...rest } = route;
    void _shape;
    return rest;
  });
  return changed ? { ...room, routes } as Room : room;
}
