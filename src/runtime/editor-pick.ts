import type { Entity, Room } from '../content/room';

type Vec3 = readonly [number, number, number];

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
 * The entity under a picking ray: the nearest collision box hit. Boxes the camera stands in
 * (the room volume never counts, but a thick wall could) are skipped so the far side stays
 * selectable. Thin markings win over the wall they are painted on.
 */
export function pickEntity(room: Pick<Room, 'entities'>, origin: Vec3, direction: Vec3): Entity | undefined {
  let best: { entity: Entity; distance: number } | undefined;
  for (const entity of room.entities) {
    const distance = rayBox(origin, direction, entity.position, entity.size);
    if (distance === undefined || distance <= 0) continue;
    // A marking sits on its host face: prefer it on a near tie.
    const bias = entity.mechanism?.type === 'decal' ? 0.02 : 0;
    if (!best || distance - bias < best.distance) best = { entity, distance: distance - bias };
  }
  return best?.entity;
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
