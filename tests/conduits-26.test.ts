// Lot CONDUITS-26 (docs/117 § 27, greg 2026-12-29) : le conduit montré en volume avant d'être posé.
import { describe, expect, it } from 'vitest';
import { ductGhost } from '../src/content/duct-glow';

const size = { width: 0.6, height: 0.34 };
const range = (shapes: ReturnType<typeof ductGhost>, axis: 0 | 1 | 2) => {
  const values = shapes.flatMap(item => item.points.filter((_, index) => index % 3 === axis));
  return [Math.min(...values), Math.max(...values)] as const;
};

describe('conduit montré avant d’être posé (CONDUITS-26)', () => {
  it('n’est fait que de surfaces : un trait fin ne se voit pas de loin', () => {
    const shapes = ductGhost([[0, 0], [3, 0], [3, 2]], [0, 0, 1], 0, [1, 1, 0], size);
    expect(shapes.length).toBeGreaterThan(0);
    for (const shape of shapes) {
      expect(shape.fill).toBe(true);
      expect(shape.points.length % 9).toBe(0);
      expect(shape.points.every(Number.isFinite)).toBe(true);
    }
  });
  it('un seul point : une boîte large comme le conduit', () => {
    const shapes = ductGhost([[2, 1]], [0], 0, [1, 1, 0], size);
    const [low, high] = range(shapes, 0);
    expect(high - low).toBeGreaterThan(0.6);
    expect(high - low).toBeLessThan(0.8);
  });
  it('en hauteur : son volume là-haut, et ses poteaux jusqu’au sol de l’étage', () => {
    const shapes = ductGhost([[0, 0], [3, 0]], [1, 1], 3, [1, 1, 0], size);
    const [low, high] = range(shapes, 1);
    expect(low).toBeCloseTo(3, 6);
    expect(high).toBeGreaterThan(4.34);
    expect(range([shapes[0]!], 1)[0]).toBeCloseTo(4, 6);
  });
  it('une montée trop courte pour sa pente se montre quand même, d’un point à l’autre', () => {
    const shapes = ductGhost([[0, 0], [0.7, 0]], [0, 1.5], 0, [1, 1, 0], size);
    const [low, high] = range([shapes[0]!], 1);
    expect(low).toBeCloseTo(0, 6);
    expect(high).toBeGreaterThan(1.8);
  });
});
