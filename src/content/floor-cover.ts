import type { Entity } from './room';

/** The zones laid on the floors of a level (`floor-zones.ts`): thin sheets nothing bumps into, heard all the same (docs/228). */
export const floorCovers = (entities: readonly Entity[]) => entities.filter(entity => entity.structure === 'floor' && !entity.solid && entity.id.startsWith('plan-floorzone-'));

/** The top zone lying at (`x`, `z`) on a floor whose surface is at `y`; undefined where the floor is bare. */
export function coverAt(covers: readonly Entity[], x: number, y: number, z: number): Entity | undefined {
  let top: Entity | undefined;
  for (const sheet of covers) {
    const { position: [cx, cy, cz], size: [width, height, depth] } = sheet;
    const u = (x - cx) / width + 0.5, v = (z - cz) / depth + 0.5;
    if (u < 0 || u > 1 || v < 0 || v > 1 || Math.abs(cy - height / 2 - y) > 0.03) continue;
    if (sheet.colliders && !sheet.colliders.some(({ min, max }) => u >= min[0] && u <= max[0] && v >= min[2] && v <= max[2])) continue;
    if (!top || height >= top.size[1]) top = sheet;
  }
  return top;
}
