import {
  BufferAttribute, BufferGeometry, Matrix4, Mesh, MeshStandardMaterial, Object3D, PropertyBinding, Skeleton, SkinnedMesh, Sphere, Vector3,
  type AnimationClip, type Bone, type Material,
} from 'three';
import { outlineNormals, OUTLINE_JOINED, OUTLINE_NORMAL } from './outline';
import { materialSignature } from './lease';

/**
 * The pieces of an imported model drawn together (lot DESSINS-1, docs/141, ADR 0213). A jointed
 * model holds one mesh per hinge and per colour, each drawn twice with its outline: 28 draw calls
 * for the robot arm of the game. Pieces whose materials differ only by their colour become one
 * mesh: the colour goes to the vertices, and each vertex follows the hinge that carried its piece
 * (a skeleton with one bone per vertex: three.js moves them on the GPU). Nothing changes in the
 * picture: same triangles, same places, same shading, same outline per piece.
 *
 * Left as they are: textured, transparent, grained or marked pieces, skinned or morphed meshes,
 * and any model where a piece could be stretched (scales that are not uniform above a hinge).
 */
export interface JoinedMesh {
  readonly geometry: BufferGeometry;
  readonly material: Material;
  /** Rank of each bone's node in the walk of the template (the same in a copy). */
  readonly bones: readonly number[];
  readonly inverses: readonly Matrix4[];
  /** Holds every piece whatever the pose of the hinges. */
  readonly sphere: Sphere;
}

interface Piece { readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>; readonly owner: Object3D }

const uniform = ({ elements: e }: Matrix4) => {
  const [x, y, z] = [0, 4, 8].map(k => Math.hypot(e[k]!, e[k + 1]!, e[k + 2]!)) as [number, number, number];
  return Math.abs(x - y) < 1e-4 * x && Math.abs(x - z) < 1e-4 * x;
};

/** The key two pieces must share to be drawn together: their material, its colour aside. */
function joinKey(node: Object3D) {
  const mesh = node as Mesh;
  if (!mesh.isMesh || (mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh || (mesh as { isInstancedMesh?: boolean }).isInstancedMesh) return undefined;
  const material = mesh.material;
  if (Array.isArray(material) || material.type !== 'MeshStandardMaterial' || material.transparent || !material.depthWrite) return undefined;
  if (material.userData.agirMaterialGrain || mesh.userData.agirIndicator || !mesh.visible || mesh.matrixWorld.determinant() <= 0) return undefined;
  const { attributes, morphAttributes, drawRange } = mesh.geometry;
  if (!attributes.position || !attributes.normal || Object.keys(morphAttributes).length || drawRange.count !== Infinity) return undefined;
  if (Object.values(material).some(value => (value as { isTexture?: boolean } | null)?.isTexture)) return undefined;
  const plain = (material as MeshStandardMaterial).clone();
  plain.color.set(0xffffff);
  plain.vertexColors = true;
  const key = materialSignature(plain);
  plain.dispose();
  return key;
}

/** How far a node leaves its place at rest (its parent's frame): the slide of a part, the keys of a clip. */
export interface Hinge { readonly node: Object3D; readonly travel: number }

/** The nodes the clips move, or undefined when one is scaled or morphed: the model then stays apart. */
export function clipHinges(scene: Object3D, animations: readonly AnimationClip[]): Hinge[] | undefined {
  const hinges: Hinge[] = [];
  for (const { tracks } of animations) for (const track of tracks) {
    const { nodeName, propertyName } = PropertyBinding.parseTrackName(track.name) as { nodeName: string; propertyName: string };
    const node = scene.getObjectByName(nodeName) ?? scene.getObjectByProperty('uuid', nodeName);
    if (!node) continue;
    if (propertyName !== 'position' && propertyName !== 'quaternion') return undefined;
    let travel = 0;
    if (propertyName === 'position') for (let k = 0; k + 2 < track.values.length; k += 3) travel = Math.max(travel, Math.hypot(track.values[k]! - node.position.x, track.values[k + 1]! - node.position.y, track.values[k + 2]! - node.position.z));
    hinges.push({ node, travel });
  }
  return hinges;
}

/** Appends the pieces into one geometry, in the frame of the model at rest. */
function merge(pieces: readonly Piece[], bones: readonly Object3D[]) {
  const vertices = pieces.reduce((sum, { mesh }) => sum + mesh.geometry.attributes.position!.count, 0);
  const corners = pieces.reduce((sum, { mesh }) => sum + (mesh.geometry.index?.count ?? mesh.geometry.attributes.position!.count), 0);
  const names = ['position', 'normal', 'color', OUTLINE_NORMAL] as const;
  const data = [new Float32Array(vertices * 3), new Float32Array(vertices * 3), new Float32Array(vertices * 3), new Int8Array(vertices * 3)];
  const index = vertices > 65_535 ? new Uint32Array(corners) : new Uint16Array(corners);
  const skin = new Uint8Array(vertices * 4), weight = new Uint8Array(vertices * 4);
  let vertex = 0, corner = 0;
  for (const { mesh, owner } of pieces) {
    // Quantized attributes (integers) are read as numbers, then placed.
    const source = mesh.geometry;
    const count = source.attributes.position!.count;
    const placed = new BufferGeometry();
    const tint = mesh.material.color;
    const own = mesh.material.vertexColors ? source.attributes.color : undefined;
    const float = (name: 'position' | 'normal') => {
      const from = source.attributes[name]!;
      const values = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) values.set([from.getX(i), from.getY(i), from.getZ(i)], i * 3);
      placed.setAttribute(name, new BufferAttribute(values, 3));
    };
    float('position');
    float('normal');
    placed.setIndex(source.index);
    placed.applyMatrix4(mesh.matrixWorld);
    // The outline grows as it did, piece by piece: never welded with the next one.
    placed.setAttribute(OUTLINE_NORMAL, outlineNormals(placed));
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([tint.r * (own?.getX(i) ?? 1), tint.g * (own?.getY(i) ?? 1), tint.b * (own?.getZ(i) ?? 1)], i * 3);
    placed.setAttribute('color', new BufferAttribute(colors, 3));
    names.forEach((name, k) => data[k]!.set(placed.attributes[name]!.array, vertex * 3));
    const bone = bones.indexOf(owner);
    for (let i = vertex; i < vertex + count; i++) { skin[i * 4] = bone; weight[i * 4] = 255; }
    const turns = source.index?.count ?? count;
    for (let i = 0; i < turns; i++) index[corner + i] = vertex + (source.index?.getX(i) ?? i);
    vertex += count;
    corner += turns;
    placed.dispose();
  }
  const geometry = new BufferGeometry();
  names.forEach((name, k) => geometry.setAttribute(name, new BufferAttribute(data[k]!, 3, name === OUTLINE_NORMAL)));
  if (bones.length > 1) {
    geometry.setAttribute('skinIndex', new BufferAttribute(skin, 4));
    geometry.setAttribute('skinWeight', new BufferAttribute(weight, 4, true));
  }
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

/** A sphere about the model's origin that holds the pieces in every pose of the hinges. */
function reach(scene: Object3D, pieces: readonly Piece[], travels: ReadonlyMap<Object3D, number>) {
  const point = new Vector3(), pivot = new Vector3(), at = new Vector3();
  let radius = 0;
  for (const { mesh, owner } of pieces) {
    const position = mesh.geometry.attributes.position!;
    pivot.setFromMatrixPosition(owner.matrixWorld);
    let far = 0;
    for (let i = 0; i < position.count; i++) far = Math.max(far, point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).distanceTo(pivot));
    // Up the chain, whatever the angle of each hinge: the lengths of its links add up.
    for (let node = owner; node !== scene; node = node.parent!) {
      const parent = node.parent!;
      far += pivot.setFromMatrixPosition(node.matrixWorld).distanceTo(at.setFromMatrixPosition(parent.matrixWorld));
      far += (travels.get(node) ?? 0) * parent.matrixWorld.getMaxScaleOnAxis();
    }
    radius = Math.max(radius, far);
  }
  return new Sphere(new Vector3(), radius);
}

/**
 * Takes the pieces that can be drawn together out of `scene` (a template, at its origin): each
 * leaves an empty node in its place, so names, hinges and children stay. Returns what
 * {@link addJoined} puts in each copy; the caller owns the geometries and materials.
 */
export function joinPieces(scene: Object3D, hinges: readonly Hinge[]): JoinedMesh[] {
  scene.updateMatrixWorld(true);
  const travels = new Map<Object3D, number>();
  for (const { node, travel } of hinges) travels.set(node, Math.max(travel, travels.get(node) ?? 0));
  if (hinges.some(({ node }) => !uniform(node.matrixWorld))) return [];
  const groups = new Map<string, Piece[]>();
  scene.traverse(node => {
    const key = joinKey(node);
    if (key === undefined) return;
    let owner: Object3D = node;
    while (owner !== scene && !travels.has(owner)) owner = owner.parent!;
    const list = groups.get(key);
    const piece = { mesh: node as Piece['mesh'], owner };
    if (list) list.push(piece);
    else groups.set(key, [piece]);
  });
  const found = [...groups.values()].filter(pieces => pieces.length > 1).map(pieces => {
    const owners = [...new Set(pieces.map(piece => piece.owner))];
    const material = pieces[0]!.mesh.material.clone();
    material.color.set(0xffffff);
    material.vertexColors = true;
    material.name = 'joined';
    return { pieces, owners, geometry: merge(pieces, owners), material, sphere: reach(scene, pieces, travels), inverses: owners.map(owner => owner.matrixWorld.clone().invert()) };
  });
  const spent = new Set<{ dispose(): void }>();
  const stand = new Map<Object3D, Object3D>();
  for (const { pieces } of found) for (const { mesh } of pieces) {
    const place = new Object3D();
    place.name = mesh.name;
    place.userData = mesh.userData;
    place.position.copy(mesh.position);
    place.quaternion.copy(mesh.quaternion);
    place.scale.copy(mesh.scale);
    const parent = mesh.parent!;
    for (const child of [...mesh.children]) place.add(child);
    // In the same rank among its siblings.
    parent.children[parent.children.indexOf(mesh)] = place;
    place.parent = parent;
    mesh.parent = null;
    stand.set(mesh, place);
    spent.add(mesh.geometry).add(mesh.material);
  }
  const ranks = new Map<Object3D, number>();
  scene.traverse(node => {
    ranks.set(node, ranks.size);
    // Still worn by a piece left alone.
    const mesh = node as Mesh;
    if (mesh.isMesh) for (const resource of [mesh.geometry, mesh.material].flat()) spent.delete(resource);
  });
  for (const resource of spent) resource.dispose();
  return found.map(({ owners, geometry, material, sphere, inverses }) => ({
    geometry, material, sphere, inverses, bones: owners.map(owner => ranks.get(stand.get(owner) ?? owner)!),
  }));
}

/**
 * Adds the joined meshes to `copy`, a copy of the template. `moves`: its hinges will move; else
 * the pieces are drawn at rest, without a skeleton. Returns what frees the skeletons.
 */
export function addJoined(copy: Object3D, joined: readonly JoinedMesh[], moves: boolean): () => void {
  const nodes: Object3D[] = [];
  copy.traverse(node => { nodes.push(node); });
  const skeletons: Skeleton[] = [];
  for (const { geometry, material, bones, inverses, sphere } of joined) {
    let mesh: Mesh;
    if (moves && bones.length > 1) {
      const skinned = new SkinnedMesh(geometry, material);
      const skeleton = new Skeleton(bones.map(rank => nodes[rank] as Bone), inverses.map(inverse => inverse.clone()));
      skinned.bind(skeleton, new Matrix4());
      skinned.boundingSphere = sphere.clone();
      skinned.userData[OUTLINE_JOINED] = true;
      skeletons.push(skeleton);
      mesh = skinned;
    } else mesh = new Mesh(geometry, material);
    mesh.name = 'joined';
    copy.add(mesh);
  }
  return () => { for (const skeleton of skeletons) skeleton.dispose(); };
}
