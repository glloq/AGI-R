import { planRoomGroups } from '../../content/room-groups';
import type { Entity, Room } from '../../content/room';

/** Sound sources of one room of the plan (or between rooms, or outside them), on one storey. */
export interface SourceGroup {
  /** Stable while the level is open: the fold of the group is kept under it. */
  readonly key: string;
  readonly label: string;
  readonly storey: number;
  readonly sources: readonly Entity[];
}

/** Which plan room owns each entity, and which stand between two rooms (doors, shared walls). */
export function roomOwners(room: Pick<Room, 'entities' | 'floorPlan'>) {
  const groups = planRoomGroups(room);
  if (!groups) return undefined;
  return {
    owner: new Map(groups.groups.flatMap(group => group.members.map(id => [id, group.id] as const))),
    shared: new Set(groups.shared),
  };
}

/**
 * The sources of the sound plan as a tree (lot SO-U2, pure): storey by storey, the rooms of the
 * floor plan in its order, then what stands between two rooms (a door in a shared wall), then
 * what is outside every room. Same grouping as the scene tree of « Construire » (`planRoomGroups`).
 * Empty groups are left out; a level without a floor plan has one group.
 */
export function sourceGroups(room: Pick<Room, 'floorPlan' | 'title'>, owners: ReturnType<typeof roomOwners>,
  sources: readonly Entity[], storeyOf: (entity: Entity) => number): SourceGroup[] {
  const plan = room.floorPlan;
  if (!plan || !owners) return sources.length ? [{ key: 'room', label: room.title, storey: 0, sources }] : [];
  const byRoom = new Map<string, Entity[]>();
  const between = new Map<number, Entity[]>();
  const outside = new Map<number, Entity[]>();
  const push = <K>(map: Map<K, Entity[]>, key: K, entity: Entity) => {
    const list = map.get(key);
    if (list) list.push(entity);
    else map.set(key, [entity]);
  };
  for (const entity of sources) {
    const owner = owners.owner.get(entity.id);
    if (owner) push(byRoom, owner, entity);
    else push(owners.shared.has(entity.id) ? between : outside, storeyOf(entity), entity);
  }
  const storeys = Math.max(1, plan.storeys?.length ?? 1);
  const groups: SourceGroup[] = [];
  for (let storey = 0; storey < storeys; storey++) {
    for (const item of plan.rooms) {
      const list = (item.storey ?? 0) === storey ? byRoom.get(item.id) : undefined;
      if (list) groups.push({ key: `room:${item.id}`, label: item.label, storey, sources: list });
    }
    const doors = between.get(storey);
    if (doors) groups.push({ key: `between:${storey}`, label: 'Entre deux pièces', storey, sources: doors });
    const rest = outside.get(storey);
    if (rest) groups.push({ key: `outside:${storey}`, label: 'Hors des pièces', storey, sources: rest });
  }
  return groups;
}
