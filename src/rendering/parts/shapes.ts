import type { PartShape } from '../../content/parts';
import { mix, type Mesher, type RGB, type Vec3 } from '../kit/mesher';

/** The shapes of the pieces of a production line (lot USINE-1), of unit size, for the pieces and for the plate of their arrival. */

const paint: RGB = [1, 1, 1];
/** The rims: they part two white cubes of a pile from each other. */
const rim: RGB = [0.62, 0.62, 0.62];

/** A box whose faces have a darker border. */
function rimmed(m: Mesher, half: number, border: number) {
  for (const axis of [0, 1, 2] as const) for (const sign of [-1, 1] as const) {
    const at = (u: number, v: number): Vec3 => {
      const p: Vec3 = [0, 0, 0];
      p[axis] = sign * half; p[(axis + 1) % 3] = u; p[(axis + 2) % 3] = v;
      return p;
    };
    const out: Vec3 = [0, 0, 0];
    out[axis] = sign;
    const inner = half - border;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    m.quad(at(-inner, -inner), at(inner, -inner), at(inner, inner), at(-inner, inner), paint, out);
    corners.forEach(([u, v], k) => {
      const [nu, nv] = corners[(k + 1) % 4]!;
      m.quad(at(u * half, v * half), at(nu * half, nv * half), at(nu * inner, nv * inner), at(u * inner, v * inner), rim, out);
    });
  }
}

export const SHAPES: Record<PartShape, (m: Mesher) => void> = {
  cube: m => rimmed(m, 0.5, 0.055),
  cylinder: m => { m.prism([0, 0, 0], 1, -0.5, 0.5, 0.5, 12, paint); },
  cone: m => { m.prism([0, 0, 0], 1, -0.5, 0.5, 0.5, 12, paint, 0.02); },
  frustum: m => { m.prism([0, 0, 0], 1, -0.5, 0.5, 0.5, 12, paint, 0.27); },
  prism: m => { m.prism([0, -0.12, 0], 2, -0.5, 0.5, 0.56, 3, paint, 0.56, Math.PI / 2); },
  pyramid: m => { m.prism([0, 0, 0], 1, -0.5, 0.5, 0.68, 4, paint, 0.02); },
  icosphere: m => { m.sphere([0, 0, 0], 0.5, 8, 6, (segment, ring) => (segment + ring) % 2 ? paint : mix(paint, rim, 0.35)); },
  polygon: m => { m.prism([0, 0, 0], 1, -0.5, 0.5, 0.52, 6, paint); },
  // A heap of crumbs, a little of each tone.
  granules: m => {
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4;
      const far = 0.42 * Math.sqrt((k % 9) / 9);
      const half = 0.1 + next() * 0.05;
      const s = Math.sin(a * 3), c = Math.cos(a * 3);
      m.orientedBox([far * Math.cos(a), k < 9 ? -0.5 + half : -0.5 + half * 2.6, far * Math.sin(a)], [[c, 0, s], [0, 1, 0], [-s, 0, c]], [half, half, half * 0.9], mix(rim, paint, next()));
    }
  },
};
