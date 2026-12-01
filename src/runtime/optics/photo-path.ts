import { intersectBox } from '../../core/segment';
import type { Entity } from '../../content/room';
import { mirrorHit, type OpticalElement } from './elements';
import { add, cross, dot, normalize, reflect, reflectPoint, scale, sub, type ReadVec3, type Vec3 } from './vec';

type Mirror = Extract<OpticalElement, { kind: 'mirror' }>;

/** A point of the slide: `u` across (−½ left … ½ right), `v` up (−½ bottom … ½ top). */
export type SlidePoint = readonly [u: number, v: number];

/**
 * A pinhole projector (the robot projector, or its image in a mirror): a slide point (u, v)
 * leaves along `forward + u / throwRatio · right + v / (aspect · throwRatio) · up`. `right` is
 * where +u really goes: for a mirror image it is `−forward × up` (handed the other way), and
 * its slide is drawn mirrored (`mirrored`).
 */
export interface ProjectorFrame {
  readonly origin: Vec3;
  readonly forward: Vec3;
  readonly up: Vec3;
  readonly right: Vec3;
  readonly throwRatio: number;
  readonly aspect: number;
}

/** The projector, or its image after one or more mirrors (lot O2, docs/27 § 4.2). */
export interface VirtualProjector extends ProjectorFrame {
  /** Mirrors crossed, in order (entities). */
  readonly via: readonly string[];
  /** Odd number of reflections: the picture is seen mirrored. */
  readonly mirrored: boolean;
  /** Part of the slide whose light takes this path (the mirror outlines), in slide coordinates. */
  readonly clip?: readonly SlidePoint[];
  /** Light exists only in front of this plane (the last mirror): `dot(normal, p) + offset >= 0`. */
  readonly plane?: { readonly normal: Vec3; readonly offset: number };
  /** Share of the light left (mirror reflectance). */
  readonly intensity: number;
}

/** Bounds of the photo path, the same in every graphics profile (docs/27 § 3, point 1). */
export const PHOTO_LIMITS = {
  /** Mirror images of the projector rendered and used by the logic: 3 projections at most. */
  reflections: 2,
  /** Reach of the projected light (metres), like the photo surface search. */
  range: 6,
  /** Share of the light a plane mirror sends back. */
  reflectance: 0.9,
} as const;

/** The robot projector frame from the head sight (`up` includes the head lean). */
export function projectorFrame(origin: ReadVec3, direction: ReadVec3, up: ReadVec3, throwRatio: number, aspect: number): ProjectorFrame {
  const forward = normalize(direction);
  const right = normalize(cross(forward, up));
  return { origin: [...origin] as Vec3, forward, up: cross(right, forward), right, throwRatio, aspect };
}

/** Where a world point falls on the slide of `frame` (undefined behind it). */
export function slidePoint(frame: ProjectorFrame, point: ReadVec3): SlidePoint | undefined {
  const d = sub(point, frame.origin);
  const depth = dot(d, frame.forward);
  if (depth <= 1e-3) return undefined;
  return [dot(d, frame.right) / depth * frame.throwRatio, dot(d, frame.up) / depth * frame.throwRatio * frame.aspect];
}

/** Direction of the light leaving slide point (u, v). */
export function slideRay(frame: ProjectorFrame, [u, v]: SlidePoint): Vec3 {
  return normalize(add(add(frame.forward, frame.right, u / frame.throwRatio), frame.up, v / (frame.aspect * frame.throwRatio)));
}

const SLIDE: readonly SlidePoint[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

/** Signed area (counter-clockwise positive). */
function area(polygon: readonly SlidePoint[]) {
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const [x0, y0] = polygon[i]!;
    const [x1, y1] = polygon[(i + 1) % polygon.length]!;
    sum += x0 * y1 - x1 * y0;
  }
  return sum / 2;
}

/** Sutherland–Hodgman: `subject` clipped by the convex polygon `clip` (both any orientation). */
export function clipPolygon(subject: readonly SlidePoint[], clip: readonly SlidePoint[]): SlidePoint[] {
  const ccw = area(clip) >= 0 ? clip : [...clip].reverse();
  let output: SlidePoint[] = [...subject];
  for (let i = 0; i < ccw.length && output.length; i++) {
    const [ax, ay] = ccw[i]!;
    const [bx, by] = ccw[(i + 1) % ccw.length]!;
    const inside = ([x, y]: SlidePoint) => (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= -1e-12;
    const input = output;
    output = [];
    for (let j = 0; j < input.length; j++) {
      const current = input[j]!;
      const previous = input[(j + input.length - 1) % input.length]!;
      const crossing = (): SlidePoint => {
        const [px, py] = previous;
        const [cx, cy] = current;
        const denominator = (bx - ax) * (cy - py) - (by - ay) * (cx - px);
        const t = denominator === 0 ? 0 : ((bx - ax) * (ay - py) - (by - ay) * (ax - px)) / denominator;
        return [px + (cx - px) * t, py + (cy - py) * t];
      };
      if (inside(current)) {
        if (!inside(previous)) output.push(crossing());
        output.push(current);
      } else if (inside(previous)) output.push(crossing());
    }
  }
  return Math.abs(area(output)) > 1e-9 ? output : [];
}

/** Whether a slide point lies inside a convex polygon. */
export function insidePolygon(point: SlidePoint, polygon: readonly SlidePoint[]) {
  const sign = Math.sign(area(polygon));
  for (let i = 0; i < polygon.length; i++) {
    const [ax, ay] = polygon[i]!;
    const [bx, by] = polygon[(i + 1) % polygon.length]!;
    if (sign * ((bx - ax) * (point[1] - ay) - (by - ay) * (point[0] - ax)) < -1e-12) return false;
  }
  return true;
}

/** Corners of the mirror rectangle (box width × height in its plane). */
export function mirrorCorners(mirror: Mirror): Vec3[] {
  const { horizontal, vertical } = mirror.frame;
  const [w, h] = mirror.size;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => add(add(mirror.centre, horizontal, x! * w / 2), vertical, y! * h / 2));
}

/** The image of a projector in a mirror: reflected frame, swapped handedness. */
export function reflectFrame(frame: ProjectorFrame, mirror: Mirror): ProjectorFrame {
  const n = mirror.frame.normal;
  const forward = reflect(frame.forward, n);
  const up = reflect(frame.up, n);
  return { ...frame, origin: reflectPoint(frame.origin, mirror.centre, n), forward, up, right: reflect(frame.right, n) };
}

/**
 * What a projection meets: the mirrors (analytic planes) and the solid bodies of the room.
 * `clear(from, to, ignore)` tells whether nothing solid stands between two points.
 */
export interface PhotoScene {
  readonly mirrors: readonly Mirror[];
  readonly bodies: readonly Pick<Entity, 'id' | 'solid' | 'size'>[];
  readonly position: (entity: Pick<Entity, 'id' | 'solid' | 'size'>) => ReadVec3;
  readonly clear: (from: ReadVec3, to: ReadVec3, ignore: readonly string[]) => boolean;
}

/** Where a ray from a (virtual) projector ends: the surface it lights, after mirrors. */
export interface PhotoHit {
  readonly entity: string;
  readonly point: Vec3;
  /** Distance travelled from the projector (through the mirrors). */
  readonly distance: number;
}

/**
 * Follows one ray of the projection through the plane mirrors (the centre of the picture, or any
 * slide point): reflections up to the photo limit, then the first solid surface. Pure.
 */
export function followRay(scene: PhotoScene, origin: ReadVec3, direction: ReadVec3, ignore: readonly string[] = []) {
  let start = [...origin] as Vec3;
  let toward = normalize(direction);
  let remaining: number = PHOTO_LIMITS.range;
  let travelled = 0;
  const via: string[] = [];
  let previous: string | undefined;
  for (let step = 0; step <= PHOTO_LIMITS.reflections; step++) {
    let best: { distance: number; mirror?: Mirror; entity?: string } | undefined;
    if (step < PHOTO_LIMITS.reflections) {
      for (const mirror of scene.mirrors) {
        if (mirror.entity.id === previous) continue;
        const hit = mirrorHit(start, toward, mirror);
        if (hit && hit.distance <= remaining && (!best || hit.distance < best.distance)) best = { distance: hit.distance, mirror };
      }
    }
    const end = add(start, toward, remaining);
    for (const body of scene.bodies) {
      if (!body.solid || body.id === previous || ignore.includes(body.id)) continue;
      const fraction = intersectBox(start, end, scene.position(body), body.size);
      if (fraction !== null && fraction > 1e-6 && fraction * remaining < (best?.distance ?? Infinity)) best = { distance: fraction * remaining, entity: body.id };
    }
    if (!best) return { via, travelled: travelled + remaining, direction: toward };
    const point = add(start, toward, best.distance);
    travelled += best.distance;
    if (!best.mirror) return { via, hit: { entity: best.entity!, point, distance: travelled } as PhotoHit, travelled, direction: toward };
    via.push(best.mirror.entity.id);
    toward = reflect(toward, best.mirror.frame.normal);
    start = point;
    remaining -= best.distance;
    previous = best.mirror.entity.id;
  }
  return { via, travelled, direction: toward };
}

/**
 * The projections of a photo: the projector itself, then its images in the plane mirrors its
 * picture falls on (each limited to the mirror outline and lighting only in front of it), up to
 * PHOTO_LIMITS.reflections. A mirror counts when its centre is seen from the (virtual) projector
 * through the previous mirror and part of it lies in the picture. Pure and deterministic: the
 * view draws exactly these, the sensors read exactly these.
 */
export function photoProjections(scene: PhotoScene, frame: ProjectorFrame): VirtualProjector[] {
  const projectors: VirtualProjector[] = [{ ...frame, via: [], mirrored: false, intensity: 1 }];
  type Candidate = { source: VirtualProjector; mirror: Mirror; outline: SlidePoint[]; score: number; distance: number };
  const frontier: Candidate[] = [];
  const expand = (source: VirtualProjector) => {
    const window = source.clip ?? SLIDE;
    const last = source.via[source.via.length - 1];
    for (const mirror of scene.mirrors) {
      if (mirror.entity.id === last) continue;
      // In front of the previous mirror only (its plane cuts the virtual projector's light).
      if (source.plane && dot(source.plane.normal, mirror.centre) + source.plane.offset < 0) continue;
      const corners = mirrorCorners(mirror).map(corner => slidePoint(source, corner));
      if (corners.some(corner => !corner)) continue;
      const outline = clipPolygon(corners as SlidePoint[], window);
      if (!outline.length) continue;
      // The mirror centre must be in sight: from the projector, or from the previous mirror.
      const seen = source.plane
        ? scene.clear(crossing(source, mirror.centre), mirror.centre, [mirror.entity.id, ...source.via])
        : scene.clear(source.origin, mirror.centre, [mirror.entity.id]);
      if (!seen) continue;
      // Mirrors near the centre of the picture first, whatever the depth: the chain the player
      // aimed at wins over a mirror caught at the edge of the light.
      const centroid = outline.reduce((sum, [u, v]) => [sum[0] + u / outline.length, sum[1] + v / outline.length], [0, 0]);
      frontier.push({ source, mirror, outline, score: Math.hypot(centroid[0], centroid[1]), distance: dot(sub(mirror.centre, source.origin), source.forward) });
    }
  };
  expand(projectors[0]!);
  while (frontier.length && projectors.length <= PHOTO_LIMITS.reflections) {
    frontier.sort((a, b) => a.score - b.score || a.distance - b.distance || (a.mirror.entity.id < b.mirror.entity.id ? -1 : 1));
    const { source, mirror, outline } = frontier.shift()!;
    const image = reflectFrame(source, mirror);
    const n = mirror.frame.normal;
    // The plane faces the side the light comes from.
    const side = Math.sign(dot(n, sub(source.origin, mirror.centre))) || 1;
    const normal = scale(n, side);
    const projector: VirtualProjector = {
      ...image, via: [...source.via, mirror.entity.id], mirrored: !source.mirrored, clip: outline,
      plane: { normal, offset: -dot(normal, mirror.centre) }, intensity: source.intensity * PHOTO_LIMITS.reflectance,
    };
    projectors.push(projector);
    expand(projector);
  }
  return projectors;
}

/**
 * Where the line from the virtual projector to `point` crosses its mirror plane (the light really
 * leaves the mirror there): the start of an occlusion test.
 */
function crossing(projector: VirtualProjector, point: ReadVec3): Vec3 {
  const plane = projector.plane!;
  const d = sub(point, projector.origin);
  const denominator = dot(plane.normal, d);
  const t = denominator === 0 ? 0 : -(dot(plane.normal, projector.origin) + plane.offset) / denominator;
  return add(projector.origin, d, Math.max(0, Math.min(1, t)) + 1e-4);
}

/**
 * Whether a world point receives the light of a projection: inside its picture (and its mirror
 * outline), in front of its mirror, within reach and with nothing solid in between. Geometry only.
 */
export function lights(scene: PhotoScene, projector: VirtualProjector, point: ReadVec3, ignore: readonly string[] = []) {
  const slide = slidePoint(projector, point);
  if (!slide || Math.abs(slide[0]) > 0.5 || Math.abs(slide[1]) > 0.5) return undefined;
  if (projector.clip && !insidePolygon(slide, projector.clip)) return undefined;
  if (projector.plane && dot(projector.plane.normal, point) + projector.plane.offset < 0) return undefined;
  const distance = Math.hypot(...sub(point, projector.origin));
  if (distance > PHOTO_LIMITS.range + 1e-9) return undefined;
  const from = projector.plane ? crossing(projector, point) : projector.origin;
  if (!scene.clear(from, point, [...ignore, ...projector.via])) return undefined;
  return { slide, distance };
}
