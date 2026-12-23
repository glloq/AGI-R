import type { PartMark, PartShape } from '../../content/parts';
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

const ink: RGB = [0.05, 0.06, 0.07];
const paper: RGB = [0.93, 0.93, 0.88];
const bright: RGB = [0.62, 0.66, 0.68];
const bead: RGB = [0.36, 0.3, 0.27];
const refused: RGB = [0.9, 0.12, 0.1];
export const capped: RGB = [0.16, 0.42, 0.82];
export const clear: RGB = [0.78, 0.87, 0.92];
export const strapping: RGB = [0.12, 0.32, 0.5];
/** Where the two straps go round a piece, on each side of its middle. */
export const STRAP_AT = 0.26;
/** How far off the piece a mark lies, so that both never fight for the same pixels. */
const OFF = 0.508;

/** What the machines leave on a piece (lot USINE-3), in its own colours; `round`: no flat side to write on. */
export const MARKS: Record<PartMark, (m: Mesher, round: boolean) => void> = {
  hole: m => { m.disc([0, OFF, 0], 1, 0.17, 10, bright, 1); m.disc([0, OFF + 0.006, 0], 1, 0.12, 10, ink, 1); },
  engraving: (m, round) => {
    // A little code of squares, on the front and the back, or on top.
    const dots = [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0], [2, 2], [1, 1]] as const;
    for (const side of round ? [1] : [-1, 1]) for (const [u, v] of dots) {
      const a = -0.34 + u * 0.1, b = 0.24 - v * 0.1;
      if (round) m.face([a + 0.02, OFF, -b + 0.05], [0.075, 0, 0.075], 1, 1, ink);
      else m.face([a * side, b, OFF * side], [0.075, 0.075, 0], 2, side as 1 | -1, ink);
    }
  },
  label: (m, round) => {
    const bars = [-0.11, -0.07, -0.01, 0.05, 0.1];
    m.face([0.2, OFF, 0.27], [0.32, 0, 0.26], 1, 1, paper);
    for (const x of bars) m.face([0.2 + x, OFF + 0.006, 0.27], [0.02, 0, 0.16], 1, 1, ink);
    if (round) return;
    m.face([0.2, 0.28, OFF], [0.32, 0.3, 0], 2, 1, paper);
    for (const x of bars) m.face([0.2 + x, 0.25, OFF + 0.006], [0.02, 0.16, 0], 2, 1, ink);
  },
  weld: (m, round) => {
    if (round) m.prism([0, 0, 0], 1, -0.04, 0.04, 0.53, 12, bead);
    else for (const side of [-1, 1] as const) {
      m.face([0, 0, OFF * side], [1, 0.07, 0], 2, side, bead);
      m.face([OFF * side, 0, 0], [0, 0.07, 1], 0, side, bead);
    }
  },
  // Almost flush, so that what is stacked on it still lies flat.
  cap: m => {
    m.prism([0, 0, 0], 1, 0.44, OFF + 0.022, 0.25, 10, capped);
    for (const size of [[0.34, 0, 0.07], [0.07, 0, 0.34]] as [number, number, number][]) m.face([0, OFF + 0.028, 0], size, 1, 1, ink);
  },
  reject: (m, round) => {
    // A cross laid flat on top, and on the front and the back of a cube.
    for (const turn of [-1, 1]) {
      const [a, b] = [0.3, 0.05];
      const bar: [number, number][] = [[-a - b, turn * (-a + b)], [-a + b, turn * (-a - b)], [a + b, turn * (a - b)], [a - b, turn * (a + b)]];
      const at = (to: (u: number, v: number) => [number, number, number], normal: [number, number, number]) => {
        const [p, q, r, s] = bar.map(([u, v]) => to(u, v));
        m.quad(p!, q!, r!, s!, refused, normal);
      };
      at((u, v) => [u, OFF + 0.008 + turn * 0.002, v], [0, 1, 0]);
      if (!round) for (const side of [-1, 1]) at((u, v) => [u, v, side * (OFF + 0.008 + turn * 0.002)], [0, 0, side]);
    }
  },
  // A die: one on top, two and five across the belt, three and four along it.
  pips: (m, round) => {
    const a = 0.25, dots: readonly (readonly [number, number])[][] = [[[0, 0]], [[-a, a], [a, -a]], [[-a, a], [0, 0], [a, -a]], [[-a, a], [a, a], [-a, -a], [a, -a]], [[-a, a], [a, a], [0, 0], [-a, -a], [a, -a]]];
    m.disc([0, OFF, 0], 1, 0.12, 8, ink, 1);
    if (round) return;
    for (const [axis, side, count] of [[2, 1, 2], [2, -1, 5], [0, 1, 3], [0, -1, 4]] as const) for (const [u, v] of dots[count - 1]!) m.disc(axis === 2 ? [u, v, side * OFF] : [side * OFF, v, u], axis, 0.11, 6, ink, side);
  },
  // Turns of clear film, on the sides only: what is under them stays seen.
  film: (m, round) => {
    const off = OFF + 0.015;
    for (const y of [-0.36, -0.12, 0.12, 0.36]) {
      if (round) { m.prism([0, y, 0], 1, -0.05, 0.05, 0.54, 12, clear); continue; }
      for (const side of [-1, 1] as const) { m.face([0, y, off * side], [2 * off, 0.1, 0], 2, side, clear); m.face([off * side, y, 0], [0, 0.1, 2 * off], 0, side, clear); }
    }
  },
  strap: (m, round) => {
    const off = OFF + 0.01;
    for (const x of [-STRAP_AT, STRAP_AT]) {
      if (round) { m.prism([0, x, 0], 1, -0.035, 0.035, 0.53, 12, strapping); continue; }
      m.face([x, off, 0], [0.07, 0, 2 * off], 1, 1, strapping);
      for (const side of [-1, 1] as const) m.face([x, 0, off * side], [0.07, 2 * off, 0], 2, side, strapping);
    }
  },
};
