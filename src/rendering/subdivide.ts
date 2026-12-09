import { FOOT_ITEMS } from './ink-feet';
/**
 * Cuts the large flat faces of a triangle soup into a grid (docs/engine/22). The fixed lamps are
 * computed at the vertices: a wall made of two triangles would only know the light of its four
 * corners. Quads (two consecutive triangles of a parallelogram, as boxes and painted faces are
 * built) become `nu × nv` cells of at most `maxEdge`; a lone triangle becomes `n²` triangles.
 * Faces already smaller are copied as they are, and so are the faces the caller does not want
 * cut (no lamp reaches them). Pure: plain arrays in, plain arrays out.
 *
 * Points on the border of a face are computed from the two corners of their edge alone, taken in
 * a fixed order: two faces that share an edge of a box get bitwise equal points, so no crack
 * opens between them.
 *
 * Every vertex also gets the way to the centre of its cell (`cells`): the room of the floor plan
 * is looked up there, so a vertex lying on the axis of a wall takes the room its face is in, not
 * the room next door.
 */
export interface Soup {
  readonly positions: readonly number[];
  readonly normals: readonly number[];
  readonly colors: readonly number[];
  /** Empty when the soup has no texture coordinates. */
  readonly uvs: readonly number[];
  /** Four per vertex, when the soup carries the edge ink (rendering/ink-feet.ts); else empty. */
  readonly feet?: readonly number[];
}

export interface CutSoup extends Soup {
  /** Per vertex: the vector from the vertex to the centre of its cell (or of its uncut face). */
  readonly cells: readonly number[];
}

/** Cells along one edge of a face, at most: a bound on the vertices one face can become. */
const MAX_CELLS = 48;

type Corner = readonly [position: readonly number[], normal: readonly number[], color: readonly number[], uv: readonly number[], foot: readonly number[]];

const length = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
const same = (a: readonly number[], b: readonly number[]) => a.every((value, index) => value === b[index]);
/** Lexicographic order of two points: the fixed order of an edge's corners. */
const before = (a: readonly number[], b: readonly number[]) => {
  for (let index = 0; index < 3; index++) if (a[index] !== b[index]) return a[index]! < b[index]!;
  return true;
};
const cells = (span: number, maxEdge: number) => Math.min(MAX_CELLS, Math.max(1, Math.ceil(span / maxEdge - 1e-6)));

/** The point `step / steps` of the way from `a` to `b`, the same whichever corner comes first. */
function along(a: readonly number[], b: readonly number[], step: number, steps: number) {
  if (step === 0) return a;
  if (step === steps) return b;
  return before(a, b)
    ? a.map((value, index) => value + (b[index]! - value) * (step / steps))
    : b.map((value, index) => value + (a[index]! - value) * ((steps - step) / steps));
}

/** Says whether a flat face (its corners, its normal) is worth cutting. */
export type FaceTest = (corners: readonly (readonly number[])[], normal: readonly number[]) => boolean;

/** `wanted`: only the faces it accepts are cut (the others are copied as they are). */
export function subdivide(soup: Soup, maxEdge: number, wanted?: FaceTest): CutSoup {
  const textured = soup.uvs.length > 0;
  const footed = (soup.feet?.length ?? 0) > 0;
  const corner = (vertex: number): Corner => [
    soup.positions.slice(vertex * 3, vertex * 3 + 3), soup.normals.slice(vertex * 3, vertex * 3 + 3),
    soup.colors.slice(vertex * 3, vertex * 3 + 3), textured ? soup.uvs.slice(vertex * 2, vertex * 2 + 2) : [],
    footed ? soup.feet!.slice(vertex * FOOT_ITEMS, vertex * FOOT_ITEMS + FOOT_ITEMS) : [],
  ];
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const feet: number[] = [];
  const centres: number[] = [];
  /** One cell: a triangle, or the two triangles of a parallelogram (their mean is its centre). */
  const push = (cell: readonly Corner[]) => {
    const centre = [0, 1, 2].map(axis => cell.reduce((sum, item) => sum + item[0][axis]!, 0) / cell.length);
    for (const item of cell) {
      positions.push(...item[0]);
      normals.push(...item[1]);
      colors.push(...item[2]);
      uvs.push(...item[3]);
      feet.push(...item[4]);
      centres.push(centre[0]! - item[0][0]!, centre[1]! - item[0][1]!, centre[2]! - item[0][2]!);
    }
  };
  const count = soup.positions.length / 9;
  for (let triangle = 0; triangle < count; triangle++) {
    const first = [corner(triangle * 3), corner(triangle * 3 + 1), corner(triangle * 3 + 2)] as const;
    const longest = Math.max(length(first[0][0], first[1][0]), length(first[1][0], first[2][0]), length(first[2][0], first[0][0]));
    if (longest <= maxEdge) {
      push(first);
      continue;
    }
    const second = triangle + 1 < count ? [corner(triangle * 3 + 3), corner(triangle * 3 + 4), corner(triangle * 3 + 5)] : undefined;
    const quad = second && parallelogram(first, second);
    if (wanted && !wanted((quad ?? first).map(item => item[0]), first[0][1])) {
      push(quad ? [...first, ...second!] : first);
      if (quad) triangle++;
      continue;
    }
    if (quad) {
      grid(quad, maxEdge, push);
      triangle++;
    } else {
      fan(first, cells(longest, maxEdge), push);
    }
  }
  return { positions, normals, colors, uvs, feet, cells: centres };
}

/**
 * The four corners `[o, u, v, d]` of the parallelogram two triangles make (`o → u → v` turns like
 * the first triangle, `d` faces `o`), or nothing when they are not one flat quad.
 */
function parallelogram(first: readonly Corner[], second: readonly Corner[]): readonly [Corner, Corner, Corner, Corner] | undefined {
  const shared = first.map(item => second.some(other => same(item[0], other[0]) && same(item[1], other[1])));
  if (shared.filter(Boolean).length !== 2) return undefined;
  const lone = shared.indexOf(false);
  const o = first[lone]!;
  const u = first[(lone + 1) % 3]!;
  const v = first[(lone + 2) % 3]!;
  const d = second.find(other => !first.some(item => same(item[0], other[0])));
  if (!d) return undefined;
  // d = u + v − o, within a hair: a parallelogram, so that the grid is regular.
  const size = Math.max(length(o[0], u[0]), length(o[0], v[0]));
  if (d[0].some((value, index) => Math.abs(value - (u[0][index]! + v[0][index]! - o[0][index]!)) > size * 1e-4)) return undefined;
  return [o, u, v, d];
}

/** Bilinear mix of the four corners of a quad at (`s`, `t`), for everything but the position. */
const mix = (o: readonly number[], u: readonly number[], v: readonly number[], d: readonly number[], s: number, t: number) =>
  o.map((value, index) => value * (1 - s) * (1 - t) + u[index]! * s * (1 - t) + v[index]! * (1 - s) * t + d[index]! * s * t);

function grid([o, u, v, d]: readonly [Corner, Corner, Corner, Corner], maxEdge: number, push: (cell: readonly Corner[]) => void) {
  const nu = cells(length(o[0], u[0]), maxEdge);
  const nv = cells(length(o[0], v[0]), maxEdge);
  const point = (i: number, j: number): Corner => {
    let position: readonly number[];
    // Border points come from their edge alone (see the module comment).
    if (j === 0) position = along(o[0], u[0], i, nu);
    else if (j === nv) position = along(v[0], d[0], i, nu);
    else if (i === 0) position = along(o[0], v[0], j, nv);
    else if (i === nu) position = along(u[0], d[0], j, nv);
    else position = o[0].map((value, index) => value + (u[0][index]! - value) * (i / nu) + (v[0][index]! - value) * (j / nv));
    const s = i / nu;
    const t = j / nv;
    return [position, mix(o[1], u[1], v[1], d[1], s, t), mix(o[2], u[2], v[2], d[2], s, t), mix(o[3], u[3], v[3], d[3], s, t), mix(o[4], u[4], v[4], d[4], s, t)];
  };
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = point(i, j);
      const b = point(i + 1, j);
      const c = point(i, j + 1);
      const e = point(i + 1, j + 1);
      push([a, b, c, b, e, c]);
    }
  }
}

/** A lone triangle cut into `n²` triangles of the same shape. */
function fan([a, b, c]: readonly Corner[], n: number, push: (cell: readonly Corner[]) => void) {
  const point = (i: number, j: number): Corner => {
    let position: readonly number[];
    if (j === 0) position = along(a![0], b![0], i, n);
    else if (i === 0) position = along(a![0], c![0], j, n);
    else if (i + j === n) position = along(b![0], c![0], j, n);
    else position = a![0].map((value, index) => value + (b![0][index]! - value) * (i / n) + (c![0][index]! - value) * (j / n));
    const weights = [1 - (i + j) / n, i / n, j / n] as const;
    const blend = (slot: 1 | 2 | 3 | 4) => a![slot].map((value, index) => value * weights[0] + b![slot][index]! * weights[1] + c![slot][index]! * weights[2]);
    return [position, blend(1), blend(2), blend(3), blend(4)];
  };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n - j; i++) {
      push([point(i, j), point(i + 1, j), point(i, j + 1)]);
      if (i + j + 1 < n) push([point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)]);
    }
  }
}
