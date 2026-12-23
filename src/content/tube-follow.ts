import { followPlug } from './fittings';
import type { Entity, Room } from './room';
import { isTube, routesOf, type Tube, type TubePoint } from './route-schema';
import { FACE_NORMALS, squareTube } from './tube-route';

/**
 * Tubes follow the objects they are laid on (docs/55 § 8.1, lot T3): after a change of the room's
 * objects in the Studio, each point attached to a moved, turned or resized object keeps its place
 * on that object, in the same change (as the floor lines that avoid furniture, docs/54 § 6.4).
 * A point on a resized object keeps its share of the face it is on and its distance off it. An
 * object removed lets its points go: they stay where they are, no longer attached. A rigid tube
 * gets its right angles back (`squareTube`). Pure.
 */

type V3 = [number, number, number];
type Frame = Pick<Entity, 'position' | 'size' | 'angle'>;
type Plugged = Parameters<typeof followPlug>[2];

/** World → the object's own axes (its centre at 0, turned back by its angle about Y). */
function toLocal(frame: Frame, [x, y, z]: readonly number[] , offset = true): V3 {
  const r = (frame.angle ?? 0) * Math.PI / 180;
  const [dx, dy, dz] = offset ? [x! - frame.position[0], y! - frame.position[1], z! - frame.position[2]] : [x!, y!, z!];
  return [dx * Math.cos(r) - dz * Math.sin(r), dy, dx * Math.sin(r) + dz * Math.cos(r)];
}

/** The object's own axes → world. */
function toWorld(frame: Frame, [x, y, z]: V3, offset = true): V3 {
  const r = (frame.angle ?? 0) * Math.PI / 180;
  const turned: V3 = [x * Math.cos(r) + z * Math.sin(r), y, -x * Math.sin(r) + z * Math.cos(r)];
  return offset ? [turned[0] + frame.position[0], turned[1] + frame.position[1], turned[2] + frame.position[2]] : turned;
}

const round = (value: number) => Math.round(value * 1e4) / 1e4;
const sameFrame = (a: Frame, b: Frame) => a.position.every((value, k) => value === b.position[k]) && a.size.every((value, k) => value === b.size[k]) && (a.angle ?? 0) === (b.angle ?? 0);

/** Where a point on `before` goes when the object becomes `after`. */
export function followPoint(point: TubePoint, before: Frame, after: Frame): TubePoint {
  const local = toLocal(before, point);
  const face = point.length === 4 ? point[3] : undefined;
  // The face in the object's axes: its axis keeps the distance off the surface, the others scale.
  const normal = face ? toLocal(before, FACE_NORMALS[face - 1]!, false) : undefined;
  const axis = normal ? normal.findIndex(value => Math.abs(value) > 0.999) : -1;
  for (let k = 0; k < 3; k++) {
    const old = before.size[k]! / 2;
    const now = after.size[k]! / 2;
    if (k === axis) local[k] = local[k]! + Math.sign(local[k]!) * (now - old);
    else if (old > 1e-9) local[k] = local[k]! * (now / old);
  }
  const at = toWorld(after, local);
  let next: number | undefined;
  if (normal) {
    const world = toWorld(after, normal, false);
    const index = FACE_NORMALS.findIndex(item => item[0] * world[0] + item[1] * world[1] + item[2] * world[2] > 0.999);
    next = index < 0 ? undefined : index + 1;
  }
  return next ? [round(at[0]), round(at[1]), round(at[2]), next] : [round(at[0]), round(at[1]), round(at[2])];
}

/** A tube after its objects changed (itself when none of them did). */
function followTube(tube: Tube, before: ReadonlyMap<string, Frame>, after: ReadonlyMap<string, Frame>): Tube {
  if (!tube.attach?.length) return tube;
  let points = tube.points;
  const kept = tube.attach.filter(item => after.has(item.to));
  for (const { point, to } of kept) {
    const old = before.get(to);
    const now = after.get(to)!;
    // An end in a point of a machine goes where that point goes, turned with it (docs/172).
    const plug = old && points[point] ? followPlug({ points, radius: tube.radius }, point, old as Plugged, now as Plugged) : undefined;
    if (plug) { if (plug.some((item, k) => item.some((value, axis) => value !== points[k]![axis]))) points = plug; continue; }
    if (!old || sameFrame(old, now) || !points[point]) continue;
    if (points === tube.points) points = [...tube.points];
    points[point] = followPoint(points[point]!, old, now);
  }
  if (points === tube.points && kept.length === tube.attach.length) return tube;
  const rest: Tube = { ...tube, points };
  delete rest.attach;
  return (kept.length ? { ...rest, attach: kept } : rest) as Tube;
}

/** The room `next` with its attached tubes moved with their objects; `next` itself when none moved. */
export function followTubes(previous: Pick<Room, 'entities'>, next: Room): Room {
  if (!next.routes?.length || previous.entities === next.entities) return next;
  const tubes = new Map(routesOf(next.routes).filter(isTube).filter(tube => tube.attach?.length).map(tube => [tube.id, tube]));
  if (!tubes.size) return next;
  const before = new Map(previous.entities.map(entity => [entity.id, entity as Frame]));
  const after = new Map(next.entities.map(entity => [entity.id, entity as Frame]));
  let touched = false;
  const routes = next.routes.map(raw => {
    const tube = tubes.get(raw.id);
    if (!tube) return raw;
    const moved = followTube(tube, before, after);
    if (moved === tube) return raw;
    touched = true;
    // A pipe, a conduit or a busbar stays at right angles: corners where a part went askew, and
    // the attachments found again (points were added or dropped).
    const squared = rigidTube(moved) ? squareTube(moved.points) : moved.points;
    return squared === moved.points ? moved : withAttach({ ...moved, points: [...squared] }, next.entities);
  });
  return touched ? { ...next, routes } : next;
}

/** Pipes, conduits and busbar trunks go at right angles; a bare cable goes through its points. */
export const rigidTube = (tube: Pick<Tube, 'profile'> & { readonly look?: string | undefined }) => tube.profile === 'pipe' || (tube.look !== undefined && tube.look !== 'bare');

/** How far a point's centre may be off the radius distance from a face and still be on it (m). */
const ON_FACE = 0.005;

/**
 * The attachments of a tube's points (docs/55 § 8.1): each point laid on a face of an object that
 * can move (not a wall, floor, ceiling or other structure of the plan) is attached to it. Found
 * from where the points are, so the Studio keeps them right whatever edit made them.
 */
export function attachFor(points: readonly TubePoint[], radius: number, entities: readonly Entity[]): NonNullable<Tube['attach']> {
  const movable = entities.filter(entity => !entity.structure);
  const attach: NonNullable<Tube['attach']> = [];
  points.forEach((point, index) => {
    if (point.length !== 4) return;
    const found = movable.find(entity => {
      const local = toLocal(entity, point);
      const normal = toLocal(entity, FACE_NORMALS[point[3] - 1]!, false);
      const axis = normal.findIndex(value => Math.abs(value) > 0.999);
      if (axis < 0) return false;
      const half = entity.size.map(value => value / 2);
      // A radius off the face, on its side, and within the face (a tube may overhang its edge by its radius).
      if (Math.abs(local[axis]! - Math.sign(normal[axis]!) * (half[axis]! + radius)) > ON_FACE) return false;
      return [0, 1, 2].every(k => k === axis || Math.abs(local[k]!) <= half[k]! + radius);
    });
    if (found) attach.push({ point: index, to: found.id });
  });
  return attach;
}

/** A tube with the attachments its points have among `entities` (none: no `attach` field). */
export function withAttach<T extends Tube>(tube: T, entities: readonly Entity[]): T {
  const attach = attachFor(tube.points, tube.radius, entities);
  const rest: T = { ...tube };
  delete rest.attach;
  return (attach.length ? { ...rest, attach } : rest) as T;
}
