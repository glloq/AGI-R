import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, digit, fitted, glass, hazard, paper, rod, shades, skin, steel, stroke, tri, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 12 of the decor kit (docs/38): abandonment and ruin, beside the rubble pile, the fallen ceiling
 * tile and the hanging cables already in the kit. Same rules as the rest of the kit (ADR 0045): front
 * is +z, the entity box is centred on the origin, flat details sit `skin` proud of their support.
 * Scatter (leaves, shards, papers) comes from a fixed pseudo-random sequence: every build is the same.
 * Authoring rule (docs/38): this decor never sits in front of a clue.
 */

const frosted = mix(glass, white, 0.5);
const stem = rgb('#5a4630');
const wet = rgb('#33414a');
const rust = rgb('#8a4a2a');
const brick = rgb('#a5533a');
const cyan = rgb('#2bb5c9');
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

/** A flat diamond facing up (leaf, scrap) at (x, y, z), long half `l`, turned by `a`. */
function diamondUp(m: Mesher, x: number, y: number, z: number, l: number, a: number, color: RGB) {
  const u: [number, number] = [Math.cos(a) * l, Math.sin(a) * l];
  const v: [number, number] = [-Math.sin(a) * 0.5 * l, Math.cos(a) * 0.5 * l];
  m.quad([x + u[0], y, z + u[1]], [x + v[0], y, z + v[1]], [x - u[0], y, z - u[1]], [x - v[0], y, z - v[1]], color, [0, 1, 0]);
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

/** Boarded-up window: frame and sill, dark void with glass shards in the corners, four nailed planks. */
const boardedWindow: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const side of [-1, 1]) put(body, mirrored(side, 0.44, 0.5), [0.06, 0.94], [-0.5, 0.1], c.base);
  put(body, [-0.5, 0.5], [0.94, 1], [-0.5, 0.1], c.base);
  put(body, [-0.5, 0.5], [0, 0.06], [-0.5, 0.3], c.light);
  put(body, [-0.44, 0.44], [0.06, 0.94], [-0.5, -0.4], rgb('#15191c'));
  const zv = -0.4 * d + skin;
  tri(body, [-0.44 * w, y0 + 0.94 * h, zv], [-0.25 * w, y0 + 0.94 * h, zv], [-0.44 * w, y0 + 0.72 * h, zv], frosted, [0, 0, 1]);
  tri(body, [0.44 * w, y0 + 0.06 * h, zv], [0.44 * w, y0 + 0.3 * h, zv], [0.3 * w, y0 + 0.06 * h, zv], frosted, [0, 0, 1]);
  const ph = Math.min(0.06 * h, 0.08 * w);
  const hz = 0.05 * d;
  const planks: [number, number][] = [[0.8, 0.08], [0.56, -0.12], [0.3, 0.05], [0.47, 0.3]];
  planks.forEach(([fy, want], i) => {
    const cy = y0 + fy * h;
    const room = Math.min(cy - y0, h / 2 - cy) - ph;
    const a = Math.sign(want) * Math.min(Math.abs(want), Math.atan(Math.max(0, room) / (0.47 * w)));
    const L = 0.47 * w / Math.cos(a);
    const zc = (-0.2 + 0.13 * i) * d;
    const u: Vec3 = [Math.cos(a), Math.sin(a), 0];
    const v: Vec3 = [-Math.sin(a), Math.cos(a), 0];
    body.orientedBox([0, cy, zc], [u, v, [0, 0, 1]], [L, ph, hz], i % 2 ? wood : mix(wood, white, 0.15));
    for (const k of [-1, 1]) body.disc([k * 0.85 * L * u[0], cy + k * 0.85 * L * u[1], zc + hz + skin], 2, 0.15 * ph, 6, darkSteel, 1);
  });
};

/** Hole in a plastered wall: brickwork behind, jagged edges, cracks, plaster chunks at its foot. */
const wallBreach: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.1], rgb('#b4ada3'));
  const hole = { x: [-0.25, 0.2], y: [0.35, 0.75] } as const;
  put(body, [-0.5, 0.5], [0, hole.y[0]], [-0.1, 0.25], c.base);
  put(body, [-0.5, 0.5], [hole.y[1], 1], [-0.1, 0.25], c.base);
  put(body, [-0.5, hole.x[0]], [hole.y[0], hole.y[1]], [-0.1, 0.25], c.base);
  put(body, [hole.x[1], 0.5], [hole.y[0], hole.y[1]], [-0.1, 0.25], c.base);
  const teeth: [[number, number], [number, number], [number, number]][] = [
    [[-0.25, 0.42], [-0.25, 0.6], [-0.15, 0.5]], [[-0.25, 0.75], [-0.05, 0.75], [-0.18, 0.66]],
    [[0.2, 0.7], [0.2, 0.5], [0.12, 0.62]], [[0.0, 0.35], [0.2, 0.35], [0.12, 0.43]], [[-0.25, 0.35], [-0.08, 0.35], [-0.25, 0.4]],
  ];
  for (const [a, b, e] of teeth) {
    wedgeZ(body, [a[0] * w, y0 + a[1] * h], [b[0] * w, y0 + b[1] * h], [e[0] * w, y0 + e[1] * h], -0.1 * d, 0.25 * d, c.base);
  }
  // Brick courses seen through the hole.
  const zb = -0.1 * d + skin;
  const rows = 6;
  for (let j = 0; j < rows; j++) {
    const ya = hole.y[0] + (hole.y[1] - hole.y[0]) * j / rows + 0.006;
    const yb = hole.y[0] + (hole.y[1] - hole.y[0]) * (j + 1) / rows - 0.006;
    const shift = j % 2 ? 0.06 : 0;
    for (let i = -1; i < 5; i++) {
      const a = Math.max(hole.x[0], hole.x[0] + 0.12 * i + shift + 0.006);
      const b = Math.min(hole.x[1], hole.x[0] + 0.12 * (i + 1) + shift - 0.006);
      if (b - a < 0.02) continue;
      body.face([(a + b) / 2 * w, y0 + (ya + yb) / 2 * h, zb], [(b - a) * w, (yb - ya) * h, 0], 2, 1, brick);
    }
  }
  const zf = 0.25 * d + skin;
  const lw = 0.008 * Math.min(w, h);
  const cracks: [[number, number], [number, number], [number, number]][] = [
    [[-0.25, 0.75], [-0.33, 0.86], [-0.4, 0.95]], [[0.2, 0.7], [0.3, 0.8], [0.42, 0.84]], [[0.0, 0.35], [0.08, 0.22], [0.05, 0.1]],
  ];
  for (const [a, b, e] of cracks) {
    stroke(body, [a[0] * w, y0 + a[1] * h], [b[0] * w, y0 + b[1] * h], lw, zf, c.dark);
    stroke(body, [b[0] * w, y0 + b[1] * h], [e[0] * w, y0 + e[1] * h], lw, zf, c.dark);
  }
  const s = Math.min(0.04 * w, 0.05 * h, 0.08 * d);
  for (let i = 0; i < 3; i++) {
    const a = rnd(40 + i) * Math.PI;
    body.orientedBox([(-0.15 + 0.15 * i) * w, y0 + s, 0.38 * d], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [s, s, s], c.base);
  }
};

/** Graffiti on a concrete panel: red arrow with drips, cyan circle, yellow number "07", tie holes. */
const graffitiPanel: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.1], c.base);
  const z = 0.1 * d + skin;
  for (const x of [-0.42, 0.42]) for (const y of [0.12, 0.88]) body.disc([x * w, y0 + y * h, z], 2, 0.02 * Math.min(w, h), 8, c.dark, 1);
  const s = Math.min(w, h);
  const ya = y0 + 0.32 * h;
  stroke(body, [-0.35 * w, ya], [0.13 * w, ya], 0.06 * s, z, alarm);
  tri(body, [0.13 * w, ya + 0.09 * s, z], [0.13 * w, ya - 0.09 * s, z], [0.25 * w, ya, z], alarm, [0, 0, 1]);
  for (const [x, l] of [[-0.3, 0.12], [-0.12, 0.08], [0.05, 0.15]] as const) stroke(body, [x * w, ya], [x * w, ya - l * h], 0.01 * s, z, alarm);
  const cx = 0.3 * w;
  const cy = y0 + 0.64 * h;
  const R = 0.14 * s;
  for (let i = 0; i < 10; i++) {
    const a0 = i * Math.PI / 5;
    const a1 = (i + 1) * Math.PI / 5;
    stroke(body, [cx + R * Math.cos(a0), cy + R * Math.sin(a0)], [cx + R * Math.cos(a1), cy + R * Math.sin(a1)], 0.03 * s, z, cyan);
  }
  digit(body, '0', -0.25 * w, y0 + 0.68 * h, 0.08 * w, 0.22 * h, 0.03 * s, z, hazard);
  digit(body, '7', -0.13 * w, y0 + 0.68 * h, 0.08 * w, 0.22 * h, 0.03 * s, z, hazard);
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

/** Dead leaves: a low heap and leaves blown around it, in three browns. */
const deadLeaves: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  const R = 0.3 * m;
  body.prism([0.05 * w, 0, 0], 1, y0, y0 + 0.5 * h, R, 9, c.dark, 0.55 * R);
  const browns = [c.dark, c.base, c.light];
  const leaf = Math.min(0.03, 0.06 * m);
  for (let i = 0; i < 30; i++) {
    const k = i % 3;
    const x = (rnd(i * 5 + 1) - 0.5) * (w - 2 * leaf);
    const z = (rnd(i * 5 + 2) - 0.5) * (d - 2 * leaf);
    diamondUp(body, x, y0 + (k + 1) * skin, z, leaf * (0.7 + 0.3 * rnd(i * 5 + 3)), rnd(i * 5 + 4) * Math.PI, browns[k]!);
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    diamondUp(body, 0.05 * w + 0.25 * R * Math.cos(a), y0 + 0.5 * h + skin, 0.25 * R * Math.sin(a), 0.6 * leaf, a, browns[1 + (i % 2)]!);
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

/** Torn mattress: striped ticking, a ripped hole with foam bulging out, two springs, a stain. */
const tornMattress: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.7], [-0.5, 0.5], c.base);
  const top = y0 + 0.7 * h;
  for (let i = 0; i < 7; i++) {
    const z = (-0.42 + 0.14 * i) * d;
    body.face([0, top + skin, z], [0.98 * w, 0, 0.02 * d], 1, 1, rgb('#9fb3c8'));
  }
  blot(body, 0.15 * w, 0.05 * d, 0.12 * w, 0.22 * d, top + 2 * skin, 10, 51, rgb('#4a3a2a'));
  blot(body, -0.3 * w, -0.2 * d, 0.1 * w, 0.15 * d, top + 2 * skin, 8, 71, rgb('#b9a77a'));
  body.frustum([0.15 * w, top + 0.1 * h, 0.05 * d], [0.14 * w, 0.2 * h, 0.24 * d], [0.08 * w, 0.14 * d], rgb('#e8c95a'));
  const half = Math.min(0.003, 0.02 * h, 0.01 * w);
  for (const [x, z] of [[0.08, -0.08], [0.24, 0.14]] as const) {
    const pts: Vec3[] = [];
    for (let k = 0; k <= 6; k++) {
      const a = k * Math.PI * 0.8;
      pts.push([x * w + 0.02 * w * Math.cos(a), top + 0.045 * k * h, z * d + 0.02 * w * Math.sin(a)]);
    }
    for (let k = 0; k + 1 < pts.length; k++) rod(body, pts[k]!, pts[k + 1]!, half, steel);
  }
};

/** Scattered papers: nine sheets with lines of text, turned every way. */
const scatteredPapers: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const cw = w / 3;
  const cd = d / 3;
  const k = 0.45 * Math.min(cw, cd) / 0.182;
  const sw = 0.105 * k;
  const sl = 0.1485 * k;
  const y = y0 + 0.2 * h;
  for (let i = 0; i < 9; i++) {
    const cx = (-1 + (i % 3)) * cw + (rnd(i * 3 + 1) - 0.5) * 0.1 * cw;
    const cz = (-1 + Math.floor(i / 3)) * cd + (rnd(i * 3 + 2) - 0.5) * 0.1 * cd;
    const a = (rnd(i * 3 + 3) - 0.5) * 1.6;
    const u: [number, number] = [Math.cos(a), Math.sin(a)];
    const v: [number, number] = [-Math.sin(a), Math.cos(a)];
    const at = (p: number, q: number, lift = 0): Vec3 => [cx + u[0] * p + v[0] * q, y + lift, cz + u[1] * p + v[1] * q];
    body.quad(at(-sw, -sl), at(sw, -sl), at(sw, sl), at(-sw, sl), paper, [0, 1, 0]);
    for (let j = 0; j < 4; j++) {
      const q = -0.7 * sl + 0.35 * sl * j;
      const end = j === 3 ? 0.2 : 0.75;
      body.quad(at(-0.75 * sw, q - 0.03 * sl, skin), at(end * sw, q - 0.03 * sl, skin), at(end * sw, q + 0.03 * sl, skin), at(-0.75 * sw, q + 0.03 * sl, skin), rgb('#5b6670'), [0, 1, 0]);
    }
  }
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

/** Shelf unit fallen on its back: sides, ends, dividers, books and a box lying in the compartments. */
const toppledShelf: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 0.06], [-0.5, 0.5], c.dark);
  for (const side of [-1, 1]) put(body, [-0.5, 0.5], [0.06, 1], mirrored(side, 0.47, 0.5), c.base);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.48, 0.5), [0.06, 1], [-0.47, 0.47], c.base);
  for (let i = 1; i < 5; i++) {
    const x = -0.5 + i / 5;
    put(body, [x - 0.01, x + 0.01], [0.06, 0.95], [-0.47, 0.47], c.base);
  }
  const books = [rgb('#2a5f9e'), rgb('#c0392b'), rgb('#3f8f6a'), rgb('#e2b13c'), rgb('#6b4a8a')];
  books.forEach((col, i) => {
    const z = -0.42 + 0.17 * i;
    put(body, [-0.46, -0.36 + 0.03 * (i % 2)], [0.06, 0.12 + 0.03 * (i % 3)], [z, z + 0.14], col);
  });
  put(body, [0.12, 0.28], [0.06, 0.6], [-0.3, 0.2], rgb('#c8a46e'));
  for (let i = 0; i < 3; i++) put(body, [-0.08 + 0.04 * i, -0.05 + 0.04 * i], [0.06, 0.4], [0.1, 0.42], books[(i + 2) % 5]!);
};

/** Chair fallen on its back: backrest on the floor, seat upright, legs pointing out. */
const toppledChair: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0], [0, 0.08], [-0.45, 0.45], c.base);
  put(body, [0, 0.08], [0, 0.95], [-0.45, 0.45], c.light);
  const half = Math.min(0.012, 0.03 * d, 0.03 * h);
  for (const y of [0.12, 0.85]) {
    for (const z of [-0.38, 0.38]) rod(body, [0.08 * w, y0 + y * h, z * d], [0.5 * w - half, y0 + y * h, z * d], half, steel);
  }
  for (const z of [-0.38, 0.38]) rod(body, [0.32 * w, y0 + 0.12 * h, z * d], [0.32 * w, y0 + 0.85 * h, z * d], 0.7 * half, steel);
};

/** Cracked monitor: flat screen on its stand, cracks spreading from an impact, a chip missing. */
const crackedMonitor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.2, 0.2], [0, 0.03], [-0.4, 0.3], darkSteel);
  put(body, [-0.04, 0.04], [0.03, 0.3], [-0.2, -0.1], darkSteel);
  put(body, [-0.5, 0.5], [0.25, 1], [-0.1, 0.1], c.base);
  const zf = 0.1 * d + skin;
  body.face([0, y0 + 0.625 * h, zf], [0.92 * w, 0.71 * h, 0], 2, 1, rgb('#1b1f24'));
  const ix = 0.15 * w;
  const iy = y0 + 0.7 * h;
  const lw = 0.006 * Math.min(w, h);
  const rays: [number, number][] = [[-0.44, 0.95], [-0.3, 0.4], [0.0, 0.3], [0.44, 0.5], [0.44, 0.9], [0.3, 0.97], [-0.1, 0.97]];
  for (const [x, y] of rays) {
    const mx = (ix + x * w) / 2 + 0.03 * w;
    const my = (iy + y0 + y * h) / 2 - 0.02 * h;
    stroke(body, [ix, iy], [mx, my], lw, zf + skin, rgb('#cfd6da'));
    stroke(body, [mx, my], [x * w, y0 + y * h], lw, zf + skin, rgb('#cfd6da'));
  }
  tri(body, [ix - 0.04 * w, iy + 0.03 * h, zf + 2 * skin], [ix + 0.05 * w, iy + 0.02 * h, zf + 2 * skin], [ix, iy - 0.06 * h, zf + 2 * skin], rgb('#5b666d'), [0, 0, 1]);
};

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

/** Collapsed steel beam: an I-section fallen at a slant, foot on the floor, head against the wall, debris. */
const collapsedBeam: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const A: Vec3 = [-0.42 * w, y0 + 0.08 * h, 0];
  const B: Vec3 = [0.42 * w, y0 + 0.92 * h, 0];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const u: Vec3 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L, 0];
  const v: Vec3 = [-u[1], u[0], 0];
  const T = 0.05 * Math.min(w, h);
  const mid: Vec3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0];
  const axes: [Vec3, Vec3, Vec3] = [u, v, [0, 0, 1]];
  body.orientedBox(mid, axes, [L / 2, 0.8 * T, 0.06 * d], c.base);
  for (const k of [-1, 1]) {
    body.orientedBox([mid[0] + k * v[0] * 0.9 * T, mid[1] + k * v[1] * 0.9 * T, 0], axes, [L / 2, 0.1 * T, 0.45 * d], c.dark);
  }
  const s = Math.min(0.04 * w, 0.06 * h, 0.12 * d);
  for (let i = 0; i < 3; i++) {
    const a = rnd(60 + i) * Math.PI;
    body.orientedBox([(-0.4 + 0.08 * i) * w, y0 + s, (i - 1) * 0.3 * d], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [s, s, s], rgb('#9a958c'));
  }
};

/** Armchair under a dust sheet: skirt to the floor, seat, back and arms all draped, feet showing. */
const dustSheetFurniture: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.45, -0.4], [0.4, 0.45]] as const) for (const z of [[-0.42, -0.36], [0.36, 0.42]] as const) put(body, x, [0, 0.06], z, wood);
  body.frustum([0, y0 + 0.25 * h, 0], [w, 0.38 * h, d], [0.94 * w, 0.92 * d], c.base);
  put(body, [-0.47, 0.47], [0.44, 0.5], [-0.46, 0.46], c.light);
  body.frustum([0, y0 + 0.735 * h, -0.31 * d], [0.72 * w, 0.47 * h, 0.3 * d], [0.66 * w, 0.22 * d], c.light);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.36, 0.47), [0.5, 0.68], [-0.16, 0.46], c.base);
  for (const x of [-0.2, 0.05, 0.25]) put(body, [x, x + 0.015], [0.1, 0.44], [0.47, 0.48], c.dark);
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

/** Broken water pipe against a wall: upper run with a crushed end, stub on its floor flange, fallen section, puddle. */
const brokenPipe: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const R = Math.min(0.12 * w, 0.12 * d, 0.05 * h);
  const zp = -0.1 * d;
  blot(body, 0, 0.05 * d, 0.45 * w, 0.4 * d, y0 + skin, 12, 101, wet);
  body.prism([0, 0, zp], 1, y0 + 0.55 * h, h / 2, R, 10, c.base);
  body.prism([0, 0, zp], 1, y0 + 0.5 * h, y0 + 0.55 * h, R, 5, c.dark, 1.15 * R);
  body.prism([0, 0, zp], 1, y0, y0 + 0.03 * h, 1.6 * R, 10, darkSteel);
  body.prism([0, 0, zp], 1, y0 + 0.03 * h, y0 + 0.3 * h, R, 10, c.base);
  body.prism([0, 0, zp], 1, y0 + 0.3 * h, y0 + 0.34 * h, R, 5, c.dark, 1.15 * R);
  for (const y of [0.85, 0.15]) put(body, [-0.06, 0.06], [y - 0.02, y + 0.02], [-0.5, -0.1 - R / d], darkSteel);
  body.prism([0.05 * w, y0 + R, 0.3 * d], 0, -0.35 * w, 0.35 * w, R, 10, c.base);
};

export const decorLot12Builders = {
  'ivy-wall': ivyWall, cobweb, 'boarded-window': boardedWindow, 'wall-breach': wallBreach, 'graffiti-panel': graffitiPanel,
  'broken-glass': brokenGlass, 'dead-leaves': deadLeaves, puddle, 'torn-mattress': tornMattress, 'scattered-papers': scatteredPapers,
  'weeds-tuft': weedsTuft, 'toppled-shelf': toppledShelf, 'toppled-chair': toppledChair, 'cracked-monitor': crackedMonitor,
  'hanging-neon': hangingNeon, 'leaking-barrel': leakingBarrel, 'collapsed-beam': collapsedBeam,
  'dust-sheet-furniture': dustSheetFurniture, 'smashed-crate': smashedCrate, 'broken-pipe': brokenPipe,
} satisfies Partial<Record<KitAssetId, Builder>>;
