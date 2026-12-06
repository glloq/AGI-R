import { bounds, type Vec3 } from '../geometry/mesh';
import { applyMatrix } from '../geometry/operations';
import { hiddenInTree, meshOf, worldMatrix, type MeshAsset } from './mesh-asset';
import { MODEL_LIMITS, type ModelManifest } from './model-manifest';

/**
 * Collision boxes of a Meshs asset (lot M10, docs/49 § 7.7). A mesh node marked `collider` is not
 * drawn: its box, in the asset's space, becomes one of the published model's collision boxes,
 * written as fractions of the model's visible box like the `COL_` boxes of an imported model
 * (`rendering/imported-model.ts`). The engine collides axis-aligned boxes only: a turned collider
 * counts by the box around it.
 *
 * The engine reads them on a fixed, solid decor only (docs/37 § 4): on an articulated model, an
 * object that is not solid or another role, the entity's own box is the collision. They are then
 * kept in the asset and reported as unused, never silently dropped.
 */
export interface ColliderBox { node: string; min: Vec3; max: Vec3 }

/** The visible collider nodes' boxes, in the asset's space (hidden ones are left out, as hidden pieces are). */
export function colliderBoxes(asset: MeshAsset): ColliderBox[] {
  const boxes: ColliderBox[] = [];
  for (const node of asset.nodes) {
    if (!node.collider || hiddenInTree(asset, node.id)) continue;
    const mesh = meshOf(asset, node);
    const box = mesh ? bounds(applyMatrix(mesh, worldMatrix(asset, node.id))) : undefined;
    if (box) boxes.push({ node: node.id, min: box.min, max: box.max });
  }
  return boxes;
}

/** Why the collision boxes are not used by the published model (undefined: they are). */
export function collidersUnused(asset: Pick<MeshAsset, 'config'>): string | undefined {
  if (asset.config.parts.length) return 'un modèle à pièces mobiles se heurte par sa boîte (règle du moteur)';
  if (!asset.config.solid) return 'l’objet n’est pas solide';
  if (asset.config.role !== 'decor' && asset.config.role !== 'articulated') return 'seul un décor fixe a des boîtes de collision (règle du moteur)';
  return undefined;
}

/**
 * The manifest's collision boxes: each box as fractions of the model's box (`size` around
 * `center`), clamped to it — what sticks out is counted in `outside`. Empty boxes (a flat sheet)
 * are left out and counted in `flat`.
 */
export function manifestColliders(asset: MeshAsset, box: Pick<ModelManifest, 'size' | 'center'>) {
  const found = colliderBoxes(asset);
  const unused = collidersUnused(asset);
  if (unused || !found.length) return { boxes: [] as ModelManifest['colliders'], found: found.length, outside: 0, flat: 0, ...(unused && found.length ? { unused } : {}) };
  const low = box.center.map((value, k) => value - box.size[k]! / 2);
  let outside = 0;
  let flat = 0;
  const boxes: { min: Vec3; max: Vec3 }[] = [];
  for (const item of found.slice(0, MODEL_LIMITS.colliders)) {
    const fraction = (value: number, k: number) => {
      const raw = (value - low[k]!) / box.size[k]!;
      return Math.round(Math.min(1, Math.max(0, raw)) * 1e6) / 1e6;
    };
    const min = item.min.map(fraction) as Vec3;
    const max = item.max.map(fraction) as Vec3;
    if (item.min.some((value, k) => value < low[k]! - 1e-6) || item.max.some((value, k) => value > low[k]! + box.size[k]! + 1e-6)) outside++;
    if (min.some((value, k) => value >= max[k]!)) { flat++; continue; }
    boxes.push({ min, max });
  }
  return { boxes, found: found.length, outside, flat };
}
