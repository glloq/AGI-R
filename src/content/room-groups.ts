import { standsAt } from './entity-boxes';
import { roomAtPoint } from './floor-plan';
import { detach, supportOf } from './hierarchy';
import type { Entity, Room } from './room';

/** One room of the floor plan as a group of the scene tree: its structure and what is in it. */
export interface RoomGroup {
  readonly id: string;
  readonly label: string;
  /** Entities of the room: floor, ceiling, its own walls, and the content inside it. */
  readonly members: readonly string[];
}

/** Rooms a wall faces (the rooms just outside its side faces). */
function facedRooms(plan: NonNullable<Room['floorPlan']>, entity: Entity) {
  const [x, y, z] = entity.position;
  const [w, , d] = entity.size;
  const points = [[x, z - d / 2 - 0.02], [x, z + d / 2 + 0.02], [x - w / 2 - 0.02, z], [x + w / 2 + 0.02, z]] as const;
  return new Set(points.flatMap(([px, pz]) => {
    const room = roomAtPoint(plan, px, y, pz);
    return room ? [room.id] : [];
  }));
}

/**
 * The scene tree by rooms (pure): each room of the floor plan with its floor, ceiling, the walls
 * that face it alone, and the content inside it (by its support, else by where it stands). Walls
 * between two rooms are « shared ». Entities outside every room stay outside the groups.
 * Undefined for a room document without a floor plan.
 */
export function planRoomGroups(room: Pick<Room, 'entities' | 'floorPlan'>) {
  const plan = room.floorPlan;
  if (!plan) return undefined;
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const owner = new Map<string, string>();
  const shared: string[] = [];
  for (const entity of room.entities) {
    if (entity.structure === 'floor' || entity.structure === 'ceiling') {
      // A floor or ceiling lies over one rectangle of its room (a composite room has several).
      // A ceiling is told by the room under it: it stands as high as the floor of the storey above.
      const y = entity.structure === 'ceiling' ? entity.position[1] - entity.size[1] / 2 - 0.2 : entity.position[1];
      const id = roomAtPoint(plan, entity.position[0], y, entity.position[2])?.id;
      if (id) owner.set(entity.id, id);
    } else if (entity.structure) {
      const faced = facedRooms(plan, entity);
      if (faced.size === 1) owner.set(entity.id, [...faced][0]!);
      else shared.push(entity.id);
    }
  }
  // Content: the room of its support (a lamp on a ceiling, a paper on a table on a floor), else
  // the room it stands in.
  const contentRoom = (entity: Entity, depth = 0): string | undefined => {
    if (owner.has(entity.id)) return owner.get(entity.id);
    const parent = entity.parent ? byId.get(entity.parent) : undefined;
    if (parent && depth < 16) {
      const found = contentRoom(parent, depth + 1);
      if (found) return found;
    }
    return roomAtPoint(plan, ...standsAt(entity))?.id;
  };
  for (const entity of room.entities) {
    if (entity.structure) continue;
    const id = contentRoom(entity);
    if (id) owner.set(entity.id, id);
  }
  const groups: RoomGroup[] = plan.rooms.map(item => ({
    id: item.id, label: item.label,
    members: room.entities.filter(entity => owner.get(entity.id) === item.id).map(entity => entity.id),
  }));
  return { groups, shared };
}

/**
 * docs/219: an object taken out of the room whose floor, wall or ceiling held it (another storey
 * typed in its height, a drag through a wall) is held by what it now touches, else by nothing. It
 * was still counted, hidden and moved with its former room.
 */
export function heldWhereTheyStand<R extends Pick<Room, 'entities' | 'floorPlan'>>(before: Pick<Room, 'entities'>, after: R): R {
  const plan = after.floorPlan;
  if (!plan) return after;
  const old = new Map(before.entities.map(entity => [entity.id, entity]));
  const byId = new Map(after.entities.map(entity => [entity.id, entity]));
  const left = after.entities.filter(entity => {
    const was = old.get(entity.id);
    const parent = entity.parent && entity.parent === was?.parent ? byId.get(entity.parent) : undefined;
    if (entity.structure || !parent?.structure || was!.position.every((value, k) => value === entity.position[k])) return false;
    const [x, y, z] = parent.position;
    const homes = parent.structure === 'wall' ? facedRooms(plan, parent) : new Set([roomAtPoint(plan, x, parent.structure === 'ceiling' ? y - parent.size[1] / 2 - 0.2 : y, z)?.id]);
    const now = roomAtPoint(plan, ...standsAt(entity))?.id;
    return now !== undefined && !homes.has(now);
  });
  if (!left.length) return after;
  const freed = detach(after, left.map(entity => entity.id));
  const held = new Map(left.map(entity => [entity.id, supportOf(freed.entities, entity)]));
  return { ...freed, entities: freed.entities.map(entity => (held.get(entity.id) ? { ...entity, parent: held.get(entity.id)! } : entity)) };
}

/**
 * One room of the floor plan alone (lot C2, « Pièce seule » of the 3D view): its group, the
 * shared walls that face it, and what hangs from them (doors and lamps on those walls). The ids
 * of every other entity are what the editor hides. Undefined without a floor plan or that room.
 */
export function roomAlone(room: Pick<Room, 'entities' | 'floorPlan'>, roomId: string) {
  const plan = room.floorPlan;
  const groups = planRoomGroups(room);
  const group = groups?.groups.find(item => item.id === roomId);
  if (!plan || !groups || !group) return undefined;
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const keep = new Set(group.members);
  for (const id of groups.shared) if (facedRooms(plan, byId.get(id)!).has(roomId)) keep.add(id);
  // What is carried by a kept entity (a lamp on a shared wall) stays with it.
  let grew = true;
  while (grew) {
    grew = false;
    for (const entity of room.entities) {
      if (!keep.has(entity.id) && entity.parent && keep.has(entity.parent) && !groups.groups.some(item => item.id !== roomId && item.members.includes(entity.id))) {
        keep.add(entity.id);
        grew = true;
      }
    }
  }
  return { label: group.label, keep, hide: room.entities.filter(entity => !keep.has(entity.id)).map(entity => entity.id) };
}

/** The room of the floor plan an entity belongs to (its group), else the room at a ground point. */
export function roomOfPoint(room: Pick<Room, 'entities' | 'floorPlan'>, entityId: string | undefined, point: readonly number[] | undefined) {
  const plan = room.floorPlan;
  if (!plan) return undefined;
  if (entityId) {
    const found = planRoomGroups(room)?.groups.find(item => item.members.includes(entityId));
    if (found) return found.id;
  }
  return point ? roomAtPoint(plan, point[0]!, point[1] ?? 0, point[2]!)?.id : undefined;
}
