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

/** Says whether a flat face (its corners, its normal) is worth cutting, or the edge its cells may have (m). */
export type FaceTest = (corners: readonly (readonly number[])[], normal: readonly number[]) => boolean | number;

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
    let x = 0, y = 0, z = 0;
    for (const [at] of cell) {
      x += at[0]!;
      y += at[1]!;
      z += at[2]!;
    }
    x /= cell.length;
    y /= cell.length;
    z /= cell.length;
    // Tens of thousands of vertices in a large level: numbers pushed one by one, no list spread.
    for (const [at, normal, color, uv, foot] of cell) {
      positions.push(at[0]!, at[1]!, at[2]!);
      normals.push(normal[0]!, normal[1]!, normal[2]!);
      colors.push(color[0]!, color[1]!, color[2]!);
      if (textured) uvs.push(uv[0]!, uv[1]!);
      if (footed) for (const value of foot) feet.push(value);
      centres.push(x - at[0]!, y - at[1]!, z - at[2]!);
    }
  };
  /** `total` triangles as they are: most of a level, so numbers only, no corner built. */
  const copy = (triangle: number, total: number) => {
    const from = triangle * 9;
    const to = from + total * 9;
    const vertices = total * 3;
    const middle = [0, 0, 0];
    for (let index = from; index < to; index++) {
      middle[(index - from) % 3]! += soup.positions[index]!;
      positions.push(soup.positions[index]!);
      normals.push(soup.normals[index]!);
      colors.push(soup.colors[index]!);
    }
    for (let index = from; index < to; index++) centres.push(middle[(index - from) % 3]! / vertices - soup.positions[index]!);
    if (textured) for (let index = triangle * 6; index < (triangle + total) * 6; index++) uvs.push(soup.uvs[index]!);
    if (footed) for (let index = triangle * 3 * FOOT_ITEMS; index < (triangle + total) * 3 * FOOT_ITEMS; index++) feet.push(soup.feet![index]!);
  };
  /** Length of the edge between two vertices of the soup. */
  const edge = (a: number, b: number) => Math.hypot(
    soup.positions[a * 3]! - soup.positions[b * 3]!, soup.positions[a * 3 + 1]! - soup.positions[b * 3 + 1]!, soup.positions[a * 3 + 2]! - soup.positions[b * 3 + 2]!,
  );
  const count = soup.positions.length / 9;
  // The stretches of one wall, or of one floor, are cut alike, as finely as the one that needs it
  // most: with cells of two sizes side by side, dark points show along their common edge.
  const planes = new Map<string, number>();
  const jobs: { readonly triangle: number; readonly corners?: readonly Corner[]; readonly quad?: ReturnType<typeof parallelogram>; readonly longest?: number; readonly plane?: string; readonly total: number }[] = [];
  for (let triangle = 0; triangle < count; triangle++) {
    const vertex = triangle * 3;
    const longest = Math.max(edge(vertex, vertex + 1), edge(vertex + 1, vertex + 2), edge(vertex + 2, vertex));
    if (longest <= maxEdge) {
      jobs.push({ triangle, total: 1 });
      continue;
    }
    const first = [corner(vertex), corner(vertex + 1), corner(vertex + 2)] as const;
    const second = triangle + 1 < count ? [corner(triangle * 3 + 3), corner(triangle * 3 + 4), corner(triangle * 3 + 5)] : undefined;
    const quad = second && parallelogram(first, second);
    const asked = wanted?.((quad ?? first).map(item => item[0]), first[0][1]) ?? true;
    if (!asked) {
      jobs.push({ triangle, total: quad ? 2 : 1 });
      if (quad) triangle++;
      continue;
    }
    const [at, normal] = first[0];
    const plane = [...normal.map(value => Math.round(value * 100)), Math.round((at[0]! * normal[0]! + at[1]! * normal[1]! + at[2]! * normal[2]!) * 1000)].join();
    planes.set(plane, Math.min(planes.get(plane) ?? Infinity, asked === true ? maxEdge : Math.max(maxEdge, asked)));
    jobs.push({ triangle, corners: first, quad, longest, plane, total: quad ? 2 : 1 });
    if (quad) triangle++;
  }
  for (const { triangle, corners, quad, longest, plane, total } of jobs) {
    if (!corners) copy(triangle, total);
    else if (quad) grid(quad, planes.get(plane!)!, push);
    else fan(corners, cells(longest!, planes.get(plane!)!), push);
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
  // A normal, a colour is mostly the same at the four corners: nothing to mix.
  const blend = ([1, 2, 3, 4] as const).map(slot => {
    const [a, b, c, e] = [o[slot], u[slot], v[slot], d[slot]];
    return same(a, b) && same(a, c) && same(a, e) ? () => a : (s: number, t: number) => mix(a, b, c, e, s, t);
  });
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
    return [position, blend[0]!(s, t), blend[1]!(s, t), blend[2]!(s, t), blend[3]!(s, t)];
  };
  const row = (j: number) => Array.from({ length: nu + 1 }, (_, i) => point(i, j));
  // Each point is shared by up to four cells: computed once.
  let near = row(0);
  for (let j = 0; j < nv; j++) {
    const far = row(j + 1);
    for (let i = 0; i < nu; i++) push([near[i]!, near[i + 1]!, far[i]!, near[i + 1]!, far[i + 1]!, far[i]!]);
    near = far;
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
