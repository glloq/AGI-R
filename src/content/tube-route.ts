import type { Entity } from './room';
import type { Tube, TubePoint } from './route-schema';

/**
 * Placing cables and pipes in the 3D view (docs/55 § 5, lot T1), for the Studio: the game reads
 * the stored points only. Pure (tested in Node): where a click lands on a surface and which face
 * it is, the point a tube goes through there, the right-angled path of a pipe, the tube under the
 * pointer, and the edits of a tube's points.
 */

type V3 = [number, number, number];
type Vec3 = readonly [number, number, number];

/** Outward normals of the faces of a point (1 to 6: +x, −x, +y, −y, +z, −z). */
export const FACE_NORMALS: readonly Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
/** Axis of a face's normal (0 x, 1 y, 2 z). */
export const faceAxis = (face: number) => Math.floor((face - 1) / 2);
/** Closest two points of a tube may be (m), as the schema checks. */
export const TUBE_GAP = 0.02;
/** Most points of a tube, as the schema checks. */
export const TUBE_POINTS = 32;

const centre = (point: TubePoint): V3 => [point[0], point[1], point[2]];
const faceOf = (point: TubePoint) => (point.length === 4 ? point[3] : undefined);
const round = (value: number) => Math.round(value * 1e4) / 1e4;
const point = (at: Vec3, face?: number): TubePoint => (face ? [round(at[0]), round(at[1]), round(at[2]), face] : [round(at[0]), round(at[1]), round(at[2])]);

/** Distance along a ray to a box (axis-aligned, or turned about Y by `angle` degrees), or undefined. */
function rayBox(origin: Vec3, direction: Vec3, entity: Pick<Entity, 'position' | 'size' | 'angle'>): { t: number; normal: V3 } | undefined {
  const radians = -(entity.angle ?? 0) * Math.PI / 180;
  const turn = ([x, y, z]: Vec3, sign = 1): V3 => [x * Math.cos(sign * radians) + z * Math.sin(sign * radians), y, -x * Math.sin(sign * radians) + z * Math.cos(sign * radians)];
  const [cx, cy, cz] = entity.position;
  const local = turn([origin[0] - cx, origin[1] - cy, origin[2] - cz]);
  const d = turn(direction);
  let near = 0;
  let far = Infinity;
  let normal: V3 = [0, 0, 0];
  for (let axis = 0; axis < 3; axis++) {
    const half = entity.size[axis]! / 2;
    if (Math.abs(d[axis]!) < 1e-12) {
      if (local[axis]! < -half || local[axis]! > half) return undefined;
      continue;
    }
    let t1 = (-half - local[axis]!) / d[axis]!;
    let t2 = (half - local[axis]!) / d[axis]!;
    const entering = t1 < t2 ? -1 : 1;
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > near) {
      near = t1;
      normal = [0, 0, 0];
      normal[axis] = entering;
    }
    far = Math.min(far, t2);
    if (near > far) return undefined;
  }
  // The camera inside the box (a room volume, a thick wall): not a surface it can click.
  if (near <= 0) return undefined;
  return { t: near, normal: turn(normal, -1) };
}

/** The face (1 to 6) of an outward normal, when it is along an axis. */
function faceFor(normal: Vec3): number | undefined {
  const index = FACE_NORMALS.findIndex(item => item[0] * normal[0] + item[1] * normal[1] + item[2] * normal[2] > 0.999);
  return index < 0 ? undefined : index + 1;
}

/** A point clicked on a surface: where, on which entity, its face (undefined on a slanted face). */
export interface SurfaceHit {
  readonly at: V3;
  readonly normal: V3;
  readonly face: number | undefined;
  readonly entity: Entity;
  readonly distance: number;
}

/**
 * A ray on an entity: on each of its colliders when it has some (greg 2026-12-20: a duct round a
 * room is one entity whose box covers the room, its colliders only its walls), else on its box.
 */
function entityHit(origin: Vec3, direction: Vec3, entity: Entity): { t: number; normal: V3 } | undefined {
  if (!entity.colliders?.length) return rayBox(origin, direction, entity);
  let best: { t: number; normal: V3 } | undefined;
  for (const collider of entity.colliders) {
    const size = [0, 1, 2].map(axis => entity.size[axis]! * (collider.max[axis]! - collider.min[axis]!)) as [number, number, number];
    // Its centre in the entity's frame, turned with it.
    const offset = [0, 1, 2].map(axis => entity.size[axis]! * ((collider.min[axis]! + collider.max[axis]!) / 2 - 0.5));
    const radians = (entity.angle ?? 0) * Math.PI / 180;
    const [ox, oy, oz] = [offset[0]! * Math.cos(radians) + offset[2]! * Math.sin(radians), offset[1]!, -offset[0]! * Math.sin(radians) + offset[2]! * Math.cos(radians)];
    const hit = rayBox(origin, direction, { position: [entity.position[0] + ox, entity.position[1] + oy, entity.position[2] + oz], size, angle: entity.angle });
    if (hit && (!best || hit.t < best.t)) best = hit;
  }
  return best;
}

/** The nearest surface a ray meets among `entities` (their boxes, or their colliders), with its outward normal. */
export function surfaceHit(entities: readonly Entity[], origin: Vec3, direction: Vec3): SurfaceHit | undefined {
  let best: SurfaceHit | undefined;
  for (const entity of entities) {
    const hit = entityHit(origin, direction, entity);
    if (!hit || (best && hit.t >= best.distance)) continue;
    const at: V3 = [origin[0] + direction[0] * hit.t, origin[1] + direction[1] * hit.t, origin[2] + direction[2] * hit.t];
    best = { at, normal: hit.normal, face: faceFor(hit.normal), entity, distance: hit.t };
  }
  return best;
}

const snap = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value);

/**
 * The point a tube of `radius` goes through at a surface hit: its centre a radius off the surface
 * (the tube lies on it, never in it), on the grid along the surface, with the surface's face.
 */
export function tubePointAt(hit: Pick<SurfaceHit, 'at' | 'normal' | 'face'>, radius: number, grid: number): TubePoint {
  const at: V3 = [hit.at[0] + hit.normal[0] * radius, hit.at[1] + hit.normal[1] * radius, hit.at[2] + hit.normal[2] * radius];
  if (hit.face) {
    const axis = faceAxis(hit.face);
    for (let k = 0; k < 3; k++) if (k !== axis) at[k] = snap(at[k]!, grid);
  }
  return point(at, hit.face);
}

/**
 * The path of a pipe from `from` to `to` in parts parallel to the axes (docs/55 § 5.2): first
 * along the axes both surfaces share, then towards the surface of `to`, then across it. A corner
 * keeps the face of `from` while it is on its surface, else takes the face of `to` if it is on
 * that one. Returns the points after `from` (corners, then `to`).
 */
export function squareLeg(from: TubePoint, to: TubePoint): TubePoint[] {
  const start = centre(from);
  const end = centre(to);
  const fromFace = faceOf(from);
  const toFace = faceOf(to);
  const fromAxis = fromFace ? faceAxis(fromFace) : -1;
  const toAxis = toFace ? faceAxis(toFace) : -1;
  const priority = (axis: number) => (axis === fromAxis ? 2 : axis === toAxis ? 1 : 0);
  const order = [0, 1, 2].sort((a, b) => priority(a) - priority(b) || Math.abs(end[b]! - start[b]!) - Math.abs(end[a]! - start[a]!));
  const points: TubePoint[] = [];
  const at: V3 = [...start];
  for (const axis of order) {
    if (Math.abs(end[axis]! - at[axis]!) < 1e-3) continue;
    at[axis] = end[axis]!;
    const onFrom = fromFace !== undefined && Math.abs(at[fromAxis]! - start[fromAxis]!) < 1e-6;
    const onTo = toFace !== undefined && Math.abs(at[toAxis]! - end[toAxis]!) < 1e-6;
    points.push(point(at, onFrom ? fromFace : onTo ? toFace : undefined));
  }
  if (!points.length) return [];
  // The last one is `to` itself, with its own face.
  points[points.length - 1] = to;
  return points;
}

/**
 * A rigid tube (pipe, conduit, busbar) at right angles again after some of its points moved (a
 * point dragged, an object it is laid on moved or turned): every part along more than one axis
 * gets the corners of `squareLeg`; a corner within 2 cm of the point before or after it is dropped (the part
 * stays very slightly askew rather than refused), and so is a point in the middle of a straight
 * run, in the air or on the same face as both its neighbours (it would only pile up as points are moved again). The ends stay.
 * Returns `points` itself when already square, or when the corners would pass 32 points.
 */
export function squareTube(points: readonly TubePoint[]): readonly TubePoint[] {
  const oblique = (a: TubePoint, b: TubePoint) => [0, 1, 2].filter(axis => Math.abs(b[axis]! - a[axis]!) >= 1e-3).length > 1;
  if (!points.some((item, index) => index > 0 && oblique(points[index - 1]!, item))) return points;
  const squared: TubePoint[] = [points[0]!];
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1]!;
    const to = points[index]!;
    const leg = oblique(from, to) ? squareLeg(from, to) : [to];
    const near = (a: TubePoint, b: TubePoint) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < TUBE_GAP;
    for (const item of leg) {
      // A corner too close to the point before it, or to `to`: dropped (never `to` itself).
      if (item !== to && (near(item, squared.at(-1)!) || near(item, to))) continue;
      squared.push(item);
    }
  }
  const straight = (before: TubePoint, middle: TubePoint, after: TubePoint) => {
    const u = [middle[0] - before[0], middle[1] - before[1], middle[2] - before[2]];
    const v = [after[0] - middle[0], after[1] - middle[1], after[2] - middle[2]];
    const cross = Math.hypot(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!);
    const dot = u[0]! * v[0]! + u[1]! * v[1]! + u[2]! * v[2]!;
    return cross <= 1e-6 * Math.hypot(...u) * Math.hypot(...v) && dot > 0 && (faceOf(middle) === undefined || (faceOf(before) === faceOf(middle) && faceOf(middle) === faceOf(after)));
  };
  const kept: TubePoint[] = [];
  for (const item of squared) {
    while (kept.length >= 2 && straight(kept.at(-2)!, kept.at(-1)!, item)) kept.pop();
    kept.push(item);
  }
  // Past the most points a tube may have: left as it was (askew), never cut.
  return kept.length > TUBE_POINTS ? points : kept;
}

/** Whether two consecutive points are closer than 2 cm (the schema refuses them). */
export const tubeTooClose = (points: readonly TubePoint[]) => points.some((item, index) => {
  const previous = points[index - 1];
  return previous !== undefined && Math.hypot(item[0] - previous[0], item[1] - previous[1], item[2] - previous[2]) < TUBE_GAP;
});

/** Distance from a ray to a segment: along the ray, square to it, and where on the segment (0..1). */
function raySegment(origin: Vec3, direction: Vec3, a: Vec3, b: Vec3) {
  const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const w: V3 = [a[0] - origin[0], a[1] - origin[1], a[2] - origin[2]];
  const dot = (p: Vec3, q: Vec3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const uu = dot(u, u);
  const ud = dot(u, direction);
  const dd = dot(direction, direction);
  const uw = dot(u, w);
  const dw = dot(direction, w);
  const denominator = uu * dd - ud * ud;
  let s = denominator > 1e-12 ? (ud * dw - dd * uw) / denominator : 0;
  s = Math.max(0, Math.min(1, s));
  const on: V3 = [a[0] + u[0] * s, a[1] + u[1] * s, a[2] + u[2] * s];
  const t = Math.max(0, dot([on[0] - origin[0], on[1] - origin[1], on[2] - origin[2]], direction) / dd);
  const near: V3 = [origin[0] + direction[0] * t, origin[1] + direction[1] * t, origin[2] + direction[2] * t];
  return { gap: Math.hypot(near[0] - on[0], near[1] - on[1], near[2] - on[2]), t, s, on };
}

/**
 * The tube under a picking ray: the nearest one along the ray whose centre line passes within its
 * radius (at least `tolerance`) of it, with its part (segment index) and the point there.
 */
export function tubeAt(tubes: readonly Tube[], origin: Vec3, direction: Vec3, tolerance = 0.03): { tube: Tube; segment: number; at: V3; distance: number } | undefined {
  let best: { tube: Tube; segment: number; at: V3; distance: number } | undefined;
  for (const tube of tubes) {
    for (let index = 0; index < tube.points.length - 1; index++) {
      const hit = raySegment(origin, direction, centre(tube.points[index]!), centre(tube.points[index + 1]!));
      if (hit.gap > Math.max(tube.radius * 1.5, tolerance) || hit.t <= 0) continue;
      if (!best || hit.t < best.distance) best = { tube, segment: index, at: hit.on, distance: hit.t };
    }
  }
  return best;
}

/** Inserts a point in a tube's part `segment`, where it was clicked: on its surface if the part lies on one. */
export function insertTubePoint(points: readonly TubePoint[], segment: number, at: Vec3): TubePoint[] {
  const a = points[segment]!;
  const b = points[segment + 1]!;
  const face = faceOf(a) !== undefined && faceOf(a) === faceOf(b) ? faceOf(a) : undefined;
  return [...points.slice(0, segment + 1), point(at, face), ...points.slice(segment + 1)];
}

/** A tube without its point `index`; undefined when it would keep fewer than two. */
export function removeTubePoint(points: readonly TubePoint[], index: number): TubePoint[] | undefined {
  if (points.length <= 2) return undefined;
  return points.filter((_, i) => i !== index);
}

/** A free id for a new tube: « cable-1 », « tuyau-2 »… */
export function newTubeId(routes: readonly { readonly id: string }[], profile: Tube['profile']) {
  const base = profile === 'cable' ? 'cable' : profile === 'pipe' ? 'tuyau' : profile === 'barrier' ? 'bordure' : 'balisage';
  const taken = new Set(routes.map(route => route.id));
  let n = 1;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** Length of a tube's centre line (m). */
export const tubeLength = (points: readonly TubePoint[]) => points.reduce((sum, item, index) => {
  const previous = points[index - 1];
  return previous ? sum + Math.hypot(item[0] - previous[0], item[1] - previous[1], item[2] - previous[2]) : sum;
}, 0);
