import { faceNormal, type EditableMesh } from './mesh';

/**
 * Skeleton weights of an edited shape (docs/225, ADR 0321): each of its points takes those of the
 * original surface under it. A point nobody moved finds its own weights back exactly; a cut, an
 * extrusion or a piece added follows the surface nearest to it.
 */
export interface WeightedSurface {
  readonly positions: ArrayLike<number>;
  /** Three points per triangle. */
  readonly indices: ArrayLike<number>;
  /** Four bones and their shares per point. */
  readonly joints: ArrayLike<number>;
  readonly weights: ArrayLike<number>;
}

type P = readonly [number, number, number];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Shares of a, b and c at the point of the triangle nearest to p (Ericson, Real-Time Collision Detection § 5.1.5). */
export function nearestShares(p: P, a: P, b: P, c: P): P {
  const ab = sub(b, a);
  const ac = sub(c, a);
  const ap = sub(p, a);
  const d1 = dot(ab, ap);
  const d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = sub(p, b);
  const d3 = dot(ab, bp);
  const d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = sub(p, c);
  const d5 = dot(ab, cp);
  const d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return [0, 1 - w, w]; }
  const sum = va + vb + vc;
  return sum ? [va / sum, vb / sum, vc / sum] : [1, 0, 0];
}

export function transferWeights(mesh: EditableMesh, surface: WeightedSurface): { joints: Uint16Array; weights: Float32Array } {
  const { positions, indices } = surface;
  const at = (v: number): P => [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
  const count = Math.floor(indices.length / 3);
  // Per triangle: its middle, its reach from there, its normal.
  const balls = new Float64Array(count * 7);
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let t = 0; t < count; t++) {
    const [a, b, c] = [at(indices[t * 3]!), at(indices[t * 3 + 1]!), at(indices[t * 3 + 2]!)];
    const m: P = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    const u = sub(b, a);
    const v = sub(c, a);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
    balls.set([...m, Math.max(...[a, b, c].map(p => Math.hypot(...sub(p, m)))), n[0]! / length, n[1]! / length, n[2]! / length], t * 7);
    for (const p of [a, b, c]) for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k]!, p[k]!); high[k] = Math.max(high[k]!, p[k]!); }
  }
  // Two pieces that touch: a point is looked for slightly inside its own faces, and a surface
  // turned the other way counts as a hundredth of the model further.
  const turned = (Math.hypot(high[0]! - low[0]!, high[1]! - low[1]!, high[2]! - low[2]!) / 100) ** 2;
  const vertices = mesh.positions.length / 3;
  const inward = new Float64Array(vertices * 3);
  const facing = new Float64Array(vertices * 3);
  const uses = new Uint32Array(vertices);
  for (const face of mesh.faces) {
    const n = faceNormal(mesh, face);
    for (let k = 0; k < 3; k++) {
      const middle = face.verts.reduce((total, v) => total + mesh.positions[v * 3 + k]!, 0) / face.verts.length;
      for (const v of face.verts) { inward[v * 3 + k]! += middle; facing[v * 3 + k]! += n[k]!; }
    }
    for (const v of face.verts) uses[v]!++;
  }
  const joints = new Uint16Array(vertices * 4);
  const weights = new Float32Array(vertices * 4);
  let guess = 0;
  for (let v = 0; v < vertices; v++) {
    if (!uses[v]) { weights[v * 4] = 1; continue; }
    const own: P = [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!];
    const q = own.map((value, k) => value + (inward[v * 3 + k]! / uses[v]! - value) * 0.02) as unknown as P;
    const length = Math.hypot(facing[v * 3]!, facing[v * 3 + 1]!, facing[v * 3 + 2]!) || 1;
    const n: P = [facing[v * 3]! / length, facing[v * 3 + 1]! / length, facing[v * 3 + 2]! / length];
    let best = Infinity;
    let found = guess;
    const look = (t: number) => {
      const o = t * 7;
      const reach = Math.hypot(q[0] - balls[o]!, q[1] - balls[o + 1]!, q[2] - balls[o + 2]!) - balls[o + 3]!;
      if (reach > 0 && reach * reach >= best) return;
      const [a, b, c] = [at(indices[t * 3]!), at(indices[t * 3 + 1]!), at(indices[t * 3 + 2]!)];
      const s = nearestShares(q, a, b, c);
      const d = Math.hypot(...[0, 1, 2].map(k => a[k]! * s[0] + b[k]! * s[1] + c[k]! * s[2] - q[k]!));
      const cost = d * d + turned * (1 - Math.max(0, n[0] * balls[o + 4]! + n[1] * balls[o + 5]! + n[2] * balls[o + 6]!));
      if (cost < best) { best = cost; found = t; }
    };
    // Neighbours follow each other in the list: starting from the last one found rules most out.
    if (count) look(guess);
    for (let t = 0; t < count; t++) look(t);
    guess = found;
    const corners = [0, 1, 2].map(k => indices[found * 3 + k]!);
    const shares = nearestShares(own, at(corners[0]!), at(corners[1]!), at(corners[2]!));
    const sums = new Map<number, number>();
    corners.forEach((corner, k) => {
      for (let i = 0; i < 4; i++) {
        const weight = surface.weights[corner * 4 + i]! * shares[k]!;
        if (weight > 0) sums.set(surface.joints[corner * 4 + i]!, (sums.get(surface.joints[corner * 4 + i]!) ?? 0) + weight);
      }
    });
    const kept = [...sums].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4);
    const total = kept.reduce((sum, [, weight]) => sum + weight, 0);
    if (!total) weights[v * 4] = 1;
    kept.forEach(([joint, weight], i) => { joints[v * 4 + i] = joint; weights[v * 4 + i] = weight / total; });
  }
  return { joints, weights };
}
