import * as T from 'three';
import type { Entity } from '../../content/room';
import type { PropertyGroup } from '../../runtime/animation/compile';
import type { AnimationEngine } from '../../runtime/animation/engine';
import type { AnimationValue } from '../../content/animation/properties';
import { hexColor } from '../../content/animation/easing';
import { SLIME_TRAVELS, type SlimeJoint } from '../../content/slime-joints';
import { mobileRobot } from '../../content/mobile-robots';
import { leanOn, slopeLine, type SlopeLine } from '../../content/slope-line';
import { followsParent } from '../../content/animation/validate';
import type { ModelRig } from '../imported-model';
import type { KitRig } from '../kit/rigs';
import { castsShadow } from '../casts-shadow';
import type { RoomLights } from '../room-lights';

/**
 * Visual side of the animations: asks the engine for the current value of each animated visual
 * property and writes it to the objects of the view. Called once per picture, never per tick; a
 * value that did not change costs one comparison and touches nothing, so a clip that holds, a
 * blink between two edges or a finished sequence leave the scene (and its shadow maps) alone.
 *
 * Targets are resolved once (`bind`): no scene-graph search while drawing. An entity whose
 * material is animated gets its own copies of the materials it uses (the kit shares them
 * between entities); copies are made once and disposed with the binder.
 */
export interface AnimatedItem {
  readonly entity: Entity;
  object: T.Object3D;
  rig?: ModelRig;
  /** An object of the kit with joints (lot CLERK-2): what an animation leaves goes on by itself. */
  walker?: Pick<KitRig, 'pose' | 'release'>;
  /** The joints of a slime an animation drives, shares of their travel (docs/238 § 6). */
  slime?: Map<string, number>;
  /** Final position of the visual, when an animation moves or turns it (the view places it there). */
  place?: [number, number, number] | undefined;
  /** False while an animation hides the visual. */
  shown?: boolean | undefined;
  /** Parts of the imported model are posed by an animation: its own inputs are ignored meanwhile. */
  posed?: boolean | undefined;
  /** Share of its particles an animation lets out (docs/175); undefined while none decides. */
  flow?: number | undefined;
}

type Standard = T.MeshStandardMaterial;
interface MaterialCopy {
  readonly copy: Standard; readonly color: T.Color; readonly emissive: T.Color; readonly intensity: number; readonly opacity: number; readonly transparent: boolean; readonly offset: T.Vector2 | undefined;
  /** Colour an animated glow takes: the material's own, or the entity's colour when it has none. Read once. */
  readonly glow: T.Color;
}
interface MeshCopy { readonly mesh: T.Mesh; applied: T.Material | T.Material[] }

/** A joint on its way from the pose it had to that of the animation that took it, or back to its rest. */
interface Fade { play: number | undefined; from: number; at: number; lasts: number; /** How long the last one that held it takes to let go. */ out: number }

interface Bound {
  readonly item: AnimatedItem;
  readonly entity: Entity;
  parent: Bound | undefined;
  object: T.Object3D | undefined;
  readonly baseQuaternion: T.Quaternion;
  readonly baseScale: T.Vector3;
  offset?: PropertyGroup;
  rotation?: PropertyGroup;
  scale?: PropertyGroup;
  emission?: PropertyGroup;
  color?: PropertyGroup;
  opacity?: PropertyGroup;
  visible?: PropertyGroup;
  uv?: PropertyGroup;
  intensity?: PropertyGroup;
  lightColor?: PropertyGroup;
  lightOn?: PropertyGroup;
  flow?: PropertyGroup;
  /** The slopes a mobile robot leans on (docs/217). */
  slopes?: readonly SlopeLine[];
  readonly parts: PropertyGroup[];
  /** Delta of this entity around its pivot, and the same after its ancestors' deltas. */
  readonly local: T.Matrix4;
  readonly world: T.Matrix4;
  transformed: boolean;
  moved: boolean;
  readonly copies: Map<T.Material, MaterialCopy>;
  /** Each copy once (`copies` finds it from its source and from itself). */
  readonly made: MaterialCopy[];
  readonly meshes: MeshCopy[];
  readonly last: Map<PropertyGroup, AnimationValue>;
}

const same = (a: AnimationValue | undefined, b: AnimationValue) => {
  if (typeof b !== 'object') return a === b;
  if (typeof a !== 'object' || a.length !== b.length) return false;
  for (let axis = 0; axis < b.length; axis++) if (Math.abs(a[axis]! - b[axis]!) > 1e-6) return false;
  return true;
};

const RADIANS = Math.PI / 180;
const UP = new T.Vector3(0, 1, 0);

export class AnimationBinder {
  private engine: AnimationEngine | undefined;
  private bound: Bound[] = [];
  private preview = false;
  private readonly out: number[] = [];
  private readonly euler = new T.Euler();
  private readonly quaternion = new T.Quaternion();
  private readonly position = new T.Vector3();
  private readonly scaling = new T.Vector3();
  private readonly matrix = new T.Matrix4();
  private readonly pivot = new T.Vector3();
  private readonly up = new T.Vector3();
  private readonly tilt = new T.Quaternion();
  private readonly color = new T.Color();
  /** Set by the readers below when a value differs from the one written last. */
  private dirty = false;
  private seenRevision = -1;
  private seenSeconds = -1;
  /** Joints with an animation that takes its time (`fade`). */
  private readonly fades = new Map<PropertyGroup, Fade>();
  private fading = false;
  /** Values written during the last update (diagnostics). */
  written = 0;
  /** Updates that found nothing to do (the engine did not move and no clip follows world time). */
  skipped = 0;

  constructor(private readonly lights: RoomLights) {}

  /** Number of animated entities bound to a visual. */
  get count() {
    return this.bound.length;
  }

  /**
   * Resolves every animated visual property to its object. `preview` (Studio): properties the
   * simulation owns in play (solids that move, lights switched) are shown from the engine too,
   * since no world steps them while a clip is scrubbed.
   */
  bind(engine: AnimationEngine | undefined, items: readonly AnimatedItem[], preview = false, slopes: readonly Entity[] = []) {
    this.release();
    this.engine = engine;
    this.preview = preview;
    this.seenRevision = -1;
    if (!engine) return;
    const byId = new Map(items.map(item => [item.entity.id, item]));
    const bounds = new Map<string, Bound>();
    const boundOf = (id: string) => {
      let bound = bounds.get(id);
      const item = byId.get(id);
      if (!bound && item) {
        bound = {
          item, entity: item.entity, parent: undefined, object: undefined, baseQuaternion: new T.Quaternion(), baseScale: new T.Vector3(1, 1, 1),
          parts: [], local: new T.Matrix4(), world: new T.Matrix4(), transformed: false, moved: false, copies: new Map(), made: [], meshes: [], last: new Map(),
        };
        const robot = slopes.length ? mobileRobot(item.entity) : undefined;
        if (robot && !robot.flies) bound.slopes = slopes.flatMap(slope => slopeLine(slope, robot.legs) ?? []);
        bounds.set(id, bound);
      }
      return bound;
    };
    for (const group of engine.compiled.groups) {
      const bound = boundOf(group.target);
      if (!bound) continue;
      switch (group.property) {
        case 'motion.offset': bound.offset = group; break;
        case 'transform.rotation': bound.rotation = group; break;
        case 'transform.scale': bound.scale = group; break;
        case 'material.emission': bound.emission = group; break;
        case 'material.color': bound.color = group; break;
        case 'material.opacity': bound.opacity = group; break;
        case 'visible': bound.visible = group; break;
        case 'uv.offset': bound.uv = group; break;
        case 'light.intensity': bound.intensity = group; break;
        case 'light.color': bound.lightColor = group; break;
        case 'light.on': bound.lightOn = group; break;
        case 'particles.flow': bound.flow = group; break;
        case 'model.part': bound.parts.push(group); break;
      }
    }
    // Children follow the entity they are attached to (pivots instead of skeletons). The room
    // schema refuses parent loops; items come in document order, so several passes reach every depth.
    for (let grown = true; grown;) {
      grown = false;
      for (const item of items) {
        const parent = item.entity.parent;
        if (parent === undefined || !bounds.has(parent) || bounds.has(item.entity.id) || !followsParent(item.entity)) continue;
        boundOf(item.entity.id);
        grown = true;
      }
    }
    for (const bound of bounds.values()) {
      const parent = bound.entity.parent;
      if (parent !== undefined && followsParent(bound.entity)) bound.parent = bounds.get(parent);
    }
    // Parents before children, so a child reads its parent's matrix of the same frame.
    const depth = (bound: Bound): number => {
      let levels = 0;
      for (let up = bound.parent; up && levels < 64; up = up.parent) levels++;
      return levels;
    };
    this.bound = [...bounds.values()].sort((a, b) => depth(a) - depth(b));
    for (const bound of this.bound) this.adopt(bound);
  }

  /** Takes the object an item has now (a kit pack or an imported model may have replaced it). */
  private adopt(bound: Bound) {
    if (bound.object === bound.item.object) return;
    this.restoreMaterials(bound);
    bound.object = bound.item.object;
    bound.baseQuaternion.copy(bound.object.quaternion);
    bound.baseScale.copy(bound.object.scale);
    bound.last.clear();
    bound.transformed = false;
  }

  /** What casts a shadow and moved, turned, appeared or left in the last update. */
  readonly moved = new Set<{ readonly entity: Entity; readonly object?: T.Object3D | undefined }>();

  /** One update per picture. `shadows`: something that casts a shadow moved, turned, appeared or left. */
  update(seconds: number): { changed: boolean; shadows: boolean } {
    const engine = this.engine;
    this.written = 0;
    this.moved.clear();
    if (!engine || !this.bound.length) return { changed: false, shadows: false };
    // Nothing moved since the last picture: no clip advanced, and none follows world time.
    if (!this.fading && engine.revision === this.seenRevision && (!engine.ambient || seconds === this.seenSeconds)) {
      this.skipped++;
      return { changed: false, shadows: false };
    }
    this.seenRevision = engine.revision;
    this.seenSeconds = seconds;
    this.fading = false;
    let changed = false;
    let shadows = false;
    for (const bound of this.bound) {
      this.adopt(bound);
      const moved = this.transform(bound, engine);
      if (moved) {
        changed = true;
        if (castsShadow(bound.entity)) {
          shadows = true;
          this.moved.add(bound);
        }
      }
      if (bound.visible) {
        const value = engine.evaluate(bound.visible, this.out);
        if (!same(bound.last.get(bound.visible), value)) {
          bound.last.set(bound.visible, value);
          bound.item.shown = value !== false;
          changed = true;
          if (castsShadow(bound.entity)) {
            shadows = true;
            this.moved.add(bound);
          }
          this.written++;
        }
      }
      if (bound.emission || bound.color || bound.opacity || bound.uv) changed = this.materials(bound, engine) || changed;
      if (bound.intensity || bound.lightColor || (this.preview && bound.lightOn)) changed = this.light(bound, engine) || changed;
      if (bound.flow) {
        const value = engine.written(bound.flow) ? engine.evaluate(bound.flow, this.out) as number : undefined;
        if (value !== bound.item.flow) {
          bound.item.flow = value;
          changed = true;
          this.written++;
        }
      }
      const { walker, slime } = bound.item;
      if (walker?.pose || slime) for (const group of bound.parts) {
        const value = this.joint(bound, group, engine, seconds);
        if (value === undefined ? !bound.last.has(group) : same(bound.last.get(group), value)) continue;
        if (typeof value === 'number') { bound.last.set(group, value); walker?.pose?.(group.part ?? '', value); slime?.set(group.part ?? '', value); }
        else { bound.last.delete(group); walker?.release?.(group.part ?? ''); slime?.delete(group.part ?? ''); }
        changed = true;
        this.written++;
      }
      if (bound.parts.length && bound.item.rig) {
        let posed = false;
        for (const group of bound.parts) {
          const value = this.joint(bound, group, engine, seconds);
          if (value === undefined) {
            bound.last.delete(group);
            continue;
          }
          posed = true;
          if (same(bound.last.get(group), value)) continue;
          bound.last.set(group, value);
          bound.item.rig.pose(group.part ?? '', typeof value === 'number' ? value : 0);
          changed = true;
          if (castsShadow(bound.entity)) {
            shadows = true;
            this.moved.add(bound);
          }
          this.written++;
        }
        bound.item.posed = posed;
      }
    }
    return { changed, shadows };
  }

  /** What an animation wants of a joint now, eased from the pose before when it takes its time; undefined: nothing. */
  private joint(bound: Bound, group: PropertyGroup, engine: AnimationEngine, seconds: number): AnimationValue | undefined {
    const written = engine.written(group), value = written ? engine.evaluate(group, this.out) : undefined, play = written ? group.play : undefined;
    let fade = this.fades.get(group);
    // Looked at instant by instant in the ateliers: the very keys.
    if (this.preview || (!fade && !(written && group.fade))) return value;
    if (!fade) this.fades.set(group, fade = { play: undefined, from: 0, at: 0, lasts: 0, out: 0 });
    // A body of the kit takes up and leaves its joints smoothly by itself (`kit/joint-drive.ts`): only a slime needs its rest.
    const travel = bound.item.slime && SLIME_TRAVELS[group.part as SlimeJoint] as readonly number[] | undefined, rest = travel && (travel[2]! - travel[0]!) / (travel[1]! - travel[0]!);
    if (play !== fade.play) {
      const last = bound.last.get(group), from = typeof last === 'number' ? last : rest;
      fade.from = from ?? 0;
      fade.at = seconds;
      fade.lasts = from === undefined || (!written && rest === undefined) ? 0 : written ? group.fade ?? 0 : fade.out;
      fade.out = written ? group.fade ?? 0 : 0;
      fade.play = play;
    }
    const done = fade.lasts > 0 ? (seconds - fade.at) / fade.lasts : 1;
    // A step back in time: a level taken up from a save.
    if (done >= 1 || done < 0 || (written && typeof value !== 'number')) { fade.lasts = 0; return value; }
    this.fading = true;
    return fade.from + ((written ? value as number : rest ?? 0) - fade.from) * done * done * (3 - 2 * done);
  }

  /**
   * Keeps `value` as the last one written for `group`, in the array already kept when there is
   * one: a picture that changes five hundred values allocates none.
   */
  private keep(bound: Bound, group: PropertyGroup, value: AnimationValue | undefined): AnimationValue | undefined {
    if (typeof value !== 'object') {
      bound.last.set(group, value as AnimationValue);
      return value;
    }
    const before = bound.last.get(group);
    if (typeof before !== 'object' || before.length !== value.length) {
      const kept = [...value];
      bound.last.set(group, kept);
      return kept;
    }
    const kept = before as number[];
    for (let axis = 0; axis < value.length; axis++) kept[axis] = value[axis]!;
    return kept;
  }

  /** Current offset, rotation or scale of `group`; raises `dirty` when it changed since the last picture. */
  private vector(bound: Bound, group: PropertyGroup | undefined, engine: AnimationEngine): readonly number[] | undefined {
    if (!group) return undefined;
    // In play the simulation owns the offset and the turn of a solid (it may be held back by the robot): the picture shows it as applied.
    const value = !group.functional || this.preview ? engine.evaluate(group, this.out)
      : group.property === 'transform.rotation' ? engine.turns.get(group.target)!.angles : engine.offset(group.target);
    const before = bound.last.get(group);
    if (same(before, value)) return before as readonly number[];
    this.dirty = true;
    this.written++;
    return this.keep(bound, group, value) as readonly number[];
  }

  /** Offset, rotation and scale of an entity around its pivot, after those of its ancestors. */
  private transform(bound: Bound, engine: AnimationEngine): boolean {
    const parent = bound.parent;
    this.dirty = parent?.moved === true;
    const offset = this.vector(bound, bound.offset, engine);
    const rotation = this.vector(bound, bound.rotation, engine);
    const scale = this.vector(bound, bound.scale, engine);
    const dirty = this.dirty;
    bound.moved = dirty;
    if (!dirty) return false;
    const [ex, ey, ez] = bound.entity.position;
    const pivot = (rotation && !this.preview && engine.turns.get(bound.entity.id)?.pivot) || (bound.rotation?.pivot ?? bound.scale?.pivot);
    this.pivot.set(ex + (pivot?.[0] ?? 0), ey + (pivot?.[1] ?? 0), ez + (pivot?.[2] ?? 0));
    // local = T(pivot + offset) · R · S · T(−pivot)
    this.quaternion.identity();
    if (rotation) this.quaternion.setFromEuler(this.euler.set(rotation[0]! * RADIANS, rotation[1]! * RADIANS, rotation[2]! * RADIANS, 'XYZ'));
    this.scaling.set(scale?.[0] ?? 1, scale?.[1] ?? 1, scale?.[2] ?? 1);
    this.position.copy(this.pivot);
    if (offset) this.position.set(this.position.x + offset[0]!, this.position.y + offset[1]!, this.position.z + offset[2]!);
    if (bound.slopes?.length && offset) this.lean(bound.entity, bound.slopes, ex + offset[0]!, ey + offset[1]!, ez + offset[2]!);
    bound.local.compose(this.position, this.quaternion, this.scaling);
    bound.local.multiply(this.matrix.makeTranslation(-this.pivot.x, -this.pivot.y, -this.pivot.z));
    if (parent?.transformed) bound.world.multiplyMatrices(parent.world, bound.local);
    else bound.world.copy(bound.local);
    bound.transformed = Boolean(offset || rotation || scale || parent?.transformed);
    const object = bound.object!;
    if (!bound.transformed) {
      bound.item.place = undefined;
      object.quaternion.copy(bound.baseQuaternion);
      object.scale.copy(bound.baseScale);
      return true;
    }
    // Final matrix of the visual = accumulated delta · its matrix in the room.
    this.matrix.compose(this.position.set(ex, ey, ez), bound.baseQuaternion, bound.baseScale).premultiply(bound.world);
    this.matrix.decompose(this.position, object.quaternion, object.scale);
    const place = bound.item.place ?? (bound.item.place = [0, 0, 0]);
    place[0] = this.position.x; place[1] = this.position.y; place[2] = this.position.z;
    return true;
  }

  /** A robot on a ramp lies along it, about its wheels. */
  private lean({ size }: Entity, slopes: readonly SlopeLine[], x: number, y: number, z: number) {
    const lean = leanOn(slopes, x, z, y - size[1] / 2, Math.max(size[0], size[2]) * 0.4);
    if (!lean) return;
    const long = Math.hypot(lean[0], 1, lean[1]), up = this.up.set(-lean[0] / long, 1 / long, -lean[1] / long);
    this.quaternion.premultiply(this.tilt.setFromUnitVectors(UP, up));
    this.position.addScaledVector(up, size[1] / 2);
    this.position.y -= size[1] / 2;
  }

  private copyOf(bound: Bound, material: T.Material): MaterialCopy | undefined {
    const found = bound.copies.get(material);
    if (found) return found;
    if (!(material as Standard).isMeshStandardMaterial) return undefined;
    const source = material as Standard;
    const copy = source.clone();
    // The clone shares the program of its source: same shader, its own uniforms.
    copy.onBeforeCompile = source.onBeforeCompile;
    copy.customProgramCacheKey = source.customProgramCacheKey;
    copy.userData = { ...source.userData };
    let offset: T.Vector2 | undefined;
    if (bound.uv && source.map) {
      copy.map = source.map.clone();
      offset = source.map.offset.clone();
    }
    const dark = source.emissive.r + source.emissive.g + source.emissive.b === 0;
    const made: MaterialCopy = {
      copy, color: source.color.clone(), emissive: source.emissive.clone(), intensity: source.emissiveIntensity, opacity: source.opacity, transparent: source.transparent, offset,
      glow: dark ? new T.Color(bound.entity.color) : source.emissive.clone(),
    };
    bound.copies.set(material, made);
    // A material met again as a copy is itself.
    bound.copies.set(copy, made);
    bound.made.push(made);
    return made;
  }

  /**
   * Value to write for a material property: null when it is the one written last, undefined when
   * nothing animates it any more (the look of the room comes back). Raises `dirty` otherwise.
   */
  private look(bound: Bound, group: PropertyGroup | undefined, engine: AnimationEngine, swapped: boolean): AnimationValue | undefined | null {
    if (!group) return null;
    const next = engine.written(group) ? engine.evaluate(group, this.out) : undefined;
    const before = bound.last.get(group);
    if (!swapped && (next === undefined ? !bound.last.has(group) || before === undefined : same(before, next))) return null;
    this.dirty = true;
    this.written++;
    return this.keep(bound, group, next);
  }

  private materials(bound: Bound, engine: AnimationEngine): boolean {
    // Meshes are listed once; a mesh whose material was swapped since (an indicator lit) gets the copy of the new one.
    if (!bound.meshes.length) bound.object!.traverse(node => { if ((node as T.Mesh).isMesh) bound.meshes.push({ mesh: node as T.Mesh, applied: (node as T.Mesh).material }); });
    let swapped = false;
    for (const entry of bound.meshes) {
      const current = entry.mesh.material;
      if (current === entry.applied && bound.copies.size) continue;
      const replace = (material: T.Material) => this.copyOf(bound, material)?.copy ?? material;
      entry.applied = entry.mesh.material = Array.isArray(current) ? current.map(replace) : replace(current);
      swapped = true;
    }
    this.dirty = swapped;
    const emission = this.look(bound, bound.emission, engine, swapped) as number | undefined | null;
    const tint = this.look(bound, bound.color, engine, swapped) as string | undefined | null;
    const opacity = this.look(bound, bound.opacity, engine, swapped) as number | undefined | null;
    const uv = this.look(bound, bound.uv, engine, swapped) as readonly number[] | undefined | null;
    if (!this.dirty) return false;
    for (const made of bound.made) {
      const { copy } = made;
      if (emission !== null) {
        if (emission === undefined) {
          copy.emissive.copy(made.emissive);
          copy.emissiveIntensity = made.intensity;
        } else {
          // A material without its own glow glows in the entity's colour.
          copy.emissive.copy(made.glow);
          copy.emissiveIntensity = emission;
        }
      }
      if (tint !== null) copy.color.copy(made.color).multiply(this.color.setHex(tint === undefined ? 0xffffff : hexColor(tint)));
      if (opacity !== null) {
        copy.opacity = opacity === undefined ? made.opacity : made.opacity * opacity;
        const transparent = opacity === undefined ? made.transparent : made.transparent || opacity < 1;
        if (transparent !== copy.transparent) {
          copy.transparent = transparent;
          copy.needsUpdate = true;
        }
      }
      if (uv !== null && copy.map && made.offset) copy.map.offset.set(made.offset.x + (uv?.[0] ?? 0), made.offset.y + (uv?.[1] ?? 0));
    }
    return true;
  }

  /** Value of a light property, kept as the last one written; raises `dirty` when it changed. */
  private lit(bound: Bound, group: PropertyGroup | undefined, engine: AnimationEngine): AnimationValue | undefined {
    if (!group) return undefined;
    const value = engine.written(group) ? engine.evaluate(group, this.out) : undefined;
    if (bound.last.has(group) && same(bound.last.get(group), value as AnimationValue)) return bound.last.get(group);
    bound.last.set(group, value as AnimationValue);
    this.dirty = true;
    this.written++;
    return value;
  }

  private light(bound: Bound, engine: AnimationEngine): boolean {
    this.dirty = false;
    const factor = this.lit(bound, bound.intensity, engine);
    const color = this.lit(bound, bound.lightColor, engine);
    const on = this.preview ? this.lit(bound, bound.lightOn, engine) : undefined;
    if (this.dirty) this.lights.animate(bound.entity.id, typeof factor === 'number' ? factor : undefined, typeof color === 'string' ? color : undefined, typeof on === 'boolean' ? on : undefined);
    return this.dirty;
  }

  private restoreMaterials(bound: Bound) {
    for (const entry of bound.meshes) {
      const restore = (material: T.Material) => {
        for (const [source, made] of bound.copies) if (made.copy === material && source !== material) return source;
        return material;
      };
      const current = entry.mesh.material;
      entry.mesh.material = Array.isArray(current) ? current.map(restore) : restore(current);
    }
    const disposed = new Set<T.Material>();
    for (const { copy } of bound.copies.values()) {
      if (disposed.has(copy)) continue;
      disposed.add(copy);
      // The texture copy shares its image with the source: only the copy's own handle goes.
      if (bound.uv && copy.map) copy.map.dispose();
      copy.dispose();
    }
    bound.copies.clear();
    bound.made.length = 0;
    bound.meshes.length = 0;
  }

  /** Gives every visual back its look of the room: materials, orientation, lights. */
  private release() {
    for (const bound of this.bound) {
      this.restoreMaterials(bound);
      for (const group of bound.parts) bound.item.walker?.release?.(group.part ?? '');
      bound.item.slime?.clear();
      if (bound.object) {
        bound.object.quaternion.copy(bound.baseQuaternion);
        bound.object.scale.copy(bound.baseScale);
      }
      bound.item.place = undefined;
      bound.item.shown = undefined;
      bound.item.posed = undefined;
      bound.item.flow = undefined;
      if (bound.intensity || bound.lightColor || bound.lightOn) this.lights.animate(bound.entity.id, undefined, undefined, undefined);
    }
    this.bound = [];
    this.fades.clear();
    this.fading = false;
  }

  dispose() {
    this.release();
    this.engine = undefined;
  }
}
