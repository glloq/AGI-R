import { cross, edgeEnds, edgeFaces, edgeKey, length, sub, vertex, type EditableMesh, type MeshFace } from './mesh';
import { GeometryError, removeIsolated } from './operations';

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
  const positions = [...mesh.positions];
  const made = new Map<number, number>();
  /** Per edge, the share from its smaller end (`from`: the end where `t` starts, else the smaller). */
  const shares = new Map<number, number>();
  const vertices: number[] = [];
  for (const key of new Set(keys)) {
    const [a, b] = edgeEnds(key);
    const share = from?.get(key) === b ? 1 - t : t;
    const index = positions.length / 3;
    for (let k = 0; k < 3; k++) positions.push(mix(mesh.positions[a * 3 + k]!, mesh.positions[b * 3 + k]!, share));
    made.set(key, index);
    shares.set(key, share);
    vertices.push(index);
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
  return { mesh: { ...mesh, positions, faces }, vertices };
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
  const sides = edgeRingSides(mesh, start);
  const split = splitEdges(mesh, [...sides.keys()], Math.min(0.99, Math.max(0.01, t)), sides);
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
