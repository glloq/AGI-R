import type { ParticleJet } from '../../content/particles';
import { type AnimationClip, Euler, Group, Mesh, Quaternion, SkinnedMesh, Vector3, type BufferGeometry, type Material, type MeshStandardMaterial } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readGlbJson, rootNodes } from '../../content/glb-json';
import { MODEL_LIMITS, modelManifestSchema, nodeRole, type ModelManifest } from '../../content/model-manifest';
import {
  DEFAULT_MATERIAL, localMatrix, MESH_ASSET_FORMAT, MESH_ASSET_LIMITS, MESH_ASSET_VERSION, meshAssetSchema, readEmbeddedAsset, summarize, type AssetMaterial, type AssetNode, type AssetResolver, type MeshAsset,
} from '../../content/mesh-asset';
import { fromSoups } from '../../geometry/soup';
import { validateGlb } from '../glb-core';
import { mergedAssetObject, treeAssetObject, type PictureMaps } from './three-asset';
import { manifestColliders } from '../../content/mesh-asset-colliders';
import { bakeLimits, modelledShare, partLayout } from '../../content/mesh-asset-parts';
import { decompose, invert } from '../../geometry/matrix';
import { assetAnimations } from './asset-clips';

/**
 * GLB exchanges of the Meshs atelier (docs/53 § 12 and § 17):
 * - `compileAssetGlb`: the asset as the game draws it — visible meshes merged per material, the
 *   imported-model manifest and the full editable source in the root node's extras. Stored as a
 *   catalogue model, it goes everywhere a model goes (rooms, room bundles, Player).
 * - `blenderAssetGlb`: the asset's tree (one node per asset node), same extras, to open in Blender.
 * - `editableFromGlb`: back to an editable asset — the embedded source when the file has one
 *   (exact round trip), otherwise the GLB's meshes welded into editable meshes.
 */
async function writeGlb(root: Group, animations: AnimationClip[] = []) {
  const result = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true, animations });
  if (!(result instanceof ArrayBuffer)) throw new Error('Échec de l’export binaire GLB.');
  return new Uint8Array(result);
}

/** The object of the level a jet follows stays in that level: in a model, the jet always flows. */
function withoutSource(jet: ParticleJet): ParticleJet {
  const free = { ...jet };
  if (jet.when === 'signal') delete free.when;
  delete free.on;
  return free;
}

/** The manifest of a compiled asset: its use in a room, its measured box. */
export function assetManifest(asset: MeshAsset, resolve?: AssetResolver): ModelManifest {
  // Measured at rest as the GLB holds it: the parts at their `min` (lot AR-1).
  const rest = bakeLimits(asset);
  const summary = summarize(rest, resolve);
  const clipped = new Set(asset.config.clips.flatMap(clip => clip.parts));
  const size = summary.size.map(value => Math.min(MODEL_LIMITS.maxSize, Math.max(MODEL_LIMITS.minSize, value))) as [number, number, number];
  return modelManifestSchema.parse({
    version: 1, label: asset.label, size, center: summary.center,
    // Moving parts (lot M10) make an articulated model; without any, « articulé » has nothing to move.
    role: asset.config.parts.length ? 'articulated' : asset.config.role === 'articulated' ? 'decor' : asset.config.role,
    // The asset's collision boxes (lot M10), as fractions of the box measured above.
    solid: asset.config.solid, axis: asset.config.axis, colliders: manifestColliders(rest, { size, center: summary.center }).boxes,
    // Clips (version 5): the GLB animation of the same name. Their parts leave the parts below:
    // one driver per node, the clip's.
    clips: asset.config.clips.map(clip => ({ id: clip.id, name: clip.id, input: clip.input, ...(clip.positions ? { positions: clip.positions } : {}) })),
    // Liaisons (lot AR-1): a part with a `min` rests there in the GLB (`bakeLimits`); the rig moves
    // it by the span from `min` to its high end, `min` says where the author's scale starts.
    parts: asset.config.parts.filter(part => !clipped.has(part.id)).map(part => ({
      id: part.id, node: partNodeName(part.id), kind: part.kind, axis: part.axis, travel: part.min ? Math.round((part.travel - part.min) * 1e6) / 1e6 : part.travel,
      ...(part.min ? { min: part.min } : {}), ...(part.rest && part.input === 'value' && modelledShare(part) ? { rest: Math.round(modelledShare(part) * 1e6) / 1e6 } : {}), input: part.input, seconds: part.seconds, ...(part.positions ? { positions: part.positions } : {}),
    })),
    ...(asset.config.particles?.length ? { particles: asset.config.particles.map(withoutSource) } : {}),
  });
}

/** The GLB node of a moving part (also marked `agirPart` in its extras, which the rig reads first). */
export const partNodeName = (id: string) => `PIVOT_${id}`;

function rootWith(asset: MeshAsset, manifest: ModelManifest) {
  const root = new Group();
  root.name = asset.label.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'asset';
  // Extras on the first root node, as `modelForBlender` writes them (docs/37 § 6).
  root.userData = { agirModel: JSON.stringify(manifest), agirVersion: 1, agirMeshAsset: JSON.stringify(asset) };
  return root;
}

/**
 * The asset as the game draws it. Without moving parts: every visible mesh merged per material
 * under the root. With parts (lot M10): the fixed body merged as one mesh, and each part as a
 * node `PIVOT_<id>` at its rest transform (relative to the part carrying it), holding its own
 * pieces merged in its frame — the room's rig turns or slides that node about its origin.
 */
export async function compileAssetGlb(source: MeshAsset, resolve?: AssetResolver, maps?: PictureMaps) {
  const sourceManifest = assetManifest(source, resolve);
  // The parts at their `min` (lot AR-1): what the GLB holds; the source rides along unchanged.
  const asset = bakeLimits(source);
  const zoneIds = new Map<AssetMaterial, string>();
  const zoneOf = (material: AssetMaterial) => {
    let id = zoneIds.get(material);
    if (id === undefined && zoneIds.size < MODEL_LIMITS.meshes) zoneIds.set(material, id = String(zoneIds.size));
    return id;
  };
  const layout = partLayout(asset);
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const pieces = [
    { id: undefined as string | undefined, merged: mergedAssetObject(asset, resolve, layout.parts.length ? { nodes: new Set(layout.meshesOf.get(undefined) ?? []), base: identity } : undefined, maps, undefined, zoneOf) },
    ...layout.parts.map(bucket => ({ id: bucket.part.id, merged: mergedAssetObject(asset, resolve, { nodes: new Set(layout.meshesOf.get(bucket.part.id) ?? []), base: invert(bucket.world) }, maps, undefined, zoneOf) })),
  ];
  try {
    const missing = [...new Set(pieces.flatMap(piece => piece.merged.missing))];
    if (missing.length) throw new Error(`Assets référencés introuvables : ${missing.join(', ')}.`);
    const triangles = pieces.reduce((total, piece) => total + piece.merged.triangles, 0);
    if (!triangles) throw new Error('L’asset ne contient aucune face visible.');
    const grainZones = Object.fromEntries([...zoneIds].map(([material, id]) => [id, material.label]));
    const manifest = zoneIds.size ? { ...sourceManifest, grainZones } : sourceManifest;
    const root = rootWith(source, manifest);
    if (pieces[0]!.merged.triangles) root.add(pieces[0]!.merged.object);
    const groups = new Map<string, Group>();
    for (const bucket of layout.parts) {
      const group = new Group();
      group.name = partNodeName(bucket.part.id);
      group.userData = { agirPart: bucket.part.id };
      const { position, rotation, scale } = decompose(bucket.local);
      group.position.fromArray(position);
      group.rotation.set(...(rotation.map(value => (value * Math.PI) / 180) as [number, number, number]), 'XYZ');
      group.scale.fromArray(scale);
      const piece = pieces.find(item => item.id === bucket.part.id)!.merged;
      if (piece.triangles) {
        piece.object.name = `${group.name}_mesh`;
        group.add(piece.object);
      }
      (bucket.parent ? groups.get(bucket.parent)! : root).add(group);
      groups.set(bucket.part.id, group);
    }
    const drawCalls = pieces.reduce((total, piece) => total + piece.merged.drawCalls, 0);
    return { bytes: await writeGlb(root, assetAnimations(asset, layout.parts.map(bucket => ({ part: bucket.part, local: bucket.local, name: partNodeName(bucket.part.id) })))), manifest, triangles, drawCalls };
  } finally {
    for (const piece of pieces) piece.merged.dispose();
  }
}

export async function blenderAssetGlb(source: MeshAsset, resolve?: AssetResolver) {
  const manifest = assetManifest(source, resolve);
  const asset = bakeLimits(source);
  const tree = treeAssetObject(asset);
  try {
    const root = rootWith(source, manifest);
    root.add(...tree.root.children);
    // Clips as Blender animations, on the parts' own nodes (found by uuid: labels repeat).
    const targets = asset.config.parts.flatMap(part => {
      const node = asset.nodes.find(item => item.id === part.node);
      const object = tree.objects.get(part.node);
      return node && object ? [{ part, local: localMatrix(node), name: object.uuid }] : [];
    });
    return await writeGlb(root, assetAnimations(asset, targets));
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
 * weights (docs/53 § 12). Textures are not kept in this version (their UVs are).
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
    // A `COL_` box of Blender (or of a Meshs export) comes back as a collision box of the asset.
    const collider = nodeRole(object.name, object.userData) === 'collider' || (object.parent !== null && nodeRole(object.parent.name, object.parent.userData) === 'collider');
    nodes.push({
      id: `n${nodes.length + 1}`, label: (typeof object.userData.agirLabel === 'string' ? object.userData.agirLabel : object.name || `Mesh ${nodes.length + 1}`).slice(0, 40) || 'Mesh', kind: 'mesh',
      position: p.toArray().map(round) as [number, number, number], rotation: [e.x, e.y, e.z].map(value => round((value * 180) / Math.PI)) as [number, number, number],
      scale: s.toArray().map(round) as [number, number, number], mesh, ...(collider ? { collider: true as const } : {}),
    });
  });
  for (const item of disposables) item.dispose();
  if (!nodes.length) throw new Error('Le fichier ne contient aucun mesh.');
  if (textured) warnings.push('Les textures ne sont pas reprises dans cette version (lot M08) ; leurs UV le sont.');
  if (gltf.animations.length) warnings.push(`${gltf.animations.length} animation(s) ignorée(s) : gardez le modèle importé pour les jouer.`);
  if (nodes.length > MESH_ASSET_LIMITS.nodes) throw new Error(`${nodes.length} meshes : ${MESH_ASSET_LIMITS.nodes} au plus par asset.`);
  const asset = meshAssetSchema.parse({
    format: MESH_ASSET_FORMAT, version: MESH_ASSET_VERSION, id, label: label.slice(0, 40) || 'Modèle', createdAt: now, updatedAt: now,
    origin: { kind: 'glb', ref: label.slice(0, 80) || 'glb' }, materials: materials.length ? materials : [DEFAULT_MATERIAL], nodes,
  });
  return { asset, warnings, exact: false };
}
