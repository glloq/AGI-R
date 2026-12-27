import { roomAtPoint } from './floor-plan';
import { storeyElevation } from './floor-plan-storeys';
import { roomRects } from './room-rects';
import type { Entity, Room } from './room';

/** A robot in a doorway is not in the room yet: the zone stops this far from the walls (m). */
const FROM_WALLS = 0.3;
const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * The zone stretched over the room of the plan it stands in (docs/200): most zones of a level watch
 * a whole room. In a room of several rectangles, the one it stands in. Undefined outside the rooms.
 */
export function zoneOverRoom(room: Pick<Room, 'floorPlan'>, zone: Entity): { readonly zone: Entity; readonly label: string } | undefined {
  const plan = room.floorPlan;
  const [x, y, z] = zone.position;
  const found = plan && roomAtPoint(plan, x, y, z);
  const rect = found && roomRects(found).find(item => x > item.x && x < item.x + item.width && z > item.z && z < item.z + item.depth);
  if (!plan || !found || !rect) return undefined;
  const base = storeyElevation(plan, found.storey ?? 0);
  return { label: found.label, zone: { ...zone,
    position: [round(rect.x + rect.width / 2), round(base + zone.size[1] / 2), round(rect.z + rect.depth / 2)],
    size: [round(Math.max(0.5, rect.width - 2 * FROM_WALLS)), zone.size[1], round(Math.max(0.5, rect.depth - 2 * FROM_WALLS))] } };
}
