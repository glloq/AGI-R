import { laidOnFloor } from './material-sounds';
import type { Entity } from './room';

/** A zone painted or laid on the floor of a room (`floor-zones.ts`). */
export const isFloorZone = (entity: Entity) => entity.structure === 'floor' && !entity.solid && entity.id.startsWith('plan-floorzone-');
/** What lies on the floors of a level, zones, rugs, gratings, plates: nothing bumps into it, it is heard all the same (docs/228, docs/237). */
export const floorCovers = (entities: readonly Entity[]) => entities.filter(entity => isFloorZone(entity) || laidOnFloor(entity));

/** Where a point is in the box of an entity seen from above, 0 to 1 along its width and its depth, its free turn undone. */
export function inFootprint({ size: [width, , depth], angle }: Pick<Entity, 'size' | 'angle'>, dx: number, dz: number): readonly [u: number, v: number] {
  const turn = (angle ?? 0) * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn);
  return [(dx * cos - dz * sin) / width + 0.5, (dx * sin + dz * cos) / depth + 0.5];
}

/** How far off its floor a cover may lie (m). */
const COVER_GAP = 0.03;

/** The top cover lying at (`x`, `z`) on a floor whose surface is at `y`; undefined where the floor is bare. */
export function coverAt(covers: readonly Entity[], x: number, y: number, z: number): Entity | undefined {
  let top: Entity | undefined;
  for (const sheet of covers) {
    const { position: [cx, cy, cz], size: [, height] } = sheet;
    const [u, v] = inFootprint(sheet, x - cx, z - cz);
    if (u < 0 || u > 1 || v < 0 || v > 1 || Math.abs(cy - height / 2 - y) > COVER_GAP) continue;
    if (sheet.colliders && !sheet.colliders.some(({ min, max }) => u >= min[0] && u <= max[0] && v >= min[2] && v <= max[2])) continue;
    if (!top || cy + height / 2 >= top.position[1] + top.size[1] / 2) top = sheet;
  }
  return top;
}
