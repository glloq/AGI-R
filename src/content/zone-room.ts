import { roomAtPoint } from './floor-plan';
import { storeyElevation } from './floor-plan-storeys';
import { createPiece } from './pieces';
import { roomFloorY, roomRects } from './room-rects';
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
  const base = storeyElevation(plan, found.storey ?? 0) + roomFloorY(found);
  return { label: found.label, zone: { ...zone,
    position: [round(rect.x + rect.width / 2), round(base + zone.size[1] / 2), round(rect.z + rect.depth / 2)],
    size: [round(Math.max(0.5, rect.width - 2 * FROM_WALLS)), zone.size[1], round(Math.max(0.5, rect.depth - 2 * FROM_WALLS))] } };
}

/**
 * docs/219: « R-01 entre dans “Hall” » needs a zone over that room. The one already laid there, else a
 * new one; a room of several rectangles is watched over its largest. Undefined for an unknown room.
 */
export function zoneWatching(room: Pick<Room, 'entities' | 'floorPlan' | 'robotScale'>, roomId: string): { readonly zone: Entity; readonly made: boolean } | undefined {
  const plan = room.floorPlan;
  const found = plan?.rooms.find(item => item.id === roomId);
  if (!plan || !found) return undefined;
  const rect = [...roomRects(found)].sort((a, b) => b.width * b.depth - a.width * a.depth)[0]!;
  const fresh = createPiece(room, 'zone', rect.x + rect.width / 2, rect.z + rect.depth / 2);
  const y = storeyElevation(plan, found.storey ?? 0) + roomFloorY(found) + fresh.size[1] / 2;
  const over = zoneOverRoom(room, { ...fresh, position: [fresh.position[0], y, fresh.position[2]] });
  if (!over) return undefined;
  const near = (a: readonly number[], b: readonly number[]) => a.every((value, k) => k === 1 || Math.abs(value - b[k]!) < 0.05);
  const same = room.entities.find(item => item.mechanism?.type === 'zone' && !item.mechanism.pit && !item.mechanism.checkpoint && !item.structure
    && Math.abs(item.position[1] - y) < 1 && near(item.position, over.zone.position) && near(item.size, over.zone.size));
  return same ? { zone: same, made: false } : { zone: { ...over.zone, label: `Pièce · ${found.label}`.slice(0, 80) }, made: true };
}
