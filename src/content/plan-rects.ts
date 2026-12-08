/**
 * Rectangles of the floor plan (PL-3), pure: a room is one or more rectangles on the ground that
 * touch each other. This module adds, removes, merges and cuts them, and turns an orthogonal
 * polygon drawn with the pen into rectangles. Every value is rounded to the millimetre.
 */

export interface Rect {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}
export type Point = readonly [number, number];

const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000;
const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x: round(x0), z: round(z0), width: round(x1 - x0), depth: round(z1 - z0) });

export const area = (r: Rect) => r.width * r.depth;

/** Whether a point lies strictly inside a rectangle. */
export function contains(r: Rect, x: number, z: number) {
  return x > r.x + EPS && x < r.x + r.width - EPS && z > r.z + EPS && z < r.z + r.depth - EPS;
}

/** The overlap of two rectangles (undefined when they only touch or are apart). */
export function intersection(a: Rect, b: Rect): Rect | undefined {
  const x0 = Math.max(a.x, b.x);
  const z0 = Math.max(a.z, b.z);
  const x1 = Math.min(a.x + a.width, b.x + b.width);
  const z1 = Math.min(a.z + a.depth, b.z + b.depth);
  return x1 - x0 > EPS && z1 - z0 > EPS ? rect(x0, z0, x1, z1) : undefined;
}

/** Whether two rectangles share a piece of side (not just a corner). */
export function touching(a: Rect, b: Rect) {
  const spanX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const spanZ = Math.min(a.z + a.depth, b.z + b.depth) - Math.max(a.z, b.z);
  const sideX = Math.abs(a.x + a.width - b.x) < EPS || Math.abs(b.x + b.width - a.x) < EPS;
  const sideZ = Math.abs(a.z + a.depth - b.z) < EPS || Math.abs(b.z + b.depth - a.z) < EPS;
  return (sideX && spanZ > EPS) || (sideZ && spanX > EPS);
}

/** Whether rectangles form one piece (each reachable from the first through shared sides). */
export function connected(rects: readonly Rect[]) {
  if (rects.length < 2) return true;
  const reached = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const current = rects[queue.pop()!]!;
    rects.forEach((other, index) => {
      if (!reached.has(index) && touching(current, other)) {
        reached.add(index);
        queue.push(index);
      }
    });
  }
  return reached.size === rects.length;
}

/** What remains of `a` once `b` is removed: up to four rectangles (north, south, west, east). */
export function subtract(a: Rect, b: Rect): Rect[] {
  const cut = intersection(a, b);
  if (!cut) return [a];
  const ax1 = a.x + a.width;
  const az1 = a.z + a.depth;
  const cx1 = cut.x + cut.width;
  const cz1 = cut.z + cut.depth;
  return [
    rect(a.x, a.z, ax1, cut.z),
    rect(a.x, cz1, ax1, az1),
    rect(a.x, cut.z, cut.x, cz1),
    rect(cx1, cut.z, ax1, cz1),
  ].filter(piece => piece.width > EPS && piece.depth > EPS);
}

/** Rectangles minus every rectangle of `removed`. */
export function subtractAll(rects: readonly Rect[], removed: readonly Rect[]): Rect[] {
  return removed.reduce<Rect[]>((pieces, cut) => pieces.flatMap(piece => subtract(piece, cut)), [...rects]);
}

/**
 * Merges rectangles that share a whole side (two halves of a strip become one), as long as it
 * goes, then puts the largest first: the fewer rectangles, the fewer floors and ceilings.
 */
export function normalize(rects: readonly Rect[]): Rect[] {
  const pieces = rects.map(item => rect(item.x, item.z, item.x + item.width, item.z + item.depth));
  let merged = true;
  while (merged) {
    merged = false;
    search: for (let i = 0; i < pieces.length; i++) {
      for (let j = i + 1; j < pieces.length; j++) {
        const a = pieces[i]!;
        const b = pieces[j]!;
        const sameRow = Math.abs(a.z - b.z) < EPS && Math.abs(a.depth - b.depth) < EPS;
        const sameColumn = Math.abs(a.x - b.x) < EPS && Math.abs(a.width - b.width) < EPS;
        let joined: Rect | undefined;
        if (sameRow && (Math.abs(a.x + a.width - b.x) < EPS || Math.abs(b.x + b.width - a.x) < EPS)) {
          joined = rect(Math.min(a.x, b.x), a.z, Math.max(a.x + a.width, b.x + b.width), a.z + a.depth);
        } else if (sameColumn && (Math.abs(a.z + a.depth - b.z) < EPS || Math.abs(b.z + b.depth - a.z) < EPS)) {
          joined = rect(a.x, Math.min(a.z, b.z), a.x + a.width, Math.max(a.z + a.depth, b.z + b.depth));
        }
        if (joined) {
          pieces.splice(j, 1);
          pieces[i] = joined;
          merged = true;
          break search;
        }
      }
    }
  }
  return pieces.sort((a, b) => area(b) - area(a) || a.z - b.z || a.x - b.x);
}

/** Cuts rectangles along the line `axis` = `at` (x: the line x = at): the two sides. */
export function cut(rects: readonly Rect[], axis: 'x' | 'z', at: number): [Rect[], Rect[]] {
  const low: Rect[] = [];
  const high: Rect[] = [];
  for (const item of rects) {
    const [start, end] = axis === 'x' ? [item.x, item.x + item.width] : [item.z, item.z + item.depth];
    if (end <= at + EPS) low.push(item);
    else if (start >= at - EPS) high.push(item);
    else if (axis === 'x') {
      low.push(rect(item.x, item.z, at, item.z + item.depth));
      high.push(rect(at, item.z, item.x + item.width, item.z + item.depth));
    } else {
      low.push(rect(item.x, item.z, item.x + item.width, at));
      high.push(rect(item.x, at, item.x + item.width, item.z + item.depth));
    }
  }
  return [low, high];
}

/** The box around rectangles. */
export function bounds(rects: readonly Rect[]) {
  return {
    minX: Math.min(...rects.map(item => item.x)), maxX: Math.max(...rects.map(item => item.x + item.width)),
    minZ: Math.min(...rects.map(item => item.z)), maxZ: Math.max(...rects.map(item => item.z + item.depth)),
  };
}

/** The narrowest side among rectangles (m). */
export const narrowest = (rects: readonly Rect[]) => Math.min(...rects.map(item => Math.min(item.width, item.depth)));

/** Removes repeated points and points in the middle of a straight side. */
export function simplify(points: readonly Point[]): Point[] {
  let result = points.filter((point, index) => {
    const previous = points[(index + points.length - 1) % points.length]!;
    return Math.abs(point[0] - previous[0]) > EPS || Math.abs(point[1] - previous[1]) > EPS;
  });
  let changed = true;
  while (changed && result.length > 2) {
    changed = false;
    for (let i = 0; i < result.length; i++) {
      const a = result[(i + result.length - 1) % result.length]!;
      const b = result[i]!;
      const c = result[(i + 1) % result.length]!;
      const straight = (Math.abs(a[0] - b[0]) < EPS && Math.abs(b[0] - c[0]) < EPS) || (Math.abs(a[1] - b[1]) < EPS && Math.abs(b[1] - c[1]) < EPS);
      if (straight) {
        result = result.filter((_, index) => index !== i);
        changed = true;
        break;
      }
    }
  }
  return result;
}

/** Why a closed polygon is not a simple orthogonal shape, or undefined when it is one. */
export function polygonProblem(points: readonly Point[]): string | undefined {
  if (points.length < 4) return 'Une pièce a au moins quatre angles.';
  const sides = points.map((point, index) => [point, points[(index + 1) % points.length]!] as const);
  if (sides.some(([a, b]) => Math.abs(a[0] - b[0]) > EPS && Math.abs(a[1] - b[1]) > EPS)) return 'Les murs suivent la grille : horizontaux ou verticaux.';
  // Two sides that are not neighbours must not meet.
  for (let i = 0; i < sides.length; i++) {
    for (let j = i + 1; j < sides.length; j++) {
      if (j === i + 1 || (i === 0 && j === sides.length - 1)) continue;
      const [a0, a1] = sides[i]!;
      const [b0, b1] = sides[j]!;
      const ax = [Math.min(a0[0], a1[0]), Math.max(a0[0], a1[0])];
      const az = [Math.min(a0[1], a1[1]), Math.max(a0[1], a1[1])];
      const bx = [Math.min(b0[0], b1[0]), Math.max(b0[0], b1[0])];
      const bz = [Math.min(b0[1], b1[1]), Math.max(b0[1], b1[1])];
      if (ax[0]! <= bx[1]! + EPS && bx[0]! <= ax[1]! + EPS && az[0]! <= bz[1]! + EPS && bz[0]! <= az[1]! + EPS) return 'Le tracé se croise : une pièce est d’un seul tenant.';
    }
  }
  return undefined;
}

/**
 * The rectangles of a simple orthogonal polygon (its corners in order): the grid of its corner
 * lines, the cells inside it, merged into strips, then into as few rectangles as that gives.
 */
export function polygonRects(points: readonly Point[]): Rect[] {
  const xs = [...new Set(points.map(point => round(point[0])))].sort((a, b) => a - b);
  const zs = [...new Set(points.map(point => round(point[1])))].sort((a, b) => a - b);
  const inside = (x: number, z: number) => {
    // Ray to +x: count the vertical sides crossed.
    let crossings = 0;
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length]!;
      if (Math.abs(a[0] - b[0]) < EPS && a[0] > x && z > Math.min(a[1], b[1]) && z < Math.max(a[1], b[1])) crossings++;
    });
    return crossings % 2 === 1;
  };
  const cells: Rect[] = [];
  for (let j = 0; j + 1 < zs.length; j++) {
    for (let i = 0; i + 1 < xs.length; i++) {
      if (inside((xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2)) cells.push(rect(xs[i]!, zs[j]!, xs[i + 1]!, zs[j + 1]!));
    }
  }
  return normalize(cells);
}

/** Closes a pen path on its first point with orthogonal sides (adds the corner it needs). */
export function closePath(points: readonly Point[]): Point[] {
  if (points.length < 2) return [...points];
  const first = points[0]!;
  const last = points.at(-1)!;
  const path = [...points];
  if (Math.abs(first[0] - last[0]) > EPS && Math.abs(first[1] - last[1]) > EPS) {
    const previous = points.at(-2)!;
    // Turn at the end of the last side: after a side along X, go along Z first.
    const alongX = Math.abs(previous[1] - last[1]) < EPS;
    path.push(alongX ? [last[0], first[1]] : [first[0], last[1]]);
  }
  return simplify(path);
}

/** The next corner of a pen path: on the grid, straight along X or Z from the previous one. */
export function nextCorner(previous: Point, point: Point): Point {
  return Math.abs(point[0] - previous[0]) >= Math.abs(point[1] - previous[1]) ? [point[0], previous[1]] : [previous[0], point[1]];
}

/** A wall seen from above: along X (at z = line) or along Z (at x = line), from `from` to `to`. */
export interface Barrier {
  readonly axis: 'x' | 'z';
  readonly line: number;
  readonly from: number;
  readonly to: number;
}

/**
 * The pieces rectangles fall into once walls are drawn across them (PL-9): the ground is cut on
 * a grid of every edge and wall end, two neighbour cells stay together unless a wall covers the
 * side they share, and each group of cells is merged back into rectangles. One piece: the walls
 * do not close anything.
 */
export function regions(rects: readonly Rect[], barriers: readonly Barrier[]): Rect[][] {
  const unique = (values: number[]) => [...new Set(values.map(round))].sort((a, b) => a - b);
  const xs = unique([...rects.flatMap(item => [item.x, item.x + item.width]), ...barriers.flatMap(item => item.axis === 'x' ? [item.from, item.to] : [item.line])]);
  const zs = unique([...rects.flatMap(item => [item.z, item.z + item.depth]), ...barriers.flatMap(item => item.axis === 'z' ? [item.from, item.to] : [item.line])]);
  const inside = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false;
    const x = (xs[i]! + xs[i + 1]!) / 2;
    const z = (zs[j]! + zs[j + 1]!) / 2;
    return rects.some(item => contains(item, x, z));
  };
  // A wall along Z at x = line separates the cells left and right of it; along X, above and below.
  const blocked = (axis: 'x' | 'z', line: number, from: number, to: number) =>
    barriers.some(item => item.axis === axis && Math.abs(item.line - line) < 1e-4 && Math.min(item.from, item.to) <= from + 1e-4 && Math.max(item.from, item.to) >= to - 1e-4);
  const key = (i: number, j: number) => i * zs.length + j;
  const seen = new Set<number>();
  const pieces: Rect[][] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      if (seen.has(key(i, j)) || !inside(i, j)) continue;
      const cells: Rect[] = [];
      const queue: [number, number][] = [[i, j]];
      seen.add(key(i, j));
      while (queue.length) {
        const [ci, cj] = queue.pop()!;
        cells.push(rect(xs[ci]!, zs[cj]!, xs[ci + 1]!, zs[cj + 1]!));
        const next: [number, number, boolean][] = [
          [ci + 1, cj, blocked('z', xs[ci + 1]!, zs[cj]!, zs[cj + 1]!)],
          [ci - 1, cj, blocked('z', xs[ci]!, zs[cj]!, zs[cj + 1]!)],
          [ci, cj + 1, blocked('x', zs[cj + 1]!, xs[ci]!, xs[ci + 1]!)],
          [ci, cj - 1, blocked('x', zs[cj]!, xs[ci]!, xs[ci + 1]!)],
        ];
        for (const [ni, nj, wall] of next) {
          if (wall || seen.has(key(ni, nj)) || !inside(ni, nj)) continue;
          seen.add(key(ni, nj));
          queue.push([ni, nj]);
        }
      }
      pieces.push(normalize(cells));
    }
  }
  return pieces;
}
