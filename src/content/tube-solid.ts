import { holesOf, panelsOf, partLengths } from './wall-openings';
import type { Room } from './room';
import { barrierSchema, pipeSchema, type Barrier, type Pipe } from './route-schema';

/**
 * Solid pipes (v61, docs/55 § 8.3, lot T3c): a pipe marked `solid` stops the robot, the camera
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

/** Length of a piece of a slanted part of a barrier, in its own box (m). */
const BARRIER_PIECE = 0.25;

/** The boxes of a low wall with openings (question 3192): those of what is left of each part, up to the wall's ends. */
function openedBodies(wall: Pick<Barrier, 'points' | 'radius' | 'height'> & { readonly openings?: Barrier['openings'] }, piece = BARRIER_PIECE): PipeBody[] {
  const { points, radius, height, openings } = wall;
  const lengths = partLengths(points.map(point => [point[0], point[2]])), half = Math.max(0.02, radius);
  const bodies = holesOf(lengths, height, openings).flatMap((holes, part) => {
    const [a, b] = [points[part]!, points[part + 1]!], length = lengths[part]!;
    if (length < 1e-6) return [];
    const askew = Math.min(Math.abs(b[0] - a[0]), Math.abs(b[2] - a[2])) > ALIGNED, way = [(b[0] - a[0]) / length, (b[2] - a[2]) / length] as const;
    return panelsOf(length, height, holes).flatMap(({ s0, s1, y0, y1 }) => {
      const count = askew ? Math.max(1, Math.ceil((s1 - s0) / piece)) : 1;
      return Array.from({ length: count }, (_, k) => {
        // The wall runs its half-thickness past its corners, never into an opening.
        const from = s0 + (s1 - s0) * k / count - (k === 0 && s0 < 1e-6 ? half : 0), to = s0 + (s1 - s0) * (k + 1) / count + (k === count - 1 && s1 > length - 1e-6 ? half : 0);
        const foot = Math.min(a[1], b[1]), side = [Math.abs(way[1]) * half, Math.abs(way[0]) * half] as const;
        const [x0, x1] = [a[0] + way[0] * from, a[0] + way[0] * to].sort((p, q) => p - q) as [number, number], [z0, z1] = [a[2] + way[1] * from, a[2] + way[1] * to].sort((p, q) => p - q) as [number, number];
        return box([x0 - side[0], foot + y0, z0 - side[1]], [x1 + side[0], foot + y1, z1 + side[1]]);
      });
    });
  });
  // Too many for a route: longer pieces where the wall runs askew.
  return bodies.length > MAX_PIPE_BODIES && piece < 8 ? openedBodies(wall, piece * 2) : bodies.slice(0, MAX_PIPE_BODIES);
}

/**
 * The collision boxes of a solid barrier (v71, docs/60 § 6): along each part, from its points up
 * to its height, as thick as its posts (4 cm at least, so that nothing slips through). A part
 * along an axis is one box; a slanted one is cut into pieces of about 25 cm.
 */
export function barrierBodies(barrier: Pick<Barrier, 'points' | 'radius' | 'height' | 'kind'> & { readonly openings?: Barrier['openings'] }): PipeBody[] {
  const { points } = barrier;
  if (barrier.kind === 'low-wall' && barrier.openings?.length) return openedBodies(barrier);
  // A handrail on a wall (points off the floor) stands off it on brackets: its box goes from the
  // floor up to the rail, as deep as the bracket and the rail, so the robot cannot hug the wall.
  const onWall = (barrier.kind === 'handrail' || barrier.kind === 'bumper') && points.every(point => point[1] > 0.05);
  // An anti-shock rail (lot TR-8) is a band centred on its points, 4 radii off its wall.
  const bumper = barrier.kind === 'bumper';
  const half = onWall ? (bumper ? barrier.radius * 4 : 0.05 + barrier.radius * 2) : Math.max(0.02, barrier.radius * (barrier.kind === 'cord' ? 1.5 : 1));
  const height = onWall ? (bumper ? barrier.height / 2 : barrier.radius) : barrier.height;
  const parts = points.slice(1).map((b, index) => {
    const a = points[index]!;
    const along = [0, 2].filter(axis => Math.abs(b[axis]! - a[axis]!) > ALIGNED).length;
    const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
    return { a, b, pieces: along <= 1 ? 1 : Math.max(2, Math.ceil(span / BARRIER_PIECE)) };
  });
  const total = parts.reduce((sum, part) => sum + part.pieces, 0);
  const scale = total > MAX_PIPE_BODIES ? MAX_PIPE_BODIES / total : 1;
  return parts.flatMap(({ a, b, pieces }) => {
    const count = pieces === 1 ? 1 : Math.max(1, Math.floor(pieces * scale));
    return Array.from({ length: count }, (_, index) => {
      const from = [0, 1, 2].map(axis => a[axis]! + (b[axis]! - a[axis]!) * index / count);
      const to = [0, 1, 2].map(axis => a[axis]! + (b[axis]! - a[axis]!) * (index + 1) / count);
      const low = onWall ? 0 : Math.min(from[1]!, to[1]!);
      const high = Math.max(from[1]!, to[1]!) + height;
      return box([Math.min(from[0]!, to[0]!) - half, low, Math.min(from[2]!, to[2]!) - half], [Math.max(from[0]!, to[0]!) + half, high, Math.max(from[2]!, to[2]!) + half]);
    });
  });
}

const same = (left: readonly PipeBody[] | undefined, right: readonly PipeBody[]) =>
  left !== undefined && left.length === right.length && left.every((body, index) =>
    body.position.every((value, axis) => value === right[index]!.position[axis]) && body.size.every((value, axis) => value === right[index]!.size[axis]));

/** The boxes a route should carry: those of its points for a valid solid pipe, none otherwise. */
function wanted(raw: unknown): PipeBody[] | undefined {
  if ((raw as { profile?: unknown } | null)?.profile === 'barrier') {
    const barrier = barrierSchema.safeParse(raw);
    return barrier.success && barrier.data.solid && barrier.data.kind !== 'paint' ? barrierBodies(barrier.data) : undefined;
  }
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
