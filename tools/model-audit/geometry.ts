/**
 * Audit of meshes made of convex primitives, on top of the game's own geometry
 * (src/rendering/kit/solids.ts): hidden faces, and faces fighting for the depth buffer.
 *
 * Two faces on the same plane, looking the same way and overlapping, flicker (z-fighting); so do
 * faces less than NEAR apart, at a distance.
 */
import { coverage, dot, EPS, intersect, NEAR, negligible, overlaps, polygonArea, sub, type Soup, type V3 } from '../../src/rendering/kit/solids';

export { NEAR, type Soup, type V3 };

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
  /** The two primitives (order of creation in the model, bounding boxes) and the direction they face. */
  readonly prims: readonly [number, number];
  readonly boxes: readonly [{ min: V3; max: V3 }, { min: V3; max: V3 }];
  readonly normal: V3;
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

const sameColor = (a: V3, b: V3) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-4;

export function audit(soups: readonly Soup[]): Audit {
  const total = soups.reduce((sum, soup) => sum + soup.positions.length / 9, 0);
  const positions = new Float32Array(total * 9);
  const colors = new Float32Array(total * 3);
  const partOf = new Uint8Array(total);
  const parts: string[] = [];
  const min: V3 = [Infinity, Infinity, Infinity];
  const max: V3 = [-Infinity, -Infinity, -Infinity];
  let base = 0;
  for (const soup of soups) {
    let part = parts.indexOf(soup.part);
    if (part < 0) part = parts.push(soup.part) - 1;
    const count = soup.positions.length / 9;
    for (let i = 0; i < count * 9; i++) {
      const value = soup.positions[i]!;
      positions[base * 9 + i] = value;
      min[i % 3] = Math.min(min[i % 3]!, value);
      max[i % 3] = Math.max(max[i % 3]!, value);
    }
    for (let t = 0; t < count; t++) {
      const color = soup.colors ? [soup.colors[t * 9]!, soup.colors[t * 9 + 1]!, soup.colors[t * 9 + 2]!] : soup.color ?? [0.5, 0.5, 0.5];
      colors.set(color, (base + t) * 3);
      partOf[base + t] = part;
    }
    base += count;
  }
  const prims = coverage(soups, true);
  const colorOf = (tri: number): V3 => [colors[tri * 3]!, colors[tri * 3 + 1]!, colors[tri * 3 + 2]!];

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
      const visible = soups[a.soup]!.part !== soups[b.soup]!.part || !sameColor(colorOf(a.tris[0]!), colorOf(b.tris[0]!));
      conflicts.push({
        kind: exact ? 'exact' : 'near', gap, area: shared.reduce((sum, polygon) => sum + polygonArea(polygon), 0), visible,
        solved: exact && (a.removed || b.removed), polygons: shared, prims: [pa.id, pb.id], boxes: [{ min: pa.min, max: pa.max }, { min: pb.min, max: pb.max }], normal: a.plane.n,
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
