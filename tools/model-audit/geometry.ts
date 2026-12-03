/**
 * Exact audit of meshes made of convex primitives (the kit mesher: boxes, frustums, prisms).
 *
 * For every flat face of every primitive it computes what the other primitives leave visible:
 *  - a face entirely inside the union of the other solids is hidden: removing it changes no pixel
 *    (nor any shadow: the union stays closed);
 *  - two faces on the same plane, looking the same way and overlapping, fight for the depth
 *    buffer (z-fighting). The smaller one is the detail meant to be seen: it wins.
 *
 * Pure functions, no three.js: lengths in metres.
 */
export type V3 = [number, number, number];

export interface Soup {
  /** Rigid group: primitives only hide one another inside the same group. */
  readonly group: number;
  /** Material role (`body`, `light`…): two parts never share a material. */
  readonly part: string;
  readonly positions: ArrayLike<number>;
  /** Per-vertex linear colours, or one colour for the whole soup. */
  readonly colors?: ArrayLike<number>;
  readonly color?: readonly [number, number, number];
  /** Triangle ranges of each primitive; `solid` ones are closed convex volumes. */
  readonly prims: readonly { readonly start: number; readonly end: number; readonly solid: boolean }[];
}

export interface Conflict {
  /** `exact`: same plane. `near`: less than NEAR apart (fights at a distance). */
  readonly kind: 'exact' | 'near';
  readonly gap: number;
  readonly area: number;
  /** Colours or materials differ: the flicker shows. */
  readonly visible: boolean;
  /** Solved by removing the fully covered face. */
  readonly solved: boolean;
  readonly polygons: V3[][];
}

export interface Audit {
  readonly triangles: number;
  readonly positions: Float32Array;
  readonly colors: Float32Array;
  /** Per triangle: 0 kept, 1 hidden (removed without any visible change). */
  readonly hidden: Uint8Array;
  /** Per triangle: index of its part in `parts`. */
  readonly part: Uint8Array;
  readonly parts: string[];
  readonly kept: number;
  readonly primitives: number;
  /** Share of the kept surface that is still covered by another solid (overdraw). */
  readonly coveredShare: number;
  readonly conflicts: Conflict[];
  /** Primitives smaller than 4 % of the model diagonal, and their triangles. */
  readonly tiny: { primitives: number; triangles: number };
  readonly bounds: { min: V3; max: V3 };
}

const EPS = 1e-6;
/** Faces closer than this (and not on the same plane) fight at a distance: 0.5 mm. */
export const NEAR = 5e-4;
/** A strip thinner than this is not a visible piece (10 µm). */
const SLIVER = 1e-5;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

interface Plane { n: V3; d: number }

function polygonArea(poly: readonly V3[]) {
  let sum: V3 = [0, 0, 0];
  for (let i = 1; i + 1 < poly.length; i++) {
    const c = cross(sub(poly[i]!, poly[0]!), sub(poly[i + 1]!, poly[0]!));
    sum = [sum[0] + c[0], sum[1] + c[1], sum[2] + c[2]];
  }
  return Math.hypot(...sum) / 2;
}

function perimeter(poly: readonly V3[]) {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) sum += Math.hypot(...sub(poly[(i + 1) % poly.length]!, poly[i]!));
  return sum;
}

/** A piece too thin to be seen (or empty). */
function negligible(poly: readonly V3[]) {
  if (poly.length < 3) return true;
  const area = polygonArea(poly);
  return area < 1e-12 || 2 * area / perimeter(poly) < SLIVER;
}

/** Splits a convex polygon by a plane: `front` is strictly outside (n·p > d), `back` the rest. */
function split(poly: readonly V3[], plane: Plane): { front: V3[]; back: V3[] } {
  const side = poly.map(p => {
    const s = dot(plane.n, p) - plane.d;
    return Math.abs(s) <= EPS ? 0 : s;
  });
  if (side.every(s => s <= 0)) return { front: [], back: [...poly] };
  if (side.every(s => s >= 0)) return { front: [...poly], back: side.some(s => s === 0) ? poly.filter((_, i) => side[i] === 0) : [] };
  const front: V3[] = [];
  const back: V3[] = [];
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    const [a, b, sa, sb] = [poly[i]!, poly[j]!, side[i]!, side[j]!];
    if (sa >= 0) front.push(a);
    if (sa <= 0) back.push(a);
    if ((sa > 0 && sb < 0) || (sa < 0 && sb > 0)) {
      const cut = lerp(a, b, sa / (sa - sb));
      front.push(cut);
      back.push(cut);
    }
  }
  return { front, back };
}

/** `poly` minus a convex solid: convex pieces left outside, or `poly` itself when untouched. */
function subtract(poly: V3[], planes: readonly Plane[]): V3[][] {
  let inside: V3[] = poly;
  const outside: V3[][] = [];
  for (const plane of planes) {
    const { front, back } = split(inside, plane);
    if (!negligible(front)) outside.push(front);
    inside = back;
    if (negligible(inside)) return [poly];
  }
  return outside;
}

/** Intersection of two convex polygons of the same plane (normal `n`). */
function intersect(a: readonly V3[], b: readonly V3[], n: V3): V3[] {
  let result: V3[] = [...a];
  const centre = b.reduce<V3>((sum, p) => [sum[0] + p[0] / b.length, sum[1] + p[1] / b.length, sum[2] + p[2] / b.length], [0, 0, 0]);
  for (let i = 0; i < b.length && result.length >= 3; i++) {
    const p = b[i]!;
    const q = b[(i + 1) % b.length]!;
    let out = cross(sub(q, p), n);
    const length = Math.hypot(...out);
    if (length < 1e-12) continue;
    out = [out[0] / length, out[1] / length, out[2] / length];
    if (dot(out, sub(centre, p)) > 0) out = [-out[0], -out[1], -out[2]];
    result = split(result, { n: out, d: dot(out, p) }).back;
  }
  return result;
}

/** Convex hull of coplanar points, ordered around `n`. */
function hull(points: readonly V3[], n: V3): V3[] {
  const helper: V3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u = cross(n, helper);
  const lu = Math.hypot(...u);
  u = [u[0] / lu, u[1] / lu, u[2] / lu];
  const v = cross(n, u);
  const flat = points.map(p => ({ p, x: dot(p, u), y: dot(p, v) })).sort((a, b) => a.x - b.x || a.y - b.y);
  const unique = flat.filter((point, i) => i === 0 || Math.abs(point.x - flat[i - 1]!.x) > 1e-9 || Math.abs(point.y - flat[i - 1]!.y) > 1e-9);
  if (unique.length < 3) return unique.map(point => point.p);
  const turn = (o: typeof flat[0], a: typeof flat[0], b: typeof flat[0]) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const build = (list: typeof flat) => {
    const chain: typeof flat = [];
    for (const point of list) {
      while (chain.length >= 2 && turn(chain[chain.length - 2]!, chain[chain.length - 1]!, point) <= 1e-14) chain.pop();
      chain.push(point);
    }
    chain.pop();
    return chain;
  };
  return [...build(unique), ...build([...unique].reverse())].map(point => point.p);
}

interface Face {
  prim: number;
  plane: Plane;
  poly: V3[];
  area: number;
  tris: number[];
  color: V3;
  part: number;
  /** Visible pieces when only true containment hides (same-plane faces ignored). */
  strict: V3[][];
  /** Visible pieces once same-plane winners also cover it. */
  pieces: V3[][];
  removed: boolean;
}

interface Prim {
  id: number;
  group: number;
  solid: boolean;
  planes: Plane[];
  faces: Face[];
  min: V3;
  max: V3;
  triangles: number;
}

const sameColor = (a: V3, b: V3) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-4;

export function audit(soups: readonly Soup[]): Audit {
  const total = soups.reduce((sum, soup) => sum + soup.positions.length / 9, 0);
  const positions = new Float32Array(total * 9);
  const colors = new Float32Array(total * 3);
  const partOf = new Uint8Array(total);
  const parts: string[] = [];
  const prims: Prim[] = [];
  const precise: V3[][] = [];
  const min: V3 = [Infinity, Infinity, Infinity];
  const max: V3 = [-Infinity, -Infinity, -Infinity];
  let base = 0;
  for (const soup of soups) {
    let part = parts.indexOf(soup.part);
    if (part < 0) part = parts.push(soup.part) - 1;
    const count = soup.positions.length / 9;
    for (let t = 0; t < count; t++) {
      const tri: V3[] = [];
      for (let k = 0; k < 3; k++) {
        const o = t * 9 + k * 3;
        const p: V3 = [soup.positions[o]!, soup.positions[o + 1]!, soup.positions[o + 2]!];
        tri.push(p);
        for (let axis = 0; axis < 3; axis++) {
          positions[(base + t) * 9 + k * 3 + axis] = p[axis]!;
          min[axis] = Math.min(min[axis]!, p[axis]!);
          max[axis] = Math.max(max[axis]!, p[axis]!);
        }
      }
      precise.push(tri);
      const color = soup.colors ? [soup.colors[t * 9]!, soup.colors[t * 9 + 1]!, soup.colors[t * 9 + 2]!] : soup.color ?? [0.5, 0.5, 0.5];
      colors.set(color, (base + t) * 3);
      partOf[base + t] = part;
    }
    for (const range of soup.prims) {
      if (range.end <= range.start) continue;
      const prim: Prim = { id: prims.length, group: soup.group, solid: range.solid, planes: [], faces: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], triangles: range.end - range.start };
      const groups: number[][] = [];
      for (let t = base + range.start; t < base + range.end; t++) {
        const [a, b, c] = precise[t]!;
        for (const p of [a!, b!, c!]) for (let axis = 0; axis < 3; axis++) {
          prim.min[axis] = Math.min(prim.min[axis]!, p[axis]!);
          prim.max[axis] = Math.max(prim.max[axis]!, p[axis]!);
        }
        let n = cross(sub(b!, a!), sub(c!, a!));
        const length = Math.hypot(...n);
        if (length < 1e-14) continue;
        n = [n[0] / length, n[1] / length, n[2] / length];
        const d = dot(n, a!);
        let index = prim.planes.findIndex(plane => dot(plane.n, n) > 1 - 1e-9 && Math.abs(plane.d - d) < EPS);
        if (index < 0) {
          index = prim.planes.push({ n, d }) - 1;
          groups.push([]);
        }
        groups[index]!.push(t);
      }
      prim.faces = groups.map((tris, index) => {
        const plane = prim.planes[index]!;
        const poly = hull(tris.flatMap(t => precise[t]!), plane.n);
        const color: V3 = [colors[tris[0]! * 3]!, colors[tris[0]! * 3 + 1]!, colors[tris[0]! * 3 + 2]!];
        return { prim: prim.id, plane, poly, area: polygonArea(poly), tris, color, part, strict: [], pieces: [], removed: false };
      });
      prims.push(prim);
    }
    base += count;
  }

  const overlaps = (a: Prim, b: Prim) => [0, 1, 2].every(k => a.min[k]! <= b.max[k]! + EPS && b.min[k]! <= a.max[k]! + EPS);
  /** At equal depth the smaller face is the detail: it wins; ties go to the later primitive. */
  const loses = (face: Face, other: Face) => {
    const tolerance = 1e-9 + 1e-6 * Math.max(face.area, other.area);
    if (face.area > other.area + tolerance) return true;
    if (face.area < other.area - tolerance) return false;
    return face.prim < other.prim;
  };

  for (const prim of prims) {
    const others = prims.filter(other => other !== prim && other.solid && other.group === prim.group && overlaps(prim, other));
    for (const face of prim.faces) {
      let strict: V3[][] = [face.poly];
      let pieces: V3[][] = [face.poly];
      for (const other of others) {
        const twin = other.faces.find(candidate => dot(candidate.plane.n, face.plane.n) > 1 - 1e-9 && Math.abs(candidate.plane.d - face.plane.d) < EPS);
        if (!twin) strict = strict.flatMap(piece => subtract(piece, other.planes));
        if (!twin || loses(face, twin)) pieces = pieces.flatMap(piece => subtract(piece, other.planes));
      }
      face.strict = strict;
      face.pieces = pieces;
      face.removed = pieces.length === 0;
    }
  }

  const conflicts: Conflict[] = [];
  const faces = prims.flatMap(prim => prim.faces.map(face => ({ face, prim })));
  for (let i = 0; i < faces.length; i++) {
    for (let j = i + 1; j < faces.length; j++) {
      const { face: a, prim: pa } = faces[i]!;
      const { face: b, prim: pb } = faces[j]!;
      if (pa === pb || pa.group !== pb.group || !overlaps(pa, pb)) continue;
      if (dot(a.plane.n, b.plane.n) < 1 - 1e-9) continue;
      const gap = Math.abs(a.plane.d - b.plane.d);
      if (gap >= NEAR) continue;
      const exact = gap < EPS;
      let shared: V3[][];
      if (exact) {
        // Both at the same depth: where neither is hidden by a true containment.
        shared = a.strict.flatMap(p => b.strict.map(q => intersect(p, q, a.plane.n)));
      } else {
        // The outer face is drawn just above the inner one.
        const [outer, inner] = a.plane.d > b.plane.d ? [a, b] : [b, a];
        if (outer.removed || inner.removed) continue;
        shared = outer.pieces.map(p => intersect(p, inner.poly, a.plane.n));
      }
      shared = shared.filter(polygon => !negligible(polygon) && polygonArea(polygon) > 1e-8);
      if (!shared.length) continue;
      const visible = a.part !== b.part || !sameColor(a.color, b.color);
      conflicts.push({
        kind: exact ? 'exact' : 'near', gap, area: shared.reduce((sum, polygon) => sum + polygonArea(polygon), 0), visible,
        solved: exact && (a.removed || b.removed), polygons: shared,
      });
    }
  }

  const hidden = new Uint8Array(total);
  // Triangles outside any primitive (imported meshes) are kept as they are.
  let kept = total - prims.reduce((sum, prim) => sum + prim.faces.reduce((count, face) => count + face.tris.length, 0), 0);
  let keptArea = 0;
  let visibleArea = 0;
  for (const prim of prims) for (const face of prim.faces) {
    if (face.removed) {
      for (const t of face.tris) hidden[t] = 1;
      continue;
    }
    kept += face.tris.length;
    keptArea += face.area;
    visibleArea += Math.min(face.area, face.pieces.reduce((sum, piece) => sum + polygonArea(piece), 0));
  }
  const diagonal = Math.hypot(...sub(max, min));
  const tinyPrims = prims.filter(prim => Math.hypot(...sub(prim.max, prim.min)) < 0.04 * diagonal);
  return {
    triangles: total, positions, colors, hidden, part: partOf, parts, kept, primitives: prims.length,
    coveredShare: keptArea > 0 ? 1 - visibleArea / keptArea : 0, conflicts,
    tiny: { primitives: tinyPrims.length, triangles: tinyPrims.reduce((sum, prim) => sum + prim.triangles, 0) },
    bounds: { min, max },
  };
}
