import type { Entity } from './room';

/**
 * Collision boxes baked from a mesh (ADR 0079): the engine collides axis-aligned boxes only, so a
 * « geometric » collision LOD is computed once in the editor and stored as `colliders` (fractions of
 * the entity box, at most 12). Pure: a triangle soup in, boxes out; the runtime never sees a mesh.
 *
 * - `simplified`: the solid volume on a coarse grid (4 cells a side), merged into boxes;
 * - `precise`: the same on a finer grid (8 a side), merged then reduced to 12 boxes;
 * - `hull`: horizontal layers, each the footprint of the mesh in it (a silhouette that follows the
 *   shape upwards, what a convex hull gives the robot, which only drives on the ground).
 */
export type BakedLod = 'hull' | 'simplified' | 'precise';
type Collider = NonNullable<Entity['colliders']>[number];
type Vec3 = [number, number, number];

export const MAX_BAKED_BOXES = 12;
const CELLS: Record<Exclude<BakedLod, 'hull'>, number> = { simplified: 4, precise: 8 };
const LAYERS = 6;

interface Box { min: Vec3; max: Vec3 }

const volume = (box: Box) => (box.max[0] - box.min[0]) * (box.max[1] - box.min[1]) * (box.max[2] - box.min[2]);
const union = (a: Box, b: Box): Box => ({ min: a.min.map((v, k) => Math.min(v, b.min[k]!)) as Vec3, max: a.max.map((v, k) => Math.max(v, b.max[k]!)) as Vec3 });

/**
 * Points spread over the triangles, in fractions of the box (0..1 on each axis), no farther apart
 * than `spacing` along each edge: enough to touch every cell a face crosses.
 */
function samples(positions: ArrayLike<number>, size: readonly number[], spacing: number) {
  const points: Vec3[] = [];
  const unit = (i: number): Vec3 => [0, 1, 2].map(k => Math.min(1, Math.max(0, positions[i + k]! / size[k]! + 0.5))) as Vec3;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const a = unit(i);
    const b = unit(i + 3);
    const c = unit(i + 6);
    const edge = Math.max(...[0, 1, 2].map(k => Math.max(Math.abs(a[k]! - b[k]!), Math.abs(b[k]! - c[k]!), Math.abs(a[k]! - c[k]!))));
    const steps = Math.min(64, Math.max(1, Math.ceil(edge / spacing)));
    for (let u = 0; u <= steps; u++) {
      for (let v = 0; u + v <= steps; v++) {
        const w = steps - u - v;
        points.push([0, 1, 2].map(k => (a[k]! * u + b[k]! * v + c[k]! * w) / steps) as Vec3);
      }
    }
  }
  return points;
}

/** Cells crossed by the surface, then the inside: what the outside cannot reach is filled. */
function voxels(points: readonly Vec3[], n: number) {
  const index = (x: number, y: number, z: number) => (y * n + z) * n + x;
  const full = new Uint8Array(n * n * n);
  const cell = (value: number) => Math.min(n - 1, Math.floor(value * n));
  for (const [x, y, z] of points) full[index(cell(x), cell(y), cell(z))] = 1;
  // Flood the empty cells from the faces of the grid: those left unreached are inside the mesh.
  const outside = new Uint8Array(n * n * n);
  const queue: number[] = [];
  for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    if (x && y && z && x < n - 1 && y < n - 1 && z < n - 1) continue;
    const at = index(x, y, z);
    if (!full[at] && !outside[at]) { outside[at] = 1; queue.push(at); }
  }
  while (queue.length) {
    const at = queue.pop()!;
    const x = at % n;
    const z = Math.floor(at / n) % n;
    const y = Math.floor(at / (n * n));
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      if (nx < 0 || ny < 0 || nz < 0 || nx >= n || ny >= n || nz >= n) continue;
      const next = index(nx, ny, nz);
      if (full[next] || outside[next]) continue;
      outside[next] = 1;
      queue.push(next);
    }
  }
  for (let at = 0; at < full.length; at++) if (!outside[at]) full[at] = 1;
  return { full, index };
}

/** Greedy merge of the filled cells into boxes: along X, then Z, then Y. */
function merge(full: Uint8Array, n: number, index: (x: number, y: number, z: number) => number): Box[] {
  const used = new Uint8Array(full.length);
  const free = (x: number, y: number, z: number) => full[index(x, y, z)] === 1 && !used[index(x, y, z)];
  const boxes: Box[] = [];
  for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    if (!free(x, y, z)) continue;
    let x1 = x;
    while (x1 + 1 < n && free(x1 + 1, y, z)) x1++;
    let z1 = z;
    while (z1 + 1 < n && [...Array(x1 - x + 1).keys()].every(i => free(x + i, y, z1 + 1))) z1++;
    let y1 = y;
    const row = (yy: number) => { for (let zz = z; zz <= z1; zz++) for (let xx = x; xx <= x1; xx++) if (!free(xx, yy, zz)) return false; return true; };
    while (y1 + 1 < n && row(y1 + 1)) y1++;
    for (let yy = y; yy <= y1; yy++) for (let zz = z; zz <= z1; zz++) for (let xx = x; xx <= x1; xx++) used[index(xx, yy, zz)] = 1;
    boxes.push({ min: [x / n, y / n, z / n], max: [(x1 + 1) / n, (y1 + 1) / n, (z1 + 1) / n] });
  }
  return boxes;
}

/** At most `limit` boxes: the pair whose union adds the least empty volume is merged first. */
export function reduceBoxes(boxes: readonly Box[], limit = MAX_BAKED_BOXES): Box[] {
  const list = [...boxes];
  while (list.length > limit) {
    let best = [0, 1];
    let cost = Infinity;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const added = volume(union(list[i]!, list[j]!)) - volume(list[i]!) - volume(list[j]!);
      if (added < cost) { cost = added; best = [i, j]; }
    }
    const [i, j] = best as [number, number];
    list[i] = union(list[i]!, list[j]!);
    list.splice(j, 1);
  }
  return list;
}

/** Horizontal layers, each the footprint of the points inside it; equal neighbours are joined. */
function layers(points: readonly Vec3[]): Box[] {
  const boxes: Box[] = [];
  for (let layer = 0; layer < LAYERS; layer++) {
    const low = layer / LAYERS;
    const high = (layer + 1) / LAYERS;
    const inside = points.filter(([, y]) => y >= low - 1e-9 && y <= high + 1e-9);
    if (!inside.length) continue;
    const min: Vec3 = [Math.min(...inside.map(p => p[0])), low, Math.min(...inside.map(p => p[2]))];
    const max: Vec3 = [Math.max(...inside.map(p => p[0])), high, Math.max(...inside.map(p => p[2]))];
    const previous = boxes[boxes.length - 1];
    if (previous && previous.max[1] === low && [0, 2].every(k => Math.abs(previous.min[k]! - min[k]!) < 0.02 && Math.abs(previous.max[k]! - max[k]!) < 0.02)) {
      previous.max[1] = high;
      continue;
    }
    boxes.push({ min, max });
  }
  return boxes;
}

const round = (value: number) => Math.round(value * 1e4) / 1e4;

/**
 * Collision boxes of a mesh for one LOD. `positions`: a triangle soup (x, y, z per vertex, three
 * vertices per triangle) centred on the entity, in world axes; `size`: the entity box.
 */
export function bakeColliders(positions: ArrayLike<number>, size: readonly [number, number, number], lod: BakedLod): Collider[] {
  const n = lod === 'hull' ? LAYERS * 2 : CELLS[lod];
  const points = samples(positions, size, 0.5 / n);
  if (!points.length) return [{ min: [0, 0, 0], max: [1, 1, 1] }];
  let boxes: Box[];
  if (lod === 'hull') boxes = layers(points);
  else {
    const { full, index } = voxels(points, n);
    boxes = merge(full, n, index);
  }
  return reduceBoxes(boxes).flatMap(box => {
    const min = box.min.map(round) as Vec3;
    const max = box.max.map(round) as Vec3;
    // A flat layer (a plate) keeps a thickness: validation wants min < max on every axis.
    for (let k = 0; k < 3; k++) if (max[k]! - min[k]! < 1e-3) { min[k] = Math.max(0, min[k]! - 0.005); max[k] = Math.min(1, max[k]! + 0.005); }
    return [0, 1, 2].every(k => min[k]! < max[k]!) ? [{ min, max }] : [];
  });
}

/** Volume of the box filled by colliders, as a share (0..1; overlaps counted twice). */
export const colliderCover = (colliders: readonly Collider[]) => colliders.reduce((sum, box) => sum + volume(box), 0);
