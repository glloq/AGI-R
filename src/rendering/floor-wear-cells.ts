/**
 * Joins the wears of a level (docs/149 § Jonctions). Where two cross or meet, drawing both would
 * darken the floor twice and show the outline of one over the other. So the ground they cover is cut
 * into cells that never overlap: a cell knows every wear over it (three at most), and the shader keeps
 * the darkest at each pixel. Pure geometry seen from above, tested in Node.
 */

type P2 = readonly [number, number];
/** What a wear shows at a point: place in its picture (u, v) and darkness. */
export type WearPoint = readonly [u: number, v: number, alpha: number];
/** A wear over a cell: `values[k]` is a·x + b·z + c for each part of its `WearPoint`. */
export interface WearLayer { readonly values: readonly (readonly [number, number, number])[]; readonly color: readonly [number, number, number] }
export interface WearCell { readonly points: readonly P2[]; readonly layers: readonly WearLayer[] }

/** Wears kept over one cell: what the shader reads. */
export const WEAR_LAYERS = 3;
/** Smallest cell (m²): less is a sliver left by two edges that meet. */
const SLIVER = 1e-7;

const area = (points: readonly P2[]) => points.reduce((sum, [x, z], i) => {
  const [nx, nz] = points[(i + 1) % points.length]!;
  return sum + x * nz - nx * z;
}, 0) / 2;

export const layerAt = (layer: WearLayer, x: number, z: number): WearPoint => layer.values.map(([a, b, c]) => a * x + b * z + c) as unknown as WearPoint;

/** Both sides of a convex polygon cut by the line a → b: on its left (kept), on its right. */
function cut(points: readonly P2[], a: P2, b: P2): [P2[], P2[]] {
  const side = ([x, z]: P2) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const left: P2[] = [];
  const right: P2[] = [];
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length]!;
    const here = side(point);
    const there = side(next);
    if (here >= 0) left.push(point);
    if (here <= 0) right.push(point);
    if (here * there < 0) {
      const t = here / (here - there);
      const middle: P2 = [point[0] + (next[0] - point[0]) * t, point[1] + (next[1] - point[1]) * t];
      left.push(middle);
      right.push(middle);
    }
  });
  return [left, right];
}

/** A convex polygon split by another: the part inside it, and convex pieces of the rest. */
function split(points: readonly P2[], by: readonly P2[]): { inside: readonly P2[] | undefined; outside: P2[][] } {
  const outside: P2[][] = [];
  let inside: readonly P2[] = points;
  for (let i = 0; i < by.length; i++) {
    const [kept, out] = cut(inside, by[i]!, by[(i + 1) % by.length]!);
    if (out.length > 2 && area(out) > SLIVER) outside.push(out);
    if (kept.length < 3 || area(kept) <= SLIVER) return { inside: undefined, outside };
    inside = kept;
  }
  return { inside, outside };
}

interface Boxed extends WearCell { readonly box: readonly [number, number, number, number] }
const boxed = (points: readonly P2[], layers: readonly WearLayer[]): Boxed => {
  const xs = points.map(point => point[0]);
  const zs = points.map(point => point[1]);
  return { points, layers, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
};

/** The cells of one plane of ground. */
export class WearCells {
  cells: Boxed[] = [];

  /** Adds a triangle of a wear, given what it shows at each corner. */
  add(corners: readonly [P2, P2, P2], shown: readonly [WearPoint, WearPoint, WearPoint], color: WearLayer['color']) {
    const [[x0, z0], [x1, z1], [x2, z2]] = corners;
    const double = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0);
    if (Math.abs(double) <= 2 * SLIVER) return;
    const values = ([0, 1, 2] as const).map((k): readonly [number, number, number] => {
      const [p, q, r] = [shown[0][k], shown[1][k], shown[2][k]];
      const a = ((q - p) * (z2 - z0) - (r - p) * (z1 - z0)) / double;
      const b = ((r - p) * (x1 - x0) - (q - p) * (x2 - x0)) / double;
      return [a, b, p - a * x0 - b * z0];
    });
    const layer: WearLayer = { values, color };
    const triangle = boxed(double > 0 ? corners : [corners[0], corners[2], corners[1]], [layer]);
    let rest: (readonly P2[])[] = [triangle.points];
    const cells: Boxed[] = [];
    for (const cell of this.cells) {
      const apart = cell.box[0] >= triangle.box[2] || cell.box[2] <= triangle.box[0] || cell.box[1] >= triangle.box[3] || cell.box[3] <= triangle.box[1];
      const { inside, outside } = apart ? { inside: undefined, outside: [] } : split(cell.points, triangle.points);
      if (!inside) {
        cells.push(cell);
        continue;
      }
      for (const piece of outside) cells.push(boxed(piece, cell.layers));
      cells.push(boxed(inside, this.kept([...cell.layers, layer], inside)));
      rest = rest.flatMap(piece => {
        const parts = split(piece, cell.points);
        return parts.inside ? parts.outside : [piece];
      });
    }
    this.cells = [...cells, ...rest.map(piece => boxed(piece, [layer]))];
  }

  /** The darkest wears over a cell, when there are too many. */
  private kept(layers: readonly WearLayer[], [first]: readonly P2[]) {
    if (layers.length <= WEAR_LAYERS) return layers;
    const dark = (layer: WearLayer) => layerAt(layer, first![0], first![1])[2];
    return [...layers].sort((a, b) => dark(b) - dark(a)).slice(0, WEAR_LAYERS);
  }
}

/** Corners are laid on this grid (m), so that two cells that meet share them exactly. */
const WELD = 1e-5;
/** Side of a square of the table that finds the corners along an edge (m). */
const SQUARE = 0.25;

/**
 * The outlines of the cells, each corner of a neighbour that lies on one of its edges added to it:
 * without it, a pixel here and there is drawn by neither of the two. `added`: some were.
 */
export function weldCells(cells: readonly WearCell[]): { points: P2[]; added: boolean }[] {
  const weld = (value: number) => Math.round(value / WELD) * WELD;
  const outlines = cells.map(cell => cell.points.map(([x, z]): P2 => [weld(x), weld(z)]).filter((point, i, all) => {
    const next = all[(i + 1) % all.length]!;
    return point[0] !== next[0] || point[1] !== next[1];
  }));
  const square = (value: number) => Math.floor(value / SQUARE);
  const table = new Map<string, Map<string, P2>>();
  for (const outline of outlines) for (const point of outline) {
    const key = `${square(point[0])},${square(point[1])}`;
    let corners = table.get(key);
    if (!corners) table.set(key, corners = new Map());
    corners.set(point.join(), point);
  }
  return outlines.map(outline => {
    let added = false;
    const points = outline.flatMap((from, i) => {
      const to = outline[(i + 1) % outline.length]!;
      const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
      const length = Math.hypot(dx, dz);
      const found: { t: number; point: P2 }[] = [];
      for (let x = square(Math.min(from[0], to[0]) - WELD); x <= square(Math.max(from[0], to[0]) + WELD); x++) {
        for (let z = square(Math.min(from[1], to[1]) - WELD); z <= square(Math.max(from[1], to[1]) + WELD); z++) {
          for (const point of table.get(`${x},${z}`)?.values() ?? []) {
            const t = ((point[0] - from[0]) * dx + (point[1] - from[1]) * dz) / (length * length);
            const off = Math.abs((point[0] - from[0]) * dz - (point[1] - from[1]) * dx) / length;
            if (off <= 3 * WELD && t * length > 2 * WELD && (1 - t) * length > 2 * WELD) found.push({ t, point });
          }
        }
      }
      added ||= found.length > 0;
      return [from, ...found.sort((a, b) => a.t - b.t).map(item => item.point)];
    });
    return { points, added };
  });
}
