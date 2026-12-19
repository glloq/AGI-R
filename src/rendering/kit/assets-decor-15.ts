import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  black, darkSteel, digit, fitted, glass, paper, rod, shades, skin, stroke, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 15 of the decor kit (docs/38): meeting room and reception, beside the reception counter, the
 * whiteboard, the overhead projector, the corkboard, the sofa, the armchair, the plants, the clock,
 * the coat rack and the chain posts already in the kit. Same rules as the rest of the kit
 * (ADR 0045): front is +z, the entity box is centred on the origin, flat details sit `skin` proud
 * of their support, nothing floats. Glass is opaque and pale (or frames only).
 */

const chrome = rgb('#b9c2c7');
const ink = rgb('#2a3a4a');
const brand = rgb('#2a6fb8');
const frosted = mix(glass, white, 0.55);
const gold = rgb('#d4a72c');
const ledGreen = rgb('#3fdc6a');

/** Bounds [a, b] mirrored to the left side when `side` is −1. */
const mirrored = (side: number, a: number, b: number) => (side > 0 ? [a, b] : [-b, -a]) as [number, number];

/** A flat bar lying in the plane y, from (ax, az) to (bx, bz), facing up. */
function strokeUp(m: Mesher, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number], width: number, y: number, color: RGB) {
  const len = Math.hypot(bx - ax, bz - az) || 1;
  const nx = -(bz - az) / len * width / 2;
  const nz = (bx - ax) / len * width / 2;
  m.quad([ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz], color, [0, 1, 0]);
}

/** Strokes of "AGI-R" in a unit cell per letter (x right, y up); returns the strokes and the total width. */
function logoStrokes(): { strokes: [number, number, number, number][]; width: number } {
  const letters: [number, [number, number, number, number][]][] = [
    [1, [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.22, 0.42, 0.78, 0.42]]],
    [1, [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 0.45], [1, 0.45, 0.55, 0.45]]],
    [0.2, [[0.1, 0, 0.1, 1]]],
    [0.6, [[0.05, 0.5, 0.55, 0.5]]],
    [1, [[0, 0, 0, 1], [0, 1, 0.85, 1], [0.85, 1, 0.85, 0.5], [0.85, 0.5, 0, 0.5], [0.35, 0.5, 1, 0]]],
  ];
  const strokes: [number, number, number, number][] = [];
  let x = 0;
  for (const [cell, lines] of letters) {
    for (const [a, b, c, d] of lines) strokes.push([x + a, b, x + c, d]);
    x += cell + 0.3;
  }
  return { strokes, width: x - 0.3 };
}

// ——— Meeting room ———

/** Racetrack conference table on two panel legs: triangular speakerphone, cable box, notepads. */
const conferenceTable: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const R = Math.min(0.5 * d, 0.25 * w);
  const xe = 0.5 * w - R;
  const gap = Math.min(0.02, 0.1 * h);
  const ys = h / 2 - gap;
  const t = Math.min(0.04, 0.06 * h);
  body.box([0, ys - t / 2, 0], [2 * xe, t, 2 * R], c.base);
  for (const s of [-1, 1]) body.prism([s * xe, 0, 0], 1, ys - t, ys, R, 12, c.base);
  const fy = (ys - t) / h + 0.5;
  for (const x of [-0.25, 0.25]) {
    put(body, [x - 0.015, x + 0.015], [0.03, fy], [-0.22, 0.22], c.dark);
    put(body, [x - 0.04, x + 0.04], [0, 0.03], [-0.3, 0.3], darkSteel);
  }
  put(body, [-0.235, 0.235], [0.6, 0.66], [-0.02, 0.02], c.dark);
  const sr = Math.min(0.07, 0.12 * d, 0.05 * w);
  body.prism([0, 0, 0], 1, ys, h / 2 - 2 * skin, sr, 3, black, 0.6 * sr);
  body.disc([0, h / 2 - skin, 0], 1, 0.3 * sr, 6, darkSteel, 1);
  const bh = Math.min(0.012, gap - skin);
  body.box([0.18 * w, ys + bh / 2, 0], [0.1 * w, bh, 0.1 * d], darkSteel);
  body.face([0.18 * w, ys + bh + skin / 2, 0], [0.07 * w, 0, 0.015 * d], 1, 1, black);
  for (const [x, z] of [[-0.3, 0.3], [0.05, 0.32], [-0.1, -0.3]] as const) {
    body.face([x * w, ys + skin, z * d], [0.06 * w, 0, 0.18 * d], 1, 1, paper);
    for (let k = 0; k < 3; k++) body.face([x * w, ys + 2 * skin, (z + (k - 1) * 0.05) * d], [0.045 * w, 0, 0.01 * d], 1, 1, ink);
  }
};

/** Meeting chair: chrome sled base, padded seat and back, armrests. */
const meetingChair: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.01, 0.025 * w, 0.025 * d, 0.02 * h);
  const ys = y0 + 0.5 * h;
  const xr = 0.46 * w - half;
  for (const s of [-1, 1]) {
    const x = s * xr;
    rod(body, [x, y0 + half, -0.42 * d], [x, y0 + half, 0.42 * d], half, chrome);
    rod(body, [x, y0 + half, 0.42 * d], [x, y0 + 0.73 * h, 0.3 * d], half, chrome);
    rod(body, [x, y0 + half, -0.42 * d], [x, ys, -0.3 * d], half, chrome);
    rod(body, [x, y0 + 0.73 * h, -0.2 * d], [x, ys + 0.04 * h, -0.2 * d], half, chrome);
    body.box([x, y0 + 0.745 * h, 0.05 * d], [3 * half, 0.03 * h, 0.5 * d], darkSteel);
  }
  body.box([0, ys + 0.04 * h, 0.04 * d], [2 * xr, 0.08 * h, 0.8 * d], c.base);
  body.face([0, ys + 0.08 * h + skin, 0.04 * d], [2 * xr - 0.04 * w, 0, 0.7 * d], 1, 1, c.light);
  const a = 0.18;
  const bh = Math.min(0.4 * h, 0.12 * d / Math.sin(a));
  const bt = Math.min(0.05, 0.08 * d);
  const u: Vec3 = [0, Math.cos(a), -Math.sin(a)];
  body.orientedBox([0, ys + 0.08 * h + bh / 2 * u[1], -0.3 * d + bh / 2 * u[2]],
    [[1, 0, 0], u, [0, Math.sin(a), Math.cos(a)]], [xr, bh / 2, bt / 2], c.base);
};

/** Ceiling projector on its drop pole: ceiling plate, cradle, body, lens that lights, vents. */
const ceilingProjector: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.3, 0.3], [0.96, 1], [-0.3, 0.3], white);
  body.prism([0, 0, 0], 1, y0 + 0.36 * h, y0 + 0.96 * h, Math.min(0.025, 0.08 * w, 0.08 * d), 8, darkSteel);
  put(body, [-0.3, 0.3], [0.32, 0.36], [-0.25, 0.25], darkSteel);
  put(body, [-0.42, 0.42], [0.02, 0.32], [-0.4, 0.36], c.base);
  const lr = Math.min(0.045, 0.1 * w, 0.1 * h);
  body.prism([0.18 * w, y0 + 0.17 * h, 0], 2, 0.36 * d, 0.46 * d, lr, 10, black);
  lamp.disc([0.18 * w, y0 + 0.17 * h, 0.46 * d + skin], 2, 0.7 * lr, 10, white, 1);
  for (let k = 0; k < 4; k++) body.face([(-0.32 + 0.05 * k) * w, y0 + 0.17 * h, 0.36 * d + skin], [0.02 * w, 0.18 * h, 0], 2, 1, darkSteel);
};

/** Flipchart on its easel: tripod, paper pad with a bar chart, clamp, pen tray, pages folded behind. */
const flipchart: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.012, 0.03 * w, 0.03 * d, 0.01 * h);
  const a = Math.min(0.12, Math.atan2(0.3 * d, 0.7 * h));
  const u: Vec3 = [0, Math.cos(a), -Math.sin(a)];
  const n: Vec3 = [0, Math.sin(a), Math.cos(a)];
  const axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], u, n];
  const bh = 0.5 * h;
  const yc = y0 + 0.66 * h;
  const zc = 0.05 * d;
  const at = (x: number, q: number, t: number): Vec3 => [x, yc + u[1] * q + n[1] * t, zc + u[2] * q + n[2] * t];
  body.orientedBox(at(0, 0, -0.008), axes, [0.45 * w, bh / 2, 0.008], c.base);
  body.orientedBox(at(0, -0.04 * h, 0.002), axes, [0.42 * w, bh / 2 - 0.04 * h, 0.002], white);
  const q = (f: number) => -bh / 2 + 0.04 * h + f * (bh - 0.08 * h);
  const tm = 0.004 + skin;
  const mark = (x0: number, f0: number, x1: number, f1: number, col: RGB, lw = 0.012) => {
    const dx = (x1 - x0) * w;
    const dq = q(f1) - q(f0);
    const len = Math.hypot(dx, dq) || 1;
    const ox = -dq / len * lw / 2;
    const oq = dx / len * lw / 2;
    body.quad(at(x0 * w + ox, q(f0) + oq, tm), at(x1 * w + ox, q(f1) + oq, tm), at(x1 * w - ox, q(f1) - oq, tm), at(x0 * w - ox, q(f0) - oq, tm), col, n);
  };
  mark(-0.3, 0.92, 0.2, 0.92, ink, 0.02);
  mark(-0.34, 0.15, 0.36, 0.15, ink);
  mark(-0.34, 0.15, -0.34, 0.75, ink);
  for (const [x, top, col] of [[-0.22, 0.4, brand], [-0.05, 0.62, rgb('#2e9e5b')], [0.12, 0.3, rgb('#c0392b')], [0.29, 0.7, brand]] as const) {
    mark(x, 0.17, x, top, col, 0.05 * w);
  }
  body.orientedBox(at(0, bh / 2 - 0.01, 0.006), axes, [0.45 * w, 0.01, 0.006], darkSteel);
  body.quad(at(-0.42 * w, bh / 2 - 0.02, -0.018), at(0.42 * w, bh / 2 - 0.02, -0.018), at(0.42 * w, bh / 4, -0.03), at(-0.42 * w, bh / 4, -0.03), paper, [0, 0, -1]);
  const th = Math.min(0.015, 0.03 * d);
  body.orientedBox(at(0, -bh / 2, 0.9 * th), axes, [0.46 * w, th / 2, th], c.dark);
  // Tripod: the two front legs carry the board, the third props it from behind.
  const tl = -0.016 - half;
  const qFloor = (y0 + half - yc - n[1] * tl) / u[1];
  for (const s of [-1, 1]) rod(body, at(s * 0.4 * w, bh / 2 - 0.02 * h, tl), at(s * 0.44 * w, qFloor, tl), half, darkSteel);
  rod(body, at(0, bh / 2 - 0.03 * h, tl - half), [0, y0 + half, -0.46 * d + 2 * half], half, darkSteel);
};

/**
 * Wall video-conference screen: thin bezel around one flat screen plane that lights up, camera bar on
 * top, speaker bar under. The screen carries no picture of its own: an image (`decal` with a picture or
 * an artwork) laid flush on its plane shows what the author wants.
 */
const videoConferenceScreen: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.1, 0.9], [-0.5, 0.2], c.base);
  lamp.face([0, y0 + 0.5 * h, 0.2 * d + skin], [0.96 * w, 0.76 * h, 0], 2, 1, rgb('#33506b'));
  put(body, [-0.12, 0.12], [0.9, 0.97], [-0.2, 0.45], c.dark);
  body.disc([0, y0 + 0.935 * h, 0.45 * d + skin], 2, Math.min(0.012, 0.03 * h, 0.03 * w), 8, glass, 1);
  put(body, [-0.35, 0.35], [0.02, 0.1], [-0.3, 0.3], c.dark);
  for (let k = 0; k < 5; k++) body.face([(-0.3 + 0.15 * k) * w, y0 + 0.06 * h, 0.3 * d + skin], [0.1 * w, 0.012 * h, 0], 2, 1, black);
};

/** Speaker's lectern: sloping front with a brand stripe, sloped reading top, gooseneck microphone, plinth. */
const lectern: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.04], [-0.5, 0.5], c.dark);
  const Y = (f: number) => y0 + f * h;
  body.hexahedron([
    [-0.36 * w, Y(0.04), -0.36 * d], [0.36 * w, Y(0.04), -0.36 * d], [-0.46 * w, Y(0.84), -0.4 * d], [0.46 * w, Y(0.84), -0.4 * d],
    [-0.36 * w, Y(0.04), 0.3 * d], [0.36 * w, Y(0.04), 0.3 * d], [-0.46 * w, Y(0.84), 0.42 * d], [0.46 * w, Y(0.84), 0.42 * d],
  ], c.base);
  // Brand stripe on the front, which leans forward as it rises.
  const zf = (f: number) => 0.3 * d + (f - 0.04) / 0.8 * 0.12 * d + skin;
  const nl = Math.hypot(0.12 * d, 0.8 * h);
  const nf: Vec3 = [0, -0.12 * d / nl, 0.8 * h / nl];
  body.quad([-0.3 * w, Y(0.56), zf(0.56)], [0.3 * w, Y(0.56), zf(0.56)], [0.3 * w, Y(0.64), zf(0.64)], [-0.3 * w, Y(0.64), zf(0.64)], brand, nf);
  body.hexahedron([
    [-0.48 * w, Y(0.84), -0.42 * d], [0.48 * w, Y(0.84), -0.42 * d], [-0.48 * w, Y(0.9), -0.42 * d], [0.48 * w, Y(0.9), -0.42 * d],
    [-0.48 * w, Y(0.84), 0.44 * d], [0.48 * w, Y(0.84), 0.44 * d], [-0.48 * w, Y(0.86), 0.44 * d], [0.48 * w, Y(0.86), 0.44 * d],
  ], c.light);
  const half = Math.min(0.005, 0.01 * w, 0.02 * h);
  const base: Vec3 = [0.3 * w, Y(0.9) - 0.01 * h, -0.36 * d];
  const mid: Vec3 = [0.28 * w, Math.min(Y(0.97), h / 2 - 3 * half), -0.2 * d];
  const tip: Vec3 = [0.2 * w, h / 2 - 2 * half, -0.05 * d];
  rod(body, base, mid, half, black);
  rod(body, mid, tip, half, black);
  body.sphere(tip, 1.8 * half, 6, 3, () => darkSteel);
};

/** Room booking panel by the door: tablet with the time and a status bar, LED strips that light. */
const roomBookingPanel: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.3], c.base);
  const z = 0.3 * d + skin;
  body.face([0, y0 + 0.5 * h, z], [0.8 * w, 0.82 * h, 0], 2, 1, rgb('#14202a'));
  for (const side of [-1, 1]) put(body, mirrored(side, 0.42, 0.48), [0.1, 0.9], [0.3, 0.45], c.dark);
  for (const side of [-1, 1]) lamp.face([side * 0.45 * w, y0 + 0.5 * h, 0.45 * d + skin], [0.04 * w, 0.76 * h, 0], 2, 1, ledGreen);
  const cw = Math.min(0.08 * w, 0.12 * h);
  const ch = 0.28 * h;
  '1430'.split('').forEach((v, i) => digit(body, v, (-0.27 + 0.15 * i + (i > 1 ? 0.06 : 0)) * w, y0 + 0.62 * h, cw, ch, 0.22 * cw, z + skin, white));
  for (const dy of [-0.06, 0.06]) body.face([0, y0 + (0.62 + dy) * h, z + skin], [0.02 * w, 0.03 * h, 0], 2, 1, white);
  body.face([0, y0 + 0.24 * h, z + skin], [0.62 * w, 0.12 * h, 0], 2, 1, rgb('#2e9e5b'));
};

/**
 * A bare lit plane (greg 2026-12-18, ZIA-NOEUDS-9): a screen of any size, a thin edge and its glass
 * almost to the border, where an AI shows her face or an image.
 */
const screenPlane: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.5], c.dark);
  body.face([0, 0, 0.5 * d + skin], [0.98 * w, 0.98 * h, 0], 2, 1, rgb('#0b1218'));
};

/** Round tray with a water carafe and four upturned glasses on coasters. */
const carafeTray: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const R = 0.48 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.05 * h, R, 14, c.base);
  const top = y0 + 0.05 * h;
  const cr = Math.min(0.06, 0.32 * R, 0.25 * h);
  body.prism([-0.15 * w, 0, -0.05 * d], 1, top, top + 0.55 * h, cr, 10, frosted, 0.8 * cr);
  body.prism([-0.15 * w, 0, -0.05 * d], 1, top + 0.55 * h, top + 0.9 * h, 0.8 * cr, 10, frosted, 0.45 * cr);
  body.prism([-0.15 * w, 0, -0.05 * d], 1, top + 0.9 * h, h / 2 - 2 * skin, 0.45 * cr, 10, frosted, 0.5 * cr);
  const gr = Math.min(0.035, 0.18 * R);
  for (const [x, z] of [[0.18, -0.18], [0.24, 0.1], [0.02, 0.26], [-0.26, 0.2]] as const) {
    body.disc([x * w, top + skin, z * d], 1, 1.25 * gr, 8, darkSteel, 1);
    body.prism([x * w, 0, z * d], 1, top + skin, top + 0.38 * h, 0.9 * gr, 8, frosted, 1.1 * gr);
  }
};

// ——— Reception ———

/** Floor brochure rack: leaning back panel, three tiers of two acrylic pockets with leaflets, post and foot. */
const brochureRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.45, 0.45], [0, 0.03], [-0.5, 0.5], c.dark);
  put(body, [-0.04, 0.04], [0.03, 0.3], [-0.15, 0.02], c.dark);
  const ph = 0.7 * h;
  const k = Math.min(1, d / 0.4, h / 1.4);
  const a = Math.min(0.25, Math.asin(Math.min(1, 0.3 * d / ph)));
  const back: Vec3 = [0, Math.cos(a), -Math.sin(a)];
  const nrm: Vec3 = [0, Math.sin(a), Math.cos(a)];
  const axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], back, nrm];
  const yc = y0 + 0.3 * h + ph / 2 * Math.cos(a);
  const zc = -0.05 * d - ph / 2 * Math.sin(a);
  body.orientedBox([0, yc, zc], axes, [0.48 * w, ph / 2, 0.01 * k], c.base);
  const leaflets = [brand, rgb('#e2b13c'), rgb('#2e9e5b'), rgb('#c0392b'), rgb('#7d5ba6'), white];
  for (let row = 0; row < 3; row++) {
    const q = -ph / 2 + (0.08 + 0.32 * row) * ph;
    for (const s of [-1, 1]) {
      const x = s * 0.24 * w;
      const at = (dq: number, t: number): Vec3 => [x, yc + back[1] * (q + dq) + nrm[1] * t, zc + back[2] * (q + dq) + nrm[2] * t];
      body.orientedBox(at(0.11 * ph, 0.022 * k), axes, [0.2 * w, 0.11 * ph, 0.012 * k], leaflets[row * 2 + (s > 0 ? 1 : 0)]!);
      body.orientedBox(at(0.07 * ph, 0.05 * k), axes, [0.21 * w, 0.07 * ph, 0.003 * k], frosted);
      body.orientedBox(at(-0.005 * k, 0.025 * k), axes, [0.22 * w, 0.005 * k, 0.028 * k], c.light);
    }
  }
};

/** Beam seating for a waiting area: three perforated steel seats and backs on a beam, two T-legs, armrests. */
const waitingBench: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [-0.34, 0.34]) {
    put(body, [x - 0.03, x + 0.03], [0, 0.03], [-0.45, 0.45], darkSteel);
    put(body, [x - 0.02, x + 0.02], [0.03, 0.5], [-0.05, 0.05], darkSteel);
  }
  put(body, [-0.48, 0.48], [0.5, 0.55], [-0.1, 0.06], darkSteel);
  const a = 0.2;
  for (let i = 0; i < 3; i++) {
    const x = (-0.325 + 0.325 * i) * w;
    put(body, [(x / w) - 0.15, (x / w) + 0.15], [0.55, 0.6], [-0.36, 0.46], c.base);
    for (let k = 0; k < 4; k++) body.face([x + (k - 1.5) * 0.06 * w, y0 + 0.6 * h + skin, 0.05 * d], [0.012 * w, 0, 0.6 * d], 1, 1, c.dark);
    const bh = Math.min(0.36 * h, 0.1 * d / Math.sin(a));
    body.orientedBox([x, y0 + 0.6 * h + bh / 2 * Math.cos(a), -0.34 * d - bh / 2 * Math.sin(a)], [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], [0.15 * w, bh / 2, Math.min(0.012, 0.04 * d)], c.base);
  }
  const half = Math.min(0.01, 0.02 * h);
  for (const xf of [-0.4875, -0.1625, 0.1625, 0.4875]) {
    const x = Math.max(-0.5 * w + 2 * half, Math.min(0.5 * w - 2 * half, xf * w));
    rod(body, [x, y0 + 0.55 * h, -0.05 * d], [x, y0 + 0.78 * h, 0.1 * d], half, darkSteel);
    body.box([x, y0 + 0.78 * h + 0.012 * h, 0.15 * d], [2.5 * half, 0.024 * h, 0.4 * d], black);
  }
};

/** Tripod turnstile: stainless cabinet, three-arm rotor, card reader, an arrow that lights green. */
const turnstile: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const yTop = h / 2 - 3 * skin;
  put(body, [-0.5, -0.1], [0, 0.88], [-0.5, 0.5], c.base);
  body.hexahedron([
    [-0.5 * w, y0 + 0.88 * h, -0.5 * d], [-0.1 * w, y0 + 0.88 * h, -0.5 * d], [-0.5 * w, yTop, -0.4 * d], [-0.1 * w, yTop, -0.4 * d],
    [-0.5 * w, y0 + 0.88 * h, 0.5 * d], [-0.1 * w, y0 + 0.88 * h, 0.5 * d], [-0.5 * w, yTop, 0.4 * d], [-0.1 * w, yTop, 0.4 * d],
  ], c.light);
  // Rotor on the aisle side: one arm across the passage, the two others folded down.
  const hy = y0 + 0.8 * h;
  const half = Math.min(0.015, 0.03 * d, 0.02 * w);
  body.prism([0, hy, 0], 0, -0.1 * w, -0.02 * w, Math.min(0.05, 0.1 * d, 0.06 * h), 8, darkSteel);
  const L = 0.52 * w - 2 * half;
  const hub: Vec3 = [-0.02 * w, hy, 0];
  rod(body, hub, [0.5 * w - 2 * half, hy, 0], half, chrome);
  for (const s of [-1, 1]) rod(body, hub, [-0.02 * w + 0.25 * L, Math.max(y0 + 2 * half, hy - 0.45 * L), s * Math.min(0.42 * L, 0.5 * d - 2 * half)], half, chrome);
  // Top: card reader and passage arrow.
  body.face([-0.3 * w, yTop + skin, -0.12 * d], [0.24 * w, 0, 0.2 * d], 1, 1, black);
  body.face([-0.3 * w, yTop + 2 * skin, -0.12 * d], [0.14 * w, 0, 0.05 * d], 1, 1, darkSteel);
  const p = Math.min(0.05 * d, 0.06 * w);
  const z0 = 0.03 * d;
  strokeUp(lamp, [-0.3 * w, z0], [-0.3 * w, z0 + 2 * p], 0.6 * p, yTop + skin, ledGreen);
  for (const s of [-1, 1]) strokeUp(lamp, [-0.3 * w, z0 + 2.4 * p], [-0.3 * w + s * 0.8 * p, z0 + 1.4 * p], 0.4 * p, yTop + skin, ledGreen);
};

/** Visitors' book on a pedestal: sloped desk, open register with names and times, pen on a chain. */
const visitorRegister: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.35, 0.35], [0, 0.03], [-0.35, 0.35], c.dark);
  put(body, [-0.05, 0.05], [0.03, 0.83], [-0.08, 0.08], c.dark);
  const a = 0.3;
  const u: Vec3 = [0, Math.sin(a), -Math.cos(a)];
  const n: Vec3 = [0, Math.cos(a), Math.sin(a)];
  const half = Math.min(0.45 * d, 0.05 * h / Math.sin(a));
  const tk = Math.min(0.01, 0.03 * h);
  const k = tk / 0.01;
  const C: Vec3 = [0, y0 + 0.84 * h, 0];
  body.orientedBox(C, [[1, 0, 0], u, n], [0.48 * w, half, tk], c.base);
  const at = (x: number, q: number, t: number): Vec3 => [x, C[1] + u[1] * q + n[1] * (tk + k * t), C[2] + u[2] * q + n[2] * (tk + k * t)];
  const page = (x0: number, x1: number, q0: number, q1: number, t: number, col: RGB) => body.quad(at(x0, q0, t), at(x1, q0, t), at(x1, q1, t), at(x0, q1, t), col, n);
  page(-0.44 * w, -0.005 * w, -0.85 * half, 0.85 * half, 0.004, paper);
  page(0.005 * w, 0.44 * w, -0.85 * half, 0.85 * half, 0.004, paper);
  page(-0.45 * w, 0.45 * w, -0.88 * half, 0.88 * half, 0.002, rgb('#6b2a2a'));
  for (let k = 0; k < 7; k++) {
    const q = (-0.7 + 0.22 * k) * half;
    for (const [x0, x1] of [[-0.4, -0.12], [-0.08, -0.03], [0.04, 0.3], [0.33, 0.4]] as const) {
      if (k > 4 && x0 > 0) continue;
      page(x0 * w, x1 * w, q - 0.012 * half, q + 0.012 * half, 0.006, ink);
    }
  }
  rod(body, at(0.3 * w, -0.2 * half, 0.012), at(0.42 * w, 0.3 * half, 0.012), Math.min(0.004 * k, 0.01 * w), black);
};

/** "AGI-R" lettering in relief on a brushed steel plate, a line of smaller text under it. */
const logoWall: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.2], c.base);
  const { strokes, width } = logoStrokes();
  const lh = 0.5 * h;
  const scale = Math.min(lh, 0.9 * w / width);
  const x0 = -width * scale / 2;
  const yb = y0 + 0.38 * h;
  const half = Math.min(0.05 * scale, 0.35 * d);
  const z = -0.2 * d + half;
  for (const [ax, ay, bx, by] of strokes) {
    rod(body, [x0 + ax * scale, yb + ay * scale, z], [x0 + bx * scale, yb + by * scale, z], half, brand);
  }
  stroke(body, [-0.3 * w, y0 + 0.18 * h], [0.3 * w, y0 + 0.18 * h], 0.05 * h, -0.2 * d + skin, darkSteel);
};

/** Model of the complex under a frame-only case: plinth, ground board, roads, buildings, trees; one building lights. */
const siteModel: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.7], [-0.48, 0.48], c.base);
  put(body, [-0.46, 0.46], [0.7, 0.72], [-0.46, 0.46], rgb('#7fa36a'));
  const g = y0 + 0.72 * h;
  body.face([0, g + skin, 0.05 * d], [0.88 * w, 0, 0.06 * d], 1, 1, rgb('#9aa3a8'));
  body.face([0.1 * w, g + skin, -0.15 * d], [0.06 * w, 0, 0.55 * d], 1, 1, rgb('#9aa3a8'));
  const blocks: [number, number, number, number, number][] = [
    [-0.3, -0.25, 0.22, 0.24, 0.12], [-0.3, 0.27, 0.22, 0.2, 0.07], [0.32, -0.25, 0.18, 0.28, 0.09], [0.32, 0.28, 0.2, 0.16, 0.05], [-0.04, -0.28, 0.14, 0.16, 0.15],
  ];
  blocks.forEach(([x, z, bw, bd, bh], i) => {
    put(body, [x - bw / 2, x + bw / 2], [0.72, 0.72 + bh], [z - bd / 2, z + bd / 2], i === 4 ? mix(white, brand, 0.25) : white);
    if (i === 2) lamp.face([x * w, y0 + (0.72 + bh / 2) * h, (z + bd / 2) * d + skin], [0.7 * bw * w, 0.5 * bh * h, 0], 2, 1, rgb('#ffd27a'));
  });
  const tr = Math.min(0.03, 0.03 * w, 0.03 * d);
  for (const [x, z] of [[0.05, 0.3], [-0.12, 0.3], [0.2, 0.05], [-0.42, 0.02]] as const) body.frustum([x * w, g + 0.03 * h, z * d], [2 * tr, 0.06 * h, 2 * tr], [0, 0], rgb('#3f8f4a'));
  // Frame-only case.
  const half = Math.min(0.008, 0.01 * w, 0.01 * d);
  const cx = 0.46 * w - half;
  const cz = 0.46 * d - half;
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(body, [x * cx, g, z * cz], [x * cx, h / 2 - half, z * cz], half, chrome);
  for (const z of [-1, 1]) rod(body, [-cx, h / 2 - half, z * cz], [cx, h / 2 - half, z * cz], half, chrome);
  for (const x of [-1, 1]) rod(body, [x * cx, h / 2 - half, -cz + 2 * half], [x * cx, h / 2 - half, cz - 2 * half], half, chrome);
  body.face([0, y0 + 0.4 * h, 0.48 * d + skin], [0.3 * w, 0.06 * h, 0], 2, 1, gold);
};

/** Lobby directory totem: header band, five rows of arrow, two-digit room number and name. */
const directoryTotem: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.04], [-0.5, 0.5], darkSteel);
  put(body, [-0.45, 0.45], [0.04, 1], [-0.3, 0.3], c.base);
  const z = 0.3 * d + skin;
  body.face([0, y0 + 0.92 * h, z], [0.9 * w, 0.1 * h, 0], 2, 1, brand);
  stroke(body, [-0.25 * w, y0 + 0.92 * h], [0.25 * w, y0 + 0.92 * h], 0.025 * h, z + skin, white);
  const rows: [number, string][] = [[0, '01'], [1, '02'], [-1, '07'], [0, '12'], [1, '15']];
  rows.forEach(([dir, room], i) => {
    const y = y0 + (0.78 - 0.13 * i) * h;
    const ax = -0.32 * w;
    const p = Math.min(0.06 * w, 0.03 * h);
    if (dir === 0) {
      stroke(body, [ax, y - p], [ax, y + p], 0.3 * p, z, white);
      stroke(body, [ax, y + p], [ax - 0.6 * p, y + 0.4 * p], 0.25 * p, z, white);
      stroke(body, [ax, y + p], [ax + 0.6 * p, y + 0.4 * p], 0.25 * p, z, white);
    } else {
      stroke(body, [ax - dir * p, y], [ax + dir * p, y], 0.3 * p, z, white);
      stroke(body, [ax + dir * p, y], [ax + dir * 0.4 * p, y + 0.6 * p], 0.25 * p, z, white);
      stroke(body, [ax + dir * p, y], [ax + dir * 0.4 * p, y - 0.6 * p], 0.25 * p, z, white);
    }
    const cw = Math.min(0.06 * w, 0.03 * h);
    digit(body, room[0]!, -0.14 * w, y, cw, 0.05 * h, 0.2 * cw, z, white);
    digit(body, room[1]!, -0.14 * w + 1.4 * cw, y, cw, 0.05 * h, 0.2 * cw, z, white);
    stroke(body, [0.04 * w, y], [(0.3 + 0.05 * (i % 3)) * w, y], 0.02 * h, z, mix(white, c.base, 0.3));
  });
};

/** Staff mailboxes: twelve small doors with name labels and key slots, one open with a letter inside. */
const staffMailboxes: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.2], c.dark);
  const z = 0.2 * d;
  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    const x = (-0.375 + 0.25 * col) * w;
    const y = y0 + (0.18 + 0.32 * row) * h;
    if (row === 1 && col === 2) {
      body.face([x, y, z + skin], [0.22 * w, 0.28 * h, 0], 2, 1, black);
      body.face([x, y - 0.07 * h, z + 2 * skin], [0.16 * w, 0.1 * h, 0], 2, 1, paper);
      const lw = 0.22 * w;
      const a = Math.asin(Math.min(1, 0.22 * d / lw));
      body.orientedBox([x - 0.11 * w + Math.cos(a) * lw / 2, y, z + skin + Math.sin(a) * lw / 2], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [lw / 2, 0.14 * h, Math.min(0.004, 0.02 * d)], c.base);
      continue;
    }
    body.face([x, y, z + skin], [0.22 * w, 0.28 * h, 0], 2, 1, c.base);
    body.face([x, y + 0.08 * h, z + 2 * skin], [0.14 * w, 0.05 * h, 0], 2, 1, white);
    body.face([x + 0.07 * w, y - 0.07 * h, z + 2 * skin], [0.02 * w, 0.04 * h, 0], 2, 1, black);
  }
};

/** Umbrella stand: steel tube holder and two closed umbrellas with crook handles. */
const umbrellaStand: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const R = 0.42 * Math.min(w, d);
  const n = 10;
  const t = Math.min(0.006, 0.1 * R);
  const top = y0 + 0.55 * h;
  for (let i = 0; i < n; i++) {
    const a0 = 2 * Math.PI * i / n;
    const a1 = 2 * Math.PI * (i + 1) / n;
    const am = (a0 + a1) / 2;
    const p = (r: number, a: number, y: number): Vec3 => [r * Math.cos(a), y, r * Math.sin(a)];
    body.quad(p(R, a0, y0), p(R, a1, y0), p(R, a1, top), p(R, a0, top), c.base, [Math.cos(am), 0, Math.sin(am)]);
    body.quad(p(R - t, a0, y0 + t), p(R - t, a1, y0 + t), p(R - t, a1, top), p(R - t, a0, top), c.dark, [-Math.cos(am), 0, -Math.sin(am)]);
    body.quad(p(R - t, a0, top), p(R - t, a1, top), p(R, a1, top), p(R, a0, top), c.light, [0, 1, 0]);
  }
  body.disc([0, y0 + t, 0], 1, R - t, n, c.dark, 1);
  body.disc([0, y0, 0], 1, R, n, c.dark, -1);
  const half = Math.min(0.006, 0.03 * w);
  for (const [x, z, col] of [[-0.12, 0.05, rgb('#c0392b')], [0.1, -0.08, black]] as const) {
    const r0 = Math.min(0.012, 0.05 * w, 0.1 * h);
    const r1 = Math.min(0.03, 0.12 * Math.min(w, d), 0.15 * h);
    const foot: Vec3 = [x * w, y0 + t + r0, z * d];
    const head: Vec3 = [x * w * 1.6, y0 + 0.8 * h, z * d * 1.6];
    body.tube(foot, [foot[0] + (head[0] - foot[0]) * 0.75, foot[1] + (head[1] - foot[1]) * 0.75, foot[2] + (head[2] - foot[2]) * 0.75], r0, 6, col, r1);
    rod(body, [foot[0] + (head[0] - foot[0]) * 0.75, foot[1] + (head[1] - foot[1]) * 0.75, foot[2] + (head[2] - foot[2]) * 0.75], head, half, darkSteel);
    const hook = Math.min(0.04, 0.12 * w, 0.12 * h);
    rod(body, head, [head[0] + hook, head[1] + 0.5 * hook, head[2]], 1.4 * half, rgb('#5a3a22'));
    rod(body, [head[0] + hook, head[1] + 0.5 * hook, head[2]], [head[0] + 1.5 * hook, head[1] - 0.3 * hook, head[2]], 1.4 * half, rgb('#5a3a22'));
  }
};

/** Desk phone: sloped key base, raised cradle with the handset, twelve keys, display, coiled cord. */
const deskPhone: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.hexahedron([
    [-0.5 * w, y0, -0.5 * d], [0.5 * w, y0, -0.5 * d], [-0.5 * w, y0 + 0.6 * h, -0.5 * d], [0.5 * w, y0 + 0.6 * h, -0.5 * d],
    [-0.5 * w, y0, 0.5 * d], [0.5 * w, y0, 0.5 * d], [-0.5 * w, y0 + 0.3 * h, 0.5 * d], [0.5 * w, y0 + 0.3 * h, 0.5 * d],
  ], c.base);
  const slope = Math.atan2(0.3 * h, d);
  const n: Vec3 = [0, Math.cos(slope), Math.sin(slope)];
  const onTop = (x: number, z: number, lift: number): Vec3 => [x, y0 + 0.3 * h + (0.5 * d - z) / d * 0.3 * h + lift * n[1], z + lift * n[2]];
  const key = (x: number, z: number, s: number, col: RGB) => body.quad(onTop(x - s, z + s, skin), onTop(x + s, z + s, skin), onTop(x + s, z - s, skin), onTop(x - s, z - s, skin), col, n);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) key((0.08 + 0.12 * k) * w, (0.3 - 0.12 * r) * d, Math.min(0.035 * w, 0.04 * d), c.light);
  key(0.2 * w, -0.25 * d, Math.min(0.12 * w, 0.06 * d), rgb('#9fb8a0'));
  // Cradle on the left, handset across it.
  const yh = y0 + 0.6 * h;
  body.box([-0.28 * w, y0 + 0.3 * h, 0], [0.28 * w, 0.6 * h, 0.9 * d], c.base);
  for (const z of [-0.36, 0.36]) body.box([-0.28 * w, yh + 0.125 * h, z * d], [0.22 * w, 0.25 * h, 0.2 * d], c.dark);
  body.box([-0.28 * w, yh + 0.2 * h, 0], [0.16 * w, 0.1 * h, 0.6 * d], c.dark);
  const half = Math.min(0.003, 0.02 * w, 0.03 * h, 0.02 * d);
  const zc = Math.min(0.45 * d + 1.5 * half, 0.5 * d - 1.5 * half);
  let p: Vec3 = [-0.28 * w, yh + 0.02 * h, zc];
  for (let k = 1; k <= 6; k++) {
    const q: Vec3 = [(k % 2 ? -0.34 : -0.24) * w, yh + 0.02 * h - k / 6 * 0.26 * h, zc];
    rod(body, p, q, half, black);
    p = q;
  }
};

/** Trophy cabinet: frame-only glass doors, three glass shelves, cups, plaques, a medal and a framed diploma at the back. */
const trophyCabinet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.2], [-0.5, 0.45], c.base);
  put(body, [-0.5, 0.5], [0.96, 1], [-0.5, 0.45], c.base);
  for (const s of [-1, 1]) put(body, mirrored(s, 0.46, 0.5), [0.2, 0.96], [-0.5, 0.45], c.base);
  put(body, [-0.46, 0.46], [0.2, 0.96], [-0.5, -0.46], c.dark);
  body.face([0, y0 + 0.86 * h, -0.46 * d + skin], [0.3 * w, 0.12 * h, 0], 2, 1, gold);
  body.face([0, y0 + 0.86 * h, -0.46 * d + 2 * skin], [0.26 * w, 0.09 * h, 0], 2, 1, paper);
  for (const y of [0.42, 0.62]) put(body, [-0.46, 0.46], [y, y + 0.008], [-0.46, 0.4], frosted);
  // Door frames only, two leaves.
  for (const s of [-1, 1]) {
    put(body, mirrored(s, 0.02, 0.06), [0.2, 0.96], [0.45, 0.5], c.dark);
    put(body, mirrored(s, 0.42, 0.46), [0.2, 0.96], [0.45, 0.5], c.dark);
    put(body, mirrored(s, 0.06, 0.42), [0.2, 0.23], [0.45, 0.5], c.dark);
    put(body, mirrored(s, 0.06, 0.42), [0.93, 0.96], [0.45, 0.5], c.dark);
  }
  // Cups.
  const cup = (x: number, yf: number, s: number, col: RGB, handles: boolean) => {
    const yb = y0 + yf * h;
    const r = Math.min(0.06, 0.08 * w, 0.12 * d) * s;
    body.box([x, yb + 0.15 * r, 0], [1.4 * r, 0.3 * r, 1.4 * r], black);
    body.prism([x, 0, 0], 1, yb + 0.3 * r, yb + 0.9 * r, 0.25 * r, 4, col);
    body.prism([x, 0, 0], 1, yb + 0.9 * r, yb + 2.2 * r, 0.35 * r, 6, col, r);
    if (!handles) return;
    for (const sx of [-1, 1]) {
      rod(body, [x + sx * 0.8 * r, yb + 2 * r, 0], [x + sx * 1.25 * r, yb + 1.75 * r, 0], 0.08 * r, col);
      rod(body, [x + sx * 1.25 * r, yb + 1.75 * r, 0], [x + sx * 0.5 * r, yb + 1.2 * r, 0], 0.08 * r, col);
    }
  };
  cup(-0.25 * w, 0.628, 1, gold, false);
  cup(0.2 * w, 0.628, 0.8, rgb('#c9ced2'), false);
  cup(0, 0.428, 1.2, gold, true);
  for (const [x, yf] of [[-0.3, 0.428], [0.3, 0.428]] as const) {
    const ph = 0.1 * h;
    const pa = 0.2;
    const axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, Math.cos(pa), -Math.sin(pa)], [0, Math.sin(pa), Math.cos(pa)]];
    const ctr: Vec3 = [x * w, y0 + yf * h + Math.cos(pa) * ph / 2, -0.2 * d];
    body.orientedBox(ctr, axes, [0.1 * w, ph / 2, 0.008], wood);
    body.orientedBox([ctr[0], ctr[1] + axes[2][1] * 0.009, ctr[2] + axes[2][2] * 0.009], axes, [0.07 * w, 0.3 * ph, 0.001], gold);
  }
  // Medal hanging on the back panel in the bottom compartment.
  const mr = Math.min(0.04, 0.06 * w, 0.05 * h);
  const my = y0 + 0.28 * h;
  body.prism([0, my, 0], 2, -0.46 * d, -0.44 * d, mr, 10, gold);
  for (const s of [-1, 1]) rod(body, [0, my + 0.8 * mr, -0.455 * d], [s * 0.03 * w, my + 0.8 * mr + 0.06 * h, -0.455 * d], Math.min(0.004, 0.01 * w), brand);
};

/** Entrance mat: rubber border, ribbed field, "AGI-R" woven in. */
const entranceMat: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.6], [-0.5, 0.5], c.dark);
  const y = y0 + 0.6 * h;
  body.face([0, y + skin, 0], [0.9 * w, 0, 0.86 * d], 1, 1, c.base);
  for (let k = 0; k < 6; k++) body.face([0, y + 2 * skin, (-0.38 + 0.152 * k) * d], [0.86 * w, 0, 0.01 * d], 1, 1, c.dark);
  const { strokes, width } = logoStrokes();
  const scale = Math.min(0.3 * d, 0.7 * w / width);
  const x0 = -width * scale / 2;
  for (const [ax, ay, bx, by] of strokes) strokeUp(body, [x0 + ax * scale, 0.15 * d - ay * scale + 0.0], [x0 + bx * scale, 0.15 * d - by * scale], 0.12 * scale, y + 3 * skin, rgb('#e2b13c'));
};

export const decorLot15Builders = {
  'conference-table': conferenceTable, 'meeting-chair': meetingChair, 'ceiling-projector': ceilingProjector, flipchart,
  'video-conference-screen': videoConferenceScreen, lectern, 'room-booking-panel': roomBookingPanel, 'screen-plane': screenPlane, 'carafe-tray': carafeTray,
  'brochure-rack': brochureRack, 'waiting-bench': waitingBench, turnstile, 'visitor-register': visitorRegister,
  'logo-wall': logoWall, 'site-model': siteModel, 'directory-totem': directoryTotem, 'staff-mailboxes': staffMailboxes,
  'umbrella-stand': umbrellaStand, 'desk-phone': deskPhone, 'trophy-cabinet': trophyCabinet, 'entrance-mat': entranceMat,
} satisfies Partial<Record<KitAssetId, Builder>>;
