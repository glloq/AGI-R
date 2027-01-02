/**
 * The covering of one wall of a room (PIECES-32, docs/253): a wall has two sides, each belongs to the
 * room it faces and may have its own covering; without one it takes the room's (`walls`). A wall is named
 * from inside its room (`north`…) and, in a room of several rectangles, by its rank among those of that
 * side (from the west or the north): it follows the room moved, resized or copied. Pure.
 */
import type { FloorPlan } from './room';
import type { Rect } from './plan-rects';
import { roomRects } from './room-rects';

type PlanRoom = FloorPlan['rooms'][number];
type Shape = Parameters<typeof roomRects>[0];
export type WallFinish = NonNullable<PlanRoom['wallFinishes']>[number];
export type FinishSide = WallFinish['side'];
/** A wall of a room: its side, its line, and its rank on that side (0: the first). */
export interface RoomWall { readonly side: FinishSide; readonly line: number; readonly rank: number; readonly spans: readonly (readonly [number, number])[] }

const EPS = 1e-4;
/** The wall of a room's faces stands this near its line at most (m): half the thickest wall, and a little. */
const NEAR = 0.3;
const OPPOSITE: Record<FinishSide, FinishSide> = { north: 'south', south: 'north', west: 'east', east: 'west' };

/** The walls of one side of a room, from the west or the north. */
export function roomWalls(room: Shape, side: FinishSide): RoomWall[] {
  const rects = roomRects(room);
  const alongX = side === 'north' || side === 'south';
  const ahead = side === 'north' || side === 'west' ? -0.01 : 0.01;
  const inside = (x: number, z: number) => rects.some(item => x > item.x && x < item.x + item.width && z > item.z && z < item.z + item.depth);
  const marks = rects.flatMap(item => (alongX ? [item.x, item.x + item.width] : [item.z, item.z + item.depth])).sort((a, b) => a - b);
  const lines: { line: number; spans: [number, number][] }[] = [];
  for (const item of rects) {
    const line = side === 'north' ? item.z : side === 'south' ? item.z + item.depth : side === 'west' ? item.x : item.x + item.width;
    const [from, to] = alongX ? [item.x, item.x + item.width] : [item.z, item.z + item.depth];
    for (let k = 1; k < marks.length; k++) {
      const [a, b] = [marks[k - 1]!, marks[k]!];
      if (b - a < EPS || a < from - EPS || b > to + EPS) continue;
      const middle = (a + b) / 2;
      // The next rectangle of the same room behind this edge: no wall there.
      if (alongX ? inside(middle, line + ahead) : inside(line + ahead, middle)) continue;
      const known = lines.find(other => Math.abs(other.line - line) < EPS);
      if (known) known.spans.push([a, b]); else lines.push({ line, spans: [[a, b]] });
    }
  }
  return lines.sort((a, b) => a.line - b.line).map((item, rank) => ({ side, rank, ...item }));
}

/** The wall of a room that stands on this line. */
export const roomWallAt = (room: Shape, side: FinishSide, line: number): RoomWall | undefined => {
  const [near] = roomWalls(room, side).filter(wall => Math.abs(wall.line - line) < NEAR).sort((a, b) => Math.abs(a.line - line) - Math.abs(b.line - line));
  return near;
};

const isOf = (item: Pick<WallFinish, 'side' | 'rank'>, wall: Pick<RoomWall, 'side' | 'rank'>) => item.side === wall.side && (item.rank ?? 0) === wall.rank;
/** The covering a wall has for itself, if any. */
export const ownFinish = (room: Pick<PlanRoom, 'wallFinishes'>, wall: Pick<RoomWall, 'side' | 'rank'>) => room.wallFinishes?.find(item => isOf(item, wall))?.finish;

/** The covering of a room's wall seen on the face of a box of wall: `face` of the box, at `line`, looks into the room. */
export function wallFinishAt(room: PlanRoom, face: FinishSide, line: number): PlanRoom['walls'] {
  if (!room.wallFinishes) return room.walls;
  const wall = roomWallAt(room, OPPOSITE[face], line);
  return (wall && ownFinish(room, wall)) ?? room.walls;
}

function withList(room: PlanRoom, list: readonly WallFinish[]): PlanRoom {
  const next = { ...room, wallFinishes: [...list] };
  if (!list.length) delete (next as Partial<PlanRoom>).wallFinishes;
  return next;
}

/** A wall given its own covering, or back to the room's (`undefined`). */
export function withWallFinish(room: PlanRoom, wall: Pick<RoomWall, 'side' | 'rank'>, finish: PlanRoom['walls'] | undefined): PlanRoom {
  const others = (room.wallFinishes ?? []).filter(item => !isOf(item, wall));
  return withList(room, finish ? [...others, { side: wall.side, ...(wall.rank ? { rank: wall.rank } : {}), finish }] : others);
}

/** Every wall back to the room's covering. */
export const withoutWallFinishes = (room: PlanRoom) => withList(room, []);

/** The coverings that still have a wall: what the author sees and counts. */
export const ownWalls = (room: PlanRoom) => (room.wallFinishes ?? []).filter(item => (item.rank ?? 0) < roomWalls(room, item.side).length).length;

/**
 * The coverings of a room's walls after its shape changed. A wall still on its line keeps its own; one
 * that moved takes it along (the nearest on that side, face to face). `cut`: the room was divided or
 * joined, so a wall on another line is a new wall, in the room's covering.
 */
export function keptWallFinishes(before: PlanRoom, shape: Rect & { readonly parts?: readonly Rect[] }, cut: boolean): WallFinish[] {
  const list: WallFinish[] = [];
  for (const side of new Set((before.wallFinishes ?? []).map(item => item.side))) {
    const old = roomWalls(before, side);
    for (const wall of roomWalls(shape, side)) {
      const facing = (other: RoomWall) => other.spans.some(([a, b]) => wall.spans.some(([c, d]) => Math.min(b, d) - Math.max(a, c) > EPS));
      const from = old.find(other => Math.abs(other.line - wall.line) < EPS)
        ?? (cut ? undefined : old.filter(facing).sort((a, b) => Math.abs(a.line - wall.line) - Math.abs(b.line - wall.line))[0]);
      const finish = from && ownFinish(before, from);
      if (finish) list.push({ side, ...(wall.rank ? { rank: wall.rank } : {}), finish });
    }
  }
  return list;
}
