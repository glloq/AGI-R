import { grainFromExtras } from './material-grain';
import type { GrainLevel } from '../content/material-grain';
import {
  AnimationMixer, Box3, Group, Mesh, MeshStandardMaterial, Quaternion, SkinnedMesh, Texture, Vector3,
  type AnimationAction, type AnimationClip, type Bone, type Object3D,
} from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { localSize, visualQuarterTurns } from '../content/room-edit';
import { hasBodyJoints } from '../content/body-joints';
import { mobileRobot } from '../content/mobile-robots';
import { COMPANION_MARK, COMPANION_MODEL, COMPANION_SIZE } from '../content/companion';
import type { Entity } from '../content/room';
import { formKey } from '../content/model-pieces';
import {
  clipTarget, eased, MODEL_LIMITS, modelLabel, modelManifestSchema, nodeRole, partIdOf, partTarget,
  type ModelClip, type ModelManifest, type ModelManifestInput, type ModelPart, type NodeRole,
} from '../content/model-manifest';
import { disposeModel, validateGlb } from './glb-core';
import type { KitModel } from './kit/rigs';
import { addJoined, clipHinges, joinPieces, type JoinedMesh } from './joined-model';

type Vec3 = [number, number, number];
type Signal = boolean | number | undefined;

/** A node of the model as the importer shows it (tree with detected roles). */
export interface ModelNode {
  readonly name: string;
  readonly depth: number;
  readonly role: NodeRole;
  readonly triangles: number;
  /** Part id written on the node (`agirPart` extras) by an earlier export, if any. */
  readonly partId?: string;
}

export interface ModelReport {
  readonly errors: string[];
  readonly warnings: string[];
  readonly nodes: ModelNode[];
  readonly triangles: number;
  readonly meshes: number;
  readonly texture: number;
  readonly bones: number;
  readonly clips: { name: string; duration: number }[];
}

/** Parts of a manifest whose node is missing from the model (P3d), with the nodes left free. */
export interface PartMatch {
  readonly broken: Pick<ModelPart, 'id' | 'node'>[];
  readonly brokenClips: Pick<ModelClip, 'id' | 'name'>[];
}

function triangles(object: Object3D) {
  let count = 0;
  object.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const geometry = node.geometry;
    count += (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
  });
  return Math.round(count);
}

/** The node of a part: the one carrying its id (`agirPart`), otherwise the one with its name. */
export function findPartNode(scene: Object3D, part: Pick<ModelPart, 'id' | 'node'>): Object3D | undefined {
  let byId: Object3D | undefined;
  let byName: Object3D | undefined;
  scene.traverse(node => {
    if (node.userData.agirPart === part.id) byId ??= node;
    if (node.name === part.node) byName ??= node;
  });
  return byId ?? byName;
}

/** The manifest written by an earlier export (root node extras `agirModel`, a JSON string). */
function embeddedManifest(scene: Object3D): unknown {
  for (const node of scene.children) {
    const value: unknown = node.userData.agirModel;
    if (typeof value !== 'string') continue;
    try {
      return JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/**
 * Checks parts and clips of a manifest against a model: what can no longer be found. A broken
 * reference blocks the import until it is mapped to another node or removed (docs/05).
 */
export function matchParts(scene: Object3D, animations: readonly AnimationClip[], manifest: { parts: readonly Pick<ModelPart, 'id' | 'node'>[]; clips: readonly Pick<ModelClip, 'id' | 'name'>[] }): PartMatch {
  return {
    broken: manifest.parts.filter(part => !findPartNode(scene, part)),
    brokenClips: manifest.clips.filter(clip => !animations.some(animation => animation.name === clip.name)),
  };
}

/** A parsed and checked model: its scene (colliders and ignored nodes removed), clips and report. */
export interface AnalysedModel {
  readonly scene: Group;
  readonly animations: AnimationClip[];
  readonly report: ModelReport;
  /** Suggested manifest: the embedded one, the one given, or one built from the node names. */
  readonly manifest: ModelManifestInput;
  readonly match: PartMatch;
  dispose(): void;
}

/**
 * GLTFLoader turns a mesh with several materials into a group named after its node, holding one
 * mesh per primitive named `<node>_<n>`: such a child is geometry of its parent's part, never a
 * part of its own (`PIVOT_Bras` with three materials is one part, not four).
 */
function primitiveOfSplitMesh(node: Object3D) {
  const parent = node.parent;
  return parent !== null && (node as { isMesh?: boolean }).isMesh === true && !(parent as { isMesh?: boolean }).isMesh &&
    new RegExp(`^${parent.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}_\\d+$`).test(node.name);
}

/**
 * Parses a GLB and checks it against the budgets (docs/37 § 2): embedded data only, triangles,
 * meshes, textures, bones, clips, size. `COL_` nodes become collision boxes and leave the
 * visual; `INT_`, `SOCKET_`, `ANCHOR_` and `LOD1_`… nodes are reported and left out.
 * `base` (a stored manifest) wins over the embedded one: a reimport keeps the author's settings.
 */
export async function analyseModel(bytes: ArrayBuffer, fileName: string, base?: ModelManifest): Promise<AnalysedModel> {
  validateGlb(bytes);
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
  const scene = new Group();
  scene.add(...gltf.scene.children);
  const animations = gltf.animations;
  try {
    const errors: string[] = [];
    const warnings: string[] = [];
    const nodes: ModelNode[] = [];
    const colliders: Object3D[] = [];
    const ignored: Object3D[] = [];
    const visit = (node: Object3D, depth: number) => {
      const role = primitiveOfSplitMesh(node) ? 'mesh' : nodeRole(node.name, node.userData);
      const partId = typeof node.userData.agirPart === 'string' ? node.userData.agirPart : undefined;
      nodes.push({ name: node.name || '(sans nom)', depth, role, triangles: triangles(node), ...(partId ? { partId } : {}) });
      if (role === 'collider') colliders.push(node);
      else if (role === 'ignored') ignored.push(node);
      else for (const child of node.children) visit(child, depth + 1);
    };
    for (const child of scene.children) visit(child, 0);
    scene.updateMatrixWorld(true);
    // Collision boxes in the model's space, measured before they leave the visual.
    const colliderBoxes = colliders.map(node => new Box3().setFromObject(node));
    for (const node of [...colliders, ...ignored]) {
      node.removeFromParent();
      disposeModel(node);
    }
    if (ignored.length) {
      warnings.push(`${ignored.length} nœud(s) INT_, SOCKET_, ANCHOR_ ou LOD non pris en charge, laissés de côté : reliez un interrupteur ou un socle du jeu à la place.`);
    }
    let meshes = 0;
    let texture = 0;
    const bones = new Set<Bone>();
    scene.traverse(node => {
      if (!(node instanceof Mesh)) return;
      meshes += Array.isArray(node.material) ? node.material.length : 1;
      if (node instanceof SkinnedMesh) for (const bone of node.skeleton.bones) bones.add(bone);
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        for (const value of Object.values(material)) {
          if (value instanceof Texture) texture = Math.max(texture, value.image?.width ?? 0, value.image?.height ?? 0);
        }
      }
    });
    const count = triangles(scene);
    if (!count) errors.push('Le modèle ne contient aucune géométrie visible.');
    if (count > MODEL_LIMITS.triangles) errors.push(`${count} triangles : ${MODEL_LIMITS.triangles} au plus (anciens PC).`);
    if (meshes > MODEL_LIMITS.meshes) errors.push(`${meshes} maillages ou matériaux : ${MODEL_LIMITS.meshes} au plus (appels de rendu). Fusionnez les objets qui ne bougent pas.`);
    if (texture > MODEL_LIMITS.texture) errors.push(`Texture de ${texture} px : ${MODEL_LIMITS.texture} px au plus.`);
    if (bones.size > MODEL_LIMITS.bones) errors.push(`${bones.size} os : ${MODEL_LIMITS.bones} au plus.`);
    if (animations.length > MODEL_LIMITS.clips) errors.push(`${animations.length} clips : ${MODEL_LIMITS.clips} au plus.`);
    for (const clip of animations) {
      if (clip.duration > MODEL_LIMITS.clipSeconds) errors.push(`Clip « ${clip.name} » de ${clip.duration.toFixed(1)} s : ${MODEL_LIMITS.clipSeconds} s au plus.`);
    }
    const bounds = new Box3().setFromObject(scene);
    const size = bounds.isEmpty() ? [0, 0, 0] : bounds.getSize(new Vector3()).toArray();
    const center = bounds.isEmpty() ? [0, 0, 0] : bounds.getCenter(new Vector3()).toArray();
    if (count && size.some(value => value > MODEL_LIMITS.maxSize)) errors.push(`Modèle de ${size.map(value => value.toFixed(2)).join(' × ')} m : ${MODEL_LIMITS.maxSize} m au plus par côté (1 unité = 1 m).`);
    const fitted = size.map(value => Math.max(MODEL_LIMITS.minSize, value)) as Vec3;
    // Thin models (a sheet, a sign) keep a 1 cm box: never an empty collision box.
    if (count && size.some(value => value < MODEL_LIMITS.minSize)) warnings.push('Une dimension fait moins de 1 cm : la boîte du modèle est portée à 1 cm.');
    const low = center.map((value, k) => value - fitted[k]! / 2);
    const fraction = (value: number, k: number) => Math.min(1, Math.max(0, (value - low[k]!) / fitted[k]!));
    const boxes = colliderBoxes.filter(box => !box.isEmpty()).slice(0, MODEL_LIMITS.colliders).map(box => ({
      min: box.min.toArray().map(fraction) as Vec3, max: box.max.toArray().map(fraction) as Vec3,
    })).filter(box => box.min.every((value, k) => value < box.max[k]!));
    if (colliderBoxes.length > MODEL_LIMITS.colliders) warnings.push(`${colliderBoxes.length} boîtes COL_ : seules les ${MODEL_LIMITS.colliders} premières sont gardées.`);

    // Moving parts suggested from PIVOT_ and SLIDE_ nodes (extras agirAxis, agirTravel).
    const taken = new Set<string>();
    const suggestedParts: ModelPart[] = [];
    scene.traverse(node => {
      const role = nodeRole(node.name, node.userData);
      if ((role !== 'pivot' && role !== 'slide') || primitiveOfSplitMesh(node)) return;
      const id = typeof node.userData.agirPart === 'string' ? node.userData.agirPart : partIdOf(node.name, taken);
      taken.add(id);
      const axis = ['x', 'y', 'z'].includes(node.userData.agirAxis) ? node.userData.agirAxis as 'x' | 'y' | 'z' : role === 'pivot' ? 'x' : 'y';
      const travel = typeof node.userData.agirTravel === 'number' ? node.userData.agirTravel : role === 'pivot' ? 90 : 0.2;
      suggestedParts.push({ id, node: node.name, kind: role === 'pivot' ? 'turn' : 'slide', axis, travel, input: 'in', seconds: 0.4 });
    });
    const clipIds = new Set<string>();
    const suggestedClips: ModelClip[] = animations.map(clip => {
      const id = partIdOf(clip.name || 'clip', clipIds);
      clipIds.add(id);
      return { id, name: clip.name, input: 'in' };
    });
    const embedded = embeddedManifest(scene);
    const parsedEmbedded = embedded === undefined ? undefined : modelManifestSchema.safeParse(embedded);
    if (parsedEmbedded && !parsedEmbedded.success) warnings.push('Réglages AGI-R du fichier illisibles : réglages proposés d’après les noms des nœuds.');
    const previous = base ?? (parsedEmbedded?.success ? parsedEmbedded.data : undefined);
    const articulated = suggestedParts.length > 0 || suggestedClips.length > 0;
    const manifest: ModelManifestInput = previous
      ? { ...previous, size: fitted, center: center as Vec3, colliders: boxes.length ? boxes : previous.colliders }
      : {
          version: 1, label: modelLabel(fileName), size: fitted, center: center as Vec3,
          role: articulated ? 'articulated' : 'decor', solid: true, axis: 'x', colliders: boxes,
          parts: suggestedParts.slice(0, MODEL_LIMITS.parts), clips: suggestedClips.slice(0, MODEL_LIMITS.clips),
        };
    if (suggestedParts.length > MODEL_LIMITS.parts) warnings.push(`${suggestedParts.length} pièces mobiles : ${MODEL_LIMITS.parts} au plus, les suivantes restent fixes.`);
    const match = matchParts(scene, animations, { parts: manifest.parts ?? [], clips: manifest.clips ?? [] });
    const report: ModelReport = {
      errors, warnings, nodes, triangles: count, meshes, texture, bones: bones.size,
      clips: animations.map(clip => ({ name: clip.name, duration: clip.duration })),
    };
    return { scene, animations, report, manifest, match, dispose: () => disposeModel(scene) };
  } catch (error) {
    disposeModel(scene);
    throw error;
  }
}

interface PartState { node: Object3D; part: ModelPart; rest: Quaternion; restPosition: Vector3; axis: Vector3; from: number; to: number; since: number; share: number }
interface ClipState { clip: ModelClip; action: AnimationAction; duration: number; from: number; to: number; since: number; share: number; loopBase: number; loopSince?: number }

/**
 * Moves the parts and clips of one instance. Every pose derives from the inputs and the
 * simulation time (`seconds`), so a replay draws the same frames; nothing here feeds back into
 * the logic (collisions keep the entity box, docs/37 § 4).
 */
export class ModelRig {
  private readonly parts: PartState[] = [];
  private readonly clips: ClipState[] = [];
  private readonly mixer?: AnimationMixer;

  /** `release`: frees what the instance holds for its parts (the skeletons of its joined meshes). */
  constructor(root: Object3D, manifest: Pick<ModelManifest, 'parts' | 'clips'>, animations: readonly AnimationClip[], private readonly release?: () => void) {
    for (const part of manifest.parts) {
      const node = findPartNode(root, part);
      if (!node) continue;
      const axis = new Vector3(part.axis === 'x' ? 1 : 0, part.axis === 'y' ? 1 : 0, part.axis === 'z' ? 1 : 0);
      this.parts.push({ node, part, rest: node.quaternion.clone(), restPosition: node.position.clone(), axis, from: part.rest ?? 0, to: part.rest ?? 0, since: 0, share: part.rest ?? 0 });
    }
    const used = manifest.clips.map(clip => ({ clip, source: animations.find(animation => animation.name === clip.name) }))
      .filter((item): item is { clip: ModelClip; source: AnimationClip } => item.source !== undefined);
    if (used.length) {
      this.mixer = new AnimationMixer(root);
      for (const { clip, source } of used) {
        const action = this.mixer.clipAction(source);
        action.play();
        action.paused = true;
        action.time = 0;
        this.clips.push({ clip, action, duration: source.duration, from: 0, to: 0, since: 0, share: 0, loopBase: 0 });
      }
      this.mixer.update(0);
    }
  }

  get empty() {
    return !this.parts.length && !this.clips.length;
  }

  /** Shares of every part and clip (diagnostic: `couvercle=1.00 tourne=0.37`). */
  describe() {
    return [...this.parts.map(state => [state.part.id, state.share] as const), ...this.clips.map(state => [state.clip.id, state.share] as const)]
      .map(([id, share]) => `${id}=${share.toFixed(2)}`).join(' ');
  }

  /** The node of part `id` (what holds a straitjacket taken by it, lot SORTIE-3). */
  partNode(id: string): Object3D | undefined {
    return this.parts.find(state => state.part.id === id)?.node;
  }

  /** Puts part or clip `id` at a share of its travel at once (importer test sliders). */
  pose(id: string, share: number) {
    for (const state of this.parts) if (state.part.id === id) this.place(state, share);
    for (const state of this.clips) {
      if (state.clip.id !== id) continue;
      state.share = share;
      state.action.time = share * state.duration;
    }
    this.mixer?.update(0);
  }

  private place(state: PartState, share: number) {
    state.share = share;
    const amount = state.part.travel * (share - (state.part.rest ?? 0));
    if (state.part.kind === 'turn') {
      state.node.quaternion.copy(state.rest).multiply(new Quaternion().setFromAxisAngle(state.axis, amount * Math.PI / 180));
    } else {
      // Along the node's own axis, expressed in its parent's space.
      state.node.position.copy(state.restPosition).addScaledVector(state.axis.clone().applyQuaternion(state.rest), amount);
    }
  }

  /**
   * Follows the inputs at `seconds` of simulation. `changed`: the pose differs from the last
   * frame (shadows to redraw); `moving`: it will still change (the view asks for another frame).
   * `work`: a machine of a production line, whose loops go by the share of its work done.
   */
  update(input: Signal, value: Signal, seconds: number, work?: { readonly share?: number | undefined }) {
    let moving = false;
    let changed = false;
    for (const state of this.parts) {
      const target = partTarget(state.part, input, value);
      if (target !== state.to) {
        state.from = state.share;
        state.to = target;
        state.since = seconds;
      }
      const share = eased(state.from, state.to, state.since, seconds, state.part.seconds);
      if (share !== state.share) {
        this.place(state, share);
        changed = true;
      }
      if (share !== state.to) moving = true;
    }
    for (const state of this.clips) {
      let share: number;
      if (state.clip.input === 'loop' && work) share = work.share ?? state.share;
      else if (state.clip.input === 'loop') {
        // Repeats while on, from where it stopped; holds still while off.
        if (input === true) {
          state.loopSince ??= seconds;
          share = ((state.loopBase + seconds - state.loopSince) / Math.max(1e-6, state.duration)) % 1;
          moving = true;
        } else {
          if (state.loopSince !== undefined) state.loopBase += seconds - state.loopSince;
          state.loopSince = undefined;
          share = state.share;
        }
      } else {
        const target = clipTarget(state.clip, input, value);
        if (target !== state.to) {
          state.from = state.share;
          state.to = target;
          state.since = seconds;
        }
        // At the clip's own speed: a full play takes its duration.
        const span = Math.abs(state.to - state.from) * state.duration;
        share = span ? state.from + (state.to - state.from) * Math.min(1, (seconds - state.since) / span) : state.to;
        if (share !== state.to) moving = true;
      }
      if (share !== state.share) {
        state.share = share;
        state.action.time = share * state.duration;
        changed = true;
      }
    }
    if (changed) this.mixer?.update(0);
    return { changed, moving };
  }

  dispose() {
    this.release?.();
    this.mixer?.stopAllAction();
    if (this.mixer) this.mixer.uncacheRoot(this.mixer.getRoot());
  }
}

/** `box`: the model's size and centre at rest; `manifest` only for an imported model (a form has none). */
interface Template {
  readonly scene: Object3D; readonly manifest?: ModelManifest; readonly box: Pick<ModelManifest, 'size' | 'center'>;
  readonly animations: AnimationClip[]; readonly skinned: boolean;
  /** Its pieces drawn together (joined-model.ts), taken out of `scene`. */
  readonly joined: readonly JoinedMesh[];
  readonly grains: Map<MeshStandardMaterial, Map<GrainLevel, MeshStandardMaterial>>;
}

/**
 * The imported models a room uses, loaded once per visit: each entity that names one
 * (`importedModel`) gets a fitted copy (shared geometry and materials) and, for an articulated
 * model, its own rig. Like the kit pack, it never blocks the first frame.
 */
export class ImportedModels {
  private readonly templates = new Map<string, Template>();

  private release(template: Template) {
    for (const variants of template.grains.values()) for (const material of variants.values()) material.dispose();
    for (const { geometry, material } of template.joined) { geometry.dispose(); material.dispose(); }
    disposeModel(template.scene);
  }

  get ids() {
    return [...this.templates.keys()];
  }

  /** Adds a checked model (`analyseModel` without errors). The library owns it from now on. */
  add(id: string, model: AnalysedModel, manifest: ModelManifest) {
    let skinned = false;
    model.scene.traverse(node => { if (node instanceof SkinnedMesh) skinned = true; });
    const previous = this.templates.get(id);
    if (previous) this.release(previous);
    // What can move: the parts of the manifest and the nodes of its clips.
    const clips = skinned ? undefined : clipHinges(model.scene, model.animations);
    const parts = manifest.parts.flatMap(part => {
      const node = findPartNode(model.scene, part);
      return node ? [{ node, travel: part.kind === 'slide' ? Math.abs(part.travel) : 0 }] : [];
    });
    const joined = clips ? joinPieces(model.scene, [...clips, ...parts]) : [];
    this.templates.set(id, { scene: model.scene, manifest, box: manifest, animations: model.animations, skinned, joined, grains: new Map() });
  }

  /**
   * Adds a form built by the Studio's parametric shapes (`form:` key, lot FP-1): drawn like a
   * model, never articulated. The library owns `scene` from now on.
   */
  addForm(key: string, scene: Object3D, box: Pick<ModelManifest, 'size' | 'center'>) {
    const previous = this.templates.get(key);
    if (previous) this.release(previous);
    this.templates.set(key, { scene, box, animations: [], skinned: false, joined: [], grains: new Map() });
  }

  /** Whether a model or form is loaded under this id. */
  has(id: string) {
    return this.templates.has(id);
  }

  manifest(id: string) {
    return this.templates.get(id)?.manifest;
  }

  /** Takes over the templates of another library (which ends empty). */
  adopt(other: ImportedModels) {
    for (const [id, template] of other.templates) {
      const previous = this.templates.get(id);
      if (previous) this.release(previous);
      this.templates.set(id, template);
    }
    other.templates.clear();
  }

  /** A fitted copy for this entity (its box, quarter turns and tilt), or undefined to keep the kit. */
  instantiate(entity: Entity): { object: Object3D; rig?: ModelRig; model?: KitModel } | undefined {
    const id = entity.importedModel ?? formKey(entity);
    const template = id ? this.templates.get(id) : undefined;
    if (!template) return undefined;
    const { manifest, box } = template;
    const wrapper = new Group();
    wrapper.name = entity.id;
    const copy = template.skinned ? cloneSkinned(template.scene) : template.scene.clone(true);
    if (manifest && (entity.modelGrain || entity.modelGrainZones)) {
      const grainVariant = (source: import('three').Material) => {
        if (!(source instanceof MeshStandardMaterial) || source.map || source.emissive.getHex() || source.transparent) return source;
        const recipe = grainFromExtras(source.userData.agirMaterialGrain);
        if (!recipe) return source;
        const id: unknown = source.userData.agirGrainZone;
        const level = (typeof id === 'string' && manifest.grainZones && Object.hasOwn(manifest.grainZones, id) ? entity.modelGrainZones?.[id] : undefined) ?? entity.modelGrain ?? recipe.level;
        if (level === recipe.level) return source;
        let variants = template.grains.get(source);
        if (!variants) template.grains.set(source, variants = new Map());
        let material = variants.get(level);
        if (!material) {
          material = source.clone();
          material.userData.agirMaterialGrain = { ...recipe, level };
          variants.set(level, material);
        }
        return material;
      };
      copy.traverse(node => {
        if (!(node instanceof Mesh) || !node.geometry.hasAttribute('normal')) return;
        node.material = Array.isArray(node.material) ? node.material.map(grainVariant) : grainVariant(node.material);
      });
    }
    const quarters = visualQuarterTurns(entity);
    const size = quarters || entity.tilt ? localSize(entity) : entity.size;
    // A quadruped made in Meshs (docs/201 § 8) keeps its shape in its square box, on the ground at its origin, as the kit's.
    const dog = entity.model === COMPANION_MODEL && manifest?.parts.some(part => part.id === COMPANION_MARK);
    const fit = dog && Math.min(...size.map((value, k) => value / COMPANION_SIZE[k]!));
    const scale = size.map((value, k) => fit || value / box.size[k]!) as Vec3;
    copy.scale.set(...scale);
    // The model's box centre sits on the entity centre.
    copy.position.set(...box.center.map((value, k) => -value * scale[k]!) as Vec3);
    if (dog) copy.position.set(0, -size[1]! / 2, 0);
    wrapper.add(copy);
    wrapper.rotation.y = quarters * Math.PI / 2;
    if (entity.tilt) wrapper.rotation.set(entity.tilt[0] * Math.PI / 2, (entity.yaw ?? 0) * Math.PI / 2, entity.tilt[1] * Math.PI / 2, 'ZXY');
    const travels = hasBodyJoints(entity.model) && mobileRobot(entity) !== undefined;
    const moves = manifest !== undefined && (entity.mechanism?.type === 'articulated' || entity.mechanism?.type === 'part-source' || entity.mechanism?.type === 'part-station' || entity.mechanism?.type === 'clerk' || entity.mechanism?.type === 'z-pet' || dog === true || travels);
    const release = template.joined.length ? addJoined(copy, template.joined, moves) : undefined;
    const rig = moves ? new ModelRig(copy, manifest, template.animations, release) : undefined;
    copy.updateMatrix();
    if (!rig || rig.empty) return { object: wrapper, ...(travels ? { model: { matrix: copy.matrix.clone(), body: copy, parts: [], pose: () => undefined } } : {}) };
    // A counter whose CLERK, or a Z-PET, was made in Meshs (lot CLERK-3), a quadruped (CHIEN-2): the game moves its parts as its own.
    if (!dog && !travels && entity.mechanism?.type !== 'clerk' && entity.mechanism?.type !== 'z-pet') return { object: wrapper, rig };
    return { object: wrapper, rig, model: { matrix: copy.matrix.clone(), body: copy, parts: manifest!.parts, loops: manifest!.clips.filter(clip => clip.input === 'loop').map(clip => clip.id), pose: (id, share) => rig.pose(id, share) } };
  }

  dispose() {
    for (const template of this.templates.values()) this.release(template);
    this.templates.clear();
  }
}

/**
 * Loads the stored models a room names (validated again, like a kit pack). A missing or refused
 * model is reported in `missing` and its entities keep the kit visual: the room stays playable.
 */
export async function loadImportedModels(ids: readonly string[], read: (id: string) => Promise<{ bytes: Blob; manifest: ModelManifest; label: string } | undefined>) {
  const library = new ImportedModels();
  const missing: string[] = [];
  // The forms of the level share one material (they differ only by their vertex colours).
  let forms: { build: typeof import('./form-models').buildFormTemplate; material: import('three').MeshStandardMaterial } | undefined;
  // The files all at once: a slow one does not hold the next.
  const files = new Map([...new Set(ids)].filter(id => !id.startsWith('form:')).map(id => [id, read(id)] as const));
  for (const file of files.values()) file.catch(() => undefined);
  for (const id of new Set(ids)) {
    // A parametric form (lot FP-1): built from its key, its code loaded only now.
    if (id.startsWith('form:')) {
      if (!forms) {
        const module = await import('./form-models');
        forms = { build: module.buildFormTemplate, material: module.formMaterial() };
      }
      const built = forms.build(id, forms.material);
      if (built) library.addForm(id, built.scene, built.box);
      else missing.push(id);
      continue;
    }
    const stored = await files.get(id);
    if (!stored) {
      missing.push(id);
      continue;
    }
    try {
      const model = await analyseModel(await stored.bytes.arrayBuffer(), stored.label, stored.manifest);
      if (model.report.errors.length) {
        model.dispose();
        missing.push(id);
        continue;
      }
      library.add(id, model, stored.manifest);
    } catch {
      missing.push(id);
    }
  }
  return { library, missing };
}
