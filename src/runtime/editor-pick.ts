import { entityBoxes } from '../content/entity-boxes';
import type { Entity, Room } from '../content/room';

export type Vec3 = readonly [number, number, number];

/** Distance along a ray to an axis-aligned box (slab method), or undefined when missed. */
export function rayBox(origin: Vec3, direction: Vec3, center: Vec3, size: Vec3) {
  let near = 0;
  let far = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const min = center[axis]! - size[axis]! / 2;
    const max = center[axis]! + size[axis]! / 2;
    const d = direction[axis]!;
    if (Math.abs(d) < 1e-12) {
      if (origin[axis]! < min || origin[axis]! > max) return undefined;
      continue;
    }
    let t1 = (min - origin[axis]!) / d;
    let t2 = (max - origin[axis]!) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    near = Math.max(near, t1);
    far = Math.min(far, t2);
    if (near > far) return undefined;
  }
  return near;
}

/**
 * Whether an object is drawn as its pieces (`surfacePatches`), not as the whole of its box: the skirting or
 * the wall base of a room, a duct round it. A frame stays whole, so that a click in an opening chooses it;
 * so does a model, whose boxes are simpler than its mesh.
 */
const inPieces = (entity: Entity) => Boolean(entity.colliders?.length) && !entity.angle && !entity.model && !entity.shape
  && entity.structure !== 'lintel' && entity.mesh?.lod !== 'drawn';

/**
 * Distance along a ray to an object as it is drawn, or undefined when missed: to the nearest of its
 * pieces ahead when it has some (greg 2027-01-01: the box of a wall base covers its whole room).
 */
export function rayEntity(origin: Vec3, direction: Vec3, entity: Entity): number | undefined {
  if (entity.angle) return rayTurnedBox(origin, direction, entity);
  const whole = rayBox(origin, direction, entity.position, entity.size);
  if (whole === undefined || !inPieces(entity)) return whole;
  let best: number | undefined;
  for (const { position, size } of entityBoxes(entity)) {
    const distance = rayBox(origin, direction, position, size);
    if (distance !== undefined && distance > 0 && (best === undefined || distance < best)) best = distance;
  }
  return best;
}

/**
 * The entity under a picking ray: the nearest object hit, by its box or its pieces. Boxes the camera stands in
 * (the room volume never counts, but a thick wall could) are skipped so the far side stays
 * selectable. Thin markings win over the wall they are painted on.
 */
export function pickEntity(room: Pick<Room, 'entities'>, origin: Vec3, direction: Vec3): Entity | undefined {
  return pickHit(room, origin, direction)?.entity;
}

/** The nearest object hit by a ray (the rule of `pickEntity`), with the point where it is hit. */
export function pickHit(room: Pick<Room, 'entities'>, origin: Vec3, direction: Vec3): { entity: Entity; point: [number, number, number] } | undefined {
  let best: { entity: Entity; distance: number; hit: number } | undefined;
  for (const entity of room.entities) {
    const distance = rayEntity(origin, direction, entity);
    if (distance === undefined || distance <= 0) continue;
    // A marking sits on its host face: prefer it on a near tie.
    const bias = entity.mechanism?.type === 'decal' ? 0.02 : 0;
    if (!best || distance - bias < best.distance) best = { entity, distance: distance - bias, hit: distance };
  }
  if (!best) return undefined;
  return { entity: best.entity, point: [origin[0] + direction[0] * best.hit, origin[1] + direction[1] * best.hit, origin[2] + direction[2] * best.hit] };
}

/** The ray in the frame of a freely turned entity (turned back by its angle about its centre). */
export function rayTurnedBox(origin: Vec3, direction: Vec3, entity: Entity) {
  const radians = -(entity.angle ?? 0) * Math.PI / 180;
  const turn = ([x, y, z]: Vec3): Vec3 => [x * Math.cos(radians) + z * Math.sin(radians), y, -x * Math.sin(radians) + z * Math.cos(radians)];
  const [cx, cy, cz] = entity.position;
  const local = turn([origin[0] - cx, origin[1] - cy, origin[2] - cz]);
  return rayBox([local[0] + cx, local[1] + cy, local[2] + cz], turn(direction), entity.position as Vec3, entity.size as Vec3);
}

/** Point where a ray meets the horizontal plane y = height (drag plane), if ahead of the origin. */
export function hitHorizontal(origin: Vec3, direction: Vec3, height: number): [number, number, number] | undefined {
  if (Math.abs(direction[1]) < 1e-6) return undefined;
  const t = (height - origin[1]) / direction[1];
  if (t <= 0 || t > 100) return undefined;
  return [origin[0] + direction[0] * t, height, origin[2] + direction[2] * t];
}

/** Grid snapping in metres (0 = free), rounded to the millimetre like the Studio plan. */
export function snap(value: number, step: number) {
  const snapped = step > 0 ? Math.round(value / step) * step : value;
  return Number(Math.max(-100, Math.min(100, snapped)).toFixed(3));
}

export type Axis = 'x' | 'y' | 'z';
/** Gizmo size relative to its distance from the camera: constant on screen. */
export const GIZMO_SCALE = 0.16;
/** Rotation ring radius, in gizmo units (arrows are 1 unit long). */
export const RING_RADIUS = 0.8;
const AXES: Record<Axis, Vec3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

/**
 * Parameters of the closest points between a ray (origin + s·direction) and an axis line
 * (center + t·axis): `t` along the axis, `gap` the distance between the two points.
 */
export function rayAxis(origin: Vec3, direction: Vec3, center: Vec3, axis: Axis) {
  const u = AXES[axis];
  const w = [origin[0] - center[0], origin[1] - center[1], origin[2] - center[2]];
  const b = dot(direction, u);
  const d = dot(direction, w);
  const e = dot(u, w);
  const denominator = dot(direction, direction) - b * b;
  // Ray parallel to the axis: no reliable drag along it.
  if (Math.abs(denominator) < 1e-6) return undefined;
  const s = (b * e - d) / denominator;
  const t = (dot(direction, direction) * e - b * d) / denominator;
  const onRay = origin.map((value, k) => value + direction[k]! * s);
  const onAxis = center.map((value, k) => value + u[k]! * t);
  return { s, t, gap: Math.hypot(...onRay.map((value, k) => value - onAxis[k]!)) };
}

/**
 * An axis seen end-on from `origin` (within about 15°): its arrow would lie over the object itself.
 * It is neither drawn nor caught (from above, dragging an object slides it, it does not lift it).
 */
export function endOn(origin: Vec3, center: Vec3, axis: Axis) {
  const away = center.map((value, k) => value - origin[k]!);
  return Math.abs(dot(away, AXES[axis])) > 0.966 * Math.hypot(...away);
}

/** The move arrow under the pointer: the axis whose handle (0..length from the centre) is nearest within `tolerance`. */
export function arrowAt(origin: Vec3, direction: Vec3, center: Vec3, length: number, tolerance: number): Axis | undefined {
  let best: { axis: Axis; gap: number } | undefined;
  for (const axis of ['x', 'y', 'z'] as const) {
    if (endOn(origin, center, axis)) continue;
    const hit = rayAxis(origin, direction, center, axis);
    if (!hit || hit.s <= 0 || hit.t < 0.15 * length || hit.t > 1.15 * length || hit.gap > tolerance) continue;
    if (!best || hit.gap < best.gap) best = { axis, gap: hit.gap };
  }
  return best?.axis;
}

/** The rotation ring under the pointer: the ring (radius around the centre, normal = axis) nearest within `tolerance`. */
export function ringAt(origin: Vec3, direction: Vec3, center: Vec3, radius: number, tolerance: number): Axis | undefined {
  let best: { axis: Axis; gap: number } | undefined;
  for (const axis of ['x', 'y', 'z'] as const) {
    const normal = AXES[axis];
    const facing = dot(direction, normal);
    if (Math.abs(facing) < 1e-6) continue;
    const s = dot(center.map((value, k) => value - origin[k]!), normal) / facing;
    if (s <= 0) continue;
    const point = origin.map((value, k) => value + direction[k]! * s);
    const gap = Math.abs(Math.hypot(...point.map((value, k) => value - center[k]!)) - radius);
    if (gap <= tolerance && (!best || gap < best.gap)) best = { axis, gap };
  }
  return best?.axis;
}

/** Smallest extent the scale handles leave along an axis (m). */
export const MIN_SCALE_EXTENT = 0.01;

/**
 * Scale handles (pure, tested): boxes of a selection scaled by `factor` along `axis`, or along all
 * three axes when `uniform` (« Garder les proportions »). The common box keeps an anchor still: the
 * face opposite the handle on the dragged axis, the floor side in height, the centre elsewhere.
 * Sizes stay above a millimetre; values are rounded to the tenth of a millimetre.
 */
export function scaleBoxes(items: readonly { position: readonly number[]; size: readonly number[] }[], box: { min: readonly number[]; size: readonly number[] }, axis: Axis, factor: number, uniform: boolean) {
  const k = { x: 0, y: 1, z: 2 }[axis];
  const anchor = [0, 1, 2].map(j => j === k || j === 1 ? box.min[j]! : box.min[j]! + box.size[j]! / 2);
  const scaled = (j: number) => uniform || j === k;
  const round = (value: number) => Number(value.toFixed(4));
  const each = (value: (j: number) => number): [number, number, number] => [value(0), value(1), value(2)];
  return items.map(item => ({
    position: each(j => scaled(j) ? round(anchor[j]! + (item.position[j]! - anchor[j]!) * factor) : item.position[j]!),
    size: each(j => scaled(j) ? Math.max(0.001, round(item.size[j]! * factor)) : item.size[j]!),
  }));
}

/** Factor of a scale-handle drag: the extent along the axis grows by `delta` (m), never below MIN_SCALE_EXTENT. */
export function scaleFactor(extent: number, delta: number) {
  return extent > 0 ? Math.max(MIN_SCALE_EXTENT, extent + delta) / extent : 1;
}
