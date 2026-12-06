import { bounds, cross, dot, edgeEnds, edgeFaces, edgeKey, faceNormal, length, sub, vertex, type EditableMesh, type MeshFace, type Vec3 } from './mesh';
import { GeometryError, removeIsolated, type MirrorAxis } from './operations';

/**
 * Edge tools of the Meshs atelier (docs/49 § 7.3): an edge is the undirected pair of two vertex
 * indices (`edgeKey`), as the adjacency already names it. Pure, immutable: each operation returns a
 * new mesh; faces keep their ids (a split face keeps its id on one side, the other side gets a new
 * one). Corner colours and UVs are interpolated where a corner is created.
 */

/** Every edge of the mesh, in a stable order (by first use in the face list). */
export function allEdges(mesh: Pick<EditableMesh, 'faces'>): number[] {
  return [...edgeFaces(mesh).keys()];
}

/** The edges of some faces. */
export function edgesOfFaces(mesh: Pick<EditableMesh, 'faces'>, faceIds: Iterable<number>): number[] {
  const wanted = new Set(faceIds);
  const result = new Set<number>();
  for (const face of mesh.faces) {
    if (!wanted.has(face.id)) continue;
    face.verts.forEach((v, i) => result.add(edgeKey(v, face.verts[(i + 1) % face.verts.length]!)));
  }
  return [...result];
}

/** The vertices of some edges. */
export function verticesOfEdges(keys: Iterable<number>): number[] {
  const result = new Set<number>();
  for (const key of keys) for (const v of edgeEnds(key)) result.add(v);
  return [...result];
}

/** The faces all of whose edges are chosen. */
export function facesOfEdges(mesh: Pick<EditableMesh, 'faces'>, keys: Iterable<number>): number[] {
  const chosen = new Set(keys);
  return mesh.faces.filter(face => face.verts.every((v, i) => chosen.has(edgeKey(v, face.verts[(i + 1) % face.verts.length]!)))).map(face => face.id);
}

/** Edges between two chosen vertices. */
export function edgesOfVertices(mesh: Pick<EditableMesh, 'faces'>, verts: Iterable<number>): number[] {
  const chosen = new Set(verts);
  return allEdges(mesh).filter(key => edgeEnds(key).every(v => chosen.has(v)));
}

/**
 * Grows or shrinks a choice by one ring (« Agrandir », « Réduire », docs/49 § 7.3), as modellers do:
 * - points: grow adds the points one edge away; shrink keeps the points whose neighbours are all chosen;
 * - edges: grow adds every edge meeting a chosen one; shrink keeps the edges whose two ends meet only chosen edges;
 * - faces: grow adds the faces sharing a corner with a chosen one; shrink keeps the faces sharing no corner with an unchosen one.
 * The result is in a stable order (the mesh's own), without repeats.
 */
export function growSelection(mesh: Pick<EditableMesh, 'faces'>, kind: 'vertex' | 'edge' | 'face', chosen: readonly number[], grow: boolean): number[] {
  const set = new Set(chosen);
  if (kind === 'face') {
    // Corners touched by chosen faces (grow) or by unchosen ones (shrink).
    const touched = new Set<number>();
    for (const face of mesh.faces) if (set.has(face.id) === grow) for (const v of face.verts) touched.add(v);
    return mesh.faces.filter(face => (grow ? set.has(face.id) || face.verts.some(v => touched.has(v)) : set.has(face.id) && !face.verts.some(v => touched.has(v)))).map(face => face.id);
  }
  const around = vertexEdges(mesh);
  if (kind === 'vertex') {
    const neighbours = (v: number) => [...(around.get(v) ?? [])].map(key => edgeEnds(key).find(end => end !== v)!);
    const used = [...around.keys()].sort((a, b) => a - b);
    return used.filter(v => (grow ? set.has(v) || neighbours(v).some(w => set.has(w)) : set.has(v) && neighbours(v).every(w => set.has(w))));
  }
  const ends = new Set(verticesOfEdges(set));
  const inner = (v: number) => [...(around.get(v) ?? [])].every(key => set.has(key));
  return allEdges(mesh).filter(key => (grow ? set.has(key) || edgeEnds(key).some(v => ends.has(v)) : set.has(key) && edgeEnds(key).every(inner)));
}

/** Every element of a kind that is not chosen (« Inverser la sélection »). */
export function invertSelection(mesh: Pick<EditableMesh, 'faces'>, kind: 'vertex' | 'edge' | 'face', chosen: readonly number[]): number[] {
  const set = new Set(chosen);
  const all = kind === 'face' ? mesh.faces.map(face => face.id) : kind === 'edge' ? allEdges(mesh) : [...new Set(mesh.faces.flatMap(face => face.verts))].sort((a, b) => a - b);
  return all.filter(item => !set.has(item));
}

/** Edges meeting at each vertex. */
function vertexEdges(mesh: Pick<EditableMesh, 'faces'>) {
  const around = new Map<number, Set<number>>();
  for (const key of allEdges(mesh)) {
    for (const v of edgeEnds(key)) {
      let set = around.get(v);
      if (!set) around.set(v, set = new Set());
      set.add(key);
    }
  }
  return around;
}

/**
 * The edge loop through an edge: from each end, the edge « straight across » a vertex where four
 * quads meet (the one sharing no face with the edge it comes from). Stops at a pole (not four
 * edges), on a border, or back at the start.
 */
export function edgeLoop(mesh: Pick<EditableMesh, 'faces'>, start: number): number[] {
  const adjacency = edgeFaces(mesh);
  const around = vertexEdges(mesh);
  const loop = new Set([start]);
  const facesOf = (key: number) => new Set(adjacency.get(key) ?? []);
  for (const [from, through] of [edgeEnds(start), edgeEnds(start).reverse() as [number, number]]) {
    let previous = start;
    let vertex = through;
    let came = from;
    for (let guard = 0; guard < 10000; guard++) {
      const edges = around.get(vertex);
      if (!edges || edges.size !== 4) break;
      const used = facesOf(previous);
      if ([...used].some(index => mesh.faces[index]!.verts.length !== 4)) break;
      const next = [...edges].find(key => key !== previous && ![...facesOf(key)].some(index => used.has(index)));
      if (next === undefined || loop.has(next)) break;
      loop.add(next);
      const [a, b] = edgeEnds(next);
      came = vertex;
      vertex = a === came ? b : a;
      previous = next;
    }
  }
  return [...loop];
}

/** The edge ring through an edge: the opposite edge of each quad crossed, both ways. */
export function edgeRing(mesh: Pick<EditableMesh, 'faces'>, start: number): number[] {
  return [...edgeRingSides(mesh, start).keys()];
}

/**
 * The edge ring through `start`, each edge with its end on the same side as the first end of
 * `start` (`edgeEnds(start)[0]`): in a quad crossed, a corner and the corner next to it across the
 * quad lie on the same side. A loop cut uses it to place its new loop at the same share all along.
 */
export function edgeRingSides(mesh: Pick<EditableMesh, 'faces'>, start: number): Map<number, number> {
  const adjacency = edgeFaces(mesh);
  const ring = new Map([[start, edgeEnds(start)[0]]]);
  const queue = [start];
  while (queue.length) {
    const key = queue.pop()!;
    const side = ring.get(key)!;
    for (const index of adjacency.get(key) ?? []) {
      const face = mesh.faces[index]!;
      if (face.verts.length !== 4) continue;
      const i = face.verts.findIndex((v, k) => edgeKey(v, face.verts[(k + 1) % 4]!) === key);
      if (i < 0) continue;
      const opposite = edgeKey(face.verts[(i + 2) % 4]!, face.verts[(i + 3) % 4]!);
      if (ring.has(opposite)) continue;
      // Corner i is next to corner i + 3, corner i + 1 to corner i + 2.
      ring.set(opposite, face.verts[i] === side ? face.verts[(i + 3) % 4]! : face.verts[(i + 2) % 4]!);
      queue.push(opposite);
    }
  }
  return ring;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixColor = (a: number, b: number, t: number) => {
  const channel = (shift: number) => Math.round(mix((a >> shift) & 255, (b >> shift) & 255, t));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
};

/** A face with a corner inserted after corner `i` (vertex `v`), its colour and UV interpolated at `t`. */
function insertCorner(face: MeshFace, i: number, v: number, t: number): MeshFace {
  const n = face.verts.length;
  const j = (i + 1) % n;
  const verts = [...face.verts.slice(0, i + 1), v, ...face.verts.slice(i + 1)];
  const next: { -readonly [K in keyof MeshFace]: MeshFace[K] } = { ...face, verts };
  if (face.corners) next.corners = [...face.corners.slice(0, i + 1), mixColor(face.corners[i]!, face.corners[j]!, t), ...face.corners.slice(i + 1)];
  if (face.uvs) {
    const uv = [mix(face.uvs[i * 2]!, face.uvs[j * 2]!, t), mix(face.uvs[i * 2 + 1]!, face.uvs[j * 2 + 1]!, t)];
    next.uvs = [...face.uvs.slice(0, (i + 1) * 2), ...uv, ...face.uvs.slice((i + 1) * 2)];
  }
  return next;
}

/**
 * Splits edges at `t` (0.5: the middle): one new vertex per edge, inserted in every face that uses
 * the edge (the mesh stays closed). Returns the new vertices, one per edge in the given order.
 */
export function splitEdges(mesh: EditableMesh, keys: readonly number[], t = 0.5, from?: ReadonlyMap<number, number>): { mesh: EditableMesh; vertices: number[] } {
  /** Per edge, the share from its smaller end (`from`: the end where `t` starts, else the smaller). */
  const shares = new Map<number, number>();
  for (const key of keys) {
    if (shares.has(key)) continue;
    const [, b] = edgeEnds(key);
    shares.set(key, from?.get(key) === b ? 1 - t : t);
  }
  const split = splitEdgesAt(mesh, shares);
  return { mesh: split.mesh, vertices: [...split.made.values()] };
}

/**
 * Splits each edge of `shares` at its own share, counted from the edge's smaller vertex index
 * (`edgeEnds(key)[0]`). Returns the new vertex of each edge.
 */
function splitEdgesAt(mesh: EditableMesh, shares: ReadonlyMap<number, number>): { mesh: EditableMesh; made: Map<number, number> } {
  const positions = [...mesh.positions];
  const made = new Map<number, number>();
  for (const [key, share] of shares) {
    const [a, b] = edgeEnds(key);
    const index = positions.length / 3;
    for (let k = 0; k < 3; k++) positions.push(mix(mesh.positions[a * 3 + k]!, mesh.positions[b * 3 + k]!, share));
    made.set(key, index);
  }
  const faces = mesh.faces.map(face => {
    let current = face;
    // From the last corner back, so that earlier insert positions stay valid.
    for (let i = face.verts.length - 1; i >= 0; i--) {
      const a = face.verts[i]!;
      const b = face.verts[(i + 1) % face.verts.length]!;
      const key = edgeKey(a, b);
      const v = made.get(key);
      if (v === undefined) continue;
      // The share runs from the smaller index to the larger: the same point whichever way the face goes.
      const share = shares.get(key)!;
      current = insertCorner(current, i, v, a < b ? share : 1 - share);
    }
    return current;
  });
  return { mesh: { ...mesh, positions, faces }, made };
}

/** A face cut into two along the corners `i` and `j` (i < j): the first part keeps the id. */
function cutFace(face: MeshFace, i: number, j: number, id: number): [MeshFace, MeshFace] {
  const pick = (indices: number[]) => {
    const part: { -readonly [K in keyof MeshFace]: MeshFace[K] } = { ...face, verts: indices.map(k => face.verts[k]!) };
    if (face.corners) part.corners = indices.map(k => face.corners![k]!);
    if (face.uvs) part.uvs = indices.flatMap(k => [face.uvs![k * 2]!, face.uvs![k * 2 + 1]!]);
    return part;
  };
  const n = face.verts.length;
  const first: number[] = [];
  for (let k = i; k !== (j + 1) % n; k = (k + 1) % n) first.push(k);
  const second: number[] = [];
  for (let k = j; k !== (i + 1) % n; k = (k + 1) % n) second.push(k);
  return [pick(first), { ...pick(second), id }];
}

/**
 * Loop cut: a new edge loop across the ring of quads through `start`, at share `t` of each ring
 * edge (0.5: the middle), counted from the side of `start`'s first end (`edgeEnds(start)[0]`) all
 * along the ring. The quads crossed become two quads each; faces at the ends of an open ring get the
 * new vertex in their outline (the mesh stays closed). Returns the new loop's edges.
 */
export function loopCut(mesh: EditableMesh, start: number, t = 0.5): { mesh: EditableMesh; edges: number[] } {
  return cutRing(mesh, start, Math.min(0.99, Math.max(0.01, t)));
}

/** `loopCut` at exactly `t` (0 < t < 1): several loops packed close together need more than 1 %. */
function cutRing(mesh: EditableMesh, start: number, t: number): { mesh: EditableMesh; edges: number[] } {
  const sides = edgeRingSides(mesh, start);
  const split = splitEdges(mesh, [...sides.keys()], t, sides);
  const isMiddle = new Set(split.vertices);
  let nextFace = mesh.nextFace;
  const faces: MeshFace[] = [];
  const edges: number[] = [];
  for (const face of split.mesh.faces) {
    // A crossed quad is now a hexagon with two new corners facing each other (three corners apart).
    const corners = face.verts.map((v, k) => (isMiddle.has(v) ? k : -1)).filter(k => k >= 0);
    if (face.verts.length === 6 && corners.length === 2 && corners[1]! - corners[0]! === 3) {
      const [a, b] = cutFace(face, corners[0]!, corners[1]!, nextFace++);
      faces.push(a, b);
      // Two faces on the same corners (a double-sided plate) are cut by the same new edge.
      const key = edgeKey(face.verts[corners[0]!]!, face.verts[corners[1]!]!);
      if (!edges.includes(key)) edges.push(key);
    } else faces.push(face);
  }
  return { mesh: { positions: split.mesh.positions, faces, nextFace }, edges };
}

/** Most loops a single loop cut makes (docs/49 § 7.3 quater). */
export const LOOP_CUT_MOST = 16;

/**
 * Where `count` loops sit on each edge of the ring (shares from its first end, increasing): evenly
 * spaced over `spread` of the edge (1: n + 1 equal parts, the loops spread over the whole edge;
 * 0.5: packed in its middle half), the group centred on `centre`, and moved back inside the edge
 * (2 % from its ends) when it would go past one.
 */
export function loopCutShares(count: number, spread = 1, centre = 0.5): number[] {
  const n = Math.max(1, Math.min(LOOP_CUT_MOST, Math.floor(Number.isFinite(count) ? count : 1)));
  const width = Math.min(1, Math.max(0.05, Number.isFinite(spread) ? spread : 1));
  const middle = Math.min(0.98, Math.max(0.02, Number.isFinite(centre) ? centre : 0.5));
  if (n === 1) return [middle];
  const shares = Array.from({ length: n }, (_, k) => middle + width * ((k + 1) / (n + 1) - 0.5));
  const shift = shares[0]! < 0.02 ? 0.02 - shares[0]! : shares[n - 1]! > 0.98 ? 0.98 - shares[n - 1]! : 0;
  return shift ? shares.map(share => share + shift) : shares;
}

/**
 * Loop cuts across the ring through `start`, at `shares` of each ring edge (from `loopCutShares`;
 * a number: that many, evenly spaced — n + 1 equal parts). Made from the far end: each cut splits
 * the part of the ring edge left on the side of `start`'s first end, so that every loop crosses
 * the same quads as one cut would. Returns the edges of all the new loops.
 */
export function loopCuts(mesh: EditableMesh, start: number, count: number | readonly number[]): { mesh: EditableMesh; edges: number[] } {
  const places = typeof count === 'number' ? loopCutShares(count) : [...count].slice(0, LOOP_CUT_MOST).sort((x, y) => x - y);
  const n = places.length;
  if (!n || places.some((share, k) => !(share > 0 && share < 1) || (k > 0 && share <= places[k - 1]!))) throw new GeometryError('Coupe en boucle : places hors de l’arête ou confondues.');
  const at = (k: number) => (k > n ? 1 : places[k - 1]!);
  const [a, b] = edgeEnds(start);
  const pa = vertex(mesh, a);
  const pb = vertex(mesh, b);
  let current = mesh;
  let edge = start;
  const edges: number[] = [];
  for (let k = n; k >= 1; k--) {
    // The point at `at(k)` of the original edge from `a`, on the edge (a, far) that remains.
    const share = at(k) / at(k + 1);
    const t = edgeEnds(edge)[0] === a ? share : 1 - share;
    const result = cutRing(current, edge, t);
    if (!result.edges.length) break;
    current = result.mesh;
    edges.push(...result.edges);
    if (k === 1) break;
    // The new point on the original edge: the next cut splits (a, it).
    const target: Vec3 = [pa[0] + (pb[0] - pa[0]) * at(k), pa[1] + (pb[1] - pa[1]) * at(k), pa[2] + (pb[2] - pa[2]) * at(k)];
    let best = -1;
    let distance = Infinity;
    for (const key of result.edges) {
      for (const v of edgeEnds(key)) {
        const p = vertex(current, v);
        const d = (p[0] - target[0]) ** 2 + (p[1] - target[1]) ** 2 + (p[2] - target[2]) ** 2;
        if (d < distance) { distance = d; best = v; }
      }
    }
    if (best < 0) break;
    edge = edgeKey(a, best);
  }
  return { mesh: current, edges: [...new Set(edges)] };
}

/**
 * Removes the given vertices from the outlines where they only sit on a straight edge: two edges
 * meeting in a line (a mid-point left by a dissolved loop). The shape does not change; vertices
 * no longer used are dropped (indices are compacted).
 */
export function dropStraightVertices(mesh: EditableMesh, candidates: Iterable<number>): { mesh: EditableMesh; dropped: number } {
  const around = vertexEdges(mesh);
  const drop = new Set<number>();
  for (const v of new Set(candidates)) {
    const edges = around.get(v);
    if (!edges || edges.size !== 2) continue;
    const [a, b] = [...edges].map(key => edgeEnds(key).find(end => end !== v)!);
    const p = vertex(mesh, v);
    const along = sub(vertex(mesh, b!), vertex(mesh, a!));
    const span = length(along);
    if (span < 1e-12 || length(cross(sub(p, vertex(mesh, a!)), along)) / span > 1e-6 * Math.max(1, span)) continue;
    drop.add(v);
  }
  if (!drop.size) return { mesh, dropped: 0 };
  const faces = mesh.faces.map(face => {
    const keep = face.verts.map((v, k) => (drop.has(v) ? -1 : k)).filter(k => k >= 0);
    if (keep.length === face.verts.length || keep.length < 3) return face;
    const next: { -readonly [K in keyof MeshFace]: MeshFace[K] } = { ...face, verts: keep.map(k => face.verts[k]!) };
    if (face.corners) next.corners = keep.map(k => face.corners![k]!);
    if (face.uvs) next.uvs = keep.flatMap(k => [face.uvs![k * 2]!, face.uvs![k * 2 + 1]!]);
    return next;
  });
  return { mesh: removeIsolated({ ...mesh, faces }).mesh, dropped: drop.size };
}

/**
 * Dissolves edges between two faces of the same material: the two faces become one polygon (the
 * first keeps its id and attributes; different colours stay, per corner). Border edges, edges of
 * three faces or more, and edges whose faces would make a polygon repeating a vertex are left.
 * The ends left on a straight line (two edges in a row) are dropped, as a dissolved loop leaves
 * them. Returns how many edges were dissolved.
 */
export function dissolveEdges(mesh: EditableMesh, keys: readonly number[], colorOf: (face: MeshFace) => number = face => face.color ?? 0xffffff): { mesh: EditableMesh; dissolved: number } {
  let faces = [...mesh.faces];
  let dissolved = 0;
  for (const key of new Set(keys)) {
    const users = faces.filter(face => face.verts.some((v, i) => edgeKey(v, face.verts[(i + 1) % face.verts.length]!) === key));
    if (users.length !== 2 || users[0]!.material !== users[1]!.material) continue;
    const [f, g] = users as [MeshFace, MeshFace];
    // In f the edge runs a→b or b→a; in g the other way (consistent winding).
    const fi = f.verts.findIndex((v, i) => edgeKey(v, f.verts[(i + 1) % f.verts.length]!) === key);
    const gi = g.verts.findIndex((v, i) => edgeKey(v, g.verts[(i + 1) % g.verts.length]!) === key);
    const fn = f.verts.length;
    const gn = g.verts.length;
    if (f.verts[fi] !== g.verts[(gi + 1) % gn] || f.verts[(fi + 1) % fn] !== g.verts[gi]) continue;
    // Walk f from the edge's end round to its start, then g between them (skipping the shared ends).
    const order: { face: MeshFace; corner: number }[] = [];
    for (let k = 1; k <= fn; k++) order.push({ face: f, corner: (fi + k) % fn });
    for (let k = 2; k < gn; k++) order.push({ face: g, corner: (gi + k) % gn });
    const verts = order.map(item => item.face.verts[item.corner]!);
    if (new Set(verts).size !== verts.length || verts.length < 3) continue;
    const merged: { -readonly [K in keyof MeshFace]: MeshFace[K] } = { ...f, verts };
    // Two colours on one polygon: kept per corner (a face's own colour, else its material's).
    if (f.corners || g.corners || colorOf(f) !== colorOf(g)) merged.corners = order.map(item => item.face.corners?.[item.corner] ?? colorOf(item.face));
    if (f.uvs && g.uvs) merged.uvs = order.flatMap(item => [item.face.uvs![item.corner * 2]!, item.face.uvs![item.corner * 2 + 1]!]);
    else delete merged.uvs;
    faces = faces.filter(face => face.id !== g.id).map(face => (face.id === f.id ? merged : face));
    dissolved++;
  }
  if (!dissolved) return { mesh, dissolved };
  return { mesh: dropStraightVertices({ ...mesh, faces }, verticesOfEdges(keys)).mesh, dissolved };
}

/**
 * Joins two vertices of one face by a new edge (a knife cut between two corners): the face becomes
 * two. Undefined when no face has both vertices as non-neighbouring corners.
 */
export function connectVertices(mesh: EditableMesh, a: number, b: number): { mesh: EditableMesh; edge: number } | undefined {
  const index = mesh.faces.findIndex(face => {
    const i = face.verts.indexOf(a);
    const j = face.verts.indexOf(b);
    if (i < 0 || j < 0) return false;
    const gap = Math.abs(i - j);
    return gap > 1 && gap < face.verts.length - 1;
  });
  if (index < 0) return undefined;
  const face = mesh.faces[index]!;
  const i = face.verts.indexOf(a);
  const j = face.verts.indexOf(b);
  const [first, second] = cutFace(face, Math.min(i, j), Math.max(i, j), mesh.nextFace);
  const faces = [...mesh.faces.slice(0, index), first, second, ...mesh.faces.slice(index + 1)];
  return { mesh: { ...mesh, faces, nextFace: mesh.nextFace + 1 }, edge: edgeKey(a, b) };
}

/** A cutting plane: a point on it and its normal (any length). */
export interface CutPlane { readonly point: Vec3; readonly normal: Vec3 }

/**
 * Knife (« Couteau », docs/49 § 7.3 ter): cuts faces along a plane, as a line drawn across the view
 * defines one. In each face crossed, the points where the outline crosses the plane are paired along
 * the cut (first with second, third with fourth: a concave face crossed four times gets two cuts),
 * and each pair becomes a new edge. `keep` limits the cut to the drawn segment: a pair is cut only
 * if both its points are kept (a face is never cut half way: its cut would end inside it).
 *
 * The crossed edges get a new vertex, in every face using them (the mesh stays closed); a vertex
 * lying on the plane is used as it is. Faces lying in the plane, touching it at one corner or with
 * an edge lying in it, are left; so is a face crossed an odd number of times (bent out of its plane).
 * Two faces sharing both ends of a cut (a double-sided plate, a fold) : only the first is cut.
 * `faces` limits the cut to some faces (default: all). Returns the new edges and vertices.
 */
export function knifeCut(mesh: EditableMesh, plane: CutPlane, options: KnifeOptions = {}): { mesh: EditableMesh; edges: number[]; vertices: number[] } {
  const { cuts, shares } = knifePairs(mesh, plane, options);
  if (!cuts.length) return { mesh, edges: [], vertices: [] };
  const split = splitEdgesAt(mesh, shares);
  const at = (item: KnifeCrossing) => item.vertex ?? split.made.get(item.edge!)!;
  let nextFace = mesh.nextFace;
  const pieces = new Map<number, MeshFace[]>();
  for (const face of split.mesh.faces) pieces.set(face.id, [face]);
  const edges: number[] = [];
  for (const { face, pairs } of cuts) {
    const list = pieces.get(face)!;
    for (const [p, q] of pairs) {
      const a = at(p);
      const b = at(q);
      const index = list.findIndex(piece => {
        const i = piece.verts.indexOf(a);
        const j = piece.verts.indexOf(b);
        if (i < 0 || j < 0) return false;
        const gap = Math.abs(i - j);
        return gap > 1 && gap < piece.verts.length - 1;
      });
      const key = edgeKey(a, b);
      // Two faces sharing both ends of a cut (a double-sided plate, a fold): the first is cut, the
      // other only keeps the new points — the same edge in four faces would no longer be a surface.
      if (index < 0 || edges.includes(key)) continue;
      const piece = list[index]!;
      const i = piece.verts.indexOf(a);
      const j = piece.verts.indexOf(b);
      const [first, second] = cutFace(piece, Math.min(i, j), Math.max(i, j), nextFace++);
      list.splice(index, 1, first, second);
      edges.push(key);
    }
  }
  const faces = split.mesh.faces.flatMap(face => pieces.get(face.id) ?? [face]);
  return { mesh: { positions: split.mesh.positions, faces, nextFace }, edges, vertices: [...split.made.values()] };
}

/** What limits a knife cut: some faces only, and the part of the plane kept. */
export interface KnifeOptions { readonly faces?: Iterable<number>; readonly keep?: (point: Vec3) => boolean }
/** A crossing of the knife's plane: an existing vertex on it, or the point where an edge crosses it. */
type KnifeCrossing = { vertex?: number; edge?: number; share?: number; point: Vec3 };

/** The pairs of crossings a knife cut joins, face by face, and where it splits the edges crossed. */
function knifePairs(mesh: EditableMesh, plane: CutPlane, options: KnifeOptions) {
  const span = length(plane.normal);
  if (!(span > 1e-12)) throw new GeometryError('Couteau : le trait est trop court pour donner une coupe.');
  const normal: Vec3 = [plane.normal[0] / span, plane.normal[1] / span, plane.normal[2] / span];
  const box = bounds(mesh);
  const size = box ? Math.max(1e-3, ...box.max.map((value, k) => value - box.min[k]!)) : 1;
  const eps = size * 1e-7;
  const sides = new Map<number, number>();
  const side = (v: number) => {
    let value = sides.get(v);
    if (value === undefined) {
      value = dot(sub(vertex(mesh, v), plane.point), normal);
      if (Math.abs(value) <= eps) value = 0;
      sides.set(v, value);
    }
    return value;
  };
  const wanted = options.faces ? new Set(options.faces) : undefined;
  const keep = options.keep ?? (() => true);
  const shares = new Map<number, number>();
  const cuts: { face: number; pairs: [KnifeCrossing, KnifeCrossing][] }[] = [];
  for (const face of mesh.faces) {
    if (wanted && !wanted.has(face.id)) continue;
    const n = face.verts.length;
    const d = face.verts.map(side);
    if (d.every(value => value >= 0) || d.every(value => value <= 0)) {
      // All on one side (or touching): nothing to cut.
      continue;
    }
    // An edge of the face lying in the plane between two sides: the cut is already there, or the
    // face is bent; leave it.
    if (d.some((value, k) => value === 0 && d[(k + 1) % n] === 0)) continue;
    const crossings: KnifeCrossing[] = [];
    for (let k = 0; k < n; k++) {
      const a = face.verts[k]!;
      const b = face.verts[(k + 1) % n]!;
      const da = d[k]!;
      const db = d[(k + 1) % n]!;
      if (da === 0) {
        // On the plane: a crossing if its neighbours are on opposite sides (else it only touches).
        if (d[(k + n - 1) % n]! * db < 0) crossings.push({ vertex: a, point: vertex(mesh, a) });
      } else if (da * db < 0) {
        const t = da / (da - db);
        const key = edgeKey(a, b);
        // The share from the smaller index: the same point from both faces of the edge.
        const share = a < b ? t : 1 - t;
        const pa = vertex(mesh, Math.min(a, b));
        const pb = vertex(mesh, Math.max(a, b));
        crossings.push({ edge: key, share, point: [mix(pa[0], pb[0], share), mix(pa[1], pb[1], share), mix(pa[2], pb[2], share)] });
      }
    }
    if (crossings.length < 2 || crossings.length % 2) continue;
    // Along the cut's line in the face's plane.
    const along = cross(normal, faceNormal(mesh, face));
    if (length(along) < 1e-9) continue;
    crossings.sort((p, q) => dot(p.point, along) - dot(q.point, along));
    const pairs: [KnifeCrossing, KnifeCrossing][] = [];
    for (let k = 0; k < crossings.length; k += 2) {
      const pair: [KnifeCrossing, KnifeCrossing] = [crossings[k]!, crossings[k + 1]!];
      if (!pair.every(item => keep(item.point))) continue;
      pairs.push(pair);
      for (const item of pair) if (item.edge !== undefined) shares.set(item.edge, item.share!);
    }
    if (pairs.length) cuts.push({ face: face.id, pairs });
  }
  return { cuts, shares };
}

/**
 * The new edges a knife cut would make, as pairs of points, the mesh unchanged: the preview of a
 * cut (docs/49 § 7.3 quinquies, Symétrie X). Same rules as `knifeCut`.
 */
export function knifeSegments(mesh: EditableMesh, plane: CutPlane, options: KnifeOptions = {}): [Vec3, Vec3][] {
  return knifePairs(mesh, plane, options).cuts.flatMap(cut => cut.pairs.map(([p, q]) => [p.point, q.point] as [Vec3, Vec3]));
}

/**
 * Edge slide (« Glisser », docs/49 § 7.3 bis): the vertices of the chosen edges slide along the
 * edges that leave them on one side of the chosen line, by `amount` of each such edge (from −0.95
 * to 0.95: the sign picks the side). The shape and the faces stay; only those vertices move.
 *
 * The chosen edges must make lines (no vertex where three or more meet). Each line is walked in one
 * direction; a face walking one of its edges that way is on the positive side, the other on the
 * negative side. At each vertex, the slide edge of a side is the face's other edge at the vertex;
 * where the faces of a side name two different ones (a corner), the vertex moves towards their
 * middle. A side without a face (a border) keeps the vertex. Returns the vertices that moved.
 */
export function slideEdges(mesh: EditableMesh, keys: readonly number[], amount: number): { mesh: EditableMesh; moved: number[] } {
  const share = Math.max(-0.95, Math.min(0.95, amount));
  const chosen = [...new Set(keys)];
  const around = new Map<number, number[]>();
  for (const key of chosen) for (const v of edgeEnds(key)) around.set(v, [...(around.get(v) ?? []), key]);
  if ([...around.values()].some(list => list.length > 2)) throw new GeometryError('Glisser : les arêtes choisies se croisent (un point en joint trois ou plus). Choisissez une ligne ou une boucle.');
  if (!chosen.length || share === 0) return { mesh, moved: [] };
  // Walk each line: its edges in one direction (from → to).
  const directed: [number, number][] = [];
  const done = new Set<number>();
  for (const first of chosen) {
    if (done.has(first)) continue;
    // Go back to an end of an open line (or stay on the loop), then walk forward.
    let [from, to] = edgeEnds(first);
    let key = first;
    for (let guard = 0; guard < chosen.length; guard++) {
      const before = (around.get(from) ?? []).find(other => other !== key);
      if (before === undefined || before === first) break;
      const [a, b] = edgeEnds(before);
      [to, from] = [from, a === from ? b : a];
      key = before;
    }
    for (let guard = 0; guard <= chosen.length && !done.has(key); guard++) {
      done.add(key);
      directed.push([from, to]);
      const after = (around.get(to) ?? []).find(other => other !== key);
      if (after === undefined) break;
      const [a, b] = edgeEnds(after);
      [from, to] = [to, a === to ? b : a];
      key = after;
    }
  }
  // The faces walking each directed edge one way (+) or the other (−), and their other edge at each end.
  const targets = new Map<number, { plus: Set<number>; minus: Set<number> }>();
  const side = (v: number) => {
    let found = targets.get(v);
    if (!found) targets.set(v, found = { plus: new Set(), minus: new Set() });
    return found;
  };
  for (const face of mesh.faces) {
    const n = face.verts.length;
    face.verts.forEach((a, k) => {
      const b = face.verts[(k + 1) % n]!;
      for (const [from, to] of directed) {
        if (edgeKey(a, b) !== edgeKey(from, to)) continue;
        const plus = a === from;
        // The face's other edge at each end of the chosen edge.
        side(a)[plus ? 'plus' : 'minus'].add(face.verts[(k + n - 1) % n]!);
        side(b)[plus ? 'plus' : 'minus'].add(face.verts[(k + 2) % n]!);
      }
    });
  }
  const positions = [...mesh.positions];
  const moved: number[] = [];
  const chosenVertices = new Set(around.keys());
  for (const [v, sides] of targets) {
    const ends = [...(share > 0 ? sides.plus : sides.minus)].filter(other => !chosenVertices.has(other));
    if (!ends.length) continue;
    const p = vertex(mesh, v);
    const goal = ends.map(other => vertex(mesh, other)).reduce((sum, q) => [sum[0] + q[0] / ends.length, sum[1] + q[1] / ends.length, sum[2] + q[2] / ends.length], [0, 0, 0]);
    for (let axis = 0; axis < 3; axis++) positions[v * 3 + axis] = p[axis]! + (goal[axis]! - p[axis]!) * Math.abs(share);
    moved.push(v);
  }
  return { mesh: moved.length ? { ...mesh, positions } : mesh, moved };
}

/** How a loop cut was reproduced across X = 0 (`mirroredLoopCuts`). */
export type LoopCutImage = 'own' | 'ring' | 'other-ring' | 'none';

/**
 * Where the image of a loop cut through `start` lies across the mesh's X = 0. `same`: in the ring of
 * `start`, the image of a place p (from `edgeEnds(start)[0]`, the ring's measure) being 1 − p when
 * `flip`; `other`: in the ring of `edge`, the image of p being, from `edgeEnds(edge)[0]` (that ring's
 * measure), 1 − p when `flip`; `none`: no image (an asymmetric mesh).
 */
export function loopCutMirror(mesh: EditableMesh, start: number, tolerance = 1e-4, axis: MirrorAxis = 0): { ring: 'same' | 'other' | 'none'; edge: number; flip: boolean } {
  const [a, b] = edgeEnds(start);
  // The images of the two ends only: one numeric pass over the points (the hover asks it for each
  // new edge; `mirrorImages` hashes the whole mesh), then the faces for an edge joining them.
  const images = (v: number) => {
    const image = vertex(mesh, v);
    image[axis] = 0 - image[axis];
    const found: number[] = [];
    const p = mesh.positions;
    for (let i = 0; i * 3 < p.length; i++) {
      if (Math.abs(p[i * 3]! - image[0]) <= tolerance && Math.abs(p[i * 3 + 1]! - image[1]) <= tolerance && Math.abs(p[i * 3 + 2]! - image[2]) <= tolerance) found.push(i);
    }
    return found;
  };
  const ofA = images(a);
  const ofB = new Set(images(b));
  let image: number | undefined;
  let imageA: number | undefined;
  if (ofA.length && ofB.size) {
    const fromA = new Set(ofA);
    for (const face of mesh.faces) {
      for (let k = 0; k < face.verts.length && image === undefined; k++) {
        const u = face.verts[k]!;
        const w = face.verts[(k + 1) % face.verts.length]!;
        if (u === w) continue;
        if (fromA.has(u) && ofB.has(w)) { image = edgeKey(u, w); imageA = u; } else if (fromA.has(w) && ofB.has(u)) { image = edgeKey(u, w); imageA = w; }
      }
      if (image !== undefined) break;
    }
  }
  if (image === undefined || imageA === undefined) return { ring: 'none', edge: start, flip: false };
  const ring = edgeRingSides(mesh, start);
  // The ring's own places on `image` are counted from its side; the image's from `imageA`.
  if (ring.has(image)) return { ring: 'same', edge: image, flip: ring.get(image) !== imageA };
  return { ring: 'other', edge: image, flip: edgeEnds(image)[0] !== imageA };
}

/** The places `shares` and their images in one ring (`flip`: p ↦ 1 − p), sorted, without doubles. */
export function mirroredShares(shares: readonly number[], flip: boolean): number[] {
  return [...shares, ...shares.map(p => (flip ? 1 - p : p))].sort((x, y) => x - y).filter((p, k, list) => k === 0 || p - list[k - 1]! > 1e-6);
}

/**
 * A loop cut and its image across the mesh's plane `axis` = 0 (X by default; « Symétrie », docs/49 § 7.3 quinquies): the
 * ring through `start` cut at `shares` (from `edgeEnds(start)[0]`, as `loopCuts`), then its image.
 * - `own`: the cut is its own image (a ring across the plane cut at mirror places): nothing more.
 * - `ring`: the ring is its own image but the cut is not: the mirror places are cut in the same ring.
 * - `other-ring`: the image of `start` is in another ring: that ring is cut at the mirror places.
 * - `none`: no image (an asymmetric mesh), or too many places for one ring: one side only.
 */
export function mirroredLoopCuts(mesh: EditableMesh, start: number, shares: readonly number[], axis: MirrorAxis = 0): { mesh: EditableMesh; edges: number[]; image: LoopCutImage } {
  const places = [...shares].sort((x, y) => x - y);
  const mirror = loopCutMirror(mesh, start, 1e-4, axis);
  if (mirror.ring === 'none') return { ...loopCuts(mesh, start, places), image: 'none' };
  if (mirror.ring === 'same') {
    const all = mirroredShares(places, mirror.flip);
    if (all.length === places.length) return { ...loopCuts(mesh, start, places), image: 'own' };
    if (all.length > LOOP_CUT_MOST) return { ...loopCuts(mesh, start, places), image: 'none' };
    return { ...loopCuts(mesh, start, all), image: 'ring' };
  }
  const first = loopCuts(mesh, start, places);
  // The image edge crossed by the first cut (a ring across it): one side only.
  if (!edgeFaces(first.mesh).has(mirror.edge)) return { ...first, image: 'none' };
  const second = loopCuts(first.mesh, mirror.edge, places.map(p => (mirror.flip ? 1 - p : p)).sort((x, y) => x - y));
  return { mesh: second.mesh, edges: [...first.edges, ...second.edges], image: 'other-ring' };
}
