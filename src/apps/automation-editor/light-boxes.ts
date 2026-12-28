import type { Vec3 } from '../../content/points-3d';

export interface LitBox { readonly position: readonly number[]; readonly size: readonly number[] }
export type Dot = readonly [number, number];

/** The corners of a box: bit 0 is X, bit 1 is Y, bit 2 is Z. */
export const boxCorners = ({ position, size }: LitBox): Vec3[] => Array.from({ length: 8 }, (_, corner) =>
  [0, 1, 2].map(axis => position[axis]! + (corner >> axis & 1 ? 0.5 : -0.5) * size[axis]!) as unknown as Vec3);
/** Its twelve edges, as pairs of corners. */
export const BOX_EDGES: readonly Dot[] = [0, 1, 2].flatMap(axis => Array.from({ length: 8 }, (_, corner) => corner).filter(corner => !(corner >> axis & 1)).map(corner => [corner, corner | 1 << axis] as const));

/** The outline round points of the picture (monotone chain). */
export function hull(points: readonly Dot[]): Dot[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: readonly Dot[]) => {
    const line: Dot[] = [];
    for (const p of list) {
      for (;;) {
        const a = line.at(-2), b = line.at(-1);
        if (!a || !b || (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        line.pop();
      }
      line.push(p);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Closest and widest the view goes to hold what is lit, in metres. */
const NEAR = 1.6, FAR = 60;

/** Where the view turns and from how far, to hold every box (`fov`: its smaller opening, in degrees). */
export function framing(boxes: readonly LitBox[], fov: number): { focus: [number, number, number]; distance: number } {
  const ends = [0, 1, 2].map(axis => [Math.min(...boxes.map(box => box.position[axis]! - box.size[axis]! / 2)), Math.max(...boxes.map(box => box.position[axis]! + box.size[axis]! / 2))] as const);
  const radius = Math.hypot(...ends.map(([min, max]) => max - min)) / 2;
  return {
    focus: ends.map(([min, max]) => (min + max) / 2) as [number, number, number],
    distance: Math.min(FAR, Math.max(NEAR, radius / Math.sin(fov * Math.PI / 360) * 1.1)),
  };
}
