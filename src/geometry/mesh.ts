/**
 * Editable polygon mesh of the Meshs atelier (docs/53 § 6, ADR 0107). Pure data, no three.js, no
 * DOM: the same structure is stored (JSON), edited, compiled for the view and for the game, and
 * tested in Node.
 *
 * Representation: an indexed polygon list. Faces are simple polygons (triangles, quads, n-gons)
 * whose vertices are listed counter-clockwise seen from outside. Adjacency (edge → faces) is
 * computed on demand: a low-poly asset has at most a few thousand faces, where a half-edge
 * structure would cost more to keep consistent than to rebuild.
 *
 * Identifiers: every face has an `id`, stable across operations that keep it (a moved, painted or
 * extruded face keeps its id; faces an operation creates get new ids from `nextFace`). Protections
 * and functional references name faces by id. Vertex indices are not stable: a clean-up compacts
 * them.
 *
 * Operations never mutate their input: they return a new mesh. History snapshots and shared
 * geometries (instances) can therefore keep references without copying (copy-on-write).
 */
export type Vec3 = [number, number, number];

export interface MeshFace {
  /** Stable id within its mesh. */
  readonly id: number;
  /** Vertex indices, counter-clockwise seen from outside (at least three). */
  readonly verts: readonly number[];
  /** Index in the asset's material list. */
  readonly material: number;
  /** Face colour (sRGB 0xRRGGBB); without it the material's colour. */
  readonly color?: number;
  /** One colour per corner (same length as `verts`), over the face colour. */
  readonly corners?: readonly number[];
  /** UV per corner, flat [u0, v0, u1, v1, …] (same corner order as `verts`). */
  readonly uvs?: readonly number[];
  /** Smooth shading: normals averaged with the neighbours under the smoothing angle. */
  readonly smooth?: boolean;
}

export interface EditableMesh {
  /** Vertex positions, flat [x0, y0, z0, x1, …], metres, in the part's own space. */
  readonly positions: readonly number[];
  readonly faces: readonly MeshFace[];
  /** Next free face id (never reused, so an id never names two different faces). */
  readonly nextFace: number;
}

export const EPSILON = 1e-9;

export const vertexCount = (mesh: EditableMesh) => mesh.positions.length / 3;

/**
 * The mesh without the faces `hidden` names (« Cacher » of the Meshs view: view only), the same
 * mesh when none is hidden. Vertex indices are unchanged.
 */
export function shownMesh(mesh: EditableMesh, hidden: ReadonlySet<number> | undefined): EditableMesh {
  return hidden?.size ? { ...mesh, faces: mesh.faces.filter(face => !hidden.has(face.id)) } : mesh;
}

export function vertex(mesh: Pick<EditableMesh, 'positions'>, index: number): Vec3 {
  const p = mesh.positions;
  return [p[index * 3]!, p[index * 3 + 1]!, p[index * 3 + 2]!];
}

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export function normalize(a: Vec3): Vec3 {
  const l = length(a);
  return l < EPSILON ? [0, 0, 0] : [a[0] / l, a[1] / l, a[2] / l];
}

/** A mesh from positions and polygons; ids are given in order. */
export function makeMesh(positions: readonly number[], polygons: readonly (readonly number[])[], material = 0, color?: number): EditableMesh {
  const faces = polygons.map((verts, id) => ({ id, verts: [...verts], material, ...(color === undefined ? {} : { color }) }));
  return { positions: [...positions], faces, nextFace: faces.length };
}

export const emptyMesh = (): EditableMesh => ({ positions: [], faces: [], nextFace: 0 });

/**
 * Newell normal of a face, not normalised: its length is twice the polygon's area. Robust for
 * non-planar quads and concave polygons.
 */
export function newell(mesh: Pick<EditableMesh, 'positions'>, verts: readonly number[]): Vec3 {
  let x = 0;
  let y = 0;
  let z = 0;
  const p = mesh.positions;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i]! * 3;
    const b = verts[(i + 1) % verts.length]! * 3;
    x += (p[a + 1]! - p[b + 1]!) * (p[a + 2]! + p[b + 2]!);
    y += (p[a + 2]! - p[b + 2]!) * (p[a]! + p[b]!);
    z += (p[a]! - p[b]!) * (p[a + 1]! + p[b + 1]!);
  }
  return [x, y, z];
}

export const faceNormal = (mesh: Pick<EditableMesh, 'positions'>, face: Pick<MeshFace, 'verts'>) => normalize(newell(mesh, face.verts));
export const faceArea = (mesh: Pick<EditableMesh, 'positions'>, face: Pick<MeshFace, 'verts'>) => length(newell(mesh, face.verts)) / 2;

export function faceCenter(mesh: Pick<EditableMesh, 'positions'>, face: Pick<MeshFace, 'verts'>): Vec3 {
  const sum: Vec3 = [0, 0, 0];
  for (const index of face.verts) {
    sum[0] += mesh.positions[index * 3]!;
    sum[1] += mesh.positions[index * 3 + 1]!;
    sum[2] += mesh.positions[index * 3 + 2]!;
  }
  return scale(sum, 1 / face.verts.length);
}

/** Undirected edge key of two vertex indices (below 2^26 vertices). */
export const edgeKey = (a: number, b: number) => (a < b ? a * 67108864 + b : b * 67108864 + a);
export const edgeEnds = (key: number): [number, number] => [Math.floor(key / 67108864), key % 67108864];

/** Every undirected edge with the faces (indices in `faces`) that use it, in face order. */
export function edgeFaces(mesh: Pick<EditableMesh, 'faces'>) {
  const edges = new Map<number, number[]>();
  mesh.faces.forEach((face, index) => {
    const n = face.verts.length;
    for (let i = 0; i < n; i++) {
      const key = edgeKey(face.verts[i]!, face.verts[(i + 1) % n]!);
      const list = edges.get(key);
      if (list) list.push(index); else edges.set(key, [index]);
    }
  });
  return edges;
}

/** Faces around each vertex (indices in `faces`). */
export function vertexFaces(mesh: EditableMesh) {
  const around: number[][] = Array.from({ length: vertexCount(mesh) }, () => []);
  mesh.faces.forEach((face, index) => { for (const v of face.verts) around[v]!.push(index); });
  return around;
}

export function bounds(mesh: Pick<EditableMesh, 'positions'>): { min: Vec3; max: Vec3 } | undefined {
  const p = mesh.positions;
  if (!p.length) return undefined;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, p[i + k]!);
      max[k] = Math.max(max[k]!, p[i + k]!);
    }
  }
  return { min, max };
}

/** Index of each face id (faces of a mesh are looked up by id after every operation). */
export function faceIndex(mesh: Pick<EditableMesh, 'faces'>) {
  return new Map(mesh.faces.map((face, index) => [face.id, index]));
}

/** Vertices used by faces, sorted. */
export function verticesOf(mesh: Pick<EditableMesh, 'faces'>, faceIds: Iterable<number>) {
  const wanted = new Set(faceIds);
  const verts = new Set<number>();
  for (const face of mesh.faces) if (wanted.has(face.id)) for (const v of face.verts) verts.add(v);
  return [...verts].sort((a, b) => a - b);
}

/**
 * Drops vertices no face uses and renumbers the others in order. Returns the old → new map
 * (-1 for a dropped vertex) so selections can follow.
 */
export function compact(mesh: EditableMesh): { mesh: EditableMesh; remap: Int32Array } {
  const count = vertexCount(mesh);
  const used = new Uint8Array(count);
  for (const face of mesh.faces) for (const v of face.verts) used[v] = 1;
  const remap = new Int32Array(count).fill(-1);
  const positions: number[] = [];
  for (let v = 0; v < count; v++) {
    if (!used[v]) continue;
    remap[v] = positions.length / 3;
    positions.push(mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!);
  }
  if (positions.length === mesh.positions.length) return { mesh, remap };
  const faces = mesh.faces.map(face => ({ ...face, verts: face.verts.map(v => remap[v]!) }));
  return { mesh: { positions, faces, nextFace: mesh.nextFace }, remap };
}

/** Rounds coordinates to a micrometre: stored files and compiled data stay byte-stable. */
export function quantize(value: number) {
  const rounded = Math.round(value * 1e6) / 1e6;
  return Object.is(rounded, -0) ? 0 : rounded;
}
