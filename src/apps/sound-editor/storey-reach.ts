import { inRoom, roomFloorY } from '../../content/room-rects';
import { storeyCount, storeyElevation, storeyLabel } from '../../content/floor-plan-storeys';
import type { Entity, FloorPlan } from '../../content/room';

/** What a source reaches of another storey (lot SO-U10), from its height and its reach alone. */
export interface StoreyReach {
  readonly storey: number;
  readonly label: string;
  readonly side: 'above' | 'below';
  /** Its sound gets to the slab between the two storeys: the floor setting matters. */
  readonly touches: boolean;
  /** How far it carries on the floor of that storey, in metres (0: not down or up to it). */
  readonly ground: number;
}

/** The storey a height stands on. */
export function storeyAt(plan: FloorPlan | undefined, height: number) {
  if (!plan) return 0;
  for (let index = storeyCount(plan) - 1; index > 0; index--) if (height >= storeyElevation(plan, index)) return index;
  return 0;
}

/** How far a sound of `reach` carries on a floor `drop` metres above or below its source. */
export const groundReach = (reach: number | undefined, drop: number) =>
  reach === undefined ? Infinity : Math.sqrt(Math.max(0, reach * reach - drop * drop));

/**
 * The other storeys of the level, nearest first, with what the source reaches of each: its sound
 * touches a slab when its reach gets to the floor above, or under its own floor; it is heard on a
 * storey when it carries down (or up) to the floor the robot stands on there.
 */
export function storeyReach(plan: FloorPlan | undefined, source: Pick<Entity, 'position' | 'soundReach'>): StoreyReach[] {
  if (!plan) return [];
  const [, height] = source.position;
  const reach = source.soundReach;
  const own = storeyAt(plan, height);
  const list: StoreyReach[] = [];
  for (let storey = 0; storey < storeyCount(plan); storey++) {
    if (storey === own) continue;
    const floor = storeyElevation(plan, storey);
    const above = storey > own;
    // Upwards the slab is the floor of that storey; downwards, the floor of the storey just over it.
    const slab = above ? floor : storeyElevation(plan, storey + 1);
    list.push({
      storey, label: storeyLabel(plan, storey), side: above ? 'above' : 'below',
      touches: reach === undefined || Math.abs(slab - height) < reach,
      ground: groundReach(reach, floor - height),
    });
  }
  return list.sort((a, b) => Math.abs(a.storey - own) - Math.abs(b.storey - own));
}

/** The floor under a point of a storey: a room set in the air has its own (docs/219). */
export function floorUnder(plan: FloorPlan, storey: number, x: number, z: number): number {
  return storeyElevation(plan, storey) + roomFloorY(plan.rooms.find(room => (room.storey ?? 0) === storey && inRoom(room, x, z)));
}
