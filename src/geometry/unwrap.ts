import { edgeEnds, edgeFaces, edgeKey, faceNormal, quantize, vertex, type EditableMesh, type MeshFace, type Vec3 } from './mesh';
import { triangulateFace } from './triangulate';

/**
 * Seams and unwrapping (docs/181, ADR 0253). A face's UVs are its own (one per corner), so a seam
 * is not stored: it is an edge where the UVs of its two faces differ. Cutting an edge lays the
 * faces around it flat again with that edge open; joining it lays them flat with it closed.
 *
 * Each piece is laid flat without stretching when its shape allows it (a box, a cylinder, a cone);
 * otherwise as close as possible to its real lengths (as rigid as possible, from a flat start that
 * folds nothing). A piece that cannot lie flat gets the cuts it needs: a ring opens at the back, a
 * corner or a tip along one edge; too much stretch, or a piece that covers itself, splits it in two.
 * Same mesh, same result.
 */

/** Edges asked for as cuts (`marks`), kept with the mesh they were cut on; no document field. */
const marked = new WeakMap<EditableMesh, ReadonlySet<number>>();
export const markSeams = (mesh: EditableMesh, seams: ReadonlySet<number>) => { marked.set(mesh, seams); return mesh; };

const SAME = 2e-5;
/** Edges sharper than this open by themselves in « Déplier »: a box opens, a six-sided prism rolls out. */
export const SHARP_DEGREES = 65;
/** Mean stretch over which a piece is cut again: without seams of the author, then with them. */
const STRETCH_AUTO = 1.08;
const STRETCH_MARKED = 1.5;
/** A point that lacks (or has in excess) more than this angle cannot lie flat: one edge opens there. */
const PEAK = Math.PI / 6;
/** More such points than this is a rough surface, not corners: it is stretched instead. */
const PEAKS = 24;

const cornerAt = (face: MeshFace, v: number) => face.verts.indexOf(v);
function sameUv(a: MeshFace, b: MeshFace, v: number) {
  const i = cornerAt(a, v) * 2;
  const j = cornerAt(b, v) * 2;
  return Math.abs(a.uvs![i]! - b.uvs![j]!) < SAME && Math.abs(a.uvs![i + 1]! - b.uvs![j + 1]!) < SAME;
}

const cuts = new WeakMap<EditableMesh, ReadonlySet<number>>();
/** The seams a mesh shows: edges between two faces with UVs that do not meet in the unfolding. */
export function openEdges(mesh: EditableMesh): ReadonlySet<number> {
  let found = cuts.get(mesh);
  if (!found) {
    const open = new Set<number>();
    for (const [key, faces] of edgeFaces(mesh)) {
      if (faces.length !== 2) continue;
      const [a, b] = [mesh.faces[faces[0]!]!, mesh.faces[faces[1]!]!];
      if (a.uvs && b.uvs && !edgeEnds(key).every(v => sameUv(a, b, v))) open.add(key);
    }
    cuts.set(mesh, found = open);
  }
  return found;
}

/** The seams the author works on: those cut by hand on this very mesh, else the ones its UVs show. */
export const seamsOf = (mesh: EditableMesh) => marked.get(mesh) ?? openEdges(mesh);

/** Groups of faces (indices) joined by edges that `joined` accepts. */
function groups(mesh: EditableMesh, faces: readonly number[], joined: (key: number, a: MeshFace, b: MeshFace) => boolean, edges = edgeFaces(mesh)) {
  const inside = new Set(faces);
  const parent = new Map(faces.map(face => [face, face]));
  const root = (face: number): number => {
    let top = face;
    while (parent.get(top) !== top) top = parent.get(top)!;
    for (let at = face; at !== top;) { const next = parent.get(at)!; parent.set(at, top); at = next; }
    return top;
  };
  for (const [key, pair] of edges) {
    if (pair.length !== 2 || !inside.has(pair[0]!) || !inside.has(pair[1]!)) continue;
    if (joined(key, mesh.faces[pair[0]!]!, mesh.faces[pair[1]!]!)) parent.set(root(pair[0]!), root(pair[1]!));
  }
  const made = new Map<number, number[]>();
  for (const face of faces) { const at = root(face); const list = made.get(at); if (list) list.push(face); else made.set(at, [face]); }
  return [...made.values()];
}

/** The pieces of the unfolding: face ids that hold together in UV (faces without UVs are left out). */
export function uvPieces(mesh: EditableMesh): number[][] {
  const open = openEdges(mesh);
  const faces = mesh.faces.flatMap((face, index) => (face.uvs ? [index] : []));
  return groups(mesh, faces, (key, a, b) => !!a.uvs && !!b.uvs && !open.has(key)).map(list => list.map(index => mesh.faces[index]!.id));
}

// ——— One piece laid flat ———

interface Triangle { readonly v: readonly [number, number, number]; /** Its flat shape: corner 1 at (x1, 0), corner 2 at (x2, y2). */ readonly x1: number; readonly x2: number; readonly y2: number; readonly area: number }
interface Piece {
  /** Per face index, the piece's point of each corner. */
  readonly corners: ReadonlyMap<number, readonly number[]>;
  readonly points: Vec3[];
  readonly triangles: Triangle[];
  /** Boundary loops, as piece points in order. */
  readonly loops: number[][];
  readonly euler: number;
}

const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The points of a piece: a vertex counts once per fan of faces that the cuts leave together. */
function pieceOf(mesh: EditableMesh, faces: readonly number[], cut: ReadonlySet<number>, edges: Map<number, number[]>): Piece {
  const base = new Map<number, number>();
  let count = 0;
  for (const face of faces) { base.set(face, count); count += mesh.faces[face]!.verts.length; }
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const root = (i: number) => { while (parent[i] !== i) { parent[i] = parent[parent[i]!]!; i = parent[i]!; } return i; };
  const at = (face: number, v: number) => base.get(face)! + cornerAt(mesh.faces[face]!, v);
  let inner = 0;
  const inside = new Set(faces);
  const joined = new Set<number>();
  for (const face of faces) {
    const { verts } = mesh.faces[face]!;
    verts.forEach((a, i) => {
      const key = edgeKey(a, verts[(i + 1) % verts.length]!);
      const pair = edges.get(key)!;
      if (joined.has(key) || cut.has(key) || pair.length !== 2 || !inside.has(pair[0]!) || !inside.has(pair[1]!)) return;
      joined.add(key);
      inner++;
      for (const v of edgeEnds(key)) parent[root(at(pair[0]!, v))] = root(at(pair[1]!, v));
    });
  }
  const name = new Map<number, number>();
  const points: Vec3[] = [];
  const corners = new Map<number, number[]>();
  const next = new Map<number, number>();
  let sides = 0;
  const triangles: Triangle[] = [];
  for (const face of faces) {
    const { verts } = mesh.faces[face]!;
    const list = verts.map((v, i) => {
      const top = root(base.get(face)! + i);
      let id = name.get(top);
      if (id === undefined) { id = points.length; name.set(top, id); points.push(vertex(mesh, v)); }
      return id;
    });
    corners.set(face, list);
    verts.forEach((v, i) => {
      const j = (i + 1) % verts.length;
      sides++;
      if (!joined.has(edgeKey(v, verts[j]!))) next.set(list[i]!, list[j]!);
    });
    const split = triangulateFace(mesh, verts);
    for (let i = 0; i < split.length; i += 3) {
      const v = [list[split[i]!]!, list[split[i + 1]!]!, list[split[i + 2]!]!] as const;
      const [a, b, c] = v.map(p => points[p]!) as [Vec3, Vec3, Vec3];
      const x1 = distance(a, b);
      const ac = distance(a, c);
      const x2 = x1 > 1e-9 ? (x1 * x1 + ac * ac - distance(b, c) ** 2) / (2 * x1) : 0;
      const y2 = Math.sqrt(Math.max(0, ac * ac - x2 * x2));
      triangles.push({ v, x1, x2, y2, area: x1 * y2 / 2 });
    }
  }
  const loops: number[][] = [];
  const left = new Set(next.keys());
  for (const start of next.keys()) {
    if (!left.has(start)) continue;
    const loop: number[] = [];
    for (let p: number | undefined = start; p !== undefined && left.has(p); p = next.get(p)) { left.delete(p); loop.push(p); }
    loops.push(loop);
  }
  return { corners, points, triangles, loops, euler: points.length - (sides - inner) + faces.length };
}

/** How much a layout stretches: 1 = exact lengths everywhere, `Infinity` when a triangle folds over. */
function stretchOf(triangles: readonly Triangle[], uv: Float64Array) {
  let total = 0;
  let sum = 0;
  let largest = 0;
  for (const t of triangles) largest = Math.max(largest, t.area);
  for (const t of triangles) {
    // Slivers weigh nothing: their shape cannot be read.
    if (t.area <= largest * 1e-7) continue;
    const { max, min, det } = singular(t, uv);
    if (det <= 0) return Infinity;
    total += t.area;
    sum += t.area * Math.max(max, 1 / Math.max(min, 1e-6));
  }
  return total ? sum / total : 1;
}

/** Singular values of the map from a triangle's flat shape to the layout. */
function singular(t: Triangle, uv: Float64Array) {
  const [a, b, c] = t.v;
  const ux = (uv[b * 2]! - uv[a * 2]!) / t.x1;
  const vx = (uv[b * 2 + 1]! - uv[a * 2 + 1]!) / t.x1;
  const uy = (uv[c * 2]! - uv[a * 2]! - ux * t.x2) / t.y2;
  const vy = (uv[c * 2 + 1]! - uv[a * 2 + 1]! - vx * t.x2) / t.y2;
  const det = ux * vy - uy * vx;
  const p = Math.hypot(ux + vy, vx - uy) / 2;
  const q = Math.hypot(ux - vy, vx + uy) / 2;
  return { max: p + q, min: Math.abs(p - q), det, ux, uy, vx, vy };
}

/** Triangles put down one after the other at their true size: exact when the piece can lie flat. */
function unroll(piece: Piece) {
  const uv = new Float64Array(piece.points.length * 2);
  const put = new Uint8Array(piece.points.length);
  const sides = new Map<string, number[]>();
  const side = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
  const { triangles } = piece;
  triangles.forEach((t, i) => { for (let k = 0; k < 3; k++) { const key = side(t.v[k]!, t.v[(k + 1) % 3]!); const list = sides.get(key); if (list) list.push(i); else sides.set(key, [i]); } });
  let first = 0;
  triangles.forEach((t, i) => { if (t.area > triangles[first]!.area) first = i; });
  const start = triangles[first]!;
  uv.set([start.x1, 0], start.v[1] * 2);
  uv.set([start.x2, start.y2], start.v[2] * 2);
  for (const p of start.v) put[p] = 1;
  const done = new Uint8Array(triangles.length);
  done[first] = 1;
  const queue = [first];
  for (let at = 0; at < queue.length; at++) {
    const t = triangles[queue[at]!]!;
    for (let k = 0; k < 3; k++) for (const other of sides.get(side(t.v[k]!, t.v[(k + 1) % 3]!))!) {
      if (done[other]) continue;
      done[other] = 1;
      queue.push(other);
      const o = triangles[other]!;
      const free = o.v.findIndex(p => p !== t.v[k] && p !== t.v[(k + 1) % 3]);
      if (free < 0 || put[o.v[free]!]) continue;
      // Its other two corners are down: the third stands on their left, at its true place.
      const a = o.v[(free + 1) % 3]!;
      const b = o.v[(free + 2) % 3]!;
      const c = o.v[free]!;
      const ab = distance(piece.points[a]!, piece.points[b]!);
      const ac = distance(piece.points[a]!, piece.points[c]!);
      const along = ab > 1e-9 ? (ab * ab + ac * ac - distance(piece.points[b]!, piece.points[c]!) ** 2) / (2 * ab) : 0;
      const out = Math.sqrt(Math.max(0, ac * ac - along * along));
      const du = uv[b * 2]! - uv[a * 2]!;
      const dv = uv[b * 2 + 1]! - uv[a * 2 + 1]!;
      const l = Math.hypot(du, dv) || 1;
      uv[c * 2] = uv[a * 2]! + (du * along - dv * out) / l;
      uv[c * 2 + 1] = uv[a * 2 + 1]! + (dv * along + du * out) / l;
      put[c] = 1;
    }
  }
  return uv;
}

/** Symmetric weights between points, for the two solves below. */
interface Links { readonly start: Int32Array; readonly to: Int32Array; readonly weight: Float64Array; readonly sum: Float64Array }
function linksOf(piece: Piece, weigh: boolean): Links {
  const n = piece.points.length;
  const maps = Array.from({ length: n }, () => new Map<number, number>());
  const add = (a: number, b: number, w: number) => { maps[a]!.set(b, (maps[a]!.get(b) ?? 0) + w); maps[b]!.set(a, (maps[b]!.get(a) ?? 0) + w); };
  for (const t of piece.triangles) cotangents(t).forEach((cot, k) => add(t.v[(k + 1) % 3]!, t.v[(k + 2) % 3]!, weigh ? cot / 2 : 0));
  const start = new Int32Array(n + 1);
  maps.forEach((map, i) => { start[i + 1] = start[i]! + map.size; });
  const to = new Int32Array(start[n]!);
  const weight = new Float64Array(start[n]!);
  const sum = new Float64Array(n);
  maps.forEach((map, i) => { let at = start[i]!; for (const [j, w] of map) { to[at] = j; const value = weigh ? w : 1; weight[at++] = value; sum[i]! += value; } });
  return { start, to, weight, sum };
}

/** Cotangents of a triangle's angles at its three corners, kept positive and finite. */
function cotangents(t: Triangle) {
  const twice = Math.max(t.area * 2, 1e-12);
  const clamp = (value: number) => Math.min(100, Math.max(0.01, value / twice));
  return [clamp(t.x1 * t.x2), clamp(t.x1 * (t.x1 - t.x2)), clamp(t.x2 * (t.x2 - t.x1) + t.y2 * t.y2)] as const;
}

/** Solves (sum − links) x = right with the `fixed` points held, by conjugate gradient from `x`. */
function solve(links: Links, fixed: Uint8Array, right: Float64Array, x: Float64Array) {
  const n = fixed.length;
  const apply = (input: Float64Array, output: Float64Array) => {
    for (let i = 0; i < n; i++) {
      if (fixed[i]) { output[i] = 0; continue; }
      let value = links.sum[i]! * input[i]!;
      for (let k = links.start[i]!; k < links.start[i + 1]!; k++) value -= links.weight[k]! * input[links.to[k]!]!;
      output[i] = value;
    }
  };
  const r = new Float64Array(n);
  const p = new Float64Array(n);
  const q = new Float64Array(n);
  apply(x, q);
  let rz = 0;
  for (let i = 0; i < n; i++) {
    if (fixed[i]) continue;
    r[i] = right[i]! - q[i]!;
    p[i] = r[i]! / links.sum[i]!;
    rz += r[i]! * p[i]!;
  }
  const goal = rz * 1e-10 + 1e-24;
  for (let turn = 0; turn < 400 && rz > goal; turn++) {
    apply(p, q);
    let pq = 0;
    for (let i = 0; i < n; i++) pq += p[i]! * q[i]!;
    if (!(pq > 0)) break;
    const alpha = rz / pq;
    let after = 0;
    for (let i = 0; i < n; i++) {
      if (fixed[i]) continue;
      x[i]! += alpha * p[i]!;
      r[i]! -= alpha * q[i]!;
      after += r[i]! * r[i]! / links.sum[i]!;
    }
    const beta = after / rz;
    rz = after;
    for (let i = 0; i < n; i++) if (!fixed[i]) p[i] = r[i]! / links.sum[i]! + beta * p[i]!;
  }
}

/** The boundary on a circle, each inner point at the middle of its neighbours: nothing folds over. */
function onCircle(piece: Piece) {
  const n = piece.points.length;
  const loop = piece.loops[0]!;
  const area = piece.triangles.reduce((total, t) => total + t.area, 0);
  const radius = Math.sqrt(area / Math.PI);
  const lengths = loop.map((p, i) => distance(piece.points[p]!, piece.points[loop[(i + 1) % loop.length]!]!) || 1e-9);
  const around = lengths.reduce((total, l) => total + l, 0);
  const u = new Float64Array(n);
  const v = new Float64Array(n);
  const fixed = new Uint8Array(n);
  let turn = 0;
  loop.forEach((p, i) => {
    u[p] = Math.cos(turn * 2 * Math.PI) * radius;
    v[p] = Math.sin(turn * 2 * Math.PI) * radius;
    fixed[p] = 1;
    turn += lengths[i]! / around;
  });
  const links = linksOf(piece, false);
  const zero = new Float64Array(n);
  solve(links, fixed, zero, u);
  solve(links, fixed, zero, v);
  const uv = new Float64Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = u[i]!; uv[i * 2 + 1] = v[i]!; }
  return uv;
}

/** Brings a layout to the real lengths (as rigid as possible, Liu et al. 2008), one point held. */
function relax(piece: Piece, from: Float64Array, links: Links) {
  const n = piece.points.length;
  const u = new Float64Array(n);
  const v = new Float64Array(n);
  for (let i = 0; i < n; i++) { u[i] = from[i * 2]!; v[i] = from[i * 2 + 1]!; }
  const fixed = new Uint8Array(n);
  fixed[0] = 1;
  const uv = Float64Array.from(from);
  const used = piece.triangles.filter(t => t.area >= 1e-14).map(t => ({ t, cot: cotangents(t) }));
  const pull = (i: number, j: number, dx: number, dy: number, cot: number, cos: number, sin: number, ru: Float64Array, rv: Float64Array) => {
    const du = (cos * dx - sin * dy) * cot / 2;
    const dv = (sin * dx + cos * dy) * cot / 2;
    ru[i]! += du; rv[i]! += dv;
    ru[j]! -= du; rv[j]! -= dv;
  };
  const turns = n > 3000 ? 15 : 40;
  for (let turn = 0; turn < turns; turn++) {
    const ru = new Float64Array(n);
    const rv = new Float64Array(n);
    for (const { t, cot } of used) {
      const { ux, uy, vx, vy } = singular(t, uv);
      const l = Math.hypot(ux + vy, vx - uy);
      const cos = l > 1e-12 ? (ux + vy) / l : 1;
      const sin = l > 1e-12 ? (vx - uy) / l : 0;
      const [a, b, c] = t.v;
      pull(b, c, t.x1 - t.x2, -t.y2, cot[0], cos, sin, ru, rv);
      pull(c, a, t.x2, t.y2, cot[1], cos, sin, ru, rv);
      pull(a, b, -t.x1, 0, cot[2], cos, sin, ru, rv);
    }
    solve(links, fixed, ru, u);
    solve(links, fixed, rv, v);
    let moved = 0;
    for (let i = 0; i < n; i++) {
      moved = Math.max(moved, Math.abs(u[i]! - uv[i * 2]!), Math.abs(v[i]! - uv[i * 2 + 1]!));
      uv[i * 2] = u[i]!;
      uv[i * 2 + 1] = v[i]!;
    }
    // Lengths in metres: a tenth of a millimetre no longer shows.
    if (moved < 1e-5) break;
  }
  return uv;
}

/** Whether two triangles of a layout cover each other (touching sides do not count). */
function overlaps(piece: Piece, uv: Float64Array) {
  const list = piece.triangles.filter(t => t.area > 1e-14).map(t => {
    const q = t.v.map(p => [uv[p * 2]!, uv[p * 2 + 1]!] as const);
    return { q, x0: Math.min(q[0]![0], q[1]![0], q[2]![0]), x1: Math.max(q[0]![0], q[1]![0], q[2]![0]), y0: Math.min(q[0]![1], q[1]![1], q[2]![1]), y1: Math.max(q[0]![1], q[1]![1], q[2]![1]) };
  }).sort((a, b) => a.x0 - b.x0);
  const size = Math.max(...list.map(t => Math.max(t.x1 - t.x0, t.y1 - t.y0)), 1e-9);
  const slack = size * 1e-4;
  /** A side of `a` with all of `b` outside it. */
  const apart = (a: typeof list[number], b: typeof list[number]) => a.q.some((p, i) => {
    const r = a.q[(i + 1) % 3]!;
    const dx = r[0] - p[0];
    const dy = r[1] - p[1];
    const l = Math.hypot(dx, dy) || 1;
    return b.q.every(s => (dx * (s[1] - p[1]) - dy * (s[0] - p[0])) / l < slack);
  });
  for (let i = 0; i < list.length; i++) {
    const a = list[i]!;
    for (let j = i + 1; j < list.length && list[j]!.x0 < a.x1 - slack; j++) {
      const b = list[j]!;
      if (b.y0 < a.y1 - slack && b.y1 > a.y0 + slack && !apart(a, b) && !apart(b, a)) return true;
    }
  }
  return false;
}

/** Points inside a piece whose faces cannot lie flat around them (a box corner, a cone's tip), the worst first. */
function peaks(piece: Piece) {
  const angles = new Float64Array(piece.points.length);
  for (const t of piece.triangles) {
    const at = [Math.atan2(t.y2, t.x2), Math.atan2(t.y2, t.x1 - t.x2)] as const;
    angles[t.v[0]]! += at[0];
    angles[t.v[1]]! += at[1];
    angles[t.v[2]]! += Math.PI - at[0] - at[1];
  }
  for (const loop of piece.loops) for (const p of loop) angles[p] = 2 * Math.PI;
  const off = (p: number) => Math.abs(2 * Math.PI - angles[p]!);
  return Array.from(angles, (_, p) => p).filter(p => off(p) > PEAK).sort((a, b) => off(b) - off(a) || a - b);
}

/** The shortest line of edges from some points of a piece to others, kept to the back when it can be. */
function bridge(mesh: EditableMesh, piece: Piece, faces: readonly number[], cut: ReadonlySet<number>, from: readonly number[], to: ReadonlySet<number>) {
  const near = new Map<number, { to: number; key: number; length: number }[]>();
  let [low, high] = [Infinity, -Infinity];
  for (const p of piece.points) { low = Math.min(low, p[2]); high = Math.max(high, p[2]); }
  for (const face of faces) {
    const { verts } = mesh.faces[face]!;
    const list = piece.corners.get(face)!;
    verts.forEach((v, i) => {
      const j = (i + 1) % verts.length;
      const key = edgeKey(v, verts[j]!);
      if (cut.has(key)) return;
      const [a, b] = [piece.points[list[i]!]!, piece.points[list[j]!]!];
      const length = distance(a, b) * (1 + 0.05 * ((a[2] + b[2]) / 2 - low) / Math.max(high - low, 1e-9)) + 1e-9;
      for (const [p, q] of [[list[i]!, list[j]!], [list[j]!, list[i]!]] as const) { const steps = near.get(p); if (steps) steps.push({ to: q, key, length }); else near.set(p, [{ to: q, key, length }]); }
    });
  }
  const cost = new Map<number, number>(from.map(p => [p, 0]));
  const back = new Map<number, { from: number; key: number }>();
  const done = new Set<number>();
  for (;;) {
    let at: number | undefined;
    for (const [p, c] of cost) if (!done.has(p) && (at === undefined || c < cost.get(at)!)) at = p;
    if (at === undefined) return undefined;
    done.add(at);
    if (to.has(at)) {
      const path: number[] = [];
      for (let p = at; back.has(p); p = back.get(p)!.from) path.push(back.get(p)!.key);
      return path;
    }
    for (const step of near.get(at) ?? []) {
      const c = cost.get(at)! + step.length;
      if (c < (cost.get(step.to) ?? Infinity)) { cost.set(step.to, c); back.set(step.to, { from: at, key: step.key }); }
    }
  }
}

/** Two halves of a piece, grown from its two farthest faces; faces that look the same way stay together. */
function halves(mesh: EditableMesh, faces: readonly number[], cut: ReadonlySet<number>, edges: Map<number, number[]>) {
  const inside = new Set(faces);
  const centre = new Map(faces.map(face => {
    const { verts } = mesh.faces[face]!;
    const sum: Vec3 = [0, 0, 0];
    for (const v of verts) { const p = vertex(mesh, v); for (let k = 0; k < 3; k++) sum[k]! += p[k]! / verts.length; }
    return [face, sum] as const;
  }));
  const normal = new Map(faces.map(face => [face, faceNormal(mesh, mesh.faces[face]!)] as const));
  const near = new Map<number, { to: number; length: number }[]>(faces.map(face => [face, []]));
  for (const [key, pair] of edges) {
    if (cut.has(key) || pair.length !== 2 || !inside.has(pair[0]!) || !inside.has(pair[1]!)) continue;
    const [a, b] = pair as [number, number];
    const [m, n] = [normal.get(a)!, normal.get(b)!];
    const length = distance(centre.get(a)!, centre.get(b)!) * (1 + 2 * (1 - (m[0] * n[0] + m[1] * n[1] + m[2] * n[2]))) + 1e-9;
    near.get(a)!.push({ to: b, length });
    near.get(b)!.push({ to: a, length });
  }
  const reach = (from: number) => {
    const cost = new Map([[from, 0]]);
    const queue = [from];
    // Low-poly pieces: a plain relaxation queue is enough.
    for (let i = 0; i < queue.length; i++) for (const step of near.get(queue[i]!)!) {
      const c = cost.get(queue[i]!)! + step.length;
      if (c < (cost.get(step.to) ?? Infinity) - 1e-12) { cost.set(step.to, c); queue.push(step.to); }
    }
    return cost;
  };
  const farthest = (cost: Map<number, number>) => faces.reduce((best, face) => ((cost.get(face) ?? 0) > (cost.get(best) ?? 0) + 1e-9 ? face : best), faces[0]!);
  const one = farthest(reach(faces[0]!));
  const a = reach(one);
  const two = farthest(a);
  const b = reach(two);
  const first = faces.filter(face => a.get(face)! <= b.get(face)!);
  return [first, faces.filter(face => a.get(face)! > b.get(face)!)] as const;
}

interface Laid { readonly faces: readonly number[]; readonly uv: Float64Array; readonly piece: Piece }

/** Lays faces flat; those that cannot be as one piece are cut and laid again. */
function lay(mesh: EditableMesh, faces: readonly number[], cut: ReadonlySet<number>, limit: number, edges: Map<number, number[]>): Laid[] {
  let seams = cut;
  let piece = pieceOf(mesh, faces, seams, edges);
  for (let first = true; ; first = false) {
    let path: number[] | undefined;
    if (piece.loops.length > 1) path = bridge(mesh, piece, faces, seams, piece.loops[0]!, new Set(piece.loops.slice(1).flat()));
    else {
      const sharp = peaks(piece);
      // A closed shape opens between two of its corners, an open one from the corner to its side.
      if (sharp.length && !(first && sharp.length > PEAKS)) path = bridge(mesh, piece, faces, seams, [sharp[0]!], new Set(piece.loops[0] ?? sharp.slice(1)));
    }
    if (!path?.length) break;
    seams = new Set([...seams, ...path]);
    piece = pieceOf(mesh, faces, seams, edges);
  }
  if (piece.loops.length === 1 && piece.euler === 1) {
    let uv = unroll(piece);
    let stretch = stretchOf(piece.triangles, uv);
    if (stretch > 1 + 1e-5) {
      const links = linksOf(piece, true);
      const from = (start: Float64Array) => { const found = relax(piece, start, links); return { found, stretch: stretchOf(piece.triangles, found) }; };
      let best = from(uv);
      // Rolled out folded over itself: again from a circle, where nothing folds.
      if (best.stretch > limit) { const other = from(onCircle(piece)); if (other.stretch < best.stretch) best = other; }
      uv = best.found;
      stretch = best.stretch;
    }
    if (faces.length === 1 || (stretch <= limit && !overlaps(piece, uv))) return [{ faces, uv, piece }];
  } else if (faces.length === 1) return [{ faces, uv: unroll(piece), piece }];
  const parts = halves(mesh, faces, seams, edges);
  // Two faces that cannot be told apart: each alone.
  const split = parts[1].length ? parts : [faces.slice(0, 1), faces.slice(1)];
  return split.flatMap(half => groups(mesh, half, key => !seams.has(key), edges)).flatMap(half => lay(mesh, half, cut, limit, edges));
}

/** Turns a piece upright: up in the object (or its back, for a lying piece) is up in the image. */
function upright({ piece, uv }: Laid) {
  const lean = (height: (t: Triangle) => readonly [number, number, number]) => {
    let gu = 0;
    let gv = 0;
    for (const t of piece.triangles) {
      if (t.area < 1e-14) continue;
      const [a, b, c] = t.v;
      const [ha, hb, hc] = height(t);
      const [u1, v1, u2, v2] = [uv[b * 2]! - uv[a * 2]!, uv[b * 2 + 1]! - uv[a * 2 + 1]!, uv[c * 2]! - uv[a * 2]!, uv[c * 2 + 1]! - uv[a * 2 + 1]!];
      const det = u1 * v2 - u2 * v1;
      if (Math.abs(det) < 1e-14) continue;
      gu += t.area * ((hb - ha) * v2 - (hc - ha) * v1) / det;
      gv += t.area * ((hc - ha) * u1 - (hb - ha) * u2) / det;
    }
    return [gu, gv] as const;
  };
  const p = piece.points;
  const area = piece.triangles.reduce((total, t) => total + t.area, 0);
  let [gu, gv] = lean(t => [p[t.v[0]]![1], p[t.v[1]]![1], p[t.v[2]]![1]]);
  if (Math.hypot(gu, gv) < area * 0.2) {
    [gu, gv] = lean(t => {
      const [a, b, c] = [p[t.v[0]]!, p[t.v[1]]!, p[t.v[2]]!];
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) >= 0 ? -1 : 1;
      return [a[2] * up, b[2] * up, c[2] * up];
    });
  }
  const l = Math.hypot(gu, gv);
  if (l < 1e-9) return;
  const [cos, sin] = [gv / l, gu / l];
  for (let i = 0; i < uv.length; i += 2) [uv[i], uv[i + 1]] = [uv[i]! * cos - uv[i + 1]! * sin, uv[i]! * sin + uv[i + 1]! * cos];
}

// ——— Commands ———

/** Width over height of the image each zone (material) shows; 1 without one. */
export type ImageRatio = (material: number) => number;
const square: ImageRatio = () => 1;

/**
 * Lays the named faces flat, then packs every zone (material) they belong to in its image. `seams`:
 * the author's cuts; without them, sharp edges open (« Déplier »).
 */
export function unwrapFaces(mesh: EditableMesh, faceIds: Iterable<number>, seams?: ReadonlySet<number>, ratio: ImageRatio = square): EditableMesh {
  const wanted = new Set(faceIds);
  const faces = mesh.faces.flatMap((face, index) => (wanted.has(face.id) ? [index] : []));
  const edges = edgeFaces(mesh);
  const cut = new Set(seams ?? []);
  const sharp = Math.cos((SHARP_DEGREES * Math.PI) / 180);
  for (const [key, pair] of edges) {
    if (pair.length !== 2) continue;
    const [a, b] = [mesh.faces[pair[0]!]!, mesh.faces[pair[1]!]!];
    // Zones carry one image each; faces turned against each other cannot lie on the same side.
    if (a.material !== b.material || sameWay(a, b, key)) { cut.add(key); continue; }
    if (seams) continue;
    const [m, n] = [faceNormal(mesh, a), faceNormal(mesh, b)];
    if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < sharp) cut.add(key);
  }
  const next = new Map<number, number[]>();
  // Side by side until they are packed: a shared edge must not meet by chance.
  let aside = 0;
  for (const group of groups(mesh, faces, key => !cut.has(key), edges)) {
    for (const laid of lay(mesh, group, cut, seams ? STRETCH_MARKED : STRETCH_AUTO, edges)) {
      upright(laid);
      let [low, high] = [Infinity, -Infinity];
      for (let i = 0; i < laid.uv.length; i += 2) { low = Math.min(low, laid.uv[i]!); high = Math.max(high, laid.uv[i]!); }
      const shift = aside - low;
      aside += (high - low) * 1.1 + 1e-3;
      for (const face of laid.faces) {
        const wide = ratio(mesh.faces[face]!.material);
        next.set(face, laid.piece.corners.get(face)!.flatMap(p => [(laid.uv[p * 2]! + shift) / wide, laid.uv[p * 2 + 1]!]));
      }
    }
  }
  const flat: EditableMesh = { ...mesh, faces: mesh.faces.map((face, index) => (next.has(index) ? { ...face, uvs: next.get(index)! } : face)) };
  const zones = new Set(faces.map(index => mesh.faces[index]!.material));
  return packPieces(flat, flat.faces.filter(face => zones.has(face.material) && face.uvs).map(face => face.id), ratio);
}

const sameWay = (a: MeshFace, b: MeshFace, key: number) => {
  const [p, q] = edgeEnds(key);
  const forward = (face: MeshFace) => face.verts[(cornerAt(face, p) + 1) % face.verts.length] === q;
  return forward(a) === forward(b);
};

/** Cuts (`open`) or joins the chosen edges and lays the pieces they touch flat again. */
export function changeSeams(mesh: EditableMesh, edges: Iterable<number>, open: boolean, ratio: ImageRatio = square): EditableMesh {
  const chosen = new Set(edges);
  const adjacency = edgeFaces(mesh);
  const before = seamsOf(mesh);
  const seams = new Set(before);
  for (const key of chosen) if (open) seams.add(key); else seams.delete(key);
  // What held together before or holds together now, around the chosen edges.
  const touched = new Set([...chosen].flatMap(key => adjacency.get(key) ?? []));
  const all = mesh.faces.map((_, index) => index);
  const around = groups(mesh, all, key => !before.has(key) || !seams.has(key), adjacency).filter(group => group.some(face => touched.has(face)));
  const made = unwrapFaces(mesh, around.flat().map(index => mesh.faces[index]!.id), seams, ratio);
  return markSeams(made, seams);
}

/** Changes the UVs of the named faces, corner by corner. */
export function mapUv(mesh: EditableMesh, faceIds: Iterable<number>, change: (u: number, v: number, face: MeshFace) => readonly [number, number]): EditableMesh {
  const wanted = new Set(faceIds);
  const made = {
    ...mesh, faces: mesh.faces.map(face => {
      if (!wanted.has(face.id) || !face.uvs) return face;
      const uvs: number[] = [];
      for (let i = 0; i < face.uvs.length; i += 2) uvs.push(...change(face.uvs[i]!, face.uvs[i + 1]!, face).map(value => quantize(Math.min(1000, Math.max(-1000, value)))));
      return { ...face, uvs };
    }),
  };
  const seams = marked.get(mesh);
  return seams ? markSeams(made, seams) : made;
}

export interface UvBox { readonly u0: number; readonly v0: number; readonly u1: number; readonly v1: number }
export function uvBox(mesh: EditableMesh, faceIds: Iterable<number>): UvBox | undefined {
  const wanted = new Set(faceIds);
  let [u0, v0, u1, v1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const face of mesh.faces) {
    if (!wanted.has(face.id) || !face.uvs) continue;
    for (let i = 0; i < face.uvs.length; i += 2) {
      u0 = Math.min(u0, face.uvs[i]!); u1 = Math.max(u1, face.uvs[i]!);
      v0 = Math.min(v0, face.uvs[i + 1]!); v1 = Math.max(v1, face.uvs[i + 1]!);
    }
  }
  return u0 <= u1 ? { u0, v0, u1, v1 } : undefined;
}

/** The whole pieces that hold the named faces. */
export function piecesWith(mesh: EditableMesh, faceIds: Iterable<number>) {
  const wanted = new Set(faceIds);
  return uvPieces(mesh).filter(piece => piece.some(face => wanted.has(face)));
}

/** « Tourner » (a quarter turn to the left) or « Miroir », each piece about its own centre. */
export function turnPieces(mesh: EditableMesh, faceIds: Iterable<number>, how: 'turn' | 'mirror', ratio: ImageRatio = square) {
  return piecesWith(mesh, faceIds).reduce((current, piece) => {
    const box = uvBox(current, piece)!;
    const [cu, cv] = [(box.u0 + box.u1) / 2, (box.v0 + box.v1) / 2];
    return mapUv(current, piece, (u, v, face) => {
      const wide = ratio(face.material);
      return how === 'mirror' ? [2 * cu - u, v] : [cu - (v - cv) / wide, cv + (u - cu) * wide];
    });
  }, mesh);
}

/** « Toute l'image »: each piece covers the image once, stretched to its box. */
export function fillPieces(mesh: EditableMesh, faceIds: Iterable<number>) {
  return piecesWith(mesh, faceIds).reduce((current, piece) => {
    const box = uvBox(current, piece)!;
    return mapUv(current, piece, (u, v) => [(u - box.u0) / Math.max(box.u1 - box.u0, 1e-9), (v - box.v0) / Math.max(box.v1 - box.v0, 1e-9)]);
  }, mesh);
}

/** Space left around each piece, in shares of the image's height. */
const GAP = 0.015;

/**
 * « Ranger »: the whole pieces of the named faces side by side in the image of their zone, without
 * turning them, at the same scale (metres), as large as they fit.
 */
export function packPieces(mesh: EditableMesh, faceIds: Iterable<number>, ratio: ImageRatio = square) {
  const zone = new Map(mesh.faces.map(face => [face.id, face.material]));
  const zones = new Map<number, number[][]>();
  for (const piece of piecesWith(mesh, faceIds)) { const at = zone.get(piece[0]!)!; const list = zones.get(at); if (list) list.push(piece); else zones.set(at, [piece]); }
  const place = new Map<number, (u: number, v: number) => [number, number]>();
  for (const [material, pieces] of zones) {
    const wide = ratio(material);
    const items = pieces.map(piece => {
      // The scale of the object, whatever the piece was stretched to; its proportions are kept.
      const box = uvBox(mesh, piece)!;
      const { real, flat } = areas(mesh, piece);
      const scale = flat > 1e-12 ? Math.sqrt(real / (flat * wide)) : 1;
      return { piece, box, scale, w: (box.u1 - box.u0) * scale * wide, h: (box.v1 - box.v0) * scale };
    }).sort((a, b) => b.h - a.h || b.w - a.w || a.piece[0]! - b.piece[0]!);
    const widest = Math.max(...items.map(item => item.w));
    const total = items.reduce((sum, item) => sum + item.w, 0);
    let best: { size: number; at: { x: number; y: number }[]; w: number; h: number; gap: number } | undefined;
    for (let step = 0; step <= 40; step++) {
      const width = widest + (total * 1.1 - widest) * (step / 40) ** 2;
      // The gap follows the size of the image: found from a first packing without it.
      let gap = 0;
      for (let round = 0; round < 3; round++) {
        const shelf = shelves(items, width, gap);
        const size = Math.max(shelf.w / wide, shelf.h);
        if (round === 2 && (!best || size < best.size - 1e-9)) best = { size, ...shelf, gap };
        gap = size * GAP;
      }
    }
    const { size, at, w, h } = best!;
    const s = Math.max(size, 1e-9);
    items.forEach((item, i) => {
      // Centred in what the image leaves.
      const x = at[i]!.x + (s * wide - w) / 2;
      const y = at[i]!.y + (s - h) / 2;
      for (const face of item.piece) place.set(face, (u, v) => [((u - item.box.u0) * item.scale * wide + x) / (s * wide), ((v - item.box.v0) * item.scale + y) / s]);
    });
  }
  return mapUv(mesh, place.keys(), (u, v, face) => place.get(face.id)!(u, v));
}

/** Pieces in rows, each new one on the first row with room, under a lower one when it fits there. */
function shelves(items: readonly { w: number; h: number }[], width: number, gap: number) {
  const free: { x: number; y: number; w: number; h: number }[] = [{ x: 0, y: 0, w: width + 1e-9, h: Infinity }];
  let [w, h] = [0, 0];
  const at = items.map(item => {
    const index = free.findIndex(space => item.w <= space.w && item.h <= space.h);
    const space = free[index]!;
    // What stays beside the piece (its height), then what stays above.
    free.splice(index, 1,
      { x: space.x + item.w + gap, y: space.y, w: space.w - item.w - gap, h: item.h },
      { x: space.x, y: space.y + item.h + gap, w: space.w, h: space.h - item.h - gap });
    w = Math.max(w, space.x + item.w);
    h = Math.max(h, space.y + item.h);
    return { x: space.x, y: space.y };
  });
  return { at, w, h };
}

/** Area of a piece on the object (m²) and in the image. */
function areas(mesh: EditableMesh, faceIds: readonly number[]) {
  const wanted = new Set(faceIds);
  let real = 0;
  let flat = 0;
  for (const face of mesh.faces) {
    if (!wanted.has(face.id) || !face.uvs) continue;
    const split = triangulateFace(mesh, face.verts);
    for (let i = 0; i < split.length; i += 3) {
      const [a, b, c] = [split[i]!, split[i + 1]!, split[i + 2]!];
      const [p, q, r] = [vertex(mesh, face.verts[a]!), vertex(mesh, face.verts[b]!), vertex(mesh, face.verts[c]!)];
      const [x, y, z] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const [k, l, m] = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      real += Math.hypot(y * m - z * l, z * k - x * m, x * l - y * k) / 2;
      const uv = face.uvs;
      flat += Math.abs((uv[b * 2]! - uv[a * 2]!) * (uv[c * 2 + 1]! - uv[a * 2 + 1]!) - (uv[c * 2]! - uv[a * 2]!) * (uv[b * 2 + 1]! - uv[a * 2 + 1]!)) / 2;
    }
  }
  return { real, flat };
}

/** How far an image is stretched on the named faces, in percent (0: its proportions everywhere). */
export function uvStretch(mesh: EditableMesh, faceIds: Iterable<number>, ratio: ImageRatio = square) {
  const wanted = new Set(faceIds);
  let total = 0;
  let sum = 0;
  for (const face of mesh.faces) {
    if (!wanted.has(face.id) || !face.uvs) continue;
    const wide = ratio(face.material);
    const split = triangulateFace(mesh, face.verts);
    for (let i = 0; i < split.length; i += 3) {
      const local = [split[i]!, split[i + 1]!, split[i + 2]!] as const;
      const [a, b, c] = local.map(k => vertex(mesh, face.verts[k]!)) as [Vec3, Vec3, Vec3];
      const x1 = distance(a, b);
      const ac = distance(a, c);
      if (x1 < 1e-9) continue;
      const x2 = (x1 * x1 + ac * ac - distance(b, c) ** 2) / (2 * x1);
      const y2 = Math.sqrt(Math.max(0, ac * ac - x2 * x2));
      const area = x1 * y2 / 2;
      if (area < 1e-12) continue;
      const flat = Float64Array.from(local.flatMap(k => [face.uvs![k * 2]! * wide, face.uvs![k * 2 + 1]!]));
      const { max, min } = singular({ v: [0, 1, 2], x1, x2, y2, area }, flat);
      total += area;
      sum += area * Math.min(100, max / Math.max(min, 1e-9));
    }
  }
  return total ? Math.round((sum / total - 1) * 100) : 0;
}
