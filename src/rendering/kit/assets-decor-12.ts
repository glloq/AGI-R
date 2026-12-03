import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, fitted, glass, paper, rod, shades, skin, steel, tri, white,
  type Builder,
} from './parts';

/*
 * Lot 12 of the decor kit (docs/38): abandonment and ruin, beside the rubble pile, the fallen ceiling
 * tile and the hanging cables already in the kit. Same rules as the rest of the kit (ADR 0045): front
 * is +z, the entity box is centred on the origin, flat details sit `skin` proud of their support.
 * Scatter (shards, papers, weeds) comes from a fixed pseudo-random sequence: every build is the same.
 * Authoring rule (docs/38): this decor never sits in front of a clue.
 */

const frosted = mix(glass, white, 0.5);
const stem = rgb('#5a4630');
const wet = rgb('#33414a');
const rust = rgb('#8a4a2a');
const straw = rgb('#d9b45a');

/** Deterministic pseudo-random number in [0, 1) for the index `i`. */
function rnd(i: number) {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Bounds [a, b] mirrored to the left side when `side` is −1. */
const mirrored = (side: number, a: number, b: number) => (side > 0 ? [a, b] : [-b, -a]) as [number, number];

/** Convex polygon (x, z) extruded between heights ya and yb. */
function slabY(m: Mesher, pts: readonly [number, number][], ya: number, yb: number, color: RGB) {
  const n = pts.length;
  const cx = pts.reduce((s, p) => s + p[0], 0) / n;
  const cz = pts.reduce((s, p) => s + p[1], 0) / n;
  for (let i = 1; i + 1 < n; i++) {
    tri(m, [pts[0]![0], yb, pts[0]![1]], [pts[i]![0], yb, pts[i]![1]], [pts[i + 1]![0], yb, pts[i + 1]![1]], color, [0, 1, 0]);
    tri(m, [pts[0]![0], ya, pts[0]![1]], [pts[i]![0], ya, pts[i]![1]], [pts[i + 1]![0], ya, pts[i + 1]![1]], color, [0, -1, 0]);
  }
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % n]!;
    let nx = q[1] - p[1];
    let nz = -(q[0] - p[0]);
    if (nx * (p[0] - cx) + nz * (p[1] - cz) < 0) { nx = -nx; nz = -nz; }
    m.quad([p[0], ya, p[1]], [q[0], ya, q[1]], [q[0], yb, q[1]], [p[0], yb, p[1]], color, [nx, 0, nz]);
  }
}

/** Triangular prism along z between z0 and z1 over the triangle (a, b, c) of the xy plane. */
function wedgeZ(m: Mesher, a: [number, number], b: [number, number], c: [number, number], z0: number, z1: number, color: RGB) {
  const pts = [a, b, c];
  tri(m, [a[0], a[1], z1], [b[0], b[1], z1], [c[0], c[1], z1], color, [0, 0, 1]);
  tri(m, [a[0], a[1], z0], [b[0], b[1], z0], [c[0], c[1], z0], color, [0, 0, -1]);
  for (let i = 0; i < 3; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % 3]!;
    const r = pts[(i + 2) % 3]!;
    let n: Vec3 = [q[1] - p[1], -(q[0] - p[0]), 0];
    if (n[0] * (r[0] - p[0]) + n[1] * (r[1] - p[1]) > 0) n = [-n[0], -n[1], 0];
    m.quad([p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], color, n);
  }
}

/** Irregular flat blot facing up at height y: a fan of `n` points around (cx, cz). */
function blot(m: Mesher, cx: number, cz: number, rx: number, rz: number, y: number, n: number, seed: number, color: RGB) {
  const pts: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2 * Math.PI / n;
    const k = 0.7 + 0.3 * rnd(seed + i);
    pts.push([cx + rx * k * Math.cos(a), y, cz + rz * k * Math.sin(a)]);
  }
  for (let i = 0; i < n; i++) tri(m, [cx, y, cz], pts[i]!, pts[(i + 1) % n]!, color, [0, 1, 0]);
}

// ——— Walls and corners ———

/** Climbing ivy: three woody stems from the floor and leaves in three greens. Stands against a wall. */
const ivyWall: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.006, 0.08 * d, 0.01 * w);
  const zs = -0.15 * d;
  const greens = [c.dark, c.base, c.light];
  const leaf = Math.min(0.045, 0.06 * w, 0.05 * h);
  let seed = 1;
  for (let s = 0; s < 3; s++) {
    let x = (-0.3 + 0.3 * s) * w;
    let y = y0 + 2 * half;
    const steps = 6;
    for (let k = 0; k < steps; k++) {
      const nx = clamp(x + (rnd(seed++) - 0.5) * 0.25 * w, Math.max(-0.4 * w, -w / 2 + 2 * half), Math.min(0.4 * w, w / 2 - 2 * half));
      const ny = y0 + 2 * half + (k + 1) / steps * (0.92 * h - 4 * half);
      rod(body, [x, y, zs], [nx, ny, zs], half, stem);
      for (let j = 0; j < 4; j++) {
        const l = leaf * (0.7 + 0.3 * rnd(seed++));
        const lx = clamp(nx + (rnd(seed++) - 0.5) * 0.16 * w, -0.5 * w + l, 0.5 * w - l);
        const ly = clamp(ny + (rnd(seed++) - 0.5) * 0.12 * h, y0 + l, h / 2 - l);
        const layer = Math.floor(rnd(seed++) * 3);
        const z = (0.05 + 0.12 * layer) * d;
        const a = rnd(seed++) * Math.PI;
        const u: Vec3 = [Math.cos(a) * l, Math.sin(a) * l, 0];
        const v: Vec3 = [-Math.sin(a) * 0.55 * l, Math.cos(a) * 0.55 * l, 0];
        body.quad([lx + u[0], ly + u[1], z], [lx + v[0], ly + v[1], z], [lx - u[0], ly - u[1], z], [lx - v[0], ly - v[1], z], greens[layer]!, [0, 0, 1]);
      }
      x = nx;
      y = ny;
    }
  }
};

/** Cobweb in a top corner: radial threads, four rings of silk, a small spider. */
const cobweb: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const half = Math.min(0.003, 0.05 * d, 0.01 * Math.min(w, h));
  const m = 2 * half;
  const o: Vec3 = [-w / 2 + m, h / 2 - m, 0];
  const reach = Math.min(w, h) - 2 * m;
  const spokes = 6;
  const ends: Vec3[][] = [];
  for (let i = 0; i < spokes; i++) {
    const a = -Math.PI / 2 * (0.06 + 0.88 * i / (spokes - 1));
    const L = reach * (0.82 + 0.15 * rnd(i + 3));
    const dir: [number, number] = [Math.cos(a), Math.sin(a)];
    rod(body, o, [o[0] + dir[0] * L, o[1] + dir[1] * L, 0], half, c.base);
    ends.push([0.25, 0.45, 0.65, 0.85].map(f => [o[0] + dir[0] * L * f, o[1] + dir[1] * L * f, 0] as Vec3));
  }
  for (let r = 0; r < 4; r++) for (let i = 0; i + 1 < spokes; i++) rod(body, ends[i]![r]!, ends[i + 1]![r]!, 0.7 * half, c.light);
  const s = ends[2]![2]!;
  const sr = Math.min(0.025 * Math.min(w, h), 0.3 * d);
  body.sphere([s[0], s[1], 0], sr, 6, 3, () => black);
};

// ——— On the floor ———

/** Broken glass: sixteen flat shards of two tints. */
const brokenGlass: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const m = Math.min(w, d);
  const tints = [frosted, mix(glass, white, 0.25)];
  for (let i = 0; i < 16; i++) {
    const s = (0.04 + 0.06 * rnd(i * 7 + 1)) * m;
    const cx = (rnd(i * 7 + 2) - 0.5) * (w - 2 * s);
    const cz = (rnd(i * 7 + 3) - 0.5) * (d - 2 * s);
    const a0 = rnd(i * 7 + 4) * 2 * Math.PI;
    const pts: [number, number][] = [0, 2.1, 4.2].map((k, j) => {
      const r = s * (0.6 + 0.4 * rnd(i * 7 + 5 + j));
      return [cx + r * Math.cos(a0 + k), cz + r * Math.sin(a0 + k)];
    });
    // The two tints never share a plane: the second starts `skin` above the floor.
    slabY(body, pts, y0 + (i % 2) * skin, y0 + (0.2 + 0.6 * rnd(i * 13 + 9)) * h + (i % 2) * skin, tints[i % 2]!);
  }
};

/** Water puddle: dark wet blot with a lighter reflection. */
const puddle: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  blot(body, 0, 0, 0.5 * w, 0.5 * d, y0 + 0.3 * h, 14, 11, wet);
  blot(body, -0.08 * w, -0.05 * d, 0.22 * w, 0.16 * d, y0 + 0.3 * h + skin, 9, 31, c.light);
};

/** Scattered papers: an open folder, a loose pile, strays turned every way and two crumpled balls. */
const scatteredPapers: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const k = 0.55 * Math.min(w / 0.8, d / 0.6);
  const sw = 0.105 * k;
  const sl = 0.1485 * k;
  const ink = rgb('#2f3b48');
  const manila = rgb('#d8b86a');
  // Each sheet on its own level, its writing half a level above: nothing is coplanar.
  const step = Math.min(skin, 0.035 * h);
  let level = 0;
  const sheet = (fx: number, fz: number, a: number, col: RGB, lines: number, s = 1, title = ink) => {
    const y = y0 + step * (1 + 2 * level++);
    const u: [number, number] = [Math.cos(a), Math.sin(a)];
    const v: [number, number] = [-Math.sin(a), Math.cos(a)];
    const at = (p: number, q: number, lift = 0): Vec3 => [fx * w + u[0] * p + v[0] * q, y + lift, fz * d + u[1] * p + v[1] * q];
    body.quad(at(-s * sw, -s * sl), at(s * sw, -s * sl), at(s * sw, s * sl), at(-s * sw, s * sl), col, [0, 1, 0]);
    for (let j = 0; j < lines; j++) {
      const q = (-0.72 + 0.24 * j) * sl;
      const end = j === lines - 1 ? 0.15 : j === 0 ? 0.3 : 0.72;
      const lw = j === 0 ? 0.05 * sl : 0.03 * sl;
      body.quad(at(-0.72 * sw, q - lw, step), at(end * sw, q - lw, step), at(end * sw, q + lw, step), at(-0.72 * sw, q + lw, step),
        j === 0 ? title : ink, [0, 1, 0]);
    }
  };
  // An open folder, two sheets slipping out of it, a loose pile and strays.
  sheet(0.2, -0.17, 0.25, manila, 0, 1.08);
  const open = 2 * 1.08 * sw;
  sheet(0.2 + open * Math.cos(0.25) / w, -0.17 + open * Math.sin(0.25) / d, 0.25, manila, 0, 1.08);
  sheet(0.22, -0.14, 0.4, paper, 6);
  sheet(-0.08, 0.02, -0.3, paper, 6);
  sheet(-0.05, 0.05, 0.15, paper, 5);
  sheet(-0.1, 0.0, 0.7, paper, 6, 1, alarm);
  for (let i = 0; i < 5; i++) {
    const fx = [-0.34, -0.3, 0.06, 0.33, -0.02][i]!;
    const fz = [-0.2, 0.24, 0.3, 0.2, -0.3][i]!;
    sheet(fx + (rnd(i * 3 + 1) - 0.5) * 0.04, fz + (rnd(i * 3 + 2) - 0.5) * 0.04, (rnd(i * 3 + 3) - 0.5) * 2.4, paper, 4 + (i % 3));
  }
  // Two crumpled balls on the floor.
  const r = Math.min(0.025, 0.45 * h, 0.06 * w, 0.06 * d);
  for (const [fx, fz] of [[0.36, -0.02], [-0.25, -0.02]] as const) body.sphere([fx * w, y0 + r, fz * d], r, 5, 4, () => paper);
};

/** Weeds through a floor crack: a dark zigzag crack and three tufts of blades. Not solid. */
const weedsTuft: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const crack: [number, number][] = [[-0.48, -0.3], [-0.25, -0.1], [-0.05, -0.18], [0.15, 0.08], [0.3, 0.02], [0.48, 0.28]];
  const cw = 0.02 * Math.min(w, d);
  for (let i = 0; i + 1 < crack.length; i++) {
    const [ax, az] = crack[i]!;
    const [bx, bz] = crack[i + 1]!;
    const p: Vec3 = [ax * w, y0 + skin, az * d];
    const q: Vec3 = [bx * w, y0 + skin, bz * d];
    body.quad([p[0], p[1], p[2] - cw], [q[0], q[1], q[2] - cw], [q[0], q[1], q[2] + cw], [p[0], p[1], p[2] + cw], rgb('#2a2622'), [0, 1, 0]);
  }
  const greens = [c.dark, c.base, c.light];
  const m = Math.min(w, d);
  const tufts = [[-0.25, -0.1], [0.15, 0.08], [0.3, 0.02]] as const;
  for (const [t, [fx, fz]] of tufts.entries()) {
    for (let b = 0; b < 7; b++) {
      const seed = t * 20 + b * 3;
      const ang = b * 2 * Math.PI / 7 + rnd(seed);
      const lean = 0.12 * m * (0.5 + 0.5 * rnd(seed + 1));
      const bx = fx * w;
      const bz = fz * d;
      const bw = 0.015 * m;
      const hgt = (0.5 + 0.45 * rnd(seed + 2)) * h;
      const a: Vec3 = [bx - bw * Math.sin(ang), y0, bz + bw * Math.cos(ang)];
      const e: Vec3 = [bx + bw * Math.sin(ang), y0, bz - bw * Math.cos(ang)];
      const tip: Vec3 = [clamp(bx + lean * Math.cos(ang), -0.48 * w, 0.48 * w), y0 + hgt, clamp(bz + lean * Math.sin(ang), -0.48 * d, 0.48 * d)];
      const u: Vec3 = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
      const v: Vec3 = [tip[0] - a[0], tip[1] - a[1], tip[2] - a[2]];
      const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const col = greens[b % 3]!;
      tri(body, a, e, tip, col, n);
      tri(body, a, e, tip, col, [-n[0], -n[1], -n[2]]);
    }
  }
};

// ——— Fallen and broken furniture ———

/** Fluorescent fitting hanging by one chain, the other broken: tilted housing, tube that lights, loose wire. */
const hangingNeon: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.45, -0.35], [0.35, 0.45]] as const) put(body, x, [0.97, 1], [-0.3, 0.3], darkSteel);
  const A: Vec3 = [-0.4 * w, y0 + 0.62 * h, 0];
  const B: Vec3 = [0.4 * w, y0 + 0.14 * h, 0];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const u: Vec3 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L, 0];
  const v: Vec3 = [-u[1], u[0], 0];
  const hv = Math.min(0.04 * h, 0.03 * w);
  const r = Math.min(0.02 * h, 0.015 * w, 0.2 * d);
  const mid: Vec3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0];
  body.orientedBox(mid, [u, v, [0, 0, 1]], [L / 2, hv, 0.3 * d], c.base);
  lamp.orientedBox([mid[0] - v[0] * (hv + r), mid[1] - v[1] * (hv + r), 0], [u, v, [0, 0, 1]], [0.46 * L, r, r], white);
  const half = Math.min(0.004, 0.05 * d, 0.01 * w);
  rod(body, [A[0], h / 2 - 0.03 * h, 0], [A[0], A[1], 0], half, steel);
  rod(body, [0.4 * w, h / 2 - 0.03 * h, 0], [0.4 * w, h / 2 - 0.22 * h, 0], half, steel);
  rod(body, [mid[0] + v[0] * hv, mid[1] + v[1] * hv, 0], [0, h / 2 - 1.5 * half, 0], half, black);
};

/** Tipped-over drum leaking: drum on its side with two rolling rings, open bung, stream and spill. */
const leakingBarrel: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const R = 0.47 * Math.min(h, d);
  const yc = y0 + 0.5 * Math.min(h, d);
  body.prism([0, yc, 0], 0, -0.48 * w, 0.2 * w, R, 14, c.base);
  for (const x of [-0.3, 0.0]) body.prism([0, yc, 0], 0, (x - 0.02) * w, (x + 0.02) * w, 0.5 * Math.min(h, d), 14, rust);
  const bung: Vec3 = [0.2 * w + skin, yc - 0.55 * R, 0.3 * R];
  body.disc(bung, 0, 0.1 * R, 8, black, 1);
  const half = Math.min(0.006, 0.02 * Math.min(w, h, d));
  rod(body, [0.2 * w + 2 * half, bung[1], bung[2]], [0.2 * w + 2 * half, y0 + skin, bung[2]], half, rgb('#3d5a2a'));
  blot(body, 0.33 * w, 0.1 * d, 0.16 * w, 0.38 * d, y0 + skin, 12, 91, rgb('#3d5a2a'));
};

/** Smashed wooden crate: posts, missing and broken planks, straw inside. */
const smashedCrate: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.06], [-0.5, 0.5], c.dark);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(body, mirrored(x, 0.44, 0.5), [0.06, 1], mirrored(z, 0.44, 0.5), c.dark);
  put(body, [-0.44, 0.44], [0.06, 0.5], [-0.44, 0.44], straw);
  const rows: [number, number][] = [[0.08, 0.36], [0.38, 0.66], [0.68, 0.96]];
  // Back and left sides whole, right side missing its top plank, front broken.
  for (const y of rows) put(body, [-0.44, 0.44], y, [-0.5, -0.46], c.base);
  for (const y of rows) put(body, [-0.5, -0.46], y, [-0.44, 0.44], c.base);
  for (const y of rows.slice(0, 2)) put(body, [0.46, 0.5], y, [-0.44, 0.44], c.base);
  put(body, [-0.44, 0.44], rows[0]!, [0.46, 0.5], c.base);
  put(body, [0.1, 0.44], rows[1]!, [0.46, 0.5], c.base);
  wedgeZ(body, [0.1 * w, y0 + 0.38 * h], [0.1 * w, y0 + 0.66 * h], [-0.02 * w, y0 + 0.5 * h], 0.46 * d, 0.5 * d, c.base);
  put(body, [-0.44, -0.08], rows[2]!, [0.46, 0.5], c.base);
  wedgeZ(body, [-0.08 * w, y0 + 0.68 * h], [-0.08 * w, y0 + 0.96 * h], [0.04 * w, y0 + 0.86 * h], 0.46 * d, 0.5 * d, c.base);
  // A plank knocked in, lying on the straw.
  body.orientedBox([0, y0 + 0.5 * h + 0.02 * d, -0.05 * d], [[1, 0, 0], [0, 0, 1], [0, -1, 0]], [0.3 * w, 0.2 * d, 0.02 * d], c.light);
  for (let i = 0; i < 5; i++) {
    const x = (-0.3 + 0.15 * i) * w;
    tri(body, [x - 0.02 * w, y0 + 0.5 * h, 0.2 * d], [x + 0.02 * w, y0 + 0.5 * h, 0.2 * d], [x + 0.04 * w, y0 + 0.62 * h, 0.15 * d], straw, [0, 0, 1]);
  }
};

export const decorLot12Builders = {
  'ivy-wall': ivyWall, cobweb, 'broken-glass': brokenGlass, puddle, 'scattered-papers': scatteredPapers,
  'weeds-tuft': weedsTuft, 'hanging-neon': hangingNeon, 'leaking-barrel': leakingBarrel, 'smashed-crate': smashedCrate,
} satisfies Partial<Record<KitAssetId, Builder>>;
