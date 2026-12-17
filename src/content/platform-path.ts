/**
 * Paths of platforms by points (lot PLATEFORMES-2, greg's note 41): a walkway laid point after
 * point, each part a parametric platform (lot P-0) tied to the one before it (`parent`). A part
 * runs along X or Z (a quarter turn at each point), its deck at the height of the point it ends
 * on; it covers the corner it shares with its neighbours. How it holds comes by itself: against a
 * wall that runs along it (brackets, `mount` 3), else on legs down to the floor (`mount` 2).
 * The points are read back from the parts; changing them lays the parts again (ids kept).
 * Pure: tested in Node.
 */
import { createFormPiece, formBase, withFormChange } from './forms';
import { againstWall, nearestWall } from './platform-anchors';
import { RAMP_SIDES, type RampSide } from './platform-ramps';
import type { Entity, Room } from './room';

export type PathPoint = readonly [number, number, number];

/** Shortest part between two points (m), and the longest a deck may be (the form's limit). */
export const MIN_RUN = 0.4;
const MAX_LENGTH = 8;
/** A wall at most this far from the side of a part takes its brackets (m). */
export const WALL_GAP = 0.3;
/** Height of a deck (m): what R-01 can drive under at the least, a mezzanine at the most. */
const MIN_TOP = 0.1;
const MAX_TOP = 4;
/** Steps of the path's sheet: a part's length and the rise of a hop (R-01 hops 30 cm). */
export const PATH_STEP = 1.5;
export const PATH_RISE = 0.3;
/** At most this many parts in one path. */
export const MAX_PARTS = 16;

const round = (value: number) => Math.round(value * 1000) / 1000;
const isPlatform = (entity: Entity | undefined): entity is Entity => entity?.form?.shape === 'platform';

/** The look a path's parts share: width, size class, style, colour and edge. */
export interface PathLook {
  readonly width: number;
  readonly scale?: number;
  readonly style?: number;
  readonly tint?: number;
  readonly edge?: number;
}

/**
 * The points made walkable: each point after the first moves to the axis of the longer way from
 * the point before it, at least MIN_RUN away; the first point takes the height of the second
 * (a part's deck is at the height of its end).
 */
export function squarePath(points: readonly PathPoint[]): PathPoint[] {
  if (!points.length) return [];
  const out: [number, number, number][] = [[round(points[0]![0]), 0, round(points[0]![2])]];
  for (const point of points.slice(1)) {
    const last = out[out.length - 1]!;
    const dx = point[0] - last[0];
    const dz = point[2] - last[2];
    const axis = Math.abs(dx) >= Math.abs(dz) ? 0 : 2;
    const run = axis === 0 ? dx : dz;
    const length = Math.min(MAX_LENGTH - 1, Math.max(MIN_RUN, Math.abs(run)));
    const next: [number, number, number] = [last[0], round(Math.min(MAX_TOP, Math.max(MIN_TOP, point[1]))), last[2]];
    next[axis] = round(last[axis] + (run < 0 ? -length : length));
    out.push(next);
  }
  out[0]![1] = out[1]?.[1] ?? round(Math.min(MAX_TOP, Math.max(MIN_TOP, points[0]![1])));
  return out.slice(0, MAX_PARTS + 1);
}

/** One part from `a` to `b` (squared points), its deck at `b`'s height over the floor at `floor`. */
function part(room: Pick<Room, 'entities'>, a: PathPoint, b: PathPoint, look: PathLook, floor: number, id: string): Entity {
  const axis = a[0] !== b[0] ? 0 : 2;
  const length = Math.min(MAX_LENGTH, Math.abs(b[axis] - a[axis]) + look.width);
  const top = b[1] - floor;
  const params: [string, number][] = [['w', round(length)], ['d', look.width], ['h', round(top)], ['scale', look.scale ?? 0], ['style', look.style ?? 0], ['tint', look.tint ?? 0], ['edge', look.edge ?? 0]];
  const build = (mount: number) => {
    let entity = createFormPiece({ entities: [] }, 'platform');
    for (const param of [...params, ['mount', mount] as [string, number]]) entity = withFormChange(entity, { param });
    // The deck's local width runs along the part: a quarter turn for a part along Z.
    const size: [number, number, number] = axis === 0 ? [...entity.size] : [entity.size[2], entity.size[1], entity.size[0]];
    const centre = (a[axis] + b[axis]) / 2;
    const position: [number, number, number] = [axis === 0 ? centre : a[0], round(floor + formBase(entity.form!) + size[1] / 2), axis === 2 ? centre : a[2]];
    position[0] = round(position[0]);
    position[2] = round(position[2]);
    const { yaw: _yaw, ...rest } = entity;
    void _yaw;
    return { ...rest, id, size, position, ...(axis === 2 ? { yaw: 1 } : {}) } as Entity;
  };
  const onWall = build(3);
  const wall = nearestWall(room, onWall);
  // Brackets only against a wall that runs along the part, close to its side.
  if (wall && wall.axis !== axis && wall.distance - look.width / 2 <= WALL_GAP) return againstWall(room, onWall);
  return build(2);
}

/** The floor under a path: the bottom of the first part's legs (0 for a path not laid yet). */
const floorOf = (first: Entity | undefined) => (first ? round(first.position[1] - first.size[1] / 2 - formBase(first.form!)) : 0);

/** The parts of a path through `points` (ids from `ids`, then free ones). */
export function pathParts(room: Pick<Room, 'entities'>, points: readonly PathPoint[], look: PathLook, options: { ids?: readonly string[]; floor?: number; label?: string } = {}): Entity[] {
  const squared = squarePath(points);
  const ids = [...(options.ids ?? [])];
  const taken = new Set([...room.entities.map(entity => entity.id), ...ids]);
  const freeId = () => {
    let serial = 1;
    while (taken.has(`chemin-${serial}`)) serial++;
    taken.add(`chemin-${serial}`);
    return `chemin-${serial}`;
  };
  const parts: Entity[] = [];
  for (let index = 0; index + 1 < squared.length; index++) {
    const id = ids[index] ?? freeId();
    const made = part(room, squared[index]!, squared[index + 1]!, look, options.floor ?? 0, id);
    parts.push({ ...made, label: `${options.label ?? 'Chemin'} · ${index + 1}`, ...(index ? { parent: parts[index - 1]!.id } : {}) });
  }
  return parts;
}

/** Every part of the path a platform belongs to, from its first part to its last (one part: not a path). */
export function pathLine(room: Pick<Room, 'entities'>, entity: Entity): Entity[] {
  if (!isPlatform(entity)) return [];
  const byId = new Map(room.entities.map(item => [item.id, item]));
  let first = entity;
  for (let depth = 0; depth < 64; depth++) {
    const parent = first.parent ? byId.get(first.parent) : undefined;
    if (!isPlatform(parent)) break;
    first = parent;
  }
  const line = [first];
  for (let depth = 0; depth < 64; depth++) {
    const last = line[line.length - 1]!;
    const next = room.entities.find(item => item.parent === last.id && isPlatform(item));
    if (!next) break;
    line.push(next);
  }
  return line;
}

/** The axis a part runs along and its two ends (centre line, deck height). */
function endsOf(entity: Entity): { axis: 0 | 2; ends: [PathPoint, PathPoint] } {
  const axis = entity.size[0] >= entity.size[2] ? 0 : 2;
  const other = axis === 0 ? 2 : 0;
  const width = entity.size[other];
  const half = Math.max(0, (entity.size[axis] - width) / 2);
  const params = entity.form!.params;
  const top = round(floorOf(entity) + (params.h ?? 0.3));
  const at = (sign: number): PathPoint => {
    const point: [number, number, number] = [entity.position[0], top, entity.position[2]];
    point[axis] = round(point[axis] + sign * half);
    // A part against a wall moved off the line: its centre across is still the path's.
    return point;
  };
  return { axis, ends: [at(-1), at(1)] };
}

const distance = (a: PathPoint, b: PathPoint) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** The points of a path read back from its parts. */
export function pathPoints(line: readonly Entity[]): PathPoint[] {
  if (!line.length) return [];
  const ends = line.map(item => endsOf(item).ends);
  const first = ends[0]!;
  // The first point is the end of the first part away from the second part.
  let start: PathPoint = first[0];
  if (ends[1]) {
    const near = (p: PathPoint) => Math.min(distance(p, ends[1]![0]), distance(p, ends[1]![1]));
    start = near(first[0]) > near(first[1]) ? first[0] : first[1];
  }
  const points: PathPoint[] = [[start[0], first[0][1], start[2]]];
  for (const pair of ends) {
    const last = points[points.length - 1]!;
    const far = distance(pair[0], last) >= distance(pair[1], last) ? pair[0] : pair[1];
    points.push(far);
  }
  return points;
}

/** The look of a path, read on its first part. */
export function lookOf(entity: Entity): PathLook {
  const p = entity.form?.params ?? {};
  const axis = entity.size[0] >= entity.size[2] ? 0 : 2;
  return { width: round(entity.size[axis === 0 ? 2 : 0]), scale: p.scale ?? 0, style: p.style ?? 0, tint: p.tint ?? 0, edge: p.edge ?? 0 };
}

/**
 * The room with the path of `entity` laid again through `points` (ids kept in order, extra parts
 * removed, new ones added); its parts keep the first part's look, floor and assembly.
 */
export function withPathPoints(room: Room, entity: Entity, points: readonly PathPoint[], look?: Partial<PathLook>): Room {
  const line = pathLine(room, entity);
  if (!line.length) return room;
  const first = line[0]!;
  const ids = line.map(item => item.id);
  const others = { entities: room.entities.filter(item => !ids.includes(item.id)) };
  const label = first.label.replace(/ · \d+$/, '');
  const parts = pathParts(others, points, { ...lookOf(first), ...look }, { ids, floor: floorOf(first), label })
    .map(made => (first.assembly ? { ...made, assembly: first.assembly } : made));
  if (!parts.length) return room;
  const removed = new Set(ids.filter(id => !parts.some(made => made.id === id)));
  const byId = new Map(parts.map(made => [made.id, made]));
  const entities = room.entities.filter(item => !removed.has(item.id)).map(item => byId.get(item.id) ?? item);
  for (const made of parts) if (!ids.includes(made.id)) entities.push(made);
  // What was tied to a removed part (a ramp) goes with it.
  return { ...room, entities: entities.filter(item => !item.parent || !removed.has(item.parent)) };
}

/** The points with one more, `length` towards `side` from the last one, `rise` higher (never back). */
export function extendedPath(points: readonly PathPoint[], side: RampSide, length = PATH_STEP, rise = 0): PathPoint[] | undefined {
  const last = points[points.length - 1];
  const before = points[points.length - 2];
  if (!last || points.length > MAX_PARTS) return undefined;
  const to = RAMP_SIDES[side];
  if (before) {
    const axis = before[0] !== last[0] ? 0 : 2;
    const sign = Math.sign(last[axis] - before[axis]);
    if (axis === to.axis && sign !== to.sign) return undefined;
  }
  const next: [number, number, number] = [last[0], round(Math.min(MAX_TOP, Math.max(MIN_TOP, last[1] + rise))), last[2]];
  next[to.axis] = round(next[to.axis] + to.sign * length);
  return [...points, next];
}

/** How each part holds, for the sheet: brackets against a wall, or legs. */
export const holdsOn = (entity: Entity) => (entity.form?.params.mount === 3 ? 'wall' : 'legs');
