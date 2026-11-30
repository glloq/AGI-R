import type { Entity, Room } from '../content/room';
import type { Face } from '../content/surface-materials';
import { collisionBodies } from './collision-bodies';
import { rayBox, snap } from './editor-pick';
import { rotateEntity } from '../content/room-edit';

type Vec3 = [number, number, number];

/** A point on an entity face under the cursor, with the face's outward normal (world axes). */
export interface SurfaceHit {
  readonly entity: Entity;
  readonly point: Vec3;
  readonly normal: Vec3;
  readonly face: Face;
}

const faceOf = (axis: number, sign: number): Face =>
  axis === 1 ? (sign > 0 ? 'top' : 'bottom') : axis === 0 ? (sign > 0 ? 'east' : 'west') : (sign > 0 ? 'south' : 'north');

/**
 * The nearest box face along a ray, from the collision bodies (a table offers its top, not its
 * bounding box). Boxes containing the origin are skipped, as in picking.
 */
export function surfaceHit(room: Pick<Room, 'entities'>, origin: Vec3, direction: Vec3, ignore?: string): SurfaceHit | undefined {
  let best: SurfaceHit & { distance: number } | undefined;
  const owners = new Map<Entity, Entity>();
  for (const entity of room.entities) for (const body of collisionBodies([entity])) owners.set(body, entity);
  for (const [body, owner] of owners) {
    if (owner.id === ignore || owner.mechanism?.type === 'decal') continue;
    const distance = rayBox(origin, direction, body.position, body.size);
    if (distance === undefined || distance <= 0 || (best && distance >= best.distance)) continue;
    const point = origin.map((value, axis) => value + direction[axis]! * distance) as Vec3;
    // The face is the one the hit point lies on (closest box plane).
    let axis = 0;
    let gap = Infinity;
    for (let k = 0; k < 3; k++) {
      const offset = Math.abs(Math.abs(point[k]! - body.position[k]!) - body.size[k]! / 2);
      if (offset < gap) {
        gap = offset;
        axis = k;
      }
    }
    const sign = point[axis]! >= body.position[axis]! ? 1 : -1;
    const normal: Vec3 = [0, 0, 0];
    normal[axis] = sign;
    best = { entity: owner, point, normal, face: faceOf(axis, sign), distance };
  }
  if (!best) return undefined;
  const { distance: _distance, ...hit } = best;
  void _distance;
  return hit;
}

/** Where a catalogue element may be placed: on top of things, on walls, under the ceiling, or anywhere. */
export type Mount = 'floor' | 'wall' | 'ceiling' | 'any';

export interface Placement {
  readonly entity: Entity;
  readonly valid: boolean;
  readonly reason?: string;
}

const turnsFor = (normal: Vec3) => (normal[2] > 0 ? 0 : normal[0] > 0 ? 1 : normal[2] < 0 ? 2 : 3);

/**
 * Positions a new entity against the surface under the cursor, following its mount rule: on a
 * top face (floor, table…), against a wall (front turned along the normal), or under a ceiling.
 * Horizontal coordinates snap to the grid. The result is checked against solids: overlapping
 * a solid (beyond touching) is invalid.
 */
export function placeOn(room: Pick<Room, 'entities'>, entity: Entity, hit: SurfaceHit, mount: Mount, grid: number): Placement {
  const kind = hit.normal[1] > 0.5 ? 'floor' : hit.normal[1] < -0.5 ? 'ceiling' : 'wall';
  if (mount !== 'any' && mount !== kind) {
    const where = { floor: 'sur une surface horizontale', wall: 'sur une paroi verticale', ceiling: 'au plafond' }[mount];
    return { entity, valid: false, reason: `Cet élément se pose ${where}.` };
  }
  let placed: Entity = structuredClone(entity);
  if (kind === 'wall') {
    // Wall items face the room: quarter turns bring their front (+Z) along the normal, and every
    // stored direction (marking side, light aim, door travel) turns with them.
    placed = rotateEntity(placed, turnsFor(hit.normal));
  } else if (placed.mechanism?.type === 'decal') {
    placed.mechanism = { ...placed.mechanism, facing: kind === 'floor' ? '+y' : '-y' };
    const [w, , d] = entity.size;
    placed.size = [w, 0.01, Math.max(d, w)];
  }
  const axis = kind === 'wall' ? (hit.normal[0] ? 0 : 2) : 1;
  const position = [...hit.point] as Vec3;
  position[axis] = hit.point[axis]! + hit.normal[axis]! * (placed.size[axis]! / 2 + 0.001);
  // The grid applies in the surface plane; the distance to the surface follows the contact.
  for (let k = 0; k < 3; k++) if (k !== axis) position[k] = snap(position[k]!, grid);
  placed = { ...placed, position: position.map(value => Number(value.toFixed(3))) as Vec3 };
  const blocker = overlapping(room, placed);
  return blocker
    ? { entity: placed, valid: false, reason: `Chevauche « ${blocker.label} ».` }
    : { entity: placed, valid: true };
}

/** First solid body that a new entity would overlap (touching faces are allowed). */
export function overlapping(room: Pick<Room, 'entities'>, entity: Entity) {
  const bodies = collisionBodies([entity]);
  for (const other of collisionBodies(room.entities)) {
    if (other.id === entity.id || !(other.solid || entity.solid)) continue;
    if (!other.solid) continue;
    for (const body of bodies) {
      if ([0, 1, 2].every(axis => Math.abs(body.position[axis]! - other.position[axis]!) < (body.size[axis]! + other.size[axis]!) / 2 - 2e-3)) {
        return room.entities.find(item => item.id === other.id) ?? other;
      }
    }
  }
  return undefined;
}

/** Yaw and pitch (or projector radians and elevation) aiming from `from` towards `to`. */
export function aimAngles(from: readonly number[], to: readonly number[]) {
  const dx = to[0]! - from[0]!;
  const dy = to[1]! - from[1]!;
  const dz = to[2]! - from[2]!;
  const length = Math.hypot(dx, dy, dz) || 1;
  return { yaw: Math.atan2(dx, -dz), pitch: Math.asin(Math.max(-1, Math.min(1, dy / length))) };
}

/** Applies an aim to a spot light or a projector; other entities are returned unchanged. */
export function aimEntity(entity: Entity, target: readonly number[]): Entity {
  const { yaw, pitch } = aimAngles(entity.position, target);
  const round = (value: number) => Number(value.toFixed(4));
  const mechanism = entity.mechanism;
  if (mechanism?.type === 'light' && mechanism.kind === 'spot') return { ...entity, mechanism: { ...mechanism, yaw: round(yaw), pitch: round(pitch) } };
  if (mechanism?.type === 'projector') return { ...entity, mechanism: { ...mechanism, radians: round(yaw), elevation: round(pitch) } };
  return entity;
}
