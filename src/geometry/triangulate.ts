import { newell, type EditableMesh, type Vec3 } from './mesh';

/**
 * Deterministic triangulation of one face (docs/49 § 6.3). Triangles and quads are split along
 * their first diagonal, or the shorter one for a non-planar quad (the same split every time for
 * the same positions). Larger polygons are ear-clipped in the plane of their Newell normal,
 * starting from the first corner: same input, same triangles, so compiled data and exports are
 * reproducible.
 *
 * Returns corner indices (positions in `face.verts`), three per triangle, wound like the face.
 */
export function triangulateFace(mesh: Pick<EditableMesh, 'positions'>, verts: readonly number[]): number[] {
  const n = verts.length;
  if (n < 3) return [];
  if (n === 3) return [0, 1, 2];
  if (n === 4) {
    const p = (corner: number): Vec3 => {
      const i = verts[corner]! * 3;
      return [mesh.positions[i]!, mesh.positions[i + 1]!, mesh.positions[i + 2]!];
    };
    const d02 = distance(p(0), p(2));
    const d13 = distance(p(1), p(3));
    // A concave quad must be split through its reflex corner; ear clipping finds it.
    if (convexQuad(mesh, verts)) return d13 < d02 - 1e-9 ? [0, 1, 3, 1, 2, 3] : [0, 1, 2, 0, 2, 3];
  }
  return earClip(mesh, verts);
}

function distance(a: Vec3, b: Vec3) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** 2D projection of a face on the plane most aligned with its normal, keeping its winding. */
function project(mesh: Pick<EditableMesh, 'positions'>, verts: readonly number[]) {
  const normal = newell(mesh, verts);
  const ax = Math.abs(normal[0]);
  const ay = Math.abs(normal[1]);
  const az = Math.abs(normal[2]);
  // Drop the dominant axis; flip one coordinate so the polygon stays counter-clockwise.
  const [u, v, sign] = az >= ax && az >= ay ? [0, 1, Math.sign(normal[2]) || 1] : ax >= ay ? [1, 2, Math.sign(normal[0]) || 1] : [2, 0, Math.sign(normal[1]) || 1];
  const points: [number, number][] = verts.map(index => [mesh.positions[index * 3 + u]!, mesh.positions[index * 3 + v]! * sign]);
  return points;
}

const orient = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

function convexQuad(mesh: Pick<EditableMesh, 'positions'>, verts: readonly number[]) {
  const points = project(mesh, verts);
  for (let i = 0; i < 4; i++) if (orient(points[i]!, points[(i + 1) % 4]!, points[(i + 2) % 4]!) <= 0) return false;
  return true;
}

function inside(p: readonly [number, number], a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]) {
  return orient(a, b, p) >= -1e-12 && orient(b, c, p) >= -1e-12 && orient(c, a, p) >= -1e-12;
}

function earClip(mesh: Pick<EditableMesh, 'positions'>, verts: readonly number[]) {
  const points = project(mesh, verts);
  const remaining = verts.map((_, index) => index);
  const triangles: number[] = [];
  let guard = remaining.length * remaining.length;
  let i = 0;
  while (remaining.length > 3 && guard-- > 0) {
    const count = remaining.length;
    const prev = remaining[(i + count - 1) % count]!;
    const curr = remaining[i % count]!;
    const next = remaining[(i + 1) % count]!;
    const a = points[prev]!;
    const b = points[curr]!;
    const c = points[next]!;
    let ear = orient(a, b, c) > 1e-14;
    if (ear) {
      for (const other of remaining) {
        if (other === prev || other === curr || other === next) continue;
        if (inside(points[other]!, a, b, c)) { ear = false; break; }
      }
    }
    if (ear) {
      triangles.push(prev, curr, next);
      remaining.splice(i % count, 1);
      i = Math.max(0, (i % count) - 1);
    } else i = (i + 1) % count;
  }
  if (remaining.length === 3) triangles.push(remaining[0]!, remaining[1]!, remaining[2]!);
  else {
    // Degenerate or self-intersecting polygon: a fan keeps every corner (diagnostics report it).
    triangles.length = 0;
    for (let k = 1; k < verts.length - 1; k++) triangles.push(0, k, k + 1);
  }
  return triangles;
}

/** Triangles of a whole mesh (cheap count for budgets: n − 2 per face). */
export function triangleCount(mesh: Pick<EditableMesh, 'faces'>) {
  let total = 0;
  for (const face of mesh.faces) total += Math.max(0, face.verts.length - 2);
  return total;
}
