import { roomAtPoint } from '../content/floor-plan';
import { tallRoomOf } from '../content/floor-plan-storeys';
import { levelPassages, startRoom } from '../content/level-passages';
import type { Entity, Room } from '../content/room';
import { placeOn, surfaceHit } from '../runtime/placement';

/** Height (m) of a wall control over the floor: in front of R-01's arm. */
const HAND = 0.4;
/** Free space (m) R-01 needs around the point it stands on, in front of a control. */
const STAND = 0.3;

/** The floor and the walls of a room, also of one made without a plan. */
const isFloor = ({ structure, size }: Entity) => structure === 'floor' || (!structure && size[0] >= 2 && size[2] >= 2 && size[1] <= 0.5);
const isWall = ({ structure, solid, size }: Entity) => structure === 'wall' || (!structure && solid && size[1] >= 1.5 && Math.max(size[0], size[2]) >= 1.5);

type Vec3 = [number, number, number];
const ways: readonly Vec3[] = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]];

/**
 * The rooms R-01 gets to while `target` stays shut (NOUVEL-AUTEUR, docs/190): the control of a door
 * goes on this side of it, never behind it. Undefined without a plan, or when the start is in no room.
 */
export function roomsBefore(room: Pick<Room, 'entities' | 'floorPlan' | 'spawn'>, target: Entity): ReadonlySet<string> | undefined {
  const start = startRoom(room);
  if (!start) return undefined;
  const ways = levelPassages(room).filter(way => !way.gates.some(gate => gate.entity === target.id));
  const found = new Set([start]);
  for (const place of found) for (const way of ways) {
    if (way.from === place) found.add(way.to);
    else if (way.to === place && !way.oneWay) found.add(way.from);
  }
  return found;
}

/**
 * LIENS-39 (docs/140): where a control goes when it is asked for from what it commands (an exit, a
 * door, a lamp): on the nearest wall, or on the floor, on the side R-01 starts from. The object
 * that is commanded may stand in a wall (a door) or in the middle of the room (an exit).
 */
export function placeSource(room: Pick<Room, 'entities' | 'spawn' | 'floorPlan'>, control: Entity, target: Entity, mount: 'wall' | 'floor', grid: number): Entity | undefined {
  const [tx, ty, tz] = target.position;
  const near = Math.max(target.size[0], target.size[2]) / 2 + Math.max(control.size[0], control.size[2]) / 2 + 0.25;
  const points: { x: number; z: number; away: number }[] = [];
  for (let dx = -3; dx <= 3; dx += 0.25) for (let dz = -3; dz <= 3; dz += 0.25) {
    const away = Math.hypot(dx, dz);
    if (away >= (mount === 'floor' ? near : 0.4) && away <= 3) points.push({ x: tx + dx, z: tz + dz, away });
  }
  const eye: Vec3 = [room.spawn[0], room.spawn[1] + 0.3, room.spawn[2]];
  /** Whether nothing stands between R-01's start and this point of the floor. */
  const seen = (x: number, y: number, z: number) => {
    const [dx, dy, dz] = [x - eye[0], y + 0.3 - eye[1], z - eye[2]];
    const far = Math.hypot(dx, dy, dz);
    if (far < 0.05) return true;
    const hit = surfaceHit(room, eye, [dx / far, dy / far, dz / far], target.id);
    return !hit || Math.hypot(hit.point[0] - eye[0], hit.point[1] - eye[1], hit.point[2] - eye[2]) > far - 0.05;
  };
  const before = roomsBefore(room, target);
  /** Behind the door it opens, a control is of no use to R-01: such a point comes after every other. */
  const behind = (x: number, y: number, z: number) => {
    const here = before && room.floorPlan && roomAtPoint(room.floorPlan, x, y, z)?.id;
    return Boolean(here && !before.has(tallRoomOf(room.floorPlan!, here)?.id ?? here));
  };
  const floors = points.flatMap(point => {
    const ground = surfaceHit(room, [point.x, ty + 0.1, point.z], [0, -1, 0], target.id);
    return ground && isFloor(ground.entity) ? [{ ...point, ground, side: (seen(point.x, ground.point[1], point.z) ? 0 : 10) + (behind(point.x, ground.point[1], point.z) ? 20 : 0) }] : [];
  }).sort((a, b) => a.side + a.away - b.side - b.away);
  // R-01 never starts on a plate.
  const clear = (entity: Entity) => Math.hypot(entity.position[0] - room.spawn[0], entity.position[2] - room.spawn[2]) > Math.max(entity.size[0], entity.size[2]) / 2 + STAND;
  for (const { x, z, ground } of floors) {
    if (mount === 'floor') {
      const placed = placeOn(room, control, ground, 'any', grid);
      if (placed.valid && clear(placed.entity) && !covers(room, placed.entity)) return { ...placed.entity, parent: ground.entity.id };
      continue;
    }
    const from: Vec3 = [x, ground.point[1] + HAND, z];
    const hits = ways.flatMap(way => surfaceHit(room, from, way, target.id) ?? []);
    const wall = hits.map(hit => ({ hit, away: Math.hypot(hit.point[0] - x, hit.point[2] - z) }))
      .filter(({ hit, away }) => isWall(hit.entity) && Math.abs(hit.normal[1]) < 0.5 && away >= STAND && away <= 0.6).sort((a, b) => a.away - b.away)[0];
    if (!wall) continue;
    const placed = placeOn(room, control, wall.hit, 'any', grid);
    if (placed.valid && !covers(room, placed.entity)) return { ...placed.entity, parent: wall.hit.entity.id };
  }
  return undefined;
}

/** Whether `support` is a piece of furniture (or the room itself) that carries this object: clearly larger, and not a mechanism. */
const carries = (support: Entity, entity: Entity) => Boolean(support.structure)
  || (!support.mechanism && entity.size[0] * entity.size[2] <= support.size[0] * support.size[2] / 2);

/**
 * The object this one would be piled on or go through, solid or not (an exit, a plate and a disk
 * are not solid: nothing else refuses to pile them up). What carries it does not count, nor do
 * zones, invisible over the floor.
 */
export function covers(room: Pick<Room, 'entities'>, entity: Entity): Entity | undefined {
  return room.entities.find(other => other.id !== entity.id && !other.backstage && other.mechanism?.type !== 'zone' && !carries(other, entity)
    && [0, 1, 2].every(axis => Math.abs(entity.position[axis]! - other.position[axis]!) < (entity.size[axis]! + other.size[axis]!) / 2 + 0.01));
}
