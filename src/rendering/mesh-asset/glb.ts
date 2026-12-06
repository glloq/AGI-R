import { Euler, Group, Mesh, Quaternion, SkinnedMesh, Vector3, type BufferGeometry, type Material, type MeshStandardMaterial } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readGlbJson, rootNodes } from '../../content/glb-json';
import { MODEL_LIMITS, modelManifestSchema, type ModelManifest } from '../../content/model-manifest';
import {
  DEFAULT_MATERIAL, MESH_ASSET_LIMITS, meshAssetSchema, readEmbeddedAsset, summarize, type AssetMaterial, type AssetNode, type AssetResolver, type MeshAsset,
} from '../../content/mesh-asset';
import { fromSoups } from '../../geometry/soup';
import { validateGlb } from '../glb-core';
import { mergedAssetObject, treeAssetObject } from './three-asset';

/**
 * GLB exchanges of the Meshs atelier (docs/49 § 12 and § 17):
 * - `compileAssetGlb`: the asset as the game draws it — visible meshes merged per material, the
 *   imported-model manifest and the full editable source in the root node's extras. Stored as a
 *   catalogue model, it goes everywhere a model goes (rooms, room bundles, Player).
 * - `blenderAssetGlb`: the asset's tree (one node per asset node), same extras, to open in Blender.
 * - `editableFromGlb`: back to an editable asset — the embedded source when the file has one
 *   (exact round trip), otherwise the GLB's meshes welded into editable meshes.
 */
async function writeGlb(root: Group) {
  const result = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true });
  if (!(result instanceof ArrayBuffer)) throw new Error('Échec de l’export binaire GLB.');
  return new Uint8Array(result);
}

/** The manifest of a compiled asset: its use in a room, its measured box. */
export function assetManifest(asset: MeshAsset, resolve?: AssetResolver): ModelManifest {
  const summary = summarize(asset, resolve);
  const size = summary.size.map(value => Math.min(MODEL_LIMITS.maxSize, Math.max(MODEL_LIMITS.minSize, value))) as [number, number, number];
  return modelManifestSchema.parse({
    version: 1, label: asset.label, size, center: summary.center,
    // Moving parts are not compiled yet (lot M10): an articulated role has nothing to move.
    role: asset.config.role === 'articulated' ? 'decor' : asset.config.role,
    solid: asset.config.solid, axis: asset.config.axis, colliders: [], parts: [], clips: [],
  });
}

function rootWith(asset: MeshAsset, manifest: ModelManifest) {
  const root = new Group();
  root.name = asset.label.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'asset';
  // Extras on the first root node, as `modelForBlender` writes them (docs/37 § 6).
  root.userData = { agirModel: JSON.stringify(manifest), agirVersion: 1, agirMeshAsset: JSON.stringify(asset) };
  return root;
}

export async function compileAssetGlb(asset: MeshAsset, resolve?: AssetResolver) {
  const manifest = assetManifest(asset, resolve);
  const merged = mergedAssetObject(asset, resolve);
  try {
    if (merged.missing.length) throw new Error(`Assets référencés introuvables : ${merged.missing.join(', ')}.`);
    if (!merged.triangles) throw new Error('L’asset ne contient aucune face visible.');
    const root = rootWith(asset, manifest);
    root.add(merged.object);
    return { bytes: await writeGlb(root), manifest, triangles: merged.triangles, drawCalls: merged.drawCalls };
  } finally {
    merged.dispose();
  }
}

export async function blenderAssetGlb(asset: MeshAsset, resolve?: AssetResolver) {
  const manifest = assetManifest(asset, resolve);
  const tree = treeAssetObject(asset);
  try {
    const root = rootWith(asset, manifest);
    root.add(...tree.root.children);
    return await writeGlb(root);
  } finally {
    tree.dispose();
  }
}

/** The editable source a GLB carries, read from its JSON chunk only (no geometry parsed). */
export function embeddedAsset(bytes: ArrayBuffer | Uint8Array): MeshAsset | undefined {
  try {
    const json = readGlbJson(bytes);
    for (const index of rootNodes(json)) {
      const found = readEmbeddedAsset(json.nodes?.[index]?.extras as Record<string, unknown> | undefined);
      if (found) return found;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function materialOf(material: Material): AssetMaterial {
  const standard = material as Partial<MeshStandardMaterial>;
  const color = standard.color && !(standard.vertexColors) ? standard.color.getHex() : DEFAULT_MATERIAL.color;
  return {
    label: (material.name || 'Matériau').slice(0, 40), color,
    roughness: typeof standard.roughness === 'number' ? Math.min(1, Math.max(0, standard.roughness)) : 0.7,
    metalness: typeof standard.metalness === 'number' ? Math.min(1, Math.max(0, standard.metalness)) : 0.1,
    ...(standard.emissive && standard.emissive.getHex() ? { emissive: standard.emissive.getHex() } : {}),
  };
}

/**
 * An editable asset from a GLB (Blender, an imported model). `id` and `now` come from the caller.
 * Skinned meshes and morph targets are refused: editing their topology would corrupt their
 * weights (docs/49 § 12). Textures are not kept in this version (their UVs are).
 */
export async function editableFromGlb(bytes: ArrayBuffer, label: string, id: string, now: string): Promise<{ asset: MeshAsset; warnings: string[]; exact: boolean }> {
  validateGlb(bytes);
  const embedded = embeddedAsset(bytes);
  if (embedded) return { asset: embedded, warnings: [], exact: true };
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
  const warnings: string[] = [];
  const materials: AssetMaterial[] = [];
  const materialIndex = new Map<Material, number>();
  const nodes: AssetNode[] = [];
  const disposables: { dispose(): void }[] = [];
  gltf.scene.updateMatrixWorld(true);
  let textured = false;
  gltf.scene.traverse(object => {
    if (object instanceof SkinnedMesh) throw new Error('Modèle à squelette : sa topologie ne peut pas être modifiée sans casser ses poids. Gardez-le comme modèle importé.');
    if (!(object instanceof Mesh)) return;
    const geometry = object.geometry as BufferGeometry;
    disposables.push(geometry);
    if (geometry.morphAttributes.position?.length) throw new Error('Modèle à morph targets : non éditable dans Meshs. Gardez-le comme modèle importé.');
    const list = Array.isArray(object.material) ? object.material : [object.material];
    const slots = list.map((material: Material) => {
      if ((material as Partial<MeshStandardMaterial>).map) textured = true;
      let index = materialIndex.get(material);
      if (index === undefined) {
        if (materials.length >= MESH_ASSET_LIMITS.materials) return 0;
        index = materials.length;
        materials.push(materialOf(material));
        materialIndex.set(material, index);
      }
      return index;
    });
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    const uv = geometry.getAttribute('uv');
    const index = geometry.getIndex();
    const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count: index ? index.count : position.count, materialIndex: 0 }];
    const soups = groups.map(group => {
      const all = index ? Array.from(index.array as ArrayLike<number>) : Array.from({ length: position.count }, (_, i) => i);
      return {
        positions: position.array as ArrayLike<number>, indices: all.slice(group.start, group.start + group.count),
        ...(color ? { colors: color.array as ArrayLike<number>, colorSize: color.itemSize } : {}),
        ...(uv ? { uvs: uv.array as ArrayLike<number> } : {}),
        material: slots[group.materialIndex ?? 0] ?? 0,
        color: materials[slots[group.materialIndex ?? 0] ?? 0]?.color,
      };
    });
    const mesh = fromSoups(soups);
    // The node keeps its world transform: pivots and placement survive, groups are flattened.
    const p = new Vector3();
    const q = new Quaternion();
    const s = new Vector3();
    object.matrixWorld.decompose(p, q, s);
    const e = new Euler().setFromQuaternion(q, 'XYZ');
    const round = (value: number) => Math.round(value * 1e6) / 1e6;
    nodes.push({
      id: `n${nodes.length + 1}`, label: (typeof object.userData.agirLabel === 'string' ? object.userData.agirLabel : object.name || `Mesh ${nodes.length + 1}`).slice(0, 40) || 'Mesh', kind: 'mesh',
      position: p.toArray().map(round) as [number, number, number], rotation: [e.x, e.y, e.z].map(value => round((value * 180) / Math.PI)) as [number, number, number],
      scale: s.toArray().map(round) as [number, number, number], mesh,
    });
  });
  for (const item of disposables) item.dispose();
  if (!nodes.length) throw new Error('Le fichier ne contient aucun mesh.');
  if (textured) warnings.push('Les textures ne sont pas reprises dans cette version (lot M08) ; leurs UV le sont.');
  if (gltf.animations.length) warnings.push(`${gltf.animations.length} animation(s) ignorée(s) : gardez le modèle importé pour les jouer.`);
  if (nodes.length > MESH_ASSET_LIMITS.nodes) throw new Error(`${nodes.length} meshes : ${MESH_ASSET_LIMITS.nodes} au plus par asset.`);
  const asset = meshAssetSchema.parse({
    format: 'agi-r-mesh-asset', version: 1, id, label: label.slice(0, 40) || 'Modèle', createdAt: now, updatedAt: now,
    origin: { kind: 'glb', ref: label.slice(0, 80) || 'glb' }, materials: materials.length ? materials : [DEFAULT_MATERIAL], nodes,
  });
  return { asset, warnings, exact: false };
}
