import {
  AnimationClip, Bone, BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Object3D, PropertyBinding, Skeleton, SkinnedMesh, Vector3, type KeyframeTrack,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MODEL_LIMITS, partIdOf } from '../../content/model-manifest';
import { SKIN_RIG_CHARS, worldMatrix, type AssetSkin, type MeshAsset } from '../../content/mesh-asset';
import type { EditableMesh } from '../../geometry/mesh';
import { transferWeights, type WeightedSurface } from '../../geometry/skin-weights';

/**
 * Skeletons in Meshs (docs/225, ADR 0321). Opened, a rigged GLB gives its shape at rest, edited like
 * any other, and a « rig »: a small GLB with the bones, their animations and the original surface
 * with its weights. Published, the edited shape is bound to those bones again.
 */
const FIELDS = new Set(['position', 'quaternion', 'scale']);
const nameOf = (object: Object3D) => (typeof object.userData.name === 'string' ? object.userData.name : object.name);

export class RigReader {
  private readonly joints: Object3D[];
  private readonly rank: Map<Object3D, number>;
  private readonly surface = { positions: [] as number[], indices: [] as number[], joints: [] as number[], weights: [] as number[] };
  private readonly welded = new Map<string, number>();
  private readonly marks = new Map<string, number>();

  constructor(private readonly gltf: GLTF, meshes: readonly Mesh[]) {
    const wanted = new Set<Object3D>();
    for (const mesh of meshes) if (mesh instanceof SkinnedMesh) for (const bone of mesh.skeleton.bones) wanted.add(bone);
    for (const clip of gltf.animations) for (const track of clip.tracks) {
      const { nodeName, propertyName } = PropertyBinding.parseTrackName(track.name);
      const node = FIELDS.has(propertyName) ? PropertyBinding.findNode(gltf.scene, nodeName) as Object3D | null : null;
      if (node && node !== gltf.scene) wanted.add(node);
    }
    // Something must carry a piece no bone moves.
    if (meshes.some(mesh => !(mesh instanceof SkinnedMesh) && !RigReader.carrier(mesh, wanted)) && gltf.scene.children[0]) wanted.add(gltf.scene.children[0]);
    this.joints = [];
    gltf.scene.traverse(object => { if (wanted.has(object)) this.joints.push(object); });
    if (this.joints.length > MODEL_LIMITS.bones) throw new Error(`Squelette de ${this.joints.length} os : ${MODEL_LIMITS.bones} au plus (anciens PC).`);
    this.rank = new Map(this.joints.map((joint, index) => [joint, index]));
  }

  private static carrier(mesh: Object3D, joints: { has(object: Object3D): boolean }) {
    for (let node: Object3D | null = mesh; node; node = node.parent) if (joints.has(node)) return node;
    return undefined;
  }

  /** A mesh at rest in the model's space; adds it to the original surface. `apart`: see `Soup`. */
  add(mesh: Mesh): { positions: number[]; apart: number[] } {
    const geometry = mesh.geometry;
    const count = geometry.getAttribute('position').count;
    const skinned = mesh instanceof SkinnedMesh ? mesh : undefined;
    const index = geometry.getAttribute('skinIndex');
    const weight = geometry.getAttribute('skinWeight');
    const carrier = this.rank.get(RigReader.carrier(mesh, this.rank) ?? this.joints[0]!) ?? 0;
    const positions: number[] = [];
    const apart: number[] = [];
    const point = new Vector3();
    const own: number[] = [];
    for (let v = 0; v < count; v++) {
      if (skinned) skinned.getVertexPosition(v, point); else point.fromBufferAttribute(geometry.getAttribute('position'), v);
      point.applyMatrix4(mesh.matrixWorld);
      const joints = skinned ? [0, 1, 2, 3].map(k => this.rank.get(skinned.skeleton.bones[index.getComponent(v, k)]!) ?? 0) : [carrier, 0, 0, 0];
      const weights = skinned ? [0, 1, 2, 3].map(k => Math.round(weight.getComponent(v, k) * 1e4) / 1e4) : [1, 0, 0, 0];
      const mark = [...joints.map((joint, k) => (weights[k] ? joint : 0)), ...weights].join(',');
      if (!this.marks.has(mark)) this.marks.set(mark, this.marks.size);
      positions.push(point.x, point.y, point.z);
      apart.push(this.marks.get(mark)!);
      const key = `${point.toArray().map(value => Math.round(value * 1e5)).join(',')}|${mark}`;
      let at = this.welded.get(key);
      if (at === undefined) {
        this.welded.set(key, at = this.welded.size);
        this.surface.positions.push(point.x, point.y, point.z);
        this.surface.joints.push(...joints);
        this.surface.weights.push(...weights);
      }
      own.push(at);
    }
    const triangles = geometry.getIndex();
    for (let i = 0; i < (triangles?.count ?? count); i++) this.surface.indices.push(own[triangles ? triangles.getX(i) : i]!);
    return { positions, apart };
  }

  /** The bones alone (with whatever stands between them), as new nodes. */
  private bones() {
    const made = new Map<Object3D, Object3D>();
    const copy = (source: Object3D): Object3D | undefined => {
      const children = source.children.map(copy).filter(child => child !== undefined);
      const joint = this.rank.has(source);
      if (!joint && !children.length) return undefined;
      const node = joint ? new Bone() : new Object3D();
      node.name = nameOf(source);
      node.position.copy(source.position);
      node.quaternion.copy(source.quaternion);
      node.scale.copy(source.scale);
      if (children.length) node.add(...children);
      made.set(source, node);
      return node;
    };
    const roots = this.gltf.scene.children.map(copy).filter(child => child !== undefined);
    return { roots, made };
  }

  async finish(node: string): Promise<{ skin: AssetSkin; warnings: string[] }> {
    const warnings: string[] = [];
    const root = new Group();
    const { roots, made } = this.bones();
    root.add(...roots);
    root.updateMatrixWorld(true);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.surface.positions), 3));
    geometry.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(this.surface.joints), 4));
    geometry.setAttribute('skinWeight', new BufferAttribute(new Float32Array(this.surface.weights), 4));
    geometry.setIndex(this.surface.indices);
    const surface = new SkinnedMesh(geometry, new MeshBasicMaterial());
    root.add(surface);
    surface.bind(new Skeleton(this.joints.map(joint => made.get(joint) as Bone)), new Matrix4());

    const taken = new Set<string>();
    const clips: AssetSkin['clips'] = [];
    const animations: AnimationClip[] = [];
    let long = 0;
    let extra = 0;
    for (const clip of this.gltf.animations) {
      const tracks = clip.tracks.flatMap((track): KeyframeTrack[] => {
        const { nodeName, propertyName } = PropertyBinding.parseTrackName(track.name);
        const target = FIELDS.has(propertyName) ? made.get(PropertyBinding.findNode(this.gltf.scene, nodeName) as Object3D) : undefined;
        if (!target) return [];
        const kept = track.clone();
        kept.name = `${target.uuid}.${propertyName}`;
        // Repeated keys say nothing (a cubic track holds its tangents too: left whole).
        const cubic = (track as { createInterpolant?: { isInterpolantFactoryMethodGLTFCubicSpline?: boolean } }).createInterpolant?.isInterpolantFactoryMethodGLTFCubicSpline;
        if (cubic) return [kept];
        kept.optimize();
        // Blender writes every bone in every animation. One that stays at rest is left to the others:
        // two animations played together would otherwise share it, and each move by half.
        const rest = target[propertyName as 'position' | 'quaternion' | 'scale'].toArray();
        return kept.values.every((value, i) => Math.abs(value - rest[i % rest.length]!) < 1e-5) ? [] : [kept];
      });
      if (!tracks.length) continue;
      if (clip.duration > MODEL_LIMITS.clipSeconds) { long++; continue; }
      if (clips.length >= MODEL_LIMITS.clips) { extra++; continue; }
      const id = partIdOf(clip.name || 'animation', taken);
      taken.add(id);
      clips.push({ id, name: (clip.name || id).slice(0, 80), seconds: clip.duration, input: 'in' });
      animations.push(new AnimationClip(id, clip.duration, tracks));
    }
    if (long) warnings.push(`${long} animation(s) de plus de ${MODEL_LIMITS.clipSeconds} s laissée(s) de côté.`);
    if (extra) warnings.push(`${extra} animation(s) laissée(s) de côté : ${MODEL_LIMITS.clips} au plus par modèle.`);
    const file = await new GLTFExporter().parseAsync(root, { binary: true, animations }) as ArrayBuffer;
    geometry.dispose();
    surface.material.dispose();
    const rig = toBase64(new Uint8Array(file));
    if (rig.length > SKIN_RIG_CHARS) throw new Error('Squelette trop lourd : raccourcissez ses animations dans Blender, ou gardez-le comme modèle importé.');
    return { skin: { node, bones: this.joints.length, rig, clips }, warnings };
  }
}

function toBase64(bytes: Uint8Array) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

const fromBase64 = (text: string) => Uint8Array.from(atob(text), letter => letter.charCodeAt(0)).buffer;

/** The bones of an asset, ready to carry its edited shape. */
export interface BoundRig {
  /** To add to the published scene, beside the meshes. */
  readonly root: Object3D;
  readonly animations: AnimationClip[];
  /** A mesh of the same geometry carried by the bones. `shape` gives its points, `matrix` places them in the asset. */
  carry(mesh: Mesh, shape: EditableMesh, rendered: readonly number[], matrix?: Matrix4): SkinnedMesh;
  dispose(): void;
}

/** `plain`: bones named so that no name of theirs means something to the engine (`COL_`, `PIVOT_`…). */
export async function bindRig(asset: MeshAsset, plain: boolean): Promise<BoundRig | undefined> {
  if (!asset.skin) return undefined;
  const gltf = await new GLTFLoader().parseAsync(fromBase64(asset.skin.rig), '');
  let source: SkinnedMesh | undefined;
  gltf.scene.traverse(object => { if (object instanceof SkinnedMesh) source = object; });
  if (!source) throw new Error('Squelette illisible.');
  const geometry = source.geometry;
  const surface: WeightedSurface = {
    positions: geometry.getAttribute('position').array, indices: geometry.getIndex()!.array,
    joints: geometry.getAttribute('skinIndex').array, weights: geometry.getAttribute('skinWeight').array,
  };
  // Tracks aim by name: by identity from now on, whatever the names become.
  const animations = gltf.animations.map(clip => new AnimationClip(clip.name, clip.duration, clip.tracks.map(track => {
    const { nodeName, propertyName } = PropertyBinding.parseTrackName(track.name);
    const aimed = track.clone();
    aimed.name = `${(PropertyBinding.findNode(gltf.scene, nodeName) as Object3D).uuid}.${propertyName}`;
    return aimed;
  })));
  const { bones } = source.skeleton;
  source.removeFromParent();
  const frame = new Matrix4().fromArray(worldMatrix(asset, asset.skin.node));
  const root = new Group();
  root.name = 'squelette';
  frame.decompose(root.position, root.quaternion, root.scale);
  root.add(...gltf.scene.children);
  let serial = 0;
  root.traverse(object => {
    const name = nameOf(object);
    object.userData = {};
    if (object !== root) object.name = plain ? `os_${++serial}` : name;
  });
  root.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  const inside = frame.clone().invert();
  const p = new Vector3();
  return {
    root, animations,
    carry(mesh, shape, rendered, matrix = new Matrix4()) {
      const into = inside.clone().multiply(matrix);
      const positions: number[] = [];
      for (let v = 0; v < shape.positions.length / 3; v++) positions.push(...p.fromArray(shape.positions, v * 3).applyMatrix4(into).toArray());
      const { joints, weights } = transferWeights({ ...shape, positions }, surface);
      const skinIndex = new Uint16Array(rendered.length * 4);
      const skinWeight = new Float32Array(rendered.length * 4);
      rendered.forEach((v, corner) => {
        skinIndex.set(joints.subarray(v * 4, v * 4 + 4), corner * 4);
        skinWeight.set(weights.subarray(v * 4, v * 4 + 4), corner * 4);
      });
      mesh.geometry.setAttribute('skinIndex', new BufferAttribute(skinIndex, 4));
      mesh.geometry.setAttribute('skinWeight', new BufferAttribute(skinWeight, 4));
      const carried = new SkinnedMesh(mesh.geometry, mesh.material as never);
      carried.name = mesh.name;
      carried.userData = mesh.userData;
      carried.visible = mesh.visible;
      carried.bind(skeleton, matrix);
      return carried;
    },
    dispose() { geometry.dispose(); skeleton.dispose(); },
  };
}
