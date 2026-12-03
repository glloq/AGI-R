import { describe, expect, it } from 'vitest';
import { BoxGeometry } from 'three';
import { subdivide, type Soup } from '../src/rendering/subdivide';

/** A box as the static decor builds it: a soup of twelve triangles. */
function box(width: number, height: number, depth: number, uvs = true): Soup {
  const geometry = new BoxGeometry(width, height, depth).toNonIndexed();
  const count = geometry.getAttribute('position').count;
  return {
    positions: [...geometry.getAttribute('position').array],
    normals: [...geometry.getAttribute('normal').array],
    colors: Array.from({ length: count * 3 }, (_, index) => (index % 3) / 2),
    uvs: uvs ? [...geometry.getAttribute('uv').array] : [],
  };
}

const triangles = (soup: Soup) => soup.positions.length / 9;
const vertex = (soup: Soup, index: number) => soup.positions.slice(index * 3, index * 3 + 3);
function area(soup: Soup) {
  let total = 0;
  for (let index = 0; index < soup.positions.length / 3; index += 3) {
    const [a, b, c] = [vertex(soup, index), vertex(soup, index + 1), vertex(soup, index + 2)];
    const u = b.map((value, axis) => value - a[axis]!);
    const v = c.map((value, axis) => value - a[axis]!);
    total += Math.hypot(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!) / 2;
  }
  return total;
}

describe('subdivision des grandes faces du décor', () => {
  it('une face déjà petite est recopiée telle quelle', () => {
    const small = box(0.4, 0.3, 0.2);
    expect(subdivide(small, 0.5)).toMatchObject(small);
  });

  it('chaque sommet connaît le centre de sa cellule : la pièce du plan s’y lit, pas sur l’axe d’un mur', () => {
    // A 4 m wall face starting on the axis of a shared wall (x = 0), as the floor plan builds it.
    const face: Soup = {
      positions: [0, 0, 0, 4, 0, 0, 0, 2, 0, 4, 0, 0, 4, 2, 0, 0, 2, 0],
      normals: Array.from({ length: 6 }, () => [0, 0, 1]).flat(),
      colors: Array.from({ length: 18 }, () => 1),
      uvs: [],
    };
    const cut = subdivide(face, 0.5);
    expect(cut.cells.length).toBe(cut.positions.length);
    const centres = new Set<string>();
    for (let index = 0; index < cut.positions.length / 3; index++) {
      const centre = [0, 1, 2].map(axis => cut.positions[index * 3 + axis]! + cut.cells[index * 3 + axis]!);
      // Never on the border of the face: at least a quarter of a metre inside.
      expect(centre[0]!).toBeGreaterThanOrEqual(0.25 - 1e-9);
      expect(centre[0]!).toBeLessThanOrEqual(3.75 + 1e-9);
      expect(centre[2]).toBe(0);
      centres.add(centre.map(value => value.toFixed(6)).join());
    }
    // 8 × 4 cells, the six vertices of a cell share one centre.
    expect(centres.size).toBe(32);
    // A face left uncut (no lamp reaches it) looks up its room at its own centre.
    const whole = subdivide(face, 0.5, () => false);
    expect(whole.positions).toEqual(face.positions);
    for (let index = 0; index < 6; index++) {
      expect(whole.positions[index * 3]! + whole.cells[index * 3]!).toBeCloseTo(2, 9);
      expect(whole.positions[index * 3 + 1]! + whole.cells[index * 3 + 1]!).toBeCloseTo(1, 9);
    }
  });

  it('un mur devient une grille : aucune arête au-delà du pas, même surface, mêmes normales', () => {
    const wall = box(4, 2.5, 0.2);
    const cut = subdivide(wall, 0.5);
    // Two faces of 8 × 5 cells, two of 8 × 1, two of 5 × 1, two triangles per cell.
    expect(triangles(cut)).toBe(2 * (2 * 40 + 2 * 8 + 2 * 5));
    expect(area(cut)).toBeCloseTo(area(wall), 6);
    for (let index = 0; index < cut.positions.length / 3; index += 3) {
      const [a, b, c] = [vertex(cut, index), vertex(cut, index + 1), vertex(cut, index + 2)];
      const u = b.map((value, axis) => value - a[axis]!);
      const v = c.map((value, axis) => value - a[axis]!);
      // The legs of every cell stay within the step (its diagonal is not an edge of the grid).
      expect(Math.min(Math.hypot(...u), Math.hypot(...v), Math.hypot(...u.map((value, axis) => value - v[axis]!)))).toBeLessThanOrEqual(0.5 + 1e-6);
      // Same side as the face it comes from: the winding is kept.
      const normal = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
      const stored = cut.normals.slice(index * 3, index * 3 + 3);
      expect(normal[0]! * stored[0]! + normal[1]! * stored[1]! + normal[2]! * stored[2]!).toBeGreaterThan(0);
    }
    expect(cut.normals.length).toBe(cut.positions.length);
    expect(cut.colors.length).toBe(cut.positions.length);
    expect(cut.uvs.length).toBe(cut.positions.length / 3 * 2);
  });

  it('deux faces voisines d’une boîte se rejoignent au bit près : aucune fissure', () => {
    const cut = subdivide(box(3.3, 2.7, 1.9), 0.5);
    const seen = new Map<string, number>();
    for (let index = 0; index < cut.positions.length / 3; index++) {
      const key = vertex(cut, index).join(',');
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    // A point on an edge of the box belongs to two faces; near it there is no other point: every
    // pair of distinct points is at least a tenth of a millimetre apart.
    const points = [...seen.keys()].map(key => key.split(',').map(Number));
    const cellOf = (point: readonly number[]) => point.map(value => Math.round(value * 1e4)).join(',');
    expect(new Set(points.map(cellOf)).size).toBe(points.length);
  });

  it('les coordonnées de texture et les couleurs suivent la position', () => {
    const cut = subdivide(box(2, 2, 2), 0.5);
    // Front face (+Z): u runs with x, v with y, over the whole face.
    for (let index = 0; index < cut.positions.length / 3; index++) {
      if (cut.normals[index * 3 + 2]! < 0.5) continue;
      expect(cut.uvs[index * 2]).toBeCloseTo((cut.positions[index * 3]! + 1) / 2, 6);
      expect(cut.uvs[index * 2 + 1]).toBeCloseTo((cut.positions[index * 3 + 1]! + 1) / 2, 6);
    }
    // A soup without texture coordinates stays without.
    expect(subdivide(box(2, 2, 2, false), 0.5).uvs).toEqual([]);
  });

  it('un triangle seul est coupé en n² triangles semblables', () => {
    const lone: Soup = { positions: [0, 0, 0, 2, 0, 0, 0, 0, -2], normals: [0, 1, 0, 0, 1, 0, 0, 1, 0], colors: [1, 0, 0, 0, 1, 0, 0, 0, 1], uvs: [] };
    const cut = subdivide(lone, 0.5);
    // Longest edge 2,83 m: six steps.
    expect(triangles(cut)).toBe(36);
    expect(area(cut)).toBeCloseTo(2, 6);
    // Colours are mixed like the position: their sum stays one everywhere.
    for (let index = 0; index < cut.colors.length; index += 3) expect(cut.colors[index]! + cut.colors[index + 1]! + cut.colors[index + 2]!).toBeCloseTo(1, 6);
  });

  it('une très grande face reste bornée', () => {
    const cut = subdivide(box(200, 0.1, 200), 0.5);
    // 48 cells at most along an edge: the two large faces dominate.
    expect(triangles(cut)).toBeLessThan(2 * 2 * 48 * 48 + 4 * 2 * 48 + 1);
  });
});
