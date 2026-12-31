import {
  add, compact, cross, dot, edgeEnds, edgeFaces, edgeKey, EPSILON, faceArea, faceCenter, faceIndex, faceNormal, normalize, scale, sub, vertex, vertexCount,
  type EditableMesh, type MeshFace, type Vec3,
} from './mesh';

/**
 * Modelling operations of the Meshs atelier (docs/53 § 7.2–7.4). Pure functions: each returns a
 * new mesh and leaves its input untouched. An operation that cannot run cleanly throws an Error
 * with a message for the author (never a silent partial result).
 */
export class GeometryError extends Error {}

type Faces = Iterable<number>;
const ids = (faces: Faces) => new Set(faces);

function withFaces(mesh: EditableMesh, faces: readonly MeshFace[], positions: readonly number[] = mesh.positions, nextFace = mesh.nextFace): EditableMesh {
  return { positions, faces, nextFace };
}

/** Moves vertices by `fn` (positions only; topology and ids unchanged). */
export function transformVertices(mesh: EditableMesh, verts: Iterable<number>, fn: (p: Vec3) => Vec3): EditableMesh {
  const positions = [...mesh.positions];
  for (const v of new Set(verts)) {
    const [x, y, z] = fn(vertex(mesh, v));
    positions[v * 3] = x; positions[v * 3 + 1] = y; positions[v * 3 + 2] = z;
  }
  return withFaces(mesh, mesh.faces, positions);
}

export const translateVertices = (mesh: EditableMesh, verts: Iterable<number>, delta: Vec3) => transformVertices(mesh, verts, p => add(p, delta));

export function scaleVertices(mesh: EditableMesh, verts: Iterable<number>, factor: Vec3, pivot: Vec3) {
  return transformVertices(mesh, verts, p => [pivot[0] + (p[0] - pivot[0]) * factor[0], pivot[1] + (p[1] - pivot[1]) * factor[1], pivot[2] + (p[2] - pivot[2]) * factor[2]]);
}

/** Rotation about an axis through `pivot` (Rodrigues), `angle` in radians. */
export function rotateVertices(mesh: EditableMesh, verts: Iterable<number>, axis: Vec3, angle: number, pivot: Vec3) {
  const k = normalize(axis);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return transformVertices(mesh, verts, p => {
    const v = sub(p, pivot);
    const r = add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c)));
    return add(r, pivot);
  });
}

/** Flattens vertices onto their mean along one axis (0 x, 1 y, 2 z). */
export function flattenVertices(mesh: EditableMesh, verts: Iterable<number>, axis: 0 | 1 | 2) {
  const list = [...new Set(verts)];
  if (!list.length) return mesh;
  const mean = list.reduce((sum, v) => sum + mesh.positions[v * 3 + axis]!, 0) / list.length;
  return transformVertices(mesh, list, p => { const q: Vec3 = [...p]; q[axis] = mean; return q; });
}

/** Axis of a symmetry plane: 0 for X = 0 (the default), 1 for Y = 0, 2 for Z = 0. */
export type MirrorAxis = 0 | 1 | 2;

/** `p` mirrored across the plane `axis` = 0. */
export function reflect(p: readonly number[], axis: MirrorAxis = 0): Vec3 {
  return [axis === 0 ? 0 - p[0]! : p[0]!, axis === 1 ? 0 - p[1]! : p[1]!, axis === 2 ? 0 - p[2]! : p[2]!];
}

const apart = (p: readonly number[], q: readonly number[]) => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);

/**
 * « Symétrie X » of modelling (docs/53 § 7.2 bis), across the plane `axis` = 0 (X by default; Y
 * or Z since 2026-12-06): after a change of positions only (`before` and `after` share their
 * faces), each point that moved and had a mirror image across the mesh's own plane in `before` — a
 * point that did not move itself — takes the mirror of the new place. A point on the plane stays
 * on it when some point followed: a one-sided change keeps a symmetric mesh symmetric, while a
 * change of both sides (each point and its image moved, as when everything turns) is left as
 * made. Points closer than `tolerance` are the same point. `followed` counts the points moved by
 * their image.
 */
export function mirrorFollow(before: EditableMesh, after: EditableMesh, tolerance = 1e-4, axis: MirrorAxis = 0): { mesh: EditableMesh; followed: number } {
  if (before.positions.length !== after.positions.length) return { mesh: after, followed: 0 };
  const used = new Set(before.faces.flatMap(face => face.verts));
  const moved = [...used].filter(v => [0, 1, 2].some(k => before.positions[v * 3 + k] !== after.positions[v * 3 + k]));
  if (!moved.length) return { mesh: after, followed: 0 };
  const movedSet = new Set(moved);
  const cell = (p: readonly number[]) => p.map(value => Math.round(value / tolerance));
  const index = new Map<string, number[]>();
  for (const v of used) {
    if (movedSet.has(v)) continue;
    const key = cell(vertex(before, v)).join(',');
    index.set(key, [...(index.get(key) ?? []), v]);
  }
  const positions = [...after.positions];
  const followers = new Set<number>();
  const onPlane: number[] = [];
  for (const v of moved) {
    const p = vertex(before, v);
    if (Math.abs(p[axis]) <= tolerance) {
      onPlane.push(v);
      continue;
    }
    const image = reflect(p, axis);
    const base = cell(image);
    const next = reflect(vertex(after, v), axis);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const m of index.get(`${base[0]! + dx},${base[1]! + dy},${base[2]! + dz}`) ?? []) {
        if (apart(vertex(before, m), image) > tolerance) continue;
        for (let k = 0; k < 3; k++) positions[m * 3 + k] = next[k]!;
        followers.add(m);
      }
    }
  }
  if (!followers.size) return { mesh: after, followed: 0 };
  for (const v of onPlane) positions[v * 3 + axis] = 0;
  return { mesh: withFaces(after, after.faces, positions), followed: followers.size };
}

/**
 * The images across the mesh's own plane `axis` = 0 (« Symétrie », docs/53 § 7.3 bis bis) of chosen
 * faces, points and edges: a point whose mirror place holds a point (to `tolerance`), a face whose
 * mirror centre is a face's centre with as many corners, an edge whose two ends have images joined
 * by an edge. An element on the plane is its own image. Ids in the mesh's order, without repeats.
 */
export function mirrorImages(mesh: EditableMesh, chosen: { faces?: Iterable<number>; vertices?: Iterable<number>; edges?: Iterable<number> }, tolerance = 1e-4, axis: MirrorAxis = 0) {
  const cell = (p: readonly number[]) => p.map(value => Math.round(value / tolerance));
  const near = <T>(map: Map<string, T[]>, p: Vec3, same: (item: T) => boolean) => {
    const [x, y, z] = cell(reflect(p, axis)) as [number, number, number];
    const found: T[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const item of map.get(`${x + dx},${y + dy},${z + dz}`) ?? []) if (same(item)) found.push(item);
    }
    return found;
  };
  const used = [...new Set(mesh.faces.flatMap(face => face.verts))];
  const points = new Map<string, number[]>();
  for (const v of used) {
    const key = cell(vertex(mesh, v)).join(',');
    points.set(key, [...(points.get(key) ?? []), v]);
  }
  const imagesOf = (v: number) => {
    const p = vertex(mesh, v);
    const image = reflect(p, axis);
    return near(points, p, m => apart(vertex(mesh, m), image) <= tolerance);
  };
  const vertices = new Set<number>();
  for (const v of chosen.vertices ?? []) for (const m of imagesOf(v)) vertices.add(m);
  const faces = new Set<number>();
  const wanted = new Set(chosen.faces ?? []);
  if (wanted.size) {
    const centres = new Map<string, MeshFace[]>();
    for (const face of mesh.faces) {
      const key = cell(faceCenter(mesh, face)).join(',');
      centres.set(key, [...(centres.get(key) ?? []), face]);
    }
    for (const face of mesh.faces) {
      if (!wanted.has(face.id)) continue;
      const centre = faceCenter(mesh, face);
      const image = reflect(centre, axis);
      for (const other of near(centres, centre, item => item.verts.length === face.verts.length)) {
        if (apart(faceCenter(mesh, other), image) <= tolerance) faces.add(other.id);
      }
    }
  }
  const edges = new Set<number>();
  const wantedEdges = [...(chosen.edges ?? [])];
  if (wantedEdges.length) {
    const existing = new Set<number>();
    for (const face of mesh.faces) face.verts.forEach((v, i) => existing.add(edgeKey(v, face.verts[(i + 1) % face.verts.length]!)));
    for (const key of wantedEdges) {
      const [a, b] = edgeEnds(key);
      for (const ma of imagesOf(a)) for (const mb of imagesOf(b)) {
        if (ma !== mb && existing.has(edgeKey(ma, mb))) edges.add(edgeKey(ma, mb));
      }
    }
  }
  const order = (set: Set<number>) => [...set].sort((p, q) => p - q);
  return { faces: order(faces), vertices: order(vertices), edges: order(edges) };
}

/**
 * « Symétriser » (docs/53 § 7.3 bis bis): makes a mesh symmetric across its own plane `axis` = 0
 * again, the side `side` (1: positive, −1: negative) leading. A point within `plane` of the plane
 * goes onto it; every point of the other side takes the mirror place of the nearest point of the
 * leading side, if that place is within `reach`; the others are left and counted. Positions only.
 */
export function symmetrize(mesh: EditableMesh, side: 1 | -1 = 1, reach = 0.01, plane = 0.001, axis: MirrorAxis = 0): { mesh: EditableMesh; moved: number; onPlane: number; unmatched: number } {
  const used = [...new Set(mesh.faces.flatMap(face => face.verts))];
  const leading = used.filter(v => mesh.positions[v * 3 + axis]! * side > plane);
  // The leading points' mirror places, by cells of `reach`.
  const cells = new Map<string, number[]>();
  const cellOf = (p: readonly number[]) => p.map(value => Math.floor(value / reach));
  for (const v of leading) {
    const key = cellOf(reflect(vertex(mesh, v), axis)).join(',');
    cells.set(key, [...(cells.get(key) ?? []), v]);
  }
  const positions = [...mesh.positions];
  let moved = 0;
  let onPlane = 0;
  let unmatched = 0;
  for (const v of used) {
    const p = vertex(mesh, v);
    if (Math.abs(p[axis]) <= plane) {
      if (p[axis] !== 0) { positions[v * 3 + axis] = 0; onPlane++; }
      continue;
    }
    if (p[axis] * side > 0) continue;
    const [cx, cy, cz] = cellOf(p) as [number, number, number];
    let best: number | undefined;
    let distance = reach;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const m of cells.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
        const d = apart(reflect(vertex(mesh, m), axis), p);
        if (d <= distance) { distance = d; best = m; }
      }
    }
    if (best === undefined) { unmatched++; continue; }
    const image = reflect(vertex(mesh, best), axis);
    if (image[0] === p[0] && image[1] === p[1] && image[2] === p[2]) continue;
    for (let k = 0; k < 3; k++) positions[v * 3 + k] = image[k]!;
    moved++;
  }
  return { mesh: moved || onPlane ? withFaces(mesh, mesh.faces, positions) : mesh, moved, onPlane, unmatched };
}

/** Average normal of the selected faces around each of their vertices (area-weighted). */
function selectionNormals(mesh: EditableMesh, chosen: ReadonlySet<number>) {
  const normals = new Map<number, Vec3>();
  for (const face of mesh.faces) {
    if (!chosen.has(face.id)) continue;
    const n = scale(faceNormal(mesh, face), Math.max(faceArea(mesh, face), EPSILON));
    for (const v of face.verts) normals.set(v, add(normals.get(v) ?? [0, 0, 0], n));
  }
  for (const [v, n] of normals) normals.set(v, normalize(n));
  return normals;
}

/** Moves faces along their normals (each vertex along the mean normal of the selected faces around it). */
export function moveAlongNormals(mesh: EditableMesh, faceIds: Faces, distance: number) {
  const normals = selectionNormals(mesh, ids(faceIds));
  const positions = [...mesh.positions];
  for (const [v, normal] of normals) for (let k = 0; k < 3; k++) positions[v * 3 + k] = positions[v * 3 + k]! + normal[k]! * distance;
  return withFaces(mesh, mesh.faces, positions);
}

/**
 * Region extrusion: the selected faces leave the mesh along their normals, joined to it by side
 * quads along the region's border. Connected selected faces stay connected. The extruded faces keep
 * their ids (and colours, UVs); side faces are new and take the colour of the face they border.
 */
export function extrudeFaces(mesh: EditableMesh, faceIds: Faces, distance: number): EditableMesh {
  const chosen = ids(faceIds);
  if (!mesh.faces.some(face => chosen.has(face.id))) throw new GeometryError('Choisissez au moins une face à extruder.');
  const count = new Map<number, number>();
  for (const face of mesh.faces) {
    if (!chosen.has(face.id)) continue;
    const n = face.verts.length;
    for (let i = 0; i < n; i++) {
      const key = edgeKey(face.verts[i]!, face.verts[(i + 1) % n]!);
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  }
  // Around a vertex, the chosen faces joined by an edge move together. Faces that only touch at
  // the vertex (two regions meeting at a corner, or one region pinched there) each get their own
  // copy of it: one shared copy would join four side walls on one edge (non-manifold).
  const slot = cornerFans(mesh, chosen);
  const sums = new Map<number, Vec3>();
  for (const face of mesh.faces) {
    if (!chosen.has(face.id)) continue;
    const n = scale(faceNormal(mesh, face), Math.max(faceArea(mesh, face), EPSILON));
    for (const v of face.verts) sums.set(slot(face, v), add(sums.get(slot(face, v)) ?? [0, 0, 0], n));
  }
  const positions = [...mesh.positions];
  const copy = new Map<number, number>();
  for (const [key, sum] of sums) {
    copy.set(key, positions.length / 3);
    const p = add(vertex(mesh, key % vertexCount(mesh)), scale(normalize(sum), distance));
    positions.push(p[0], p[1], p[2]);
  }
  let nextFace = mesh.nextFace;
  const faces: MeshFace[] = [];
  const sides: MeshFace[] = [];
  for (const face of mesh.faces) {
    if (!chosen.has(face.id)) { faces.push(face); continue; }
    const n = face.verts.length;
    const moved = (v: number) => copy.get(slot(face, v))!;
    for (let i = 0; i < n; i++) {
      const a = face.verts[i]!;
      const b = face.verts[(i + 1) % n]!;
      if (count.get(edgeKey(a, b)) !== 1) continue;
      // Border edge a → b: the side wall goes a, b, b', a' (opposite to the neighbour's b → a).
      sides.push({
        id: nextFace++, verts: [a, b, moved(b), moved(a)], material: face.material,
        ...(face.color === undefined ? {} : { color: face.color }),
        ...(face.corners ? { corners: [face.corners[i]!, face.corners[(i + 1) % n]!, face.corners[(i + 1) % n]!, face.corners[i]!] } : {}),
        ...(face.smooth ? { smooth: true } : {}),
      });
    }
    faces.push({ ...face, verts: face.verts.map(moved) });
  }
  return compact(withFaces(mesh, [...faces, ...sides], positions, nextFace)).mesh;
}

/**
 * The fan of each corner of the chosen faces: corners of one vertex in chosen faces that share an
 * edge through it are one fan. Returns a key per (face, vertex): fan index × vertex count + vertex
 * (so `key % vertexCount` is the vertex).
 */
function cornerFans(mesh: EditableMesh, chosen: ReadonlySet<number>): (face: MeshFace, v: number) => number {
  const vertices = vertexCount(mesh);
  const corner = (face: MeshFace, v: number) => `${face.id}:${v}`;
  const parent = new Map<string, string>();
  const find = (key: string): string => {
    let root = key;
    while (parent.get(root) !== root) root = parent.get(root)!;
    parent.set(key, root);
    return root;
  };
  const join = (a: string, b: string) => parent.set(find(a), find(b));
  const owner = new Map<number, MeshFace>();
  for (const face of mesh.faces) {
    if (!chosen.has(face.id)) continue;
    for (const v of face.verts) parent.set(corner(face, v), corner(face, v));
    const n = face.verts.length;
    for (let i = 0; i < n; i++) {
      const a = face.verts[i]!;
      const b = face.verts[(i + 1) % n]!;
      const key = edgeKey(a, b);
      const other = owner.get(key);
      if (!other) { owner.set(key, face); continue; }
      join(corner(face, a), corner(other, a));
      join(corner(face, b), corner(other, b));
    }
  }
  const index = new Map<string, number>();
  return (face, v) => {
    const root = find(corner(face, v));
    let fan = index.get(root);
    if (fan === undefined) index.set(root, fan = index.size);
    return fan * vertices + v;
  };
}

/**
 * Individual inset: each face shrinks towards its centre by `amount` metres (at most 95 % of the
 * way), its border becomes a ring of quads. The inner face keeps the id; ring faces are new.
 */
export function insetFaces(mesh: EditableMesh, faceIds: Faces, amount: number): EditableMesh {
  const chosen = ids(faceIds);
  if (!mesh.faces.some(face => chosen.has(face.id))) throw new GeometryError('Choisissez au moins une face pour l’incrustation.');
  if (!(amount > 0)) throw new GeometryError('La distance d’incrustation doit être positive.');
  const positions = [...mesh.positions];
  let nextFace = mesh.nextFace;
  const faces: MeshFace[] = [];
  for (const face of mesh.faces) {
    if (!chosen.has(face.id)) { faces.push(face); continue; }
    const centre = faceCenter(mesh, face);
    const inner = face.verts.map(v => {
      const p = vertex(mesh, v);
      const toward = sub(centre, p);
      const reach = Math.hypot(...toward);
      const t = reach < EPSILON ? 0 : Math.min(0.95, amount / reach);
      const q = add(p, scale(toward, t));
      positions.push(q[0], q[1], q[2]);
      return positions.length / 3 - 1;
    });
    const n = face.verts.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      faces.push({
        id: nextFace++, verts: [face.verts[i]!, face.verts[j]!, inner[j]!, inner[i]!], material: face.material,
        ...(face.color === undefined ? {} : { color: face.color }),
        ...(face.corners ? { corners: [face.corners[i]!, face.corners[j]!, face.corners[j]!, face.corners[i]!] } : {}),
        ...(face.smooth ? { smooth: true } : {}),
      });
    }
    faces.push({ ...face, verts: inner });
  }
  return withFaces(mesh, faces, positions, nextFace);
}

/** Removes faces, then the vertices nothing uses any more. */
export function deleteFaces(mesh: EditableMesh, faceIds: Faces): EditableMesh {
  const chosen = ids(faceIds);
  return compact(withFaces(mesh, mesh.faces.filter(face => !chosen.has(face.id)))).mesh;
}

/** Removes vertices and every face that uses one. */
export function deleteVertices(mesh: EditableMesh, verts: Iterable<number>): EditableMesh {
  const gone = new Set(verts);
  return compact(withFaces(mesh, mesh.faces.filter(face => !face.verts.some(v => gone.has(v))))).mesh;
}

function reversed<T>(list: readonly T[] | undefined) {
  return list ? [...list].reverse() : undefined;
}

/** Turns faces over (reverses their winding and their corner attributes). */
export function flipFaces(mesh: EditableMesh, faceIds: Faces): EditableMesh {
  const chosen = ids(faceIds);
  return withFaces(mesh, mesh.faces.map(face => {
    if (!chosen.has(face.id)) return face;
    const uvs = face.uvs ? face.verts.map((_, i) => [face.uvs![i * 2]!, face.uvs![i * 2 + 1]!]).reverse().flat() : undefined;
    return { ...face, verts: [...face.verts].reverse(), ...(face.corners ? { corners: reversed(face.corners)! } : {}), ...(uvs ? { uvs } : {}) };
  }));
}

/**
 * Collapses a face's repeated consecutive vertices (after a merge). Returns undefined when fewer
 * than three distinct corners remain.
 */
function collapse(face: MeshFace, map: (v: number) => number): MeshFace | undefined {
  const verts: number[] = [];
  const keep: number[] = [];
  face.verts.forEach((v, i) => {
    const m = map(v);
    if (verts.length && verts[verts.length - 1] === m) return;
    verts.push(m);
    keep.push(i);
  });
  while (verts.length > 1 && verts[0] === verts[verts.length - 1]) { verts.pop(); keep.pop(); }
  if (new Set(verts).size < 3 || new Set(verts).size !== verts.length) return undefined;
  const pick = <T>(list: readonly T[] | undefined) => (list ? keep.map(i => list[i]!) : undefined);
  const uvs = face.uvs ? keep.flatMap(i => [face.uvs![i * 2]!, face.uvs![i * 2 + 1]!]) : undefined;
  return { ...face, verts, ...(face.corners ? { corners: pick(face.corners)! } : {}), ...(uvs ? { uvs } : {}) };
}

/**
 * Merges vertices closer than `distance` (optionally only among `only`). Vertices are taken in
 * index order and each joins the first earlier vertex in reach: deterministic. Faces that lose a
 * side become smaller polygons; faces left with fewer than three corners are removed.
 */
/** `apart`: points of different marks stay apart, however close. */
export function mergeByDistance(mesh: EditableMesh, distance: number, only?: Iterable<number>, apart?: ArrayLike<number>): { mesh: EditableMesh; merged: number } {
  const limit = Math.max(distance, 0);
  const count = vertexCount(mesh);
  const allowed = only ? new Set(only) : undefined;
  const target = new Int32Array(count);
  const cell = Math.max(limit, 1e-6) * 2;
  const grid = new Map<string, number[]>();
  let merged = 0;
  for (let v = 0; v < count; v++) {
    target[v] = v;
    if (allowed && !allowed.has(v)) continue;
    const p = vertex(mesh, v);
    const c = p.map(value => Math.floor(value / cell));
    let found = -1;
    for (let dx = -1; dx <= 1 && found < 0; dx++) for (let dy = -1; dy <= 1 && found < 0; dy++) for (let dz = -1; dz <= 1 && found < 0; dz++) {
      for (const other of grid.get(`${c[0]! + dx},${c[1]! + dy},${c[2]! + dz}`) ?? []) {
        const q = vertex(mesh, other);
        if (apart && apart[v] !== apart[other]) continue;
        if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= limit) { found = other; break; }
      }
    }
    if (found >= 0) { target[v] = found; merged++; continue; }
    const key = c.join(',');
    const list = grid.get(key);
    if (list) list.push(v); else grid.set(key, [v]);
  }
  if (!merged) return { mesh, merged: 0 };
  const faces = mesh.faces.map(face => collapse(face, v => target[v]!)).filter((face): face is MeshFace => face !== undefined);
  return { mesh: compact(withFaces(mesh, faces)).mesh, merged };
}

/** Removes faces of (almost) zero area and the vertices nothing uses. */
export function removeDegenerate(mesh: EditableMesh, minArea = 1e-10): { mesh: EditableMesh; removed: number } {
  const faces = mesh.faces.filter(face => new Set(face.verts).size >= 3 && faceArea(mesh, face) > minArea);
  const removed = mesh.faces.length - faces.length;
  return { mesh: compact(withFaces(mesh, faces)).mesh, removed };
}

export function removeIsolated(mesh: EditableMesh): { mesh: EditableMesh; removed: number } {
  const result = compact(mesh);
  return { mesh: result.mesh, removed: vertexCount(mesh) - vertexCount(result.mesh) };
}

/**
 * Mirror copy across the plane `axis` = 0 of the part's space. With `weld`, vertices lying on the
 * plane are shared by both halves (a symmetrical object stays one closed mesh). Mirrored faces
 * are new (new ids), wound the other way so they still face outwards.
 */
export function mirror(mesh: EditableMesh, axis: 0 | 1 | 2, weld = true): EditableMesh {
  const count = vertexCount(mesh);
  const positions = [...mesh.positions];
  const twin = new Int32Array(count);
  for (let v = 0; v < count; v++) {
    const p = vertex(mesh, v);
    if (weld && Math.abs(p[axis]) < 1e-6) { twin[v] = v; continue; }
    twin[v] = positions.length / 3;
    p[axis] = -p[axis];
    positions.push(p[0], p[1], p[2]);
  }
  let nextFace = mesh.nextFace;
  const copies = mesh.faces.map(face => ({
    ...face, id: nextFace++, verts: face.verts.map(v => twin[v]!).reverse(),
    ...(face.corners ? { corners: reversed(face.corners)! } : {}),
    ...(face.uvs ? { uvs: face.verts.map((_, i) => [face.uvs![i * 2]!, face.uvs![i * 2 + 1]!]).reverse().flat() } : {}),
  }));
  // A face lying in the mirror plane would be doubled back to back: its copy is dropped.
  const kept = copies.filter((copy, index) => !copy.verts.every((v, i) => v === mesh.faces[index]!.verts[copy.verts.length - 1 - i]));
  return withFaces(mesh, [...mesh.faces, ...kept], positions, nextFace);
}

/** Splits the selected faces out: `[rest, part]`, each with its own vertices (ids kept). */
export function separate(mesh: EditableMesh, faceIds: Faces): [EditableMesh, EditableMesh] {
  const chosen = ids(faceIds);
  if (!mesh.faces.some(face => chosen.has(face.id))) throw new GeometryError('Choisissez les faces à séparer.');
  if (mesh.faces.every(face => chosen.has(face.id))) throw new GeometryError('Toutes les faces sont choisies : rien à séparer.');
  const rest = compact(withFaces(mesh, mesh.faces.filter(face => !chosen.has(face.id)))).mesh;
  const part = compact(withFaces(mesh, mesh.faces.filter(face => chosen.has(face.id)))).mesh;
  return [rest, part];
}

/** Copies faces with their own vertices, moved by `offset`; returns the mesh and the new face ids. */
export function duplicateFaces(mesh: EditableMesh, faceIds: Faces, offset: Vec3 = [0, 0, 0]): { mesh: EditableMesh; faces: number[] } {
  const chosen = ids(faceIds);
  const positions = [...mesh.positions];
  const copy = new Map<number, number>();
  let nextFace = mesh.nextFace;
  const added: MeshFace[] = [];
  for (const face of mesh.faces) {
    if (!chosen.has(face.id)) continue;
    const verts = face.verts.map(v => {
      let c = copy.get(v);
      if (c === undefined) {
        c = positions.length / 3;
        copy.set(v, c);
        const p = add(vertex(mesh, v), offset);
        positions.push(p[0], p[1], p[2]);
      }
      return c;
    });
    added.push({ ...face, id: nextFace++, verts });
  }
  return { mesh: withFaces(mesh, [...mesh.faces, ...added], positions, nextFace), faces: added.map(face => face.id) };
}

/** Joins meshes into one (geometric fusion, no rebuilding of intersections); faces get new ids. */
export function joinMeshes(meshes: readonly EditableMesh[]): EditableMesh {
  const positions: number[] = [];
  const faces: MeshFace[] = [];
  for (const mesh of meshes) {
    const base = positions.length / 3;
    positions.push(...mesh.positions);
    for (const face of mesh.faces) faces.push({ ...face, id: faces.length, verts: face.verts.map(v => v + base) });
  }
  return { positions, faces, nextFace: faces.length };
}

/** Applies a 4×4 column-major matrix to every vertex (winding reversed for a mirroring matrix). */
export function applyMatrix(mesh: EditableMesh, m: readonly number[]): EditableMesh {
  const moved = transformVertices(mesh, Array.from({ length: vertexCount(mesh) }, (_, v) => v), ([x, y, z]) => [
    m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!,
  ]);
  const det = m[0]! * (m[5]! * m[10]! - m[9]! * m[6]!) - m[4]! * (m[1]! * m[10]! - m[9]! * m[2]!) + m[8]! * (m[1]! * m[6]! - m[5]! * m[2]!);
  return det < 0 ? flipFaces(moved, moved.faces.map(face => face.id)) : moved;
}

/** Faces connected to the given ones through shared edges (the selection grows to whole islands). */
export function connectedFaces(mesh: EditableMesh, faceIds: Faces): number[] {
  const index = faceIndex(mesh);
  const edges = edgeFaces(mesh);
  const seen = new Set<number>();
  const queue = [...ids(faceIds)].map(id => index.get(id)).filter((i): i is number => i !== undefined);
  for (const i of queue) seen.add(i);
  while (queue.length) {
    const i = queue.pop()!;
    const face = mesh.faces[i]!;
    const n = face.verts.length;
    for (let k = 0; k < n; k++) {
      for (const other of edges.get(edgeKey(face.verts[k]!, face.verts[(k + 1) % n]!)) ?? []) {
        if (seen.has(other)) continue;
        seen.add(other);
        queue.push(other);
      }
    }
  }
  return [...seen].sort((a, b) => a - b).map(i => mesh.faces[i]!.id);
}

/**
 * Closes the openings: every loop of border edges becomes one new face (wound against its
 * neighbours). Returns the new face ids.
 */
export function fillHoles(mesh: EditableMesh, material = 0, color?: number): { mesh: EditableMesh; faces: number[] } {
  const edges = edgeFaces(mesh);
  // Border edge a → b as its only face walks it; the hole face walks b → a.
  const next = new Map<number, number>();
  for (const face of mesh.faces) {
    const n = face.verts.length;
    for (let i = 0; i < n; i++) {
      const a = face.verts[i]!;
      const b = face.verts[(i + 1) % n]!;
      if (edges.get(edgeKey(a, b))!.length === 1) next.set(b, a);
    }
  }
  let nextFace = mesh.nextFace;
  const added: MeshFace[] = [];
  const used = new Set<number>();
  for (const start of [...next.keys()].sort((a, b) => a - b)) {
    if (used.has(start)) continue;
    const loop: number[] = [];
    let v: number | undefined = start;
    while (v !== undefined && !used.has(v)) {
      used.add(v);
      loop.push(v);
      v = next.get(v);
    }
    if (v === start && loop.length >= 3) added.push({ id: nextFace++, verts: loop, material, ...(color === undefined ? {} : { color }) });
  }
  if (!added.length) throw new GeometryError('Aucune ouverture fermée à remplir.');
  return { mesh: withFaces(mesh, [...mesh.faces, ...added], mesh.positions, nextFace), faces: added.map(face => face.id) };
}

/** Paints faces (face colour; clears corner colours so the new colour shows). */
export function paintFaces(mesh: EditableMesh, faceIds: Faces, color: number): EditableMesh {
  const chosen = ids(faceIds);
  return withFaces(mesh, mesh.faces.map(face => {
    if (!chosen.has(face.id)) return face;
    const { corners: _corners, ...rest } = face;
    void _corners;
    return { ...rest, color };
  }));
}

/** Paints the corners of faces that touch the given vertices (vertex colours). */
export function paintVertices(mesh: EditableMesh, verts: Iterable<number>, color: number, fallback: (face: MeshFace) => number): EditableMesh {
  const chosen = new Set(verts);
  return withFaces(mesh, mesh.faces.map(face => {
    if (!face.verts.some(v => chosen.has(v))) return face;
    const base = face.corners ?? face.verts.map(() => face.color ?? fallback(face));
    return { ...face, corners: face.verts.map((v, i) => (chosen.has(v) ? color : base[i]!)) };
  }));
}

export function setMaterial(mesh: EditableMesh, faceIds: Faces, material: number): EditableMesh {
  const chosen = ids(faceIds);
  return withFaces(mesh, mesh.faces.map(face => (chosen.has(face.id) ? { ...face, material } : face)));
}

export function setSmooth(mesh: EditableMesh, faceIds: Faces, smooth: boolean): EditableMesh {
  const chosen = ids(faceIds);
  return withFaces(mesh, mesh.faces.map(face => {
    if (!chosen.has(face.id)) return face;
    const { smooth: _smooth, ...rest } = face;
    void _smooth;
    return smooth ? { ...rest, smooth: true } : rest;
  }));
}

/** Faces whose effective colour is `color` (selection by colour). */
export function facesOfColor(mesh: EditableMesh, color: number, fallback: (face: MeshFace) => number) {
  return mesh.faces.filter(face => (face.color ?? fallback(face)) === color).map(face => face.id);
}

/**
 * The region of one colour around a face (« Remplir »): faces reached across shared edges whose
 * colour (own, else `fallback`) is the start face's. Faces with per-corner colours stop the fill.
 */
export function colorRegion(mesh: EditableMesh, start: number, fallback: (face: MeshFace) => number): number[] {
  const index = faceIndex(mesh);
  const first = index.get(start);
  if (first === undefined) return [];
  const colorOf = (face: MeshFace) => face.color ?? fallback(face);
  const target = colorOf(mesh.faces[first]!);
  const edges = edgeFaces(mesh);
  const seen = new Set([first]);
  const queue = [first];
  while (queue.length) {
    const face = mesh.faces[queue.pop()!]!;
    const n = face.verts.length;
    for (let k = 0; k < n; k++) {
      for (const other of edges.get(edgeKey(face.verts[k]!, face.verts[(k + 1) % n]!)) ?? []) {
        if (seen.has(other)) continue;
        const next = mesh.faces[other]!;
        if (next.corners || colorOf(next) !== target) continue;
        seen.add(other);
        queue.push(other);
      }
    }
  }
  return [...seen].map(i => mesh.faces[i]!.id);
}

/**
 * Brings every face colour and corner colour to the nearest colour of a palette (« Ramener à la
 * palette »); colours in `keep` stay (chosen on purpose). Returns how many faces changed.
 */
export function snapColors(mesh: EditableMesh, palette: readonly number[], fallback: (face: MeshFace) => number, keep: ReadonlySet<number> = new Set()): { mesh: EditableMesh; changed: number } {
  if (!palette.length) return { mesh, changed: 0 };
  const nearest = (color: number) => {
    if (keep.has(color)) return color;
    let best = palette[0]!;
    let distance = Infinity;
    for (const candidate of palette) {
      const d = colorDistance(color, candidate);
      if (d < distance) { distance = d; best = candidate; }
    }
    return best;
  };
  let changed = 0;
  const faces = mesh.faces.map(face => {
    const color = nearest(face.color ?? fallback(face));
    const corners = face.corners?.map(nearest);
    const same = color === (face.color ?? fallback(face)) && (!corners || corners.every((value, i) => value === face.corners![i]));
    if (same) return face;
    changed++;
    return { ...face, color, ...(corners ? { corners } : {}) };
  });
  return changed ? { mesh: withFaces(mesh, faces), changed } : { mesh, changed };
}

/**
 * « Remplacer » (docs/53 § 7.5): every face colour and corner colour equal to `from` becomes `to`
 * (a face without its own colour counts with its material's, `fallback`). Returns how many faces changed.
 */
export function replaceColor(mesh: EditableMesh, from: number, to: number, fallback: (face: MeshFace) => number): { mesh: EditableMesh; changed: number } {
  if (from === to) return { mesh, changed: 0 };
  let changed = 0;
  const faces = mesh.faces.map(face => {
    const own = face.color ?? fallback(face);
    const corners = face.corners?.map(value => (value === from ? to : value));
    const cornersChanged = !!corners && corners.some((value, i) => value !== face.corners![i]);
    if (own !== from && !cornersChanged) return face;
    changed++;
    return { ...face, ...(own === from ? { color: to } : {}), ...(corners ? { corners } : {}) };
  });
  return changed ? { mesh: withFaces(mesh, faces), changed } : { mesh, changed };
}

/**
 * Perceived distance of two 0xrrggbb colours (« redmean » weighting: a cheap, well-known
 * approximation of how far apart two colours look, good enough to pick the nearest swatch).
 */
export function colorDistance(a: number, b: number) {
  const r1 = (a >> 16) & 255, g1 = (a >> 8) & 255, b1 = a & 255;
  const r2 = (b >> 16) & 255, g2 = (b >> 8) & 255, b2 = b & 255;
  const mean = (r1 + r2) / 2;
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return Math.sqrt((2 + mean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - mean) / 256) * db * db);
}

export function facesOfMaterial(mesh: EditableMesh, material: number) {
  return mesh.faces.filter(face => face.material === material).map(face => face.id);
}

/**
 * Makes the winding of every face agree with its neighbours (breadth first from the first face of
 * each island, keeping that face as it is). Returns the number of faces turned over.
 */
export function unifyWinding(mesh: EditableMesh): { mesh: EditableMesh; flipped: number } {
  const edges = edgeFaces(mesh);
  const state = new Int8Array(mesh.faces.length);
  const flip = new Set<number>();
  for (let seed = 0; seed < mesh.faces.length; seed++) {
    if (state[seed]) continue;
    state[seed] = 1;
    const queue = [seed];
    while (queue.length) {
      const i = queue.pop()!;
      const face = mesh.faces[i]!;
      const verts = flip.has(i) ? [...face.verts].reverse() : face.verts;
      const n = verts.length;
      for (let k = 0; k < n; k++) {
        const a = verts[k]!;
        const b = verts[(k + 1) % n]!;
        const around = edges.get(edgeKey(a, b))!;
        if (around.length !== 2) continue;
        const j = around[0] === i ? around[1]! : around[0]!;
        if (state[j]) continue;
        state[j] = 1;
        // The neighbour must walk the shared edge b → a.
        const other = mesh.faces[j]!.verts;
        const m = other.length;
        let same = false;
        for (let q = 0; q < m; q++) if (other[q] === a && other[(q + 1) % m] === b) same = true;
        if (same) flip.add(j);
        queue.push(j);
      }
    }
  }
  if (!flip.size) return { mesh, flipped: 0 };
  return { mesh: flipFaces(mesh, [...flip].map(i => mesh.faces[i]!.id)), flipped: flip.size };
}
