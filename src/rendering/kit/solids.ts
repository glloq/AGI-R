/**
 * Exact geometry of meshes made of convex primitives (the kit mesher: boxes, frustums, prisms).
 *
 * For every flat face of every primitive it computes what the other solids leave visible. A face
 * entirely inside the union of the other solids is hidden: removing it changes no pixel, nor any
 * shadow (the union stays closed). Two faces on the same plane, looking the same way, fight for
 * the depth buffer: there the smaller one is the detail meant to be seen, so it wins.
 *
 * Pure functions, no three.js: lengths in metres. The game uses it to drop hidden faces when it
 * builds a kit asset (build.ts), the model audit to report them (tools/model-audit).
 */
export type V3 = [number, number, number];

export interface Soup {
  /** Rigid group: primitives only hide one another inside the same group. */
  readonly group: number;
  /** Material role (`body`, `light`…): two parts never share a material. */
  readonly part: string;
  /**
   * Its solids only hide faces of its own part. For a part that may be drawn apart from the
   * others, without casting shadows (indicator lights): the other parts must stay closed.
   */
  readonly selfOnly?: boolean;
  readonly positions: ArrayLike<number>;
  /** Per-vertex linear colours, or one colour for the whole soup. */
  readonly colors?: ArrayLike<number>;
  readonly color?: readonly [number, number, number];
  /** Triangle ranges of each primitive; `solid` ones are closed convex volumes. */
  readonly prims: readonly { readonly start: number; readonly end: number; readonly solid: boolean }[];
}

export interface Plane { n: V3; d: number }

export interface Face {
  /** Index of its primitive in the result of `coverage`. */
  prim: number;
  plane: Plane;
  poly: V3[];
  area: number;
  /** Triangle indices, counted across all soups in order. */
  tris: number[];
  /** Index of its soup. */
  soup: number;
  /** Visible pieces when only true containment hides (same-plane faces ignored); audit only. */
  strict: V3[][];
  /** Visible pieces once same-plane winners also cover it. */
  pieces: V3[][];
  /** Nothing of it can be seen. */
  removed: boolean;
}

export interface Prim {
  id: number;
  group: number;
  soup: number;
  solid: boolean;
  planes: Plane[];
  faces: Face[];
  min: V3;
  max: V3;
  triangles: number;
}

export const EPS = 1e-6;
/** Faces closer than this (and not on the same plane) fight at a distance: 0.5 mm. */
export const NEAR = 5e-4;
/** A strip thinner than this is not a visible piece (10 µm). */
const SLIVER = 1e-5;

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function polygonArea(poly: readonly V3[]) {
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
export function negligible(poly: readonly V3[]) {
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
  // Most solids are aside: one plane with the whole face in front of it is enough to know.
  for (const { n, d } of planes) {
    let ahead = true;
    for (const p of poly) {
      if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d <= EPS) {
        ahead = false;
        break;
      }
    }
    if (ahead) return [poly];
  }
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
export function intersect(a: readonly V3[], b: readonly V3[], n: V3): V3[] {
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


const boxesOverlap = (a: Prim, b: Prim) => [0, 1, 2].every(k => a.min[k]! <= b.max[k]! + EPS && b.min[k]! <= a.max[k]! + EPS);
export { boxesOverlap as overlaps };

/**
 * Every primitive of the soups with its flat faces, and what the other solids of its rigid group
 * leave visible of each. `withStrict` also fills `Face.strict` (needed to locate z-fighting).
 */
export function coverage(soups: readonly Soup[], withStrict = false): Prim[] {
  const prims: Prim[] = [];
  let base = 0;
  soups.forEach((soup, soupIndex) => {
    const point = (t: number, k: number): V3 => {
      const o = t * 9 + k * 3;
      return [soup.positions[o]!, soup.positions[o + 1]!, soup.positions[o + 2]!];
    };
    for (const range of soup.prims) {
      if (range.end <= range.start) continue;
      const prim: Prim = {
        id: prims.length, group: soup.group, soup: soupIndex, solid: range.solid, planes: [], faces: [],
        min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], triangles: range.end - range.start,
      };
      const groups: { tris: number[]; points: V3[] }[] = [];
      for (let t = range.start; t < range.end; t++) {
        const corners = [point(t, 0), point(t, 1), point(t, 2)] as const;
        for (const p of corners) for (let axis = 0; axis < 3; axis++) {
          prim.min[axis] = Math.min(prim.min[axis]!, p[axis]!);
          prim.max[axis] = Math.max(prim.max[axis]!, p[axis]!);
        }
        let n = cross(sub(corners[1], corners[0]), sub(corners[2], corners[0]));
        const length = Math.hypot(...n);
        if (length < 1e-14) continue;
        n = [n[0] / length, n[1] / length, n[2] / length];
        const d = dot(n, corners[0]);
        let index = prim.planes.findIndex(plane => dot(plane.n, n) > 1 - 1e-9 && Math.abs(plane.d - d) < EPS);
        if (index < 0) {
          index = prim.planes.push({ n, d }) - 1;
          groups.push({ tris: [], points: [] });
        }
        groups[index]!.tris.push(base + t);
        groups[index]!.points.push(...corners);
      }
      prim.faces = groups.map(({ tris, points }, index) => {
        const plane = prim.planes[index]!;
        const poly = hull(points, plane.n);
        return { prim: prim.id, plane, poly, area: polygonArea(poly), tris, soup: soupIndex, strict: [], pieces: [], removed: false };
      });
      prims.push(prim);
    }
    base += soup.positions.length / 9;
  });

  /** At equal depth the smaller face is the detail: it wins; ties go to the later primitive. */
  const loses = (face: Face, other: Face) => {
    const tolerance = 1e-9 + 1e-6 * Math.max(face.area, other.area);
    if (face.area > other.area + tolerance) return true;
    if (face.area < other.area - tolerance) return false;
    return face.prim < other.prim;
  };

  for (const prim of prims) {
    const part = soups[prim.soup]!.part;
    const others = prims.filter(other => other !== prim && other.solid && other.group === prim.group
      && (!soups[other.soup]!.selfOnly || soups[other.soup]!.part === part) && boxesOverlap(prim, other));
    for (const face of prim.faces) {
      let strict: V3[][] = [face.poly];
      let pieces: V3[][] = [face.poly];
      for (const other of others) {
        const twin = other.faces.find(candidate => dot(candidate.plane.n, face.plane.n) > 1 - 1e-9 && Math.abs(candidate.plane.d - face.plane.d) < EPS);
        if (withStrict && !twin) strict = strict.flatMap(piece => subtract(piece, other.planes));
        if (!twin || loses(face, twin)) pieces = pieces.flatMap(piece => subtract(piece, other.planes));
        if (!withStrict && !pieces.length) break;
      }
      face.strict = strict;
      face.pieces = pieces;
      face.removed = pieces.length === 0;
    }
  }
  return prims;
}

/** One flag per triangle (counted across the soups in order): 1 when its whole face is hidden. */
export function hiddenTriangles(soups: readonly Soup[]): Uint8Array {
  const hidden = new Uint8Array(soups.reduce((sum, soup) => sum + soup.positions.length / 9, 0));
  for (const prim of coverage(soups)) for (const face of prim.faces) {
    if (face.removed) for (const t of face.tris) hidden[t] = 1;
  }
  return hidden;
}
