import type { Entity } from '../content/room';
import { turnedAbout } from './facing';
import { firstPhotoSurface } from './photo-sight';
import type { World } from './world';

type Vec3 = [number, number, number];
type Facing = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

/**
 * Visual secrets, geometry only (never pixels): where a picture marking lies in a photo, and when
 * a projected photo lands on its superimposition screen closely enough to be held there.
 */

/** A picture marking caught by a photo: its image id and its box in the photo (0..1, y down). */
export interface PhotographedImage {
  readonly image: string;
  readonly entity: string;
  readonly rect: readonly [number, number, number, number];
}

/** Right and up of a marking picture as seen from the front, and its normal (markings are world-aligned). */
export const FRAMES: Record<Facing, { right: Vec3; up: Vec3; normal: Vec3 }> = {
  '+z': { right: [1, 0, 0], up: [0, 1, 0], normal: [0, 0, 1] },
  '-z': { right: [-1, 0, 0], up: [0, 1, 0], normal: [0, 0, -1] },
  '+x': { right: [0, 0, -1], up: [0, 1, 0], normal: [1, 0, 0] },
  '-x': { right: [0, 0, 1], up: [0, 1, 0], normal: [-1, 0, 0] },
  '+y': { right: [1, 0, 0], up: [0, 0, -1], normal: [0, 1, 0] },
  '-y': { right: [1, 0, 0], up: [0, 0, 1], normal: [0, -1, 0] },
};

const add = (a: Vec3, b: Vec3, scale = 1): Vec3 => [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a: Vec3) => Math.hypot(...a);
const normalize = (a: Vec3): Vec3 => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The painted picture of a marking: face centre, axes and size (width along `right`). */
export function pictureOf(world: World, entity: Entity) {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal') return undefined;
  const turn = world.riderAngle(entity.id);
  const { right, up, normal } = FRAMES[marking.facing];
  const frame = { right: turnedAbout(right, turn), up: turnedAbout(up, turn), normal: turnedAbout(normal, turn) };
  const axis = marking.facing[1] === 'x' ? 0 : marking.facing[1] === 'y' ? 1 : 2;
  const [w, h, d] = entity.size;
  const extent: [number, number] = axis === 0 ? [d, h] : axis === 1 ? [w, d] : [w, h];
  const centre = add(world.position(entity) as Vec3, frame.normal, entity.size[axis]! / 2 + 0.002);
  return { centre, ...frame, width: extent[0], height: extent[1] };
}

/** Image markings of the room (imported textures and bundled images). */
function imageMarkings(world: World) {
  return world.room.entities.filter(entity => entity.mechanism?.type === 'decal' && entity.mechanism.content === 'texture' && entity.mechanism.texture);
}

/** Whether nothing solid stands between `eye` and the point (the support behind it does not count). */
function visible(world: World, eye: Vec3, point: Vec3) {
  const toward = sub(point, eye);
  const distance = length(toward);
  const hit = firstPhotoSurface(world, eye, normalize(toward));
  return !hit || hit.distance >= distance - 0.03;
}

/**
 * The image markings inside the photo frame when it is taken: facing the camera, unobstructed,
 * all four corners in the frame. `project` maps a world point to the photo (0..1, y down), or
 * undefined behind the camera.
 */
export function photographedImages(world: World, eye: Vec3, project: (point: Vec3) => [number, number] | undefined): PhotographedImage[] {
  const found: PhotographedImage[] = [];
  for (const entity of imageMarkings(world)) {
    const picture = pictureOf(world, entity)!;
    if (dot(picture.normal, sub(eye, picture.centre)) <= 0) continue;
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) =>
      project(add(add(picture.centre, picture.right, x! * picture.width / 2), picture.up, y! * picture.height / 2)));
    if (corners.some(corner => !corner || corner[0] < 0 || corner[0] > 1 || corner[1] < 0 || corner[1] > 1)) continue;
    if (!visible(world, eye, picture.centre)) continue;
    const xs = corners.map(corner => corner![0]);
    const ys = corners.map(corner => corner![1]);
    const marking = entity.mechanism as Extract<Entity['mechanism'], { type: 'decal' }>;
    found.push({ image: marking.texture!, entity: entity.id, rect: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  }
  return found;
}

/** Throw ratio of a photo frame: distance / width of what it shows (vertical field of view `fov`, degrees). */
export function frameThrow(fov: number, frameWidth: number, viewHeight: number) {
  return 1 / (2 * Math.tan(fov * Math.PI / 360) * frameWidth / viewHeight);
}

/**
 * Tolerances of the auto-alignment: offset of the picture centre (share of the screen width),
 * size ratio and incidence. Entering is stricter than staying (no flicker at the edge).
 */
export const SNAP = { offset: [0.5, 0.65], scale: [0.2, 0.3], incidence: [25, 32] } as const;

export interface ProjectedPhoto {
  readonly aspect: number;
  readonly throwRatio: number;
  readonly images: readonly PhotographedImage[];
}

export interface Snap {
  readonly entity: string;
  /** Part of the photo holding the image (0..1, y down). */
  readonly rect: readonly [number, number, number, number];
  /** Picture of the screen: centre, normal, size (where the projector holds the photo). */
  readonly centre: Vec3;
  readonly normal: Vec3;
  /** Up of the screen picture (the projector holds the photo upright on it). */
  readonly up: Vec3;
  readonly width: number;
  readonly height: number;
  /** Distance from the projector to the screen plane, along its normal. */
  readonly distance: number;
}

/**
 * The superimposition screen the projected photo is held on, if any. The projector model is a
 * real one: a photo point (u, v) leaves along direction + (u − ½)/throw · right − (v − ½)/(aspect · throw) · up.
 */
export function snapProjection(world: World, photo: ProjectedPhoto, origin: Vec3, direction: Vec3, held?: string, options: { up?: Vec3; through?: boolean } = {}): Snap | undefined {
  // The projector's own up (head lean, mirror image): screens on the floor or the ceiling too.
  const sky: Vec3 = options.up ?? [0, 1, 0];
  const forward = normalize(direction);
  if (!photo.images.length || Math.abs(dot(forward, normalize(sky))) > 0.97) return undefined;
  const right = normalize(cross(forward, sky));
  const up = cross(right, forward);
  let best: (Snap & { score: number }) | undefined;
  for (const entity of world.room.entities) {
    const marking = entity.mechanism;
    if (marking?.type !== 'decal' || !marking.match?.snap) continue;
    // Through mirrors, only the screens that ask for it (never solves a mirror puzzle by itself).
    if (options.through && !marking.match.through) continue;
    const shot = photo.images.find(image => image.image === marking.match!.image);
    if (!shot) continue;
    const picture = pictureOf(world, entity)!;
    const stay = entity.id === held ? 1 : 0;
    const facing = -dot(forward, picture.normal);
    if (facing <= Math.cos(SNAP.incidence[stay] * Math.PI / 180)) continue;
    // Where the centre of the photographed image lands on the screen plane.
    const u = (shot.rect[0] + shot.rect[2]) / 2 - 0.5;
    const v = (shot.rect[1] + shot.rect[3]) / 2 - 0.5;
    const ray = normalize(add(add(forward, right, u / photo.throwRatio), up, -v / (photo.aspect * photo.throwRatio)));
    const across = -dot(ray, picture.normal);
    if (across <= 0) continue;
    const t = dot(sub(picture.centre, origin), picture.normal) / -across;
    if (!(t > 0.15)) continue;
    const landing = add(origin, ray, t);
    const offset = length(sub(landing, picture.centre)) / picture.width;
    const width = (shot.rect[2] - shot.rect[0]) * t / photo.throwRatio;
    const scale = Math.abs(width / picture.width - 1);
    if (offset > SNAP.offset[stay] || scale > SNAP.scale[stay]) continue;
    if (!visible(world, origin, picture.centre)) continue;
    const score = offset + scale;
    if (best && best.score <= score) continue;
    const distance = Math.max(0.3, -dot(sub(picture.centre, origin), picture.normal));
    best = { entity: entity.id, rect: shot.rect, centre: picture.centre, normal: picture.normal, up: picture.up, width: picture.width, height: picture.height, distance, score };
  }
  if (!best) return undefined;
  const { score: _score, ...snap } = best;
  void _score;
  return snap;
}

/**
 * The clues a photo shows: revealed clue markings facing the camera,
 * large enough to be read (3 % of the frame width), and photo clues whose centre is in the frame
 * and seen directly. Geometry only, like everything the engine decides from a photo.
 */
export function photographedClues(world: World, eye: Vec3, project: (point: Vec3) => [number, number] | undefined): Entity[] {
  const inFrame = (point: [number, number] | undefined) => point !== undefined && point[0] >= 0 && point[0] <= 1 && point[1] >= 0 && point[1] <= 1;
  const found: Entity[] = [];
  for (const entity of world.room.entities) {
    const mechanism = entity.mechanism;
    if (mechanism?.type === 'decal' && mechanism.clue && world.visible(entity)) {
      const picture = pictureOf(world, entity)!;
      if (dot(picture.normal, sub(eye, picture.centre)) <= 0) continue;
      const centre = project(picture.centre);
      const left = project(add(picture.centre, picture.right, -picture.width / 2));
      const right = project(add(picture.centre, picture.right, picture.width / 2));
      if (!inFrame(centre) || !left || !right || Math.abs(right[0] - left[0]) < 0.03) continue;
      if (visible(world, eye, picture.centre)) found.push(entity);
    } else if (mechanism?.type === 'photo-clue') {
      const centre = world.position(entity) as Vec3;
      if (!inFrame(project(centre))) continue;
      const hit = firstPhotoSurface(world, eye, normalize(sub(centre, eye)));
      if (hit?.entity.id === entity.id) found.push(entity);
    }
  }
  return found;
}
