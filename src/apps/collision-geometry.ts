import { kitAssetFor } from '../content/asset-kit';
import { bakeColliders, type BakedLod } from '../content/collision-bake';
import { localSize, orientationMatrix, visualQuarterTurns } from '../content/room-edit';
import type { Entity } from '../content/room';
import { buildKitAsset } from '../rendering/kit/build';

/**
 * Geometry for baking collisions (Config Mesh, ADR 0079): the triangles of a kit model as the room
 * shows it, turned to world axes and centred on the entity. Editor only: the runtime never meshes.
 * An imported model or a box painted with materials has no kit mesh to follow (its COL_ boxes or
 * its box are its collisions).
 */
export function hasBakeGeometry(entity: Entity) {
  return entity.model !== undefined && !entity.importedModel && !entity.surface;
}

export function kitTriangles(entity: Entity): number[] | undefined {
  if (!hasBakeGeometry(entity)) return undefined;
  const size = localSize(entity);
  const { body, light } = buildKitAsset(kitAssetFor(entity), { size, color: entity.color, ...(entity.slope ? { slope: entity.slope } : {}) });
  const matrix = entity.tilt ? orientationMatrix(entity) : undefined;
  const quarters = visualQuarterTurns(entity);
  const out: number[] = [];
  for (const mesher of [body, light]) {
    const p = mesher.positions;
    for (let i = 0; i + 2 < p.length; i += 3) {
      let x = p[i]!, y = p[i + 1]!, z = p[i + 2]!;
      // Same turns as the drawn model (kit/scene.ts, BatchBuffer.append).
      if (matrix) [x, y, z] = [matrix[0]! * x + matrix[1]! * y + matrix[2]! * z, matrix[3]! * x + matrix[4]! * y + matrix[5]! * z, matrix[6]! * x + matrix[7]! * y + matrix[8]! * z];
      else for (let q = 0; q < quarters; q++) [x, z] = [z, -x];
      out.push(x, y, z);
    }
  }
  return out;
}

/** Baked collision boxes of an entity for a geometric LOD, or undefined without a kit mesh. */
export function bakeEntity(entity: Entity, lod: BakedLod) {
  const triangles = kitTriangles(entity);
  return triangles ? bakeColliders(triangles, entity.size, lod) : undefined;
}
