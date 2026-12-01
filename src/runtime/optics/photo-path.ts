import { intersectBox } from '../../core/segment';
import type { Entity } from '../../content/room';
import { mirrorHit, type OpticalElement } from './elements';
import { multiply, type Rgb } from './spectrum';
import { add, cross, dot, normalize, reflect, reflectPoint, scale, sub, type ReadVec3, type Vec3 } from './vec';

type Mirror = Extract<OpticalElement, { kind: 'mirror' }>;
type Lens = Extract<OpticalElement, { kind: 'lens' }>;
type Filter = Extract<OpticalElement, { kind: 'filter' }>;
type Aperture = Extract<OpticalElement, { kind: 'aperture' }>;
type Splitter = Extract<OpticalElement, { kind: 'splitter' }>;
type Prism = Extract<OpticalElement, { kind: 'prism' }>;
/** What a photo projection can go through or be sent back by: mirrors, lenses, filters, splitters, prisms. */
export type PhotoOptic = Mirror | Lens | Filter | Splitter | Prism;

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
  /** Share of the light left (mirror reflectance, lens transmission, concentration). */
  readonly intensity: number;
  /** Colour of the light after the filters crossed (white: no filter). */
  readonly tint?: Rgb;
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

/** Outline of a mirror or a lens in its plane: its rectangle, or a 12-gon for a round lens. */
export function mirrorCorners(element: PhotoOptic): Vec3[] {
  const { horizontal, vertical } = element.frame;
  const [w, h] = element.kind === 'filter' ? element.plate : element.size;
  if (element.kind === 'lens' && element.round) {
    const r = Math.min(w, h) / 2;
    return Array.from({ length: 12 }, (_, i) => add(add(element.centre, horizontal, r * Math.cos(i * Math.PI / 6)), vertical, r * Math.sin(i * Math.PI / 6)));
  }
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => add(add(element.centre, horizontal, x! * w / 2), vertical, y! * h / 2));
}

/** Focal of an element per in-plane axis (Infinity: none): lens, or curved mirror (radius / 2). */
function focalOf(element: PhotoOptic): readonly [number, number] {
  if (element.kind === 'lens') return element.focal;
  if (element.kind !== 'mirror') return [Infinity, Infinity];
  return element.curvature ? [element.curvature / 2, element.curvature / 2] : [Infinity, Infinity];
}

/**
 * Where a ray goes after crossing an element at `offset` (across, up) from its centre: a thin lens
 * bends it towards the axis by height / focal; a mirror reflects it, about a normal tilted by the
 * height over the curvature when it is spherical. Paraxial, analytic, independent of the mesh.
 */
export function bend(element: PhotoOptic, direction: ReadVec3, offset: readonly [number, number]): Vec3 {
  const { horizontal, vertical, normal } = element.frame;
  // The straight light goes through a filter and a splitter (its reflected part is an image).
  if (element.kind === 'filter' || element.kind === 'splitter') return normalize(direction);
  if (element.kind === 'prism') return turn(direction, dot(direction, normal) <= 0 ? vertical : scale(vertical, -1), element.deviation);
  if (element.kind === 'lens') {
    const along = Math.abs(dot(direction, normal));
    return normalize(add(add(direction, horizontal, -along * offset[0] / element.focal[0]), vertical, -along * offset[1] / element.focal[1]));
  }
  if (!element.curvature) return reflect(direction, normal);
  const facing = dot(direction, normal) < 0 ? normal : scale(normal, -1);
  const lateral = add(scale(horizontal, offset[0]), vertical, offset[1]);
  return reflect(direction, normalize(sub(facing, scale(lateral, 1 / element.curvature))));
}

/** Where a ray crosses an element's plane: distance along the ray and offset (across, up). */
function planeCrossing(element: PhotoOptic, origin: ReadVec3, direction: ReadVec3) {
  const denominator = dot(direction, element.frame.normal);
  if (Math.abs(denominator) < 1e-9) return undefined;
  const distance = -dot(sub(origin, element.centre), element.frame.normal) / denominator;
  const point = add(origin, direction, distance);
  const relative = sub(point, element.centre);
  return { distance, point, offset: [dot(relative, element.frame.horizontal), dot(relative, element.frame.vertical)] as const };
}

/** Farthest image point kept for a nearly collimated beam (metres). */
const FAR_IMAGE = 50;

/**
 * The projector as seen past an element: its mirror image for a plane mirror; for a lens or a
 * curved mirror, a new pinhole projector at the image of the source (thin lens: 1/s + 1/s' = 1/f),
 * its axes and throw fitted on the real rays, inverted beyond a real image. A cylindrical lens has
 * two images; its frame keeps the source and stretches the picture on its power axis as seen at
 * `distance` beyond the lens (exact there, approximate elsewhere, docs/27 § 4.2).
 */
export function throughElement(source: ProjectorFrame, element: PhotoOptic, distance = 1.5): { frame: ProjectorFrame; mirrored: boolean; gain: number } | undefined {
  if (element.kind === 'prism') {
    // A prism turns the whole projection around its up axis, about its centre (no dispersion),
    // towards its base whatever side the light comes from (like the laser).
    const axis = dot(source.forward, element.frame.normal) <= 0 ? element.frame.vertical : scale(element.frame.vertical, -1);
    const offset = sub(source.origin, element.centre);
    const origin = add(element.centre, turn(offset, axis, element.deviation), Math.hypot(...offset));
    const frame = { ...source, origin, forward: turn(source.forward, axis, element.deviation), up: turn(source.up, axis, element.deviation), right: turn(source.right, axis, element.deviation) };
    return { frame, mirrored: dot(cross(frame.forward, frame.up), frame.right) < 0, gain: 1 };
  }
  const reflected = element.kind === 'mirror' || element.kind === 'splitter' ? reflectFrame(source, element) : source;
  const [fh, fv] = focalOf(element);
  if (!Number.isFinite(fh) && !Number.isFinite(fv)) return { frame: reflected, mirrored: dot(cross(reflected.forward, reflected.up), reflected.right) < 0, gain: 1 };
  // Rays of the (reflected) source through the slide centre and two nearby points.
  const step = 0.1;
  const rays = ([[0, 0], [step, 0], [0, step]] as const).map(point => {
    const ray = slideRay(reflected, point);
    // For a mirror the reflected frame's rays leave from behind the mirror: cross its plane.
    const crossing = planeCrossing(element, reflected.origin, ray);
    if (!crossing || crossing.distance <= 0) return undefined;
    const bentLens = element.kind === 'lens' ? bend(element, ray, crossing.offset) : undefined;
    // Mirror: the reflected frame already carries the plane reflection; the curvature acts as a
    // thin lens of focal R/2 on the reflected rays.
    const out = bentLens ?? normalize(add(add(ray, element.frame.horizontal, -Math.abs(dot(ray, element.frame.normal)) * crossing.offset[0] / fh), element.frame.vertical, -Math.abs(dot(ray, element.frame.normal)) * crossing.offset[1] / fv));
    return { point: crossing.point, out };
  });
  if (rays.some(ray => !ray)) return undefined;
  const [centre, across, up] = rays as { point: Vec3; out: Vec3 }[];
  const forward = centre!.out;
  const axis = dot(reflected.forward, element.frame.normal) >= 0 ? element.frame.normal : scale(element.frame.normal, -1);
  const s = dot(sub(element.centre, reflected.origin), axis);
  if (s <= 1e-3) return undefined;
  const cylindrical = Number.isFinite(fh) !== Number.isFinite(fv);
  // Spherical: the image of the source (signed: beyond the element when real), on the central
  // ray. Cylindrical: two images; the frame keeps the source distance.
  const inverse = 1 / (Number.isFinite(fh) ? fh : fv) - 1 / s;
  const image = cylindrical ? -s : Math.abs(inverse) < 1 / FAR_IMAGE ? Math.sign(inverse || 1) * FAR_IMAGE : 1 / inverse;
  const origin = add(centre!.point, forward, image / Math.max(0.05, dot(forward, axis)));
  // Fit the pinhole frame on the rays: where the neighbours point, seen from the new origin, at
  // a point beyond a real image (or at `distance` for a cylindrical lens).
  const toward = (ray: { point: Vec3; out: Vec3 }) => {
    const reach = cylindrical ? distance : Math.max(4, Math.abs(image) + 4);
    const direction = normalize(sub(add(ray.point, ray.out, reach), origin));
    return sub(scale(direction, 1 / dot(direction, forward)), forward);
  };
  const du = toward(across!);
  const dv = toward(up!);
  const throwRatio = step / Math.max(1e-6, Math.hypot(...du));
  const aspect = step / Math.max(1e-6, Math.hypot(...dv) * throwRatio);
  const right = normalize(du);
  const upward = normalize(sub(dv, scale(right, dot(dv, right))));
  const frame: ProjectorFrame = { origin, forward, up: upward, right, throwRatio, aspect };
  // Handedness: a plane mirror and an inverted single axis turn the picture over.
  const mirrored = dot(cross(forward, upward), right) < 0;
  // The light keeps its flux: a narrower cone is brighter (at most 16 times).
  const gain = Math.min(16, (throwRatio / reflected.throwRatio) ** 2 * (aspect / reflected.aspect));
  return { frame, mirrored, gain };
}

/** `direction` turned by `angle` around the unit `axis` (Rodrigues). */
function turn(direction: ReadVec3, axis: ReadVec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const sn = Math.sin(angle);
  const k = dot(axis, direction) * (1 - c);
  const across = cross(axis, direction);
  return normalize([direction[0] * c + across[0] * sn + axis[0] * k, direction[1] * c + across[1] * sn + axis[1] * k, direction[2] * c + across[2] * sn + axis[2] * k]);
}

/** The image of a projector in a mirror: reflected frame, swapped handedness. */
export function reflectFrame(frame: ProjectorFrame, mirror: Mirror | Splitter): ProjectorFrame {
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
  /** Mirrors (plane or curved), lenses and filters of the optical state. */
  readonly optics: readonly PhotoOptic[];
  /** Diaphragms and masks: light passes their opening only (lot O4). */
  readonly apertures?: readonly Aperture[];
  readonly bodies: readonly Pick<Entity, 'id' | 'solid' | 'size'>[];
  readonly position: (entity: Pick<Entity, 'id' | 'solid' | 'size'>) => ReadVec3;
  readonly clear: (from: ReadVec3, to: ReadVec3, ignore: readonly string[]) => boolean;
}

/** Where a ray meets an element (its plate for a filter), if it does. */
function opticHit(optic: PhotoOptic, start: ReadVec3, direction: ReadVec3) {
  if (optic.kind !== 'filter') return mirrorHit(start, direction, optic);
  const crossing = planeCrossing(optic, start, direction);
  if (!crossing || crossing.distance <= 1e-4 || Math.abs(crossing.offset[0]) > optic.plate[0] / 2 || Math.abs(crossing.offset[1]) > optic.plate[1] / 2) return undefined;
  return crossing;
}

/** The first aperture plate (outside its opening) the segment from `from` to `to` crosses, if any. */
export function apertureBlock(scene: PhotoScene, from: ReadVec3, to: ReadVec3) {
  const toward = sub(to, from);
  const length = Math.hypot(...toward);
  if (length < 1e-9) return undefined;
  const direction = scale(toward, 1 / length);
  let best: { entity: string; distance: number } | undefined;
  for (const aperture of scene.apertures ?? []) {
    const hit = mirrorHit(from, direction, aperture);
    if (!hit || hit.distance >= length - 1e-6) continue;
    const half = aperture.opening / 2;
    const inside = aperture.round ? Math.hypot(...hit.offset) <= half : Math.max(Math.abs(hit.offset[0]), Math.abs(hit.offset[1])) <= half;
    if (!inside && (!best || hit.distance < best.distance)) best = { entity: aperture.entity.id, distance: hit.distance };
  }
  return best;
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
    let best: { distance: number; optic?: PhotoOptic; offset?: readonly [number, number]; entity?: string } | undefined;
    if (step < PHOTO_LIMITS.reflections) {
      for (const optic of scene.optics) {
        if (optic.entity.id === previous) continue;
        const hit = opticHit(optic, start, toward);
        if (hit && hit.distance <= remaining && (!best || hit.distance < best.distance)) best = { distance: hit.distance, optic, offset: hit.offset };
      }
    }
    const end = add(start, toward, remaining);
    for (const body of scene.bodies) {
      if (!body.solid || body.id === previous || ignore.includes(body.id)) continue;
      const fraction = intersectBox(start, end, scene.position(body), body.size);
      if (fraction !== null && fraction > 1e-6 && fraction * remaining < (best?.distance ?? Infinity)) best = { distance: fraction * remaining, entity: body.id };
    }
    // A mask or a diaphragm stops the ray outside its opening.
    const plate = apertureBlock(scene, start, add(start, toward, Math.min(remaining, best?.distance ?? remaining)));
    if (plate) best = { distance: plate.distance, entity: plate.entity };
    if (!best) return { via, travelled: travelled + remaining, direction: toward };
    const point = add(start, toward, best.distance);
    travelled += best.distance;
    if (!best.optic) return { via, hit: { entity: best.entity!, point, distance: travelled } as PhotoHit, travelled, direction: toward };
    via.push(best.optic.entity.id);
    toward = bend(best.optic, toward, best.offset!);
    start = point;
    remaining -= best.distance;
    previous = best.optic.entity.id;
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
  type Candidate = { source: VirtualProjector; optic: PhotoOptic; outline: SlidePoint[]; score: number; distance: number };
  const frontier: Candidate[] = [];
  const expand = (source: VirtualProjector) => {
    const window = source.clip ?? SLIDE;
    const last = source.via[source.via.length - 1];
    const found: Candidate[] = [];
    for (const optic of scene.optics) {
      if (optic.entity.id === last) continue;
      // In front of the previous element only (its plane cuts the virtual projector's light).
      if (source.plane && dot(source.plane.normal, optic.centre) + source.plane.offset < 0) continue;
      const corners = mirrorCorners(optic).map(corner => slidePoint(source, corner));
      if (corners.some(corner => !corner)) continue;
      const outline = clipPolygon(corners as SlidePoint[], window);
      if (!outline.length) continue;
      // The element centre must be in sight: from the projector, or from the previous element.
      const seen = source.plane
        ? scene.clear(crossing(source, optic.centre), optic.centre, [optic.entity.id, ...source.via])
        : scene.clear(source.origin, optic.centre, [optic.entity.id]);
      if (!seen) continue;
      // Elements near the centre of the picture first, whatever the depth: the chain the player
      // aimed at wins over an element caught at the edge of the light.
      const centroid = outline.reduce((sum, [u, v]) => [sum[0] + u / outline.length, sum[1] + v / outline.length], [0, 0]);
      found.push({ source, optic, outline, score: Math.hypot(centroid[0], centroid[1]), distance: dot(sub(optic.centre, source.origin), source.forward) });
    }
    // An element hidden behind a nearer one (its centre inside the nearer outline) gets no light
    // from this source: the nearer element takes it first.
    found.sort((a, b) => a.distance - b.distance);
    found.forEach((candidate, index) => {
      const centre = slidePoint(source, candidate.optic.centre);
      // A splitter lets its straight share through: it hides nothing.
      const hidden = centre !== undefined && found.slice(0, index).some(nearer => nearer.optic.kind !== 'splitter' && insidePolygon(centre, nearer.outline));
      if (!hidden) frontier.push(candidate);
    });
  };
  expand(projectors[0]!);
  while (frontier.length && projectors.length <= PHOTO_LIMITS.reflections) {
    frontier.sort((a, b) => a.score - b.score || a.distance - b.distance || (a.optic.entity.id < b.optic.entity.id ? -1 : 1));
    const { source, optic, outline } = frontier.shift()!;
    // How far the light goes past the element (a cylindrical lens stretches the picture there).
    const centreRay = planeCrossing(optic, source.origin, source.forward);
    const beyond = centreRay ? followRay(scene, centreRay.point, bend(optic, source.forward, centreRay.offset), [optic.entity.id]).hit?.distance ?? 1.5 : 1.5;
    const through = throughElement(source, optic, Math.max(0.2, beyond));
    if (!through) continue;
    const n = optic.frame.normal;
    // A mirror (or a splitter's reflection) lights the side the light comes from; anything the
    // light goes through, the other side.
    const sendsBack = optic.kind === 'mirror' || optic.kind === 'splitter';
    const side = (Math.sign(dot(n, sub(source.origin, optic.centre))) || 1) * (sendsBack ? 1 : -1);
    const normal = scale(n, side);
    const share = optic.kind === 'lens' ? optic.transmission : optic.kind === 'mirror' ? optic.reflectance : optic.kind === 'splitter' ? optic.reflect : 1;
    const tint = optic.kind === 'filter' ? multiply(source.tint ?? [1, 1, 1], optic.transmit) : source.tint;
    const projector: VirtualProjector = {
      ...through.frame, via: [...source.via, optic.entity.id], mirrored: through.mirrored, clip: outline,
      plane: { normal, offset: -dot(normal, optic.centre) },
      intensity: Math.min(16, source.intensity * share * through.gain),
      ...(tint ? { tint } : {}),
    };
    projectors.push(projector);
    expand(projector);
  }
  return projectors;
}

/** Whether the segment crosses an element inside its outline (its light then belongs to that element's image). */
function crossesPane(optic: PhotoOptic, from: ReadVec3, to: ReadVec3) {
  const toward = sub(to, from);
  const length = Math.hypot(...toward);
  if (length < 1e-9) return false;
  const hit = opticHit(optic, from, scale(toward, 1 / length));
  return hit !== undefined && hit.distance > 1e-6 && hit.distance < length - 1e-6;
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
  if (apertureBlock(scene, from, point)) return undefined;
  // An element crossed by this light (not one of its own) takes it: a mirror sends it back, a
  // lens or a prism bends it, a filter colours it (each is its own projection). A splitter lets
  // its straight share through.
  if (scene.optics.some(optic => optic.kind !== 'splitter' && !projector.via.includes(optic.entity.id) && crossesPane(optic, from, point))) return undefined;
  return { slide, distance, rgb: projector.tint ?? [1, 1, 1] as Rgb };
}
