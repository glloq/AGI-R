import type { ParticleJet } from '../../content/particles';
import { type AnimationClip, Euler, Group, Matrix4, Mesh, Quaternion, SkinnedMesh, Vector3, type BufferGeometry, type Material, type MeshStandardMaterial, type Object3D } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { readGlbJson, rootNodes } from '../../content/glb-json';
import { MODEL_LIMITS, modelManifestSchema, nodeRole, type ModelManifest } from '../../content/model-manifest';
import {
  DEFAULT_MATERIAL, localMatrix, MESH_ASSET_FORMAT, MESH_ASSET_LIMITS, MESH_ASSET_VERSION, meshAssetSchema, readEmbeddedAsset, summarize, type AssetMaterial, type AssetNode, type AssetResolver, type MeshAsset,
} from '../../content/mesh-asset';
import { fromSoups } from '../../geometry/soup';
import { disposeModel, validateGlb } from '../glb-core';
import { mergedAssetObject, treeAssetObject, type PictureMaps } from './three-asset';
import { manifestColliders } from '../../content/mesh-asset-colliders';
import { bakeLimits, modelledShare, partLayout } from '../../content/mesh-asset-parts';
import { decompose, invert } from '../../geometry/matrix';
import { assetAnimations } from './asset-clips';
import { bindRig, RigReader } from './skeleton';
import { renderedVertices } from '../../geometry/compile';
import { imageBytes, labUvs, materialPictures, namedImage, type MaterialPictures, type PictureKeeper } from './glb-pictures';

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
    role: asset.config.parts.length || asset.skin?.clips.length ? 'articulated' : asset.config.role === 'articulated' ? 'decor' : asset.config.role,
    // The asset's collision boxes (lot M10), as fractions of the box measured above.
    solid: asset.config.solid, axis: asset.config.axis, colliders: manifestColliders(rest, { size, center: summary.center }).boxes,
    // Clips (version 5): the GLB animation of the same name. Their parts leave the parts below:
    // one driver per node, the clip's.
    clips: [...asset.config.clips, ...asset.skin?.clips ?? []].map(clip => ({ id: clip.id, name: clip.id, input: clip.input, ...(clip.positions ? { positions: clip.positions } : {}) })),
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
  let rig: Awaited<ReturnType<typeof bindRig>>;
  try {
    const missing = [...new Set(pieces.flatMap(piece => piece.merged.missing))];
    if (missing.length) throw new Error(`Assets référencés introuvables : ${missing.join(', ')}.`);
    const triangles = pieces.reduce((total, piece) => total + piece.merged.triangles, 0);
    if (!triangles) throw new Error('L’asset ne contient aucune face visible.');
    const grainZones = Object.fromEntries([...zoneIds].map(([material, id]) => [id, material.label]));
    const manifest = zoneIds.size ? { ...sourceManifest, grainZones } : sourceManifest;
    const root = rootWith(source, manifest);
    rig = await bindRig(asset, true);
    if (rig) root.add(rig.root);
    const body = pieces[0]!.merged;
    // The bones carry the body; a moving part keeps its own way.
    if (body.triangles) root.add(rig ? rig.carry(body.object, body.shape, renderedVertices(body.shape)) : body.object);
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
    return { bytes: await writeGlb(root, [...assetAnimations(asset, layout.parts.map(bucket => ({ part: bucket.part, local: bucket.local, name: partNodeName(bucket.part.id) }))), ...rig?.animations ?? []]), manifest, triangles, drawCalls };
  } finally {
    for (const piece of pieces) piece.merged.dispose();
    rig?.dispose();
  }
}

export async function blenderAssetGlb(source: MeshAsset, resolve?: AssetResolver, maps?: PictureMaps) {
  const manifest = assetManifest(source, resolve);
  const asset = bakeLimits(source);
  const rig = await bindRig(asset, false);
  const tree = treeAssetObject(asset, maps, rig);
  try {
    const root = rootWith(source, manifest);
    if (rig) root.add(rig.root);
    root.add(...tree.root.children);
    // Clips as Blender animations, on the parts' own nodes (found by uuid: labels repeat).
    const targets = asset.config.parts.flatMap(part => {
      const node = asset.nodes.find(item => item.id === part.node);
      const object = tree.objects.get(part.node);
      return node && object ? [{ part, local: localMatrix(node), name: object.uuid }] : [];
    });
    return await writeGlb(root, [...assetAnimations(asset, targets), ...rig?.animations ?? []]);
  } finally {
    tree.dispose();
    rig?.dispose();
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

/** Normals of a skinned mesh at rest, in the model's space. */
function restNormals(mesh: SkinnedMesh) {
  const normal = mesh.geometry.getAttribute('normal');
  const position = mesh.geometry.getAttribute('position');
  const out: number[] = [];
  const at = new Vector3();
  const tip = new Vector3();
  for (let v = 0; v < normal.count; v++) {
    at.fromBufferAttribute(position, v);
    tip.fromBufferAttribute(normal, v).multiplyScalar(1e-3).add(at);
    mesh.applyBoneTransform(v, at).applyMatrix4(mesh.matrixWorld);
    mesh.applyBoneTransform(v, tip).applyMatrix4(mesh.matrixWorld);
    out.push(...tip.sub(at).normalize().toArray());
  }
  return out;
}

/** The images of an imported file become the pictures of its zones; what is left out is said. */
async function keepPictures(gltf: GLTF, materials: AssetMaterial[], pictures: ReadonlyMap<number, MaterialPictures>, beyond: ReadonlySet<number>, keeper?: PictureKeeper) {
  const warnings: string[] = [];
  const refused: string[] = [];
  const dropped = new Set<string>();
  let kept = 0;
  let reliefs = 0;
  for (const [index, zone] of pictures) {
    const material = { ...materials[index]! };
    for (const name of zone.dropped) dropped.add(name);
    // The emission of an image lights parts of a zone; as a plain colour it would light it all.
    if (zone.emissiveImage) delete material.emissive;
    if (zone.shine && keeper) {
      const file = await imageBytes(gltf, zone.shine.info);
      const mean = file && await keeper.mean(file.bytes).catch(() => undefined);
      // The factors only scale the image: alone they would say « rough and all metal ».
      material.roughness = mean ? Math.min(1, zone.shine.roughness * mean[1]) : 0.7;
      material.metalness = mean ? Math.min(1, zone.shine.metalness * mean[2]) : 0.1;
    }
    if (zone.shown) {
      try {
        if (!keeper) throw new Error('images non reprises ici');
        const file = await imageBytes(gltf, zone.shown.info);
        if (!file) throw new Error('image introuvable dans le fichier');
        const made = await keeper.keep({ bytes: file.bytes, label: file.name || material.label, tint: zone.shown.tint, alpha: zone.alpha });
        material.color = made.color;
        material.picture = {
          kind: 'image', texture: made.texture, density: 'fine',
          ...(beyond.has(index) && zone.wrap ? { repeat: zone.wrap } : {}), ...(made.cutout ? { cutout: true as const } : {}),
        };
        // Cut out, a leaf or a grille is seen from both sides, as in Blender.
        if (made.cutout && zone.doubleSided) material.doubleSided = true;
        kept++;
      } catch (error) {
        refused.push(`« ${material.label} » (${error instanceof Error ? error.message.replace(/\.$/, '') : 'image refusée'})`);
      }
    }
    if (zone.relief && keeper) {
      try {
        const file = await imageBytes(gltf, zone.relief.info);
        if (!file) throw new Error('image introuvable dans le fichier');
        const made = await keeper.keep({ bytes: file.bytes, label: file.name || `${material.label} relief`, tint: [1, 1, 1], alpha: undefined });
        material.relief = { texture: made.texture, strength: zone.relief.strength, density: 'normal', ...(beyond.has(index) && zone.wrap ? { repeat: zone.wrap } : {}) };
        reliefs++;
      } catch (error) {
        refused.push(`relief de « ${material.label} » (${error instanceof Error ? error.message.replace(/\.$/, '') : 'image refusée'})`);
      }
    }
    materials[index] = material;
  }
  if (kept) warnings.push(`${kept} zone(s) avec leur image : netteté et réglages dans Apparence.`);
  if (reliefs) warnings.push(`${reliefs} zone(s) avec leur relief.`);
  if (refused.length) warnings.push(`Sans image, en couleur unie : ${refused.join(', ')}.`);
  if (dropped.size) warnings.push(`Images laissées de côté : ${[...dropped].join(', ')}.`);
  return warnings;
}

/** Images of a published model absent from this browser: read back from the model, at its game size. */
async function restorePictures(bytes: ArrayBuffer, asset: MeshAsset, keeper: PictureKeeper) {
  const missing: { label: string; texture: string; relief: boolean }[] = [];
  for (const { label, picture, relief } of asset.materials) {
    if (picture?.kind === 'image' && picture.texture.startsWith('tex-') && !await keeper.has(picture.texture)) missing.push({ label, texture: picture.texture, relief: false });
    if (relief && !await keeper.has(relief.texture)) missing.push({ label, texture: relief.texture, relief: true });
  }
  if (!missing.length) return [];
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
  const back: string[] = [];
  const lost: string[] = [];
  for (const { label, texture, relief } of missing) {
    const file = await namedImage(gltf, label, relief);
    const name = relief ? `${label} (relief)` : label;
    const done = file && await keeper.restore(texture, file.bytes, name.slice(0, 40), relief).then(() => true, () => false);
    (done ? back : lost).push(name);
  }
  disposeModel(gltf.scene);
  return [
    ...(back.length ? [`Image reprise du modèle, à sa taille en jeu : ${back.join(', ')}.`] : []),
    ...(lost.length ? [`Image absente de ce navigateur : ${lost.join(', ')}.`] : []),
  ];
}

/**
 * An editable asset from a GLB (Blender, an imported model). `id` and `now` come from the caller.
 * A skeleton is kept beside the shape, which stays free (docs/225, `skeleton.ts`). Morph targets
 * are refused: editing their topology would corrupt them (docs/53 § 12). `keeper` keeps the images of the file (docs/225); without one, a
 * textured zone takes its plain colour and keeps its UVs.
 */
export async function editableFromGlb(bytes: ArrayBuffer, label: string, id: string, now: string, keeper?: PictureKeeper): Promise<{ asset: MeshAsset; warnings: string[]; exact: boolean }> {
  validateGlb(bytes);
  const embedded = embeddedAsset(bytes);
  if (embedded) return { asset: embedded, warnings: keeper ? await restorePictures(bytes, embedded, keeper) : [], exact: true };
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
  const warnings: string[] = [];
  const materials: AssetMaterial[] = [];
  const materialIndex = new Map<Material, number>();
  const nodes: AssetNode[] = [];
  const disposables: { dispose(): void }[] = [];
  gltf.scene.updateMatrixWorld(true);
  const pictures = new Map<number, MaterialPictures>();
  /** Zones whose UVs leave the image: it goes on beyond its edges there. */
  const beyond = new Set<number>();
  let crowded = false;
  let painted = false;
  const meshes: Mesh[] = [];
  gltf.scene.traverse(object => { if (object instanceof Mesh) meshes.push(object); });
  if (meshes.some(mesh => (mesh.geometry as BufferGeometry).morphAttributes.position?.length)) throw new Error('Modèle à morph targets : non éditable dans Meshs. Gardez-le comme modèle importé.');
  const isCollider = (object: Object3D) => nodeRole(object.name, object.userData) === 'collider' || (object.parent !== null && nodeRole(object.parent.name, object.parent.userData) === 'collider');
  // The shape of a rigged model is taken at rest, in one group that carries the skeleton.
  const rig = meshes.some(mesh => mesh instanceof SkinnedMesh) ? new RigReader(gltf, meshes.filter(mesh => !isCollider(mesh))) : undefined;
  if (rig) nodes.push({ id: 'n1', label: 'Squelette', kind: 'group', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] });
  gltf.scene.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const geometry = object.geometry as BufferGeometry;
    disposables.push(geometry);
    const list = Array.isArray(object.material) ? object.material : [object.material];
    const slots = list.map((material: Material) => {
      let index = materialIndex.get(material);
      if (index === undefined) {
        if (materials.length >= MESH_ASSET_LIMITS.materials) { crowded = true; return 0; }
        index = materials.length;
        materials.push(materialOf(material));
        materialIndex.set(material, index);
        const found = materialPictures(gltf, material);
        if (found) pictures.set(index, found);
      }
      return index;
    });
    const collider = isCollider(object);
    const rest = rig && !collider ? rig.add(object) : undefined;
    const skinned = object instanceof SkinnedMesh;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const color = geometry.getAttribute('color');
    const index = geometry.getIndex();
    const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count: index ? index.count : position.count, materialIndex: 0 }];
    const soups = groups.map(group => {
      const all = index ? Array.from(index.array as ArrayLike<number>) : Array.from({ length: position.count }, (_, i) => i);
      const slot = slots[group.materialIndex ?? 0] ?? 0;
      const zone = pictures.get(slot);
      const uv = geometry.getAttribute(zone?.main ? zone.attribute : 'uv');
      const indices = all.slice(group.start, group.start + group.count);
      const uvs = uv ? labUvs(uv.array as ArrayLike<number>, zone?.main) : undefined;
      if (zone?.main && uvs && indices.some(v => [uvs[v * 2]!, uvs[v * 2 + 1]!].some(value => value < -0.002 || value > 1.002))) beyond.add(slot);
      if (zone?.shown && color) painted = true;
      return {
        // A skinned shape is written at rest in the model's space; its normals no longer fit, unless at rest too.
        positions: skinned && rest ? rest.positions : position.array as ArrayLike<number>, indices,
        ...(normal ? { normals: skinned ? restNormals(object) : normal.array as ArrayLike<number> } : {}),
        ...(rest ? { apart: rest.apart } : {}),
        ...(color ? { colors: color.array as ArrayLike<number>, colorSize: color.itemSize } : {}),
        ...(uvs ? { uvs } : {}),
        material: slot,
        // Under an image the faces have no colour of their own: they follow the zone's.
        ...(zone?.shown ? {} : { color: materials[slot]?.color }),
      };
    });
    const mesh = fromSoups(soups);
    // The node keeps its world transform: pivots and placement survive, groups are flattened.
    const p = new Vector3();
    const q = new Quaternion();
    const s = new Vector3();
    (skinned ? new Matrix4() : object.matrixWorld).decompose(p, q, s);
    const e = new Euler().setFromQuaternion(q, 'XYZ');
    const round = (value: number) => Math.round(value * 1e6) / 1e6;
    // A `COL_` box of Blender (or of a Meshs export) comes back as a collision box of the asset.
    nodes.push({
      id: `n${nodes.length + 1}`, label: (typeof object.userData.agirLabel === 'string' ? object.userData.agirLabel : object.name || `Mesh ${nodes.length + 1}`).slice(0, 40) || 'Mesh', kind: 'mesh', ...(rig && !collider ? { parent: 'n1' } : {}),
      position: p.toArray().map(round) as [number, number, number], rotation: [e.x, e.y, e.z].map(value => round((value * 180) / Math.PI)) as [number, number, number],
      scale: s.toArray().map(round) as [number, number, number], mesh, ...(collider ? { collider: true as const } : {}),
    });
  });
  for (const item of disposables) item.dispose();
  if (!nodes.some(node => node.mesh)) throw new Error('Le fichier ne contient aucun mesh.');
  const skeleton = await rig?.finish('n1');
  if (skeleton) {
    const { clips } = skeleton.skin;
    warnings.push(`Squelette gardé (${skeleton.skin.bones} os${clips.length ? `, ${clips.length} animation(s)` : ''}) : la forme se modifie au repos, il la suit.`, ...skeleton.warnings);
  } else if (gltf.animations.length) warnings.push(`${gltf.animations.length} animation(s) ignorée(s) : gardez le modèle importé pour les jouer.`);
  if (nodes.length > MESH_ASSET_LIMITS.nodes) throw new Error(`${nodes.length} meshes : ${MESH_ASSET_LIMITS.nodes} au plus par asset.`);
  if (crowded) warnings.push(`Plus de ${MESH_ASSET_LIMITS.materials} matériaux : les suivants prennent l’aspect du premier.`);
  warnings.push(...await keepPictures(gltf, materials, pictures, beyond, keeper));
  if (painted) warnings.push('Couleurs peintes sous une image : elles ne la teintent pas.');
  const asset = meshAssetSchema.parse({
    format: MESH_ASSET_FORMAT, version: MESH_ASSET_VERSION, id, label: label.slice(0, 40) || 'Modèle', createdAt: now, updatedAt: now,
    origin: { kind: 'glb', ref: label.slice(0, 80) || 'glb' }, materials: materials.length ? materials : [DEFAULT_MATERIAL], nodes, ...(skeleton ? { skin: skeleton.skin } : {}),
  });
  return { asset, warnings, exact: false };
}
