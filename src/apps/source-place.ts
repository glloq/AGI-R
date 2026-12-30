import { roomAtPoint } from '../content/floor-plan';
import { storeyPlan, tallRoomOf } from '../content/floor-plan-storeys';
import { levelJourney } from '../content/level-journey';
import { levelPassages, startRoom } from '../content/level-passages';
import type { Entity, Room } from '../content/room';
import { roomFloorY, roomRects } from '../content/room-rects';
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

/**
 * Where the end of the level goes when the Lab is asked for one (« Poser la fin du niveau »): on the
 * floor of the last room R-01 gets to, as far from his start as there is room, never beside him.
 */
export function placeEnd(room: Room, exit: Entity, grid: number): { readonly entity: Entity; readonly room: string } | undefined {
  const plan = room.floorPlan;
  const rooms = levelJourney(room)?.rooms.filter(item => item.step !== undefined) ?? [];
  const last = rooms.reduce<(typeof rooms)[number] | undefined>((far, item) => (!far || item.step! > far.step! || (item.step === far.step && item.depth >= far.depth) ? item : far), undefined);
  const target = last && plan?.rooms.find(item => item.id === last.id);
  if (!plan || !last || !target) return undefined;
  const y = roomFloorY(storeyPlan(plan, target.storey ?? 0).rooms.find(item => item.id === target.id) ?? target);
  const margin = Math.max(exit.size[0], exit.size[2]) / 2 + 0.1;
  const solids = room.entities.filter(entity => entity.solid && entity.mechanism?.type !== 'door' && !isFloor(entity)
    && entity.position[1] - entity.size[1] / 2 < y + 0.5 && entity.position[1] + entity.size[1] / 2 > y + 0.05);
  const open = (x: number, z: number, around: number) => !solids.some(({ position, size }) =>
    Math.abs(position[0] - x) < size[0] / 2 + around && Math.abs(position[2] - z) < size[2] / 2 + around);
  // Where he can stand in the room, by 25 cm steps; the largest part in one piece is the one he walks in.
  const cells = new Map(roomRects(target).flatMap(({ x, z, width, depth }) => {
    const found: [string, { x: number; z: number }][] = [];
    for (let i = Math.ceil(x * 4); i <= (x + width) * 4; i++) for (let j = Math.ceil(z * 4); j <= (z + depth) * 4; j++) {
      if (open(i / 4, j / 4, STAND)) found.push([`${i},${j}`, { x: i / 4, z: j / 4 }]);
    }
    return found;
  }));
  let walked: { x: number; z: number }[] = [];
  while (cells.size) {
    const part = [...cells.values()].slice(0, 1);
    cells.delete(`${part[0]!.x * 4},${part[0]!.z * 4}`);
    for (const at of part) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const key = `${at.x * 4 + dx},${at.z * 4 + dz}`;
      const next = cells.get(key);
      if (next && cells.delete(key)) part.push(next);
    }
    if (part.length > walked.length) walked = part;
  }
  const points = walked.filter(({ x, z }) => open(x, z, margin)).map(point => ({ ...point, away: Math.hypot(point.x - room.spawn[0], point.z - room.spawn[2]) }))
    .filter(point => point.away > 1).sort((a, b) => b.away - a.away);
  for (const { x, z } of points) {
    const ground = surfaceHit(room, [x, y + 0.5, z], [0, -1, 0]);
    if (!ground || !isFloor(ground.entity)) continue;
    const placed = placeOn(room, exit, ground, 'any', grid);
    if (placed.valid && !covers(room, placed.entity)) return { entity: { ...placed.entity, parent: ground.entity.id }, room: last.label };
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
