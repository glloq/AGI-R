import { cross, dot, sub, vertex, type EditableMesh, type MeshFace, type Vec3 } from './mesh';
import { removeIsolated } from './operations';
import { triangulateFace } from './triangulate';

/**
 * « Simplifier » of the Meshs atelier (docs/49 § 7.3 octies): fewer faces for the same look, by
 * collapsing edges (a vertex merged into a neighbour), the cheapest first by the quadric error of
 * Garland and Heckbert (mean squared distance to the planes of the merged vertices' triangles),
 * under a distance the author chooses. Pure, no three.js.
 *
 * What never moves: the vertices of protected faces (indices: those faces come out identical, same
 * id), the vertices of an open border or of a non-manifold edge, and the vertices where two
 * colours, materials or smoothings meet (the palette regions and their outlines stay). A vertex
 * goes into one of its neighbours, at the neighbour's place (no new position: a low-poly shape keeps
 * its corners). A collapse is refused when it would fold a triangle, or tie the surface in a knot
 * (link condition): a closed mesh stays closed.
 *
 * Faces: those no collapse touched come out whole (a quad stays a quad, same id); the others come
 * out as their remaining triangles, the first with the face's id. A corner colour goes with its
 * vertex (only vertices of the same corner colour merge); the UVs of a face whose corner moved are
 * dropped (counted: « UV à refaire »).
 */
export interface DecimateResult {
  readonly mesh: EditableMesh;
  /** Triangles before and after. */
  readonly before: number;
  readonly after: number;
  /** Faces whose UVs were dropped. */
  readonly uvDropped: number;
}

/** Faces past which the simplification is refused (time is n log n, but memory is not free). */
export const DECIMATE_FACE_LIMIT = 20_000;
/** A collapse that turns a triangle's normal by more than this (cosine) is refused: no folds. */
const FOLD_COS = 0.2;

interface Triangle {
  v: [number, number, number];
  /** The corners of the source face these are (to read the corner colour and UVs). */
  readonly k: readonly [number, number, number];
  readonly face: MeshFace;
  alive: boolean;
  /** A corner moved: the triangle no longer is a piece of its face as it was. */
  moved: boolean;
}

type Quadric = Float64Array; // symmetric 4×4: a2 ab ac ad b2 bc bd c2 cd d2

function planeQuadric(n: Vec3, d: number): Quadric {
  const [a, b, c] = n;
  return Float64Array.of(a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d);
}

function quadricError(q: Quadric, p: Vec3) {
  const [x, y, z] = p;
  return q[0]! * x * x + 2 * q[1]! * x * y + 2 * q[2]! * x * z + 2 * q[3]! * x + q[4]! * y * y + 2 * q[5]! * y * z + 2 * q[6]! * y + q[7]! * z * z + 2 * q[8]! * z + q[9]!;
}

/** A small binary heap of collapses, cheapest first; stale entries are skipped when popped. */
class Heap {
  private readonly items: { cost: number; from: number; to: number; stamp: number }[] = [];
  get size() { return this.items.length; }
  push(item: { cost: number; from: number; to: number; stamp: number }) {
    const items = this.items;
    items.push(item);
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent]!.cost <= item.cost) break;
      items[i] = items[parent]!;
      i = parent;
    }
    items[i] = item;
  }
  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length && last) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        let cost = last.cost;
        if (l < items.length && items[l]!.cost < cost) { m = l; cost = items[l]!.cost; }
        if (r < items.length && items[r]!.cost < cost) m = r;
        if (m === i) break;
        items[i] = items[m]!;
        i = m;
      }
      items[i] = last;
    }
    return top;
  }
}

const attributeKey = (face: MeshFace) => `${face.material}|${face.color ?? ''}|${face.smooth ? 1 : 0}`;

/**
 * Simplifies `mesh` down to `target` triangles at most, or as close as the locks and the error
 * allow. `locked`: face ids that must come out identical (protected faces). `maxDistance`: a
 * collapse that would move the surface further than this from the planes of the merged vertices'
 * triangles is not done (a cube stays a cube; a flat grid becomes two triangles).
 */
export function decimate(mesh: EditableMesh, target: number, options: { locked?: Iterable<number>; maxDistance?: number } = {}): DecimateResult {
  if (mesh.faces.length > DECIMATE_FACE_LIMIT) throw new Error(`Trop de faces pour simplifier ici (${mesh.faces.length} ; ${DECIMATE_FACE_LIMIT} au plus).`);
  const keep = new Set(options.locked ?? []);
  // Squared distances: the quadric of a vertex sums the squared distances to its planes.
  const maxError = (options.maxDistance ?? Infinity) ** 2;
  const count = mesh.positions.length / 3;
  const position = (v: number) => vertex(mesh, v);
  const triangles: Triangle[] = [];
  const pinned = new Uint8Array(count);
  const fixedFaces: MeshFace[] = [];
  let before = 0;
  for (const face of mesh.faces) {
    const order = triangulateFace(mesh, face.verts);
    before += order.length / 3;
    if (keep.has(face.id)) {
      for (const v of face.verts) pinned[v] = 1;
      fixedFaces.push(face);
      continue;
    }
    for (let t = 0; t < order.length; t += 3) {
      const k = [order[t]!, order[t + 1]!, order[t + 2]!] as const;
      triangles.push({ v: [face.verts[k[0]]!, face.verts[k[1]]!, face.verts[k[2]]!], k, face, alive: true, moved: false });
    }
  }
  // Edges used by other than two triangles (open border, non-manifold, a protected face's side)
  // pin their ends. Protected faces count as their edges only.
  const edgeUse = new Map<number, number>();
  const edgeKey = (a: number, b: number) => (a < b ? a * count + b : b * count + a);
  const useEdge = (a: number, b: number) => edgeUse.set(edgeKey(a, b), (edgeUse.get(edgeKey(a, b)) ?? 0) + 1);
  for (const triangle of triangles) for (let i = 0; i < 3; i++) useEdge(triangle.v[i]!, triangle.v[(i + 1) % 3]!);
  for (const face of fixedFaces) for (let i = 0; i < face.verts.length; i++) useEdge(face.verts[i]!, face.verts[(i + 1) % face.verts.length]!);
  // An open border may be simplified along itself: a vertex with exactly two border edges slides
  // into a border neighbour only (`border`), held to the line by a plane through each border edge,
  // square to its triangle. Any other border or non-manifold vertex is pinned.
  const border = new Uint8Array(count);
  const borderEdges: [number, number][] = [];
  for (const [key, uses] of edgeUse) {
    const a = Math.floor(key / count);
    const b = key % count;
    if (uses === 1) {
      border[a] = (border[a] ?? 0) + 1;
      border[b] = (border[b] ?? 0) + 1;
      borderEdges.push([a, b]);
    } else if (uses !== 2) { pinned[a] = 1; pinned[b] = 1; }
  }
  for (let v = 0; v < count; v++) if (border[v] && border[v] !== 2) pinned[v] = 1;
  const isBorder = (a: number, b: number) => edgeUse.get(edgeKey(a, b)) === 1;
  // Where colours, materials or smoothings meet, and where corner colours differ around a vertex.
  const attribute = new Array<string | undefined>(count);
  // The corner colour of each vertex, the same in all its faces (`undefined`: none); a vertex whose
  // faces disagree is pinned.
  const cornerColor = new Array<number | undefined>(count);
  const seen = new Uint8Array(count);
  const around: number[][] = Array.from({ length: count }, () => []);
  triangles.forEach((triangle, index) => {
    for (let i = 0; i < 3; i++) {
      const v = triangle.v[i]!;
      around[v]!.push(index);
      const key = attributeKey(triangle.face);
      if (attribute[v] === undefined) attribute[v] = key;
      else if (attribute[v] !== key) pinned[v] = 1;
      const corner = triangle.face.corners?.[triangle.k[i]!];
      if (!seen[v]) { seen[v] = 1; cornerColor[v] = corner; }
      else if (cornerColor[v] !== corner) pinned[v] = 1;
    }
  });
  // Quadrics: the planes of the triangles around each vertex (a plane twice when two triangles lie
  // on it: a flat region costs nothing to simplify anyway), and how many: the cost is the mean
  // squared distance, so that the tolerance is a distance whatever the number of planes.
  const quadrics = Array.from({ length: count }, () => new Float64Array(10));
  const planes = new Float64Array(count);
  const add = (v: number, q: Quadric) => {
    const into = quadrics[v]!;
    for (let i = 0; i < 10; i++) into[i] = into[i]! + q[i]!;
    planes[v] = planes[v]! + 1;
  };
  for (const triangle of triangles) {
    const [a, b, c] = triangle.v.map(position) as [Vec3, Vec3, Vec3];
    const n = cross(sub(b, a), sub(c, a));
    const area = Math.hypot(...n);
    if (area < 1e-14) continue;
    const unit: Vec3 = [n[0] / area, n[1] / area, n[2] / area];
    const q = planeQuadric(unit, -dot(unit, a));
    for (const v of triangle.v) add(v, q);
    // A border edge of this triangle: its plane square to the triangle holds the border's line.
    for (let i = 0; i < 3; i++) {
      const p = triangle.v[i]!;
      const r = triangle.v[(i + 1) % 3]!;
      if (!isBorder(p, r)) continue;
      const along = sub(position(r), position(p));
      const side = cross(along, unit);
      const l = Math.hypot(...side);
      if (l < 1e-14) continue;
      const m: Vec3 = [side[0] / l, side[1] / l, side[2] / l];
      const hold = planeQuadric(m, -dot(m, position(p)));
      add(p, hold);
      add(r, hold);
    }
  }
  // A border edge as it is now (collapses along a border make new border edges): one living
  // triangle. Only asked of an unpinned vertex, which no protected face touches.
  const onBorder = (a: number, b: number) => {
    let sides = 0;
    for (const index of around[a]!) if (triangles[index]!.alive && triangles[index]!.v.includes(b)) sides++;
    return sides === 1;
  };
  const stamp = new Uint32Array(count);
  const heap = new Heap();
  const neighbours = (v: number) => {
    const out = new Set<number>();
    for (const index of around[v]!) {
      const triangle = triangles[index]!;
      if (!triangle.alive) continue;
      for (const w of triangle.v) if (w !== v) out.add(w);
    }
    return out;
  };
  const offer = (from: number) => {
    if (pinned[from]) return;
    for (const to of neighbours(from)) {
      if (cornerColor[to] !== cornerColor[from]) continue;
      if (border[from] && !onBorder(from, to)) continue;
      const p = position(to);
      const cost = (quadricError(quadrics[from]!, p) + quadricError(quadrics[to]!, p)) / Math.max(1, planes[from]! + planes[to]!);
      heap.push({ cost, from, to, stamp: stamp[from]! });
    }
  };
  for (let v = 0; v < count; v++) if (around[v]!.length) offer(v);

  let alive = triangles.length;
  const goal = Math.max(0, target - (before - triangles.length));
  while (alive > goal && heap.size) {
    const item = heap.pop()!;
    if (item.cost > maxError) break;
    const { from, to } = item;
    if (item.stamp !== stamp[from] || pinned[from]) continue;
    const near = neighbours(from);
    if (!near.has(to)) continue;
    // The two triangles on the edge, and the link condition: the edge's ends share exactly their
    // two opposite vertices, else the collapse pinches the surface.
    const shared = around[from]!.filter(index => triangles[index]!.alive && triangles[index]!.v.includes(to));
    // A border edge has one triangle, an inner edge two.
    const sides = onBorder(from, to) ? 1 : 2;
    if (shared.length !== sides) continue;
    const opposite = new Set(shared.flatMap(index => triangles[index]!.v.filter(w => w !== from && w !== to)));
    const common = [...neighbours(to)].filter(w => near.has(w));
    if (common.length !== sides || !common.every(w => opposite.has(w))) continue;
    // No fold: every other triangle around `from` keeps its side.
    const target3 = position(to);
    let folds = false;
    for (const index of around[from]!) {
      const triangle = triangles[index]!;
      if (!triangle.alive || shared.includes(index)) continue;
      const points = triangle.v.map(position) as [Vec3, Vec3, Vec3];
      const old = cross(sub(points[1], points[0]), sub(points[2], points[0]));
      const moved = triangle.v.map(w => (w === from ? target3 : position(w))) as [Vec3, Vec3, Vec3];
      const now = cross(sub(moved[1], moved[0]), sub(moved[2], moved[0]));
      const lo = Math.hypot(...old);
      const ln = Math.hypot(...now);
      if (ln < 1e-12 || dot(old, now) < FOLD_COS * lo * ln) { folds = true; break; }
    }
    if (folds) continue;
    // No doubled triangle (a tetrahedron would close on itself): a triangle moved onto `to` must
    // not have the corners of one already there.
    const there = new Set(around[to]!.filter(index => triangles[index]!.alive && !shared.includes(index)).map(index => [...triangles[index]!.v].sort((a, b) => a - b).join()));
    const doubled = around[from]!.some(index => triangles[index]!.alive && !shared.includes(index)
      && there.has(triangles[index]!.v.map(w => (w === from ? to : w)).sort((a, b) => a - b).join()));
    if (doubled) continue;
    for (const index of shared) triangles[index]!.alive = false;
    alive -= shared.length;
    for (const index of around[from]!) {
      const triangle = triangles[index]!;
      if (!triangle.alive) continue;
      triangle.v = triangle.v.map(w => (w === from ? to : w)) as [number, number, number];
      triangle.moved = true;
      around[to]!.push(index);
    }
    around[from] = [];
    // Only the living triangles stay listed: a vertex that gathers many collapses (a flat floor)
    // would otherwise walk its dead ones at every step.
    around[to] = around[to]!.filter(index => triangles[index]!.alive);
    const q = quadrics[to]!;
    for (let i = 0; i < 10; i++) q[i] = q[i]! + quadrics[from]![i]!;
    planes[to] = planes[to]! + planes[from]!;
    stamp[from] = stamp[from]! + 1;
    // The collapses near `to` changed cost: offered again (older entries are stale).
    for (const w of [to, ...neighbours(to)]) {
      stamp[w] = stamp[w]! + 1;
      offer(w);
    }
  }

  // Back to faces, in the order of the source: whole when untouched, else the triangles left.
  const pieces = new Map<MeshFace, Triangle[]>();
  for (const triangle of triangles) {
    const list = pieces.get(triangle.face);
    if (list) list.push(triangle);
    else pieces.set(triangle.face, [triangle]);
  }
  let nextFace = mesh.nextFace;
  let uvDropped = 0;
  const faces: MeshFace[] = [];
  for (const face of mesh.faces) {
    if (keep.has(face.id)) { faces.push(face); continue; }
    const list = pieces.get(face) ?? [];
    if (list.every(triangle => triangle.alive && !triangle.moved)) { faces.push(face); continue; }
    const left = list.filter(triangle => triangle.alive);
    if (face.uvs && left.length) uvDropped++;
    left.forEach((triangle, index) => {
      const { verts: _verts, corners: _corners, uvs: _uvs, id: _id, ...rest } = face;
      void _verts; void _corners; void _uvs; void _id;
      // A corner still at its vertex keeps its colour; a moved one takes its new vertex's (the same).
      const corners = face.corners ? triangle.v.map((v, i) => (face.verts[triangle.k[i]!] === v ? face.corners![triangle.k[i]!]! : cornerColor[v] ?? face.corners![triangle.k[i]!]!)) : undefined;
      faces.push({ ...rest, id: index === 0 ? face.id : nextFace++, verts: [...triangle.v], ...(corners ? { corners } : {}) });
    });
  }
  const cleaned = removeIsolated({ positions: mesh.positions, faces, nextFace });
  return { mesh: cleaned.mesh, before, after: alive + (before - triangles.length), uvDropped };
}
