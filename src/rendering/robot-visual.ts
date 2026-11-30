import { Box3, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, Object3D, type Material, type Vector3Tuple } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { robotDimensions } from '../runtime/robot';
import rig from '../../public/models/robot/r01-v4-1.rig.json';

const path = rig.trackPath.map(([z, y]) => ({ z: z!, y: y! }));
const edges = path.map((a, i) => {
  const b = path[(i + 1) % path.length]!;
  return Math.hypot(b.z - a.z, b.y - a.y);
});
const length = edges.reduce((sum, edge) => sum + edge, 0);

export class RobotVisual {
  readonly group = new Group();
  readonly size: Vector3Tuple;
  private readonly head: Object3D;
  private readonly pitch: Object3D;
  private readonly arm: Object3D;
  private readonly armCover: Object3D;
  private readonly jaws: Object3D[];
  private readonly neck: Object3D[];
  private readonly restHeight: number;
  private readonly sizeScale: number;
  private readonly tracks: InstancedMesh[];
  private readonly treadPose = new Object3D();
  private readonly phases = [0, 0];
  private previous: { position: Vector3Tuple; heading: number } | undefined;
  private readonly merged: BufferGeometry[];
  /** Draw calls saved by merging rigid parts (diagnostics). */
  get mergedMeshes() { return this.merged.length; }

  constructor(template: Group) {
    const model = template.clone(true);
    const nodes = new Map<string, Object3D>();
    model.traverse(node => {
      const id: unknown = node.userData.agirId;
      if (typeof id !== 'string') return;
      if (nodes.has(id)) throw new Error(`Identifiant R-01 dupliqué : ${id}`);
      nodes.set(id, node);
      if (node.userData.visibleInPreview === false) node.visible = false;
    });
    const find = (index: number) => {
      const node = nodes.get(`r01-${index}`);
      if (!node) throw new Error(`Nœud R-01 manquant : r01-${index}`);
      return node;
    };
    const reset = (index: number) => {
      const node = find(index);
      const reference = rig.nodes[index]!;
      node.position.fromArray(reference.position);
      node.rotation.set(...reference.rotationEulerRadians as Vector3Tuple);
      return node;
    };
    for (const index of [106, 107, 131, 134, 138, 148]) reset(index);
    find(134).visible = false;
    this.arm = find(148);
    this.arm.visible = false;
    this.armCover = find(138);
    this.jaws = [160, 167].map(reset);
    find(152).position.z = 0.083;
    this.head = find(106);
    this.pitch = find(107);
    this.neck = [103, 104, 105].map(reset);
    const { neckMinY, neckMaxY } = rig.limits;
    this.restHeight = neckMinY + (neckMaxY - neckMinY) * rig.defaultSettings.neck / 100;
    this.poseNeck(this.restHeight);

    model.updateMatrixWorld(true);
    const bounds = new Box3();
    const meshBounds = new Box3();
    model.traverseVisible(node => {
      if (!(node instanceof Mesh)) return;
      if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      if (node.geometry.boundingBox) bounds.union(meshBounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld));
    });
    const height = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(height) || height <= 0) throw new Error('Dimensions R-01 invalides.');
    const scale = robotDimensions.height / height;
    this.sizeScale = scale;
    this.size = [(bounds.max.x - bounds.min.x) * scale, robotDimensions.height, (bounds.max.z - bounds.min.z) * scale];
    model.scale.multiplyScalar(scale);
    model.position.y -= bounds.min.y * scale;
    this.group.rotation.y = rig.visualYawOffsetRadians;
    this.group.add(model);

    this.tracks = [39, 78].map(first => {
      const mesh = find(first);
      if (!(mesh instanceof Mesh) || !mesh.parent) throw new Error('Patin R-01 invalide.');
      const parent = mesh.parent;
      const treads = Array.from({ length: rig.treadsPerSide }, (_, i) => find(first + i));
      if (!treads.every(tread => tread instanceof Mesh && tread.parent === parent &&
          tread.geometry === mesh.geometry && tread.material === mesh.material)) {
        throw new Error('Patins R-01 incompatibles avec l’instanciation.');
      }
      const instances = new InstancedMesh(mesh.geometry, mesh.material, treads.length);
      instances.frustumCulled = false;
      parent.add(instances);
      for (const tread of treads) tread.visible = false;
      return instances;
    });
    this.updateTracks();
    this.merged = mergeRigidParts(model, new Set([
      this.head, this.pitch, this.arm, this.armCover, ...this.jaws, ...this.neck, find(152), find(134),
    ]));
  }

  private poseNeck(height: number) {
    this.head.position.y = height;
    this.neck.forEach((stage, index) => {
      stage.position.y = 0.13 + (height - 0.13) * ((index + 1) / 3) - 0.027;
      stage.scale.y = Math.max(0.35, (height - 0.13) / 3 / 0.076 + 0.2);
    });
  }

  pointHead(lift: number, yaw: number, pitch: number) {
    const height = this.restHeight + lift / this.sizeScale;
    this.poseNeck(Math.max(rig.limits.neckMinY, Math.min(rig.limits.neckMaxY, height)));
    this.head.rotation.y = yaw;
    this.pitch.rotation.x = -pitch;
  }

  holdObject(held: boolean) {
    this.arm.visible = held;
    this.arm.position.z = held ? 0.17 : -0.16;
    this.armCover.rotation.x = held ? 98 * Math.PI / 180 : 0;
    this.jaws[0]!.position.x = -0.025;
    this.jaws[1]!.position.x = 0.025;
  }

  update(position: Vector3Tuple, heading: number) {
    const last = this.previous;
    this.previous = { position: [...position], heading };
    if (!last) return;
    const dx = position[0] - last.position[0];
    const dz = position[2] - last.position[2];
    const turn = Math.atan2(Math.sin(heading - last.heading), Math.cos(heading - last.heading));
    const forward = -Math.sin(heading) * dx - Math.cos(heading) * dz;
    if (forward === 0 && turn === 0) return;
    this.phases[0] = ((this.phases[0] ?? 0) + forward - turn * 0.14) % length;
    this.phases[1] = ((this.phases[1] ?? 0) + forward + turn * 0.14) % length;
    this.updateTracks();
  }

  private updateTracks() {
    this.tracks.forEach((track, side) => {
      for (let i = 0; i < track.count; i++) {
        const distance = i * length / track.count + (this.phases[side] ?? 0);
        let offset = ((distance % length) + length) % length;
        let edge = 0;
        while (edge < edges.length - 1 && offset > edges[edge]!) offset -= edges[edge++]!;
        const a = path[edge]!;
        const b = path[(edge + 1) % path.length]!;
        const t = offset / edges[edge]!;
        this.treadPose.position.set(0, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
        this.treadPose.rotation.x = Math.atan2(a.y - b.y, b.z - a.z);
        this.treadPose.updateMatrix();
        track.setMatrixAt(i, this.treadPose.matrix);
      }
      track.instanceMatrix.needsUpdate = true;
    });
  }

  dispose() {
    for (const track of this.tracks) track.dispose();
    for (const geometry of this.merged) geometry.dispose();
    this.group.removeFromParent();
  }
}

/**
 * Merges every visible, childless mesh into its nearest animated ancestor, one mesh per material.
 * Animated nodes keep their own transforms, so posing the head, neck or gripper is unchanged.
 * Geometry is baked into the ancestor space; mirrored transforms get their winding restored.
 */
function mergeRigidParts(model: Object3D, animated: ReadonlySet<Object3D>) {
  model.updateMatrixWorld(true);
  const buckets = new Map<string, { owner: Object3D; material: Material; geometries: BufferGeometry[]; castShadow: boolean }>();
  const replaced: Mesh[] = [];
  const relative = new Matrix4();
  const inverse = new Matrix4();
  model.traverseVisible(node => {
    if (!(node instanceof Mesh) || node instanceof InstancedMesh || animated.has(node) || node.children.length ||
        Array.isArray(node.material)) return;
    let owner = node.parent;
    while (owner && owner !== model && !animated.has(owner)) owner = owner.parent;
    if (!owner) return;
    const source = node.geometry as BufferGeometry;
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    relative.multiplyMatrices(inverse.copy(owner.matrixWorld).invert(), node.matrixWorld);
    geometry.applyMatrix4(relative);
    if (relative.determinant() < 0) flipWinding(geometry);
    const key = `${owner.uuid}|${node.material.uuid}|${Object.keys(geometry.attributes).sort().join(',')}`;
    let bucket = buckets.get(key);
    if (!bucket) buckets.set(key, bucket = { owner, material: node.material, geometries: [], castShadow: node.castShadow });
    bucket.geometries.push(geometry);
    replaced.push(node);
  });
  const merged: BufferGeometry[] = [];
  for (const { owner, material, geometries, castShadow } of buckets.values()) {
    const geometry = geometries.length === 1 ? geometries[0]! : mergeGeometries(geometries);
    if (geometries.length > 1) for (const part of geometries) part.dispose();
    if (!geometry) throw new Error('Fusion des pièces R-01 impossible.');
    const mesh = new Mesh(geometry, material);
    mesh.name = 'r01-merged';
    mesh.castShadow = castShadow;
    owner.add(mesh);
    merged.push(geometry);
  }
  for (const node of replaced) node.removeFromParent();
  return merged;
}

function flipWinding(geometry: BufferGeometry) {
  for (const attribute of Object.values(geometry.attributes)) {
    const size = attribute.itemSize;
    const array = attribute.array;
    for (let vertex = 0; vertex < attribute.count; vertex += 3) {
      for (let k = 0; k < size; k++) {
        const b = (vertex + 1) * size + k;
        const c = (vertex + 2) * size + k;
        const swap = array[b]!;
        array[b] = array[c]!;
        array[c] = swap;
      }
    }
  }
}
