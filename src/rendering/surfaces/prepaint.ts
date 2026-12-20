import { surfaceMaterials, type ProceduralMaterialId } from '../../content/surface-materials';
import { prepaintSurfaces } from './procedural';

/**
 * The procedural surfaces a room names (`material` of its surfaces and faces, kept as `id` or
 * `id|roughness|…`): every string of the document whose first part is one of them.
 */
export function roomSurfaceIds(room: unknown): ProceduralMaterialId[] {
  const found = new Set<ProceduralMaterialId>();
  const visit = (value: unknown) => {
    if (typeof value === 'string') {
      const id = value.split('|', 1)[0]!;
      if (Object.hasOwn(surfaceMaterials, id)) found.add(id as ProceduralMaterialId);
    } else if (Array.isArray(value)) for (const item of value) visit(item);
    else if (value && typeof value === 'object') for (const item of Object.values(value)) visit(item);
  };
  visit(room);
  return [...found];
}

/**
 * Behind the Neural Boot (docs/121, BOOT-1): the room's surface pictures painted one by one, the
 * boot drawing between two, before the room's build (which would paint them all in one frozen task).
 */
export function prepaintRoom(room: unknown, gap: () => Promise<void>) {
  return prepaintSurfaces(roomSurfaceIds(room), gap);
}
