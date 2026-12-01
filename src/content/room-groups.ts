import { roomAt } from './floor-plan';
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
  const [x, , z] = entity.position;
  const [w, , d] = entity.size;
  const points = [[x, z - d / 2 - 0.02], [x, z + d / 2 + 0.02], [x - w / 2 - 0.02, z], [x + w / 2 + 0.02, z]] as const;
  return new Set(points.flatMap(([px, pz]) => {
    const room = roomAt(plan, px, pz);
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
      const id = roomAt(plan, entity.position[0], entity.position[2])?.id;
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
    return roomAt(plan, entity.position[0], entity.position[2])?.id;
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
