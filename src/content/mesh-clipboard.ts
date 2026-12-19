import { compact, type EditableMesh, type MeshFace } from '../geometry/mesh';
import { decompose, invert } from '../geometry/matrix';
import { applyMatrix } from '../geometry/operations';
import { addMaterial, addMeshNode, editMesh } from './mesh-asset-edit';
import { MESH_ASSET_LIMITS, meshOf, nextNodeId, subtree, worldMatrix, checkMeshAsset, type AssetMaterial, type AssetNode, type MeshAsset } from './mesh-asset';

/**
 * Copier / coller of the Meshs atelier (docs/106 § MESHS-5): what Ctrl + C keeps, pasted with
 * Ctrl + V into the same mesh, another element or another tab's asset. Pure data: the clip holds
 * its geometry in world space and its own materials, so it never points into the asset it came
 * from (that asset may be closed or changed when the clip is pasted).
 */
export type MeshClip =
  | { kind: 'faces'; label: string; mesh: EditableMesh; materials: AssetMaterial[] }
  | { kind: 'nodes'; nodes: AssetNode[]; roots: string[]; materials: AssetMaterial[] };

/** The materials a set of meshes uses, renumbered 0…n, and the meshes with the new numbers. */
function ownMaterials(asset: MeshAsset, meshes: readonly EditableMesh[]) {
  const used = [...new Set(meshes.flatMap(mesh => mesh.faces.map(face => face.material)))].sort((a, b) => a - b);
  const index = new Map(used.map((material, i) => [material, i]));
  const renumber = (mesh: EditableMesh): EditableMesh => ({ ...mesh, faces: mesh.faces.map(face => ({ ...face, material: index.get(face.material)! })) });
  const fallback: AssetMaterial = { label: 'Matériau', color: 0xb0b0b0, roughness: 0.7, metalness: 0.1 };
  return { materials: used.map(material => structuredClone(asset.materials[material] ?? fallback)), renumber };
}

/** Copies faces of a mesh element (with their own vertices), in world space. */
export function copyFaces(asset: MeshAsset, id: string, faceIds: readonly number[]): MeshClip {
  const node = asset.nodes.find(item => item.id === id);
  const mesh = node && meshOf(asset, node);
  if (!node || !mesh) throw new Error('Cet élément n’a pas de géométrie à copier.');
  const chosen = new Set(faceIds);
  const part = compact({ ...mesh, faces: mesh.faces.filter(face => chosen.has(face.id)) }).mesh;
  if (!part.faces.length) throw new Error('Choisissez les faces à copier (ou des points, des arêtes qui ferment des faces).');
  const world = applyMatrix(part, worldMatrix(asset, id));
  const { materials, renumber } = ownMaterials(asset, [world]);
  return { kind: 'faces', label: node.label, mesh: renumber(world), materials };
}

/**
 * Copies elements with what they hold. The top-most ones keep their place in the world (their
 * parent is not copied); a linked copy takes its own geometry (the original may not be pasted
 * with it).
 */
export function copyNodes(asset: MeshAsset, ids: readonly string[]): MeshClip {
  const roots = ids.filter(id => !ids.some(other => other !== id && subtree(asset, other).includes(id)));
  if (!roots.length) throw new Error('Choisissez d’abord un élément.');
  const nodes: AssetNode[] = [];
  for (const root of roots) {
    for (const id of subtree(asset, root)) {
      const node = asset.nodes.find(item => item.id === id)!;
      const { link: _link, mesh: _mesh, ...base } = node;
      void _link; void _mesh;
      const mesh = node.kind === 'mesh' && !node.asset ? meshOf(asset, node) : undefined;
      const copy: AssetNode = { ...structuredClone(base), ...(mesh ? { mesh } : {}) };
      if (id === root) {
        delete copy.parent;
        Object.assign(copy, decompose(worldMatrix(asset, id)));
      }
      nodes.push(copy);
    }
  }
  const meshes = nodes.flatMap(node => (node.mesh ? [node.mesh] : []));
  const { materials, renumber } = ownMaterials(asset, meshes);
  return { kind: 'nodes', roots, materials, nodes: nodes.map(node => (node.mesh ? { ...node, mesh: renumber(node.mesh) } : node)) };
}

/** The clip's materials in `asset`: an identical material is reused, another one added. */
function placeMaterials(asset: MeshAsset, materials: readonly AssetMaterial[]) {
  let next = asset;
  const index: number[] = [];
  for (const material of materials) {
    const same = JSON.stringify(material);
    const found = next.materials.findIndex(item => JSON.stringify(item) === same);
    if (found >= 0) { index.push(found); continue; }
    const added = addMaterial(next, material);
    next = added.asset;
    index.push(added.index);
  }
  const renumber = (mesh: EditableMesh): EditableMesh => ({ ...mesh, faces: mesh.faces.map(face => ({ ...face, material: index[face.material] ?? 0 })) });
  return { asset: next, renumber };
}

export type Pasted = { asset: MeshAsset; into: string; faces: number[] } | { asset: MeshAsset; nodes: string[] };

/**
 * Pastes a clip at the place it was copied from. Faces go into the mesh element `into` (in its
 * own space, new face ids) when it is given, else into a new element; elements are added at the
 * root of the asset, with new ids.
 */
export function pasteClip(asset: MeshAsset, clip: MeshClip, into?: string): Pasted {
  const placed = placeMaterials(asset, clip.materials);
  let next = placed.asset;
  if (clip.kind === 'faces') {
    const mesh = placed.renumber(clip.mesh);
    if (into === undefined) {
      const added = addMeshNode(next, mesh, `${clip.label} copie`);
      return { asset: added.asset, nodes: [added.id] };
    }
    const local = applyMatrix(mesh, invert(worldMatrix(next, into)));
    const made: number[] = [];
    next = editMesh(next, into, target => {
      const base = target.positions.length / 3;
      let nextFace = target.nextFace;
      const faces: MeshFace[] = local.faces.map(face => {
        made.push(nextFace);
        return { ...face, id: nextFace++, verts: face.verts.map(v => v + base) };
      });
      return { positions: [...target.positions, ...local.positions], faces: [...target.faces, ...faces], nextFace };
    });
    return { asset: next, into, faces: made };
  }
  if (next.nodes.length + clip.nodes.length > MESH_ASSET_LIMITS.nodes) throw new Error(`Au plus ${MESH_ASSET_LIMITS.nodes} éléments par asset : fusionnez ou groupez dans un autre asset.`);
  const ids = new Map<string, string>();
  const made: AssetNode[] = [];
  for (const node of clip.nodes) {
    const id = nextNodeId({ nodes: [...next.nodes, ...made] });
    ids.set(node.id, id);
    made.push({ ...node, id, ...(node.parent ? { parent: ids.get(node.parent)! } : {}), ...(node.mesh ? { mesh: placed.renumber(node.mesh) } : {}) });
  }
  next = { ...next, nodes: [...next.nodes, ...made] };
  checkMeshAsset(next);
  return { asset: next, nodes: clip.roots.map(root => ids.get(root)!) };
}

