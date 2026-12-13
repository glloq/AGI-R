import type { PlanObject } from '../plan/render';
import type { Room } from '../../content/room';

/** As tall as a wall: what the sound rule also asks of a piece of decor to hold a sound back. */
export const TALL_OBJECT = 1.5;

/**
 * The furniture and objects of one storey for the plan (lot SO-U10): every solid thing that is not
 * part of the building, as the rectangle of its box seen from above. Shown only: the plan of the
 * sounds moves none of them. `tall` tells the ones that stand as high as a wall from the low ones.
 */
export function planObjects(room: Room, floor: number, ceiling = Infinity): PlanObject[] {
  return room.entities.flatMap(entity => {
    if (!entity.solid || entity.structure !== undefined) return [];
    const [x, y, z] = entity.position;
    const [width, height, depth] = entity.size;
    const bottom = y - height / 2;
    if (bottom < floor - 0.3 || bottom >= ceiling - 0.3) return [];
    return [{ x, z, width, depth, angle: entity.angle ?? 0, color: entity.color ?? '#9aa0a4', tall: y + height / 2 - floor >= TALL_OBJECT }];
  });
}
