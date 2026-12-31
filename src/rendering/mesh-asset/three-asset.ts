import {
  BufferAttribute, BufferGeometry, DoubleSide, FrontSide, Group, Matrix4, Mesh, MeshStandardMaterial, Vector2, type Material, type Object3D, type Texture,
} from 'three';
import type { BoundRig } from './skeleton';
import type { GrainTextures } from '../material-grain';
import { compileMesh, renderedVertices, type CompiledMesh } from '../../geometry/compile';
import type { EditableMesh } from '../../geometry/mesh';
import { applyReflectivity } from '../surfaces/reflectivity';
import { flattenAsset, meshOf, worldMatrix, type AssetMaterial, type AssetResolver, type MeshAsset } from '../../content/mesh-asset';

/**
 * Three.js side of an asset (docs/53 § 11): compiled groups become one BufferGeometry per mesh
 * (one draw call per material), materials are shared per asset material. Typed arrays of the
 * compiler are used as they are (no copy).
 */
export function materialFor(material: AssetMaterial, maps?: PictureMaps, grains?: GrainTextures) {
  const map = material.picture ? maps?.(material) : undefined;
  const relief = material.relief ? maps?.(material, 'relief') : undefined;
  // Colours are in the vertices (faces, corners); the material only shades them. A panel's picture
  // (lot MR-6) carries its own colours: its vertices are white in the game file (`mergedAssetObject`).
  const made = new MeshStandardMaterial({
    color: 0xffffff, vertexColors: !map, roughness: material.roughness, ...(map ? { map } : {}),
    ...(map && material.picture?.kind === 'image' && material.picture.cutout ? { alphaTest: 0.5 } : {}),
    ...(relief ? { normalMap: relief, normalScale: new Vector2(material.relief!.strength, material.relief!.strength) } : {}),
    ...(material.emissive === undefined ? {} : { emissive: material.emissive, emissiveIntensity: 1 }),
    side: material.doubleSided ? DoubleSide : FrontSide, name: material.label,
  });
  // « Reflectivity » (greg, q. 890), saved as `metalness`: the zone keeps its colour, its highlight grows.
  applyReflectivity(made, material.metalness);
  if (material.grain && material.grain.level !== 'off' && !material.picture && !material.relief && material.emissive === undefined) {
    made.userData.agirMaterialGrain = material.grain;
    grains?.apply(made, material.grain);
  }
  return made;
}

/** One geometry from compiled groups; `faceOfTriangle` follows the index order. */
export function geometryOf(compiled: CompiledMesh) {
  const geometry = new BufferGeometry();
  const corners = compiled.renderVertices;
  const positions = new Float32Array(corners * 3);
  const normals = new Float32Array(corners * 3);
  const colors = new Float32Array(corners * 3);
  const withUv = compiled.groups.some(group => group.uvs);
  const uvs = withUv ? new Float32Array(corners * 2) : undefined;
  const indices = corners > 65535 ? new Uint32Array(compiled.triangles * 3) : new Uint16Array(compiled.triangles * 3);
  const faceOfTriangle = new Int32Array(compiled.triangles);
  let vertexBase = 0;
  let indexBase = 0;
  for (const group of compiled.groups) {
    positions.set(group.positions, vertexBase * 3);
    normals.set(group.normals, vertexBase * 3);
    colors.set(group.colors, vertexBase * 3);
    if (uvs && group.uvs) uvs.set(group.uvs, vertexBase * 2);
    for (let i = 0; i < group.indices.length; i++) indices[indexBase + i] = group.indices[i]! + vertexBase;
    faceOfTriangle.set(group.faceOfTriangle, indexBase / 3);
    geometry.addGroup(indexBase, group.indices.length, group.material);
    vertexBase += group.positions.length / 3;
    indexBase += group.indices.length;
  }
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  if (uvs) geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return { geometry, faceOfTriangle };
}

export function compileFor(mesh: EditableMesh, materials: readonly AssetMaterial[]) {
  return compileMesh(mesh, { materialColor: index => materials[index]?.color ?? 0x8fa3ad });
}

/**
 * The asset as one object for export or the game: every visible mesh in the asset's space, merged
 * per material (static fusion: one draw call per material, docs/53 § 10.3). References to other
 * assets are expanded; their materials stay theirs. `only`: some nodes, in the frame `base` (the
 * pieces of one moving part, in its node's space).
 */
/** The drawn picture of a panel material (lot MR-6), or its relief, when one is ready. */
export type PictureMaps = (material: AssetMaterial, part?: 'relief') => Texture | undefined;

export function mergedAssetObject(asset: MeshAsset, resolve?: AssetResolver, only?: { nodes: ReadonlySet<string>; base: readonly number[] }, maps?: PictureMaps, grains?: GrainTextures, zoneOf?: (material: AssetMaterial) => string | undefined) {
  const { meshes, missing } = flattenAsset(asset, resolve, 0, only);
  const materialKeys: AssetMaterial[] = [];
  const keyOf = new Map<AssetMaterial, number>();
  const remapped: EditableMesh[] = meshes.map(item => ({
    ...item.mesh,
    faces: item.mesh.faces.map(face => {
      const material = item.materials[face.material] ?? asset.materials[0]!;
      let index = keyOf.get(material);
      if (index === undefined) { index = materialKeys.length; materialKeys.push(material); keyOf.set(material, index); }
      // Under a picture the vertices stay white: glTF multiplies the image by COLOR_0.
      if (material.picture && maps?.(material)) return { ...face, material: index, color: 0xffffff, corners: undefined };
      // Published without a picture, a face has no use for its UVs: the source keeps them, the game's file does not.
      const bare = zoneOf && !material.picture && !material.relief && face.uvs ? { uvs: undefined } : {};
      return { ...face, ...bare, material: index, color: face.color ?? material.color };
    }),
  }));
  const positions: number[] = [];
  const faces: EditableMesh['faces'][number][] = [];
  for (const mesh of remapped) {
    const base = positions.length / 3;
    positions.push(...mesh.positions);
    for (const face of mesh.faces) faces.push({ ...face, id: faces.length, verts: face.verts.map(v => v + base) });
  }
  const shape: EditableMesh = { positions, faces, nextFace: faces.length };
  const compiled = compileMesh(shape, { materialColor: index => materialKeys[index]?.color ?? 0x8fa3ad });
  const { geometry } = geometryOf(compiled);
  const materials = materialKeys.map(material => {
    const made = materialFor(material, maps, grains);
    if (made.userData.agirMaterialGrain && zoneOf) made.userData.agirGrainZone = zoneOf(material);
    return made;
  });
  const mesh = new Mesh(geometry, materials);
  mesh.name = 'mesh';
  return { object: mesh, shape, missing, triangles: compiled.triangles, drawCalls: compiled.groups.length, dispose: () => { geometry.dispose(); for (const material of materials) material.dispose(); } };
}

/** Under a picture the vertices are white: glTF multiplies the image by COLOR_0. */
function whiteUnderPictures(mesh: EditableMesh, materials: readonly AssetMaterial[], maps?: PictureMaps): EditableMesh {
  const shown = materials.map(material => !!material.picture && !!maps?.(material));
  if (!shown.includes(true)) return mesh;
  return { ...mesh, faces: mesh.faces.map(face => (shown[face.material] ? { ...face, color: 0xffffff, corners: undefined } : face)) };
}

/**
 * The asset as a tree (Blender export): one node per asset node, with its local transform and
 * label; meshes keep their own geometry. Linked meshes share one geometry.
 */
export function treeAssetObject(asset: MeshAsset, maps?: PictureMaps, rig?: BoundRig) {
  const owned: { dispose(): void }[] = [];
  const materials = asset.materials.map(material => { const made = materialFor(material, maps); owned.push(made); return made; });
  const geometries = new Map<EditableMesh, BufferGeometry>();
  const objects = new Map<string, Object3D>();
  const root = new Group();
  for (const node of asset.nodes) {
    let object: Object3D;
    const mesh = meshOf(asset, node);
    if (node.kind === 'mesh' && mesh) {
      let geometry = geometries.get(mesh);
      if (!geometry) {
        geometry = geometryOf(compileFor(whiteUnderPictures(mesh, asset.materials, maps), asset.materials)).geometry;
        owned.push(geometry);
        geometries.set(mesh, geometry);
      }
      object = new Mesh(geometry, materials as Material[]);
      if (rig && !node.collider) {
        // Each copy has its own place under the bones, so its own weights.
        const own = geometry.clone();
        owned.push(own);
        object = rig.carry(new Mesh(own, materials as unknown as Material), mesh, renderedVertices(mesh), new Matrix4().fromArray(worldMatrix(asset, node.id)));
      }
    } else object = new Group();
    // A collision box is a `COL_` object in Blender (docs/05), its role also in the extras.
    object.name = node.collider ? `COL_${node.label}` : node.label;
    // Blender keeps extras; GLTFLoader cleans names (spaces become _): the label travels as is.
    object.userData = { agirNode: node.id, agirLabel: node.label, ...(node.asset ? { agirAssetRef: node.asset.id } : {}), ...(node.collider ? { agirRole: 'collider' } : {}) };
    object.position.set(...node.position);
    object.rotation.set(...(node.rotation.map(value => (value * Math.PI) / 180) as [number, number, number]));
    object.scale.set(...node.scale);
    object.visible = !node.hidden;
    objects.set(node.id, object);
  }
  for (const node of asset.nodes) (node.parent ? objects.get(node.parent) ?? root : root).add(objects.get(node.id)!);
  return { root, objects: objects as ReadonlyMap<string, Object3D>, dispose: () => { for (const item of owned) item.dispose(); } };
}

