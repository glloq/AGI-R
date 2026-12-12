import * as T from 'three';

/**
 * The fixed structure of a level drawn in a few calls in the editor (lot OP-12, docs/61 § 18):
 * walls, floors, ceilings and the plain props without outline are merged by material, as the
 * game does (KitLibrary.buildStatic), instead of one call per entity. Each entity keeps its own
 * object (picking, census, inspector); its object is hidden while the batch draws it.
 *
 * What the editor changes per entity costs no rebuild: hiding, cutting away near the camera,
 * dragging or trying a piece only rewrites which ranges of the index are drawn. An entity added,
 * changed or removed is drawn on its own (or left out) until the batch is rebuilt, a moment
 * after the last edit.
 */

/** What the view gives: an entity's object, in world space (its parent is the scene). */
export interface BatchItem {
  readonly entity: { readonly id: string };
  readonly object: T.Object3D;
}

/** Wait after the last change of the batched set before rebuilding (ms): a drag of edits rebuilds once. */
export const REBUILD_DELAY = 400;

interface Range { readonly batch: number; readonly start: number; readonly count: number }
interface Batch { readonly mesh: T.Mesh; readonly full: Uint32Array; readonly index: Uint32Array }

/** A mesh the batch can take: plain, one material, on the default layer, drawn whole. */
function mergeable(node: T.Object3D): node is T.Mesh {
  const mesh = node as T.Mesh;
  if (!mesh.isMesh || (mesh as T.InstancedMesh).isInstancedMesh || (mesh as T.SkinnedMesh).isSkinnedMesh) return false;
  if (Array.isArray(mesh.material) || mesh.layers.mask !== 1 || mesh.userData.agirIndicator) return false;
  const geometry = mesh.geometry;
  if (!geometry.getAttribute('position') || Object.keys(geometry.morphAttributes).length || geometry.groups.length > 1) return false;
  if (Object.values(geometry.attributes).some(attribute => (attribute as T.InterleavedBufferAttribute).isInterleavedBufferAttribute)) return false;
  return geometry.drawRange.start === 0 && geometry.drawRange.count === Infinity;
}

const signature = (geometry: T.BufferGeometry) =>
  Object.entries(geometry.attributes).map(([name, attribute]) => `${name}:${attribute.itemSize}:${attribute.normalized ? 1 : 0}:${attribute.array.constructor.name}`).sort().join(',');

export class EditBatches {
  readonly group = new T.Group();
  private readonly ranges = new Map<BatchItem, readonly Range[]>();
  private readonly batches: Batch[] = [];
  /** Per item, the frame it was last shown by the batch (0: not shown). */
  private readonly shownAt = new Map<BatchItem, number>();
  private frame = 0;
  /** Every candidate it was built from, taken or not, with its object then: a candidate it doesn't know (or whose visual was replaced) calls for a rebuild. */
  private readonly candidates: ReadonlyMap<BatchItem, T.Object3D>;
  private lastKey = '';
  /** Entities drawn by the batches in the last frame (diagnostics, tests). */
  shown = 0;

  /** `items`: candidates whose objects are placed (world matrices current). Those with a mesh it can't take stay apart. */
  constructor(items: readonly BatchItem[]) {
    this.group.name = 'edit-batches';
    this.candidates = new Map(items.map(item => [item, item.object]));
    const groups = new Map<string, { material: T.Material; cast: boolean; receive: boolean; parts: { item: BatchItem; geometry: T.BufferGeometry }[] }>();
    for (const item of items) {
      const meshes: T.Mesh[] = [];
      let ok = true;
      item.object.updateWorldMatrix(true, true);
      item.object.traverse(node => {
        if (!ok || !(node as T.Mesh).isMesh) return;
        // A mirrored object would turn its faces inside out once baked: it stays apart.
        if (!mergeable(node) || node.matrixWorld.determinant() < 0) ok = false;
        else meshes.push(node);
      });
      if (!ok || !meshes.length) continue;
      for (const mesh of meshes) {
        const material = mesh.material as T.Material;
        const geometry = mesh.geometry.clone();
        geometry.applyMatrix4(mesh.matrixWorld);
        if (!geometry.index) geometry.setIndex([...Array(geometry.getAttribute('position').count).keys()]);
        const key = `${material.uuid}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}|${mesh.renderOrder}|${signature(geometry)}`;
        let entry = groups.get(key);
        if (!entry) groups.set(key, entry = { material, cast: mesh.castShadow, receive: mesh.receiveShadow, parts: [] });
        entry.parts.push({ item, geometry });
      }
    }
    const ranges = new Map<BatchItem, Range[]>();
    for (const { material, cast, receive, parts } of groups.values()) {
      const merged = new T.BufferGeometry();
      const first = parts[0]!.geometry;
      let vertices = 0;
      let indices = 0;
      for (const { geometry } of parts) {
        vertices += geometry.getAttribute('position').count;
        indices += geometry.index!.count;
      }
      for (const [name, sample] of Object.entries(first.attributes)) {
        const Typed = sample.array.constructor as new (length: number) => T.TypedArray;
        const array = new Typed(vertices * sample.itemSize);
        let offset = 0;
        for (const { geometry } of parts) {
          const source = geometry.getAttribute(name).array;
          array.set(source, offset);
          offset += source.length;
        }
        merged.setAttribute(name, new T.BufferAttribute(array, sample.itemSize, sample.normalized));
      }
      const full = new Uint32Array(indices);
      let base = 0;
      let at = 0;
      const batch = this.batches.length;
      for (const { item, geometry } of parts) {
        const source = geometry.index!.array;
        for (let k = 0; k < source.length; k++) full[at + k] = source[k]! + base;
        const list = ranges.get(item) ?? [];
        // Ranges of one item in one batch follow each other: one range.
        const last = list.at(-1);
        if (last && last.batch === batch && last.start + last.count === at) list[list.length - 1] = { batch, start: last.start, count: last.count + source.length };
        else list.push({ batch, start: at, count: source.length });
        ranges.set(item, list);
        at += source.length;
        base += geometry.getAttribute('position').count;
        geometry.dispose();
      }
      const index = full.slice();
      merged.setIndex(new T.BufferAttribute(index, 1));
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const mesh = new T.Mesh(merged, material);
      mesh.name = `edit-batch:${material.name}`;
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.matrixAutoUpdate = false;
      // Never picked (the editor picks entities, not meshes), drawn only where shown.
      mesh.raycast = () => undefined;
      merged.setDrawRange(0, 0);
      this.group.add(mesh);
      this.batches.push({ mesh, full, index });
    }
    for (const [item, list] of ranges) this.ranges.set(item, list);
  }

  /** Whether the batch draws this item (when shown). */
  has(item: BatchItem) {
    return this.ranges.has(item) && this.candidates.get(item) === item.object;
  }

  /** Whether it was built with this candidate (merged or kept apart). */
  knows(item: BatchItem) {
    return this.candidates.get(item) === item.object;
  }

  /** How many candidates it was built from. */
  get known() {
    return this.candidates.size;
  }

  /** How many entities the batches hold. */
  get size() {
    return this.ranges.size;
  }

  /** Starts a frame: the items shown are then named with `show`, the others are left out. */
  begin() {
    this.frame++;
  }

  /** The batch draws `item` this frame (its own object is to be hidden). */
  show(item: BatchItem) {
    if (this.ranges.has(item)) this.shownAt.set(item, this.frame);
  }

  /**
   * Writes the index ranges of the items shown this frame; returns true when they changed (a
   * new frame and new shadows are due). Nothing is written while the same items are shown.
   */
  end() {
    let key = '';
    let shown = 0;
    for (const item of this.ranges.keys()) {
      const on = this.shownAt.get(item) === this.frame;
      if (on) shown++;
      key += on ? '1' : '0';
    }
    this.shown = shown;
    if (key === this.lastKey) return false;
    this.lastKey = key;
    const fill = this.batches.map(() => 0);
    for (const [item, list] of this.ranges) {
      if (this.shownAt.get(item) !== this.frame) continue;
      for (const { batch, start, count } of list) {
        const { full, index } = this.batches[batch]!;
        index.set(full.subarray(start, start + count), fill[batch]);
        fill[batch]! += count;
      }
    }
    this.batches.forEach(({ mesh }, batch) => {
      const geometry = mesh.geometry;
      geometry.setDrawRange(0, fill[batch]!);
      geometry.index!.needsUpdate = true;
      mesh.visible = fill[batch]! > 0;
    });
    return true;
  }

  /** Draw calls the batches cost now (diagnostics). */
  get calls() {
    return this.batches.filter(({ mesh }) => mesh.visible).length;
  }

  dispose() {
    this.group.removeFromParent();
    for (const { mesh } of this.batches) mesh.geometry.dispose();
    this.batches.length = 0;
    this.ranges.clear();
    this.shownAt.clear();
  }
}
