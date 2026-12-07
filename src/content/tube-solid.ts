import type { Room } from './room';
import { pipeSchema, type Pipe } from './route-schema';

/**
 * Solid pipes (v60, docs/55 § 8.3, lot T3c): a pipe marked `solid` stops the robot, the camera
 * and the objects like a wall. Its collision is a list of boxes aligned with the room's axes,
 * computed here by the Studio from the pipe's points and stored in the route (`bodies`), so that
 * the game reads them without the routes' schema (ADR 0131, voie B): one box per straight part
 * along an axis, a few for a slanted part. Pure: no Three.js, no DOM.
 */

/** A box of a solid pipe: its centre and its size along x, y, z (m), rounded to the millimetre. */
export interface PipeBody {
  readonly position: readonly [number, number, number];
  readonly size: readonly [number, number, number];
}

/** At most this many boxes a pipe: 31 straight parts, the rest for slanted ones. */
export const MAX_PIPE_BODIES = 64;
/** Coordinates closer than this count as equal: the part is along an axis. */
const ALIGNED = 1e-4;

const mm = (value: number) => Math.round(value * 1000) / 1000;

function box(min: readonly number[], max: readonly number[]): PipeBody {
  return {
    position: [mm((min[0]! + max[0]!) / 2), mm((min[1]! + max[1]!) / 2), mm((min[2]! + max[2]!) / 2)],
    size: [mm(max[0]! - min[0]!), mm(max[1]! - min[1]!), mm(max[2]! - min[2]!)],
  };
}

/** The box around the tube between two of its centres: the segment, a radius around it. */
function around(a: readonly number[], b: readonly number[], radius: number): PipeBody {
  return box([0, 1, 2].map(axis => Math.min(a[axis]!, b[axis]!) - radius), [0, 1, 2].map(axis => Math.max(a[axis]!, b[axis]!) + radius));
}

/**
 * The collision boxes of a pipe. A part along an axis is one box, a radius around its two
 * centres: it covers the bend at each end. A slanted part is cut into pieces about a diameter
 * long, each in its box, so that the boxes stay close to the tube; the pieces are longer when
 * the pipe would exceed `MAX_PIPE_BODIES`.
 */
export function pipeBodies(pipe: Pick<Pipe, 'points' | 'radius'>): PipeBody[] {
  const { points, radius } = pipe;
  const parts = points.slice(1).map((point, index) => {
    const a = points[index]!;
    const along = [0, 1, 2].filter(axis => Math.abs(point[axis]! - a[axis]!) > ALIGNED).length;
    const length = Math.hypot(point[0] - a[0], point[1] - a[1], point[2] - a[2]);
    return { a, b: point, pieces: along <= 1 ? 1 : Math.max(2, Math.ceil(length / (2 * radius))) };
  });
  // Too many pieces: the slanted parts share what the straight parts leave.
  const straight = parts.filter(part => part.pieces === 1).length;
  const slanted = parts.reduce((sum, part) => sum + (part.pieces > 1 ? part.pieces : 0), 0);
  const scale = slanted > MAX_PIPE_BODIES - straight ? (MAX_PIPE_BODIES - straight) / slanted : 1;
  return parts.flatMap(({ a, b, pieces }) => {
    const count = pieces === 1 ? 1 : Math.max(1, Math.floor(pieces * scale));
    return Array.from({ length: count }, (_, index) => {
      const from = [0, 1, 2].map(axis => a[axis]! + (b[axis]! - a[axis]!) * index / count);
      const to = [0, 1, 2].map(axis => a[axis]! + (b[axis]! - a[axis]!) * (index + 1) / count);
      return around(from, to, radius);
    });
  });
}

const same = (left: readonly PipeBody[] | undefined, right: readonly PipeBody[]) =>
  left !== undefined && left.length === right.length && left.every((body, index) =>
    body.position.every((value, axis) => value === right[index]!.position[axis]) && body.size.every((value, axis) => value === right[index]!.size[axis]));

/** The boxes a route should carry: those of its points for a valid solid pipe, none otherwise. */
function wanted(raw: unknown): PipeBody[] | undefined {
  const parsed = pipeSchema.safeParse(raw);
  return parsed.success && parsed.data.solid ? pipeBodies(parsed.data) : undefined;
}

/**
 * The room with the boxes of its solid pipes up to date (docs/55 § 8.3): a solid pipe gets
 * `bodies` from its points, any other route loses them. Called by the Studio at every change, so
 * that a pipe moved by hand, by its handles or with its object keeps its collision. Returns the
 * same room when nothing changes.
 */
export function withSolidBodies<R extends Pick<Room, 'routes'>>(room: R): R {
  if (!room.routes?.length) return room;
  let changed = false;
  const routes = room.routes.map(raw => {
    const bodies = wanted(raw);
    if (bodies === undefined) {
      if (raw.bodies === undefined) return raw;
      changed = true;
      const rest = { ...raw };
      delete rest.bodies;
      return rest;
    }
    if (same(raw.bodies, bodies)) return raw;
    changed = true;
    return { ...raw, bodies };
  });
  return changed ? { ...room, routes } : room;
}

/** The routes whose stored boxes are not those of their points (a level edited by hand). */
export function staleBodies(room: Pick<Room, 'routes'>): string[] {
  return (room.routes ?? []).filter(raw => {
    const bodies = wanted(raw);
    return bodies === undefined ? raw.bodies !== undefined : !same(raw.bodies, bodies);
  }).map(raw => raw.id);
}
