import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, copper, darkSteel, digit, flatQuad, hazard, rod, shades, skin, steel, stroke, white,
  type Builder,
} from './parts';

/*
 * Lot 21 of the decor kit (docs/38): electromechanics, for a closed machine room. Indicator lights
 * and counters are `lamp` faces; nothing turns or travels (gears, belts, drums, cams and blades are
 * still), the existing lever, crank, selector and counter mechanisms stay separate assets. Same
 * rules as the rest of the kit (ADR 0045): front is +z, the entity box is centred on the origin,
 * flat details sit `skin` proud of their support, nothing floats.
 */

const ledGreen = rgb('#38d86a');
const ledAmber = rgb('#ffb02e');
const ledRed = rgb('#ff3b30');
const screenBg = rgb('#1d2b36');
const ink = rgb('#3a3f44');
const pale = rgb('#d6dade');
const chrome = rgb('#c9d1d6');
const oil = rgb('#c98a1a');
const hose = rgb('#22262a');
const mountPlate = rgb('#e08a2e');
const duct = rgb('#9aa3a9');
const brass = rgb('#b8913a');
const slate = rgb('#3d4448');

const add = (p: Vec3, v: Vec3, k = 1): Vec3 => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k];
const unit = (v: Vec3): Vec3 => {
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
};

/** Horizontal printed lines on a label facing +z. */
function textLines(m: Mesher, x: number, y: number, z: number, width: number, height: number, lines: number, color: RGB) {
  for (let k = 0; k < lines; k++) {
    const yy = y + height / 2 - (k + 0.5) * height / lines;
    m.face([x - 0.08 * width * (k % 2), yy, z], [width * (k % 2 ? 0.75 : 0.9), 0.35 * height / lines, 0], 2, 1, color);
  }
}

/** A number in seven-segment strokes, cells side by side, centred on (x, y), facing +z. */
function number(m: Mesher, value: string, x: number, y: number, cell: number, height: number, z: number, color: RGB) {
  const line = Math.min(0.004, 0.15 * cell, 0.1 * height);
  [...value].forEach((ch, k) => digit(m, ch, x + (k - (value.length - 1) / 2) * 1.5 * cell, y, cell, height, line, z, color));
}

/** Spur gear lying in the xy plane between z0 and z1: disc and `teeth` radial teeth; `phase` turns them. */
function gearWheel(m: Mesher, cx: number, cy: number, z0: number, z1: number, r: number, teeth: number, tooth: number, phase: number, color: RGB) {
  m.prism([cx, cy, 0], 2, z0, z1, r, Math.max(8, Math.min(16, teeth)), color);
  const tw = Math.PI * r / teeth;
  for (let k = 0; k < teeth; k++) {
    const a = phase + 2 * Math.PI * k / teeth;
    const u: Vec3 = [Math.cos(a), Math.sin(a), 0];
    const v: Vec3 = [-Math.sin(a), Math.cos(a), 0];
    m.orientedBox([cx + u[0] * (r + tooth / 2 - 0.1 * tooth), cy + u[1] * (r + tooth / 2 - 0.1 * tooth), (z0 + z1) / 2], [u, v, [0, 0, 1]],
      [tooth / 2 + 0.1 * tooth, 0.45 * tw, (z1 - z0) / 2], color);
  }
}

/** A ring in the xy plane (flywheel rim, handwheel) from `n` straight segments, between z0 and z1. */
function rim(m: Mesher, cx: number, cy: number, z0: number, z1: number, r: number, thick: number, n: number, color: RGB) {
  const chord = 2 * r * Math.tan(Math.PI / n);
  for (let k = 0; k < n; k++) {
    const a = 2 * Math.PI * k / n;
    const u: Vec3 = [Math.cos(a), Math.sin(a), 0];
    const v: Vec3 = [-Math.sin(a), Math.cos(a), 0];
    m.orientedBox([cx + u[0] * (r - thick / 2), cy + u[1] * (r - thick / 2), (z0 + z1) / 2], [u, v, [0, 0, 1]], [thick / 2, chord / 2, (z1 - z0) / 2], color);
  }
}

/** Chain of `n` links from p to q, alternate links turned a quarter turn. */
function chain(m: Mesher, p: Vec3, q: Vec3, n: number, width: number, color: RGB) {
  const dir = unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
  const ref: Vec3 = Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const a = unit([dir[1] * ref[2] - dir[2] * ref[1], dir[2] * ref[0] - dir[0] * ref[2], dir[0] * ref[1] - dir[1] * ref[0]]);
  const b: Vec3 = [dir[1] * a[2] - dir[2] * a[1], dir[2] * a[0] - dir[0] * a[2], dir[0] * a[1] - dir[1] * a[0]];
  const length = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const step = length / n;
  for (let k = 0; k < n; k++) {
    const c = add(p, dir, (k + 0.5) * step);
    const [s, t] = k % 2 ? [b, a] : [a, b];
    m.orientedBox(c, [dir, s, t], [0.62 * step, width / 2, 0.25 * width], color);
  }
}

// ——— Machines and transmission ———

/** Foot-mounted electric motor: ribbed frame, fan cover, shaft with key, terminal box with a rating plate (1450). */
const electricMotor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const R = Math.min(0.38 * h, 0.42 * d, 0.2 * w);
  const yc = y0 + 0.12 * h + R;
  body.box([0, y0 + 0.015 * h, 0], [0.9 * w, 0.03 * h, 0.9 * d], darkSteel);
  for (const x of [-0.2, 0.15]) body.box([x * w, (y0 + 0.03 * h + yc) / 2, 0], [0.08 * w, yc - y0 - 0.03 * h, 1.6 * R], c.dark);
  body.prism([0, yc, 0], 0, -0.3 * w, 0.25 * w, R, 12, c.base);
  for (const x of [-0.2, -0.05, 0.1]) body.prism([0, yc, 0], 0, x * w - 0.01 * w, x * w + 0.01 * w, 1.06 * R, 12, c.base);
  body.prism([0, yc, 0], 0, -0.45 * w, -0.29 * w, 0.92 * R, 12, c.dark);
  body.disc([-0.45 * w - skin, yc, 0], 0, 0.7 * R, 12, black, -1);
  body.prism([0, yc, 0], 0, 0.24 * w, 0.28 * w, 0.8 * R, 12, c.dark);
  const sr = Math.min(0.2 * R, 0.03);
  body.prism([0, yc, 0], 0, 0.28 * w, 0.48 * w, sr, 8, chrome);
  body.box([0.4 * w, yc + sr, 0], [0.1 * w, 0.4 * sr, 0.4 * sr], darkSteel);
  // Terminal box and rating plate.
  const yb = yc + 0.85 * R;
  const yt = yc + R + 0.1 * h;
  body.box([-0.02 * w, (yb + yt) / 2, 0], [0.18 * w, yt - yb, 0.9 * R], c.dark);
  const zf = 0.45 * R + skin;
  const ym = (yc + R + yt) / 2;
  body.face([-0.02 * w, ym, zf], [0.15 * w, 0.75 * (yt - yc - R), 0], 2, 1, white);
  number(body, '1450', -0.02 * w, ym + 0.12 * (yt - yc - R), 0.018 * w, 0.25 * (yt - yc - R), zf + skin, ink);
  textLines(body, -0.02 * w, ym - 0.2 * (yt - yc - R), zf + skin, 0.12 * w, 0.25 * (yt - yc - R), 2, ink);
  const gr = Math.min(0.015, 0.2 * R);
  body.prism([0, (yb + yt) / 2, 0], 0, 0.07 * w, 0.1 * w, gr, 6, black);
  rod(body, [0.1 * w + gr, (yb + yt) / 2, 0], [0.12 * w, y0 + 0.03 * h + gr, 0.3 * d], gr, black);
};

/** Open gear reducer: lower housing, back plate, a big wheel meshing a pinion, shafts with bearing bosses. */
const gearReducer: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.075 * h, 0], [0.9 * w, 0.15 * h, 0.8 * d], c.dark);
  body.box([0, y0 + 0.55 * h, -0.35 * d], [0.9 * w, 0.8 * h, 0.1 * d], c.base);
  const r1 = Math.min(0.25 * w, 0.3 * h);
  const r2 = 0.5 * r1;
  const tooth = 0.14 * r1;
  const [x1, y1] = [-0.15 * w, y0 + 0.55 * h];
  const th = -0.35;
  const D = r1 + r2 + tooth;
  const [x2, y2] = [x1 + D * Math.cos(th), y1 + D * Math.sin(th)];
  const [z0, z1] = [-0.31 * d, -0.31 * d + Math.min(0.08, 0.15 * d)];
  gearWheel(body, x1, y1, z0, z1, r1, 16, tooth, th + Math.PI / 16, brass);
  gearWheel(body, x2, y2, z0 + 0.006, z1 + 0.006, r2, 9, tooth, th + Math.PI + Math.PI / 9, steel);
  for (const [x, y, r] of [[x1, y1, r1], [x2, y2, r2]] as const) {
    body.prism([x, y, 0], 2, -0.45 * d, z1 + 0.08 * d, 0.15 * r, 8, chrome);
    body.prism([x, y, 0], 2, -0.3 * d - skin, -0.26 * d, 0.3 * r, 8, c.dark);
  }
  body.disc([x1 + 0.6 * r1, y1, z1 + skin], 2, 0.06 * r1, 6, alarm, 1);
  body.face([0.25 * w, y0 + 0.075 * h, 0.4 * d + skin], [0.2 * w, 0.08 * h, 0], 2, 1, white);
  textLines(body, 0.25 * w, y0 + 0.075 * h, 0.4 * d + 2 * skin, 0.16 * w, 0.06 * h, 2, ink);
  body.disc([-0.25 * w, y0 + 0.075 * h, 0.4 * d + skin], 2, Math.min(0.02, 0.04 * h), 8, oil, 1);
};

/** Belt drive: motor on the base, small and large flanged pulleys, black V-belt, yellow mesh guard in front. */
const beltDrive: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.02 * h, 0], [0.95 * w, 0.04 * h, 0.9 * d], darkSteel);
  const rm = Math.min(0.2 * h, 0.15 * w, 0.4 * d);
  const c1: [number, number] = [-0.3 * w, y0 + 0.06 * h + rm];
  body.prism([c1[0], c1[1], 0], 2, -0.45 * d, -0.02 * d, rm, 12, c.base);
  body.box([c1[0], (y0 + 0.04 * h + c1[1]) / 2, -0.24 * d], [1.4 * rm, c1[1] - y0 - 0.04 * h, 0.3 * d], c.dark);
  const rp2 = Math.min(0.24 * w, 0.28 * h);
  const c2: [number, number] = [0.22 * w, h / 2 - 0.05 * h - 1.1 * rp2];
  body.box([c2[0], (y0 + 0.04 * h + c2[1]) / 2, -0.25 * d], [0.12 * w, c2[1] - y0 - 0.04 * h, 0.2 * d], c.dark);
  body.prism([c2[0], c2[1], 0], 2, -0.35 * d, -0.02 * d, 0.25 * rp2, 8, c.dark);
  const bt = Math.min(0.015, 0.06 * rm);
  const [za, zb, zc, zd] = [0, 0.04 * d, 0.1 * d, 0.14 * d];
  const pulley = (p: [number, number], r: number) => {
    body.prism([p[0], p[1], 0], 2, za, zb, r + 2 * bt, 12, steel);
    body.prism([p[0], p[1], 0], 2, zb, zc, r + bt, 12, black);
    body.prism([p[0], p[1], 0], 2, zc, zd, r + 2 * bt, 12, steel);
    body.prism([p[0], p[1], 0], 2, zd, zd + 0.02 * d, 0.2 * r, 8, chrome);
  };
  const rp1 = 0.5 * rm;
  pulley(c1, rp1);
  pulley(c2, rp2);
  // Straight runs of the belt on the outer tangents.
  const [R1, R2] = [rp1 + bt / 2, rp2 + bt / 2];
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const dist = Math.hypot(dx, dy);
  const alpha = Math.atan2(dy, dx);
  const beta = Math.acos((R1 - R2) / dist);
  for (const s of [-1, 1]) {
    const a = alpha + s * beta;
    const p: Vec3 = [c1[0] + R1 * Math.cos(a), c1[1] + R1 * Math.sin(a), (zb + zc) / 2];
    const q: Vec3 = [c2[0] + R2 * Math.cos(a), c2[1] + R2 * Math.sin(a), (zb + zc) / 2];
    const u = unit([q[0] - p[0], q[1] - p[1], 0]);
    body.orientedBox([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, p[2]], [u, [-u[1], u[0], 0], [0, 0, 1]], [Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, bt / 2, (zc - zb) / 2], black);
  }
  // Mesh guard: frame, bars and two feet.
  const g = Math.min(0.01, 0.02 * d, 0.01 * w);
  const zg = 0.4 * d;
  const [gl, gr, gb, gt] = [-0.46 * w, 0.46 * w, y0 + 0.1 * h, h / 2 - 2 * g];
  rod(body, [gl, gb, zg], [gr, gb, zg], g, hazard);
  rod(body, [gl, gt, zg], [gr, gt, zg], g, hazard);
  rod(body, [gl, gb - g, zg], [gl, gt + g, zg], g, hazard);
  rod(body, [gr, gb - g, zg], [gr, gt + g, zg], g, hazard);
  for (const t of [0.25, 0.5, 0.75]) rod(body, [gl + t * (gr - gl), gb, zg], [gl + t * (gr - gl), gt, zg], 0.5 * g, hazard);
  for (const x of [gl, gr]) rod(body, [x, y0 + 0.04 * h, zg], [x, gb - g, zg], g, hazard);
};

/** Flywheel between two plummer blocks: spoked rim on a shaft, red mark on the rim, base frame. */
const flywheel: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.025 * h, 0], [0.95 * w, 0.05 * h, 0.95 * d], darkSteel);
  const R = Math.min(0.45 * w, 0.44 * h);
  const yc = y0 + 0.08 * h + R;
  for (const s of [-1, 1]) {
    body.box([0, (y0 + 0.05 * h + yc) / 2, s * 0.38 * d], [0.25 * w, yc - y0 - 0.05 * h, 0.12 * d], c.dark);
    body.prism([0, yc, 0], 2, s > 0 ? 0.32 * d : -0.44 * d, s > 0 ? 0.44 * d : -0.32 * d, 0.14 * R, 10, c.dark);
  }
  body.prism([0, yc, 0], 2, -0.47 * d, 0.47 * d, 0.06 * R, 8, chrome);
  const [z0, z1] = [-0.1 * d, 0.1 * d];
  const rt = 0.14 * R;
  rim(body, 0, yc, z0, z1, R, rt, 14, c.base);
  body.prism([0, yc, 0], 2, 0.8 * z0, 0.8 * z1, 0.18 * R, 10, c.base);
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + k * Math.PI / 3;
    rod(body, [0.15 * R * Math.cos(a), yc + 0.15 * R * Math.sin(a), 0], [(R - 0.9 * rt) * Math.cos(a), yc + (R - 0.9 * rt) * Math.sin(a), 0], 0.05 * R, c.base);
  }
  const a = 0.35;
  const u: Vec3 = [Math.cos(a), Math.sin(a), 0];
  const v: Vec3 = [-Math.sin(a), Math.cos(a), 0];
  const p: Vec3 = [(R - rt / 2) * u[0], yc + (R - rt / 2) * u[1], z1 + skin];
  body.quad(add(add(p, u, -0.4 * rt), v, -0.08 * R), add(add(p, u, 0.4 * rt), v, -0.08 * R), add(add(p, u, 0.4 * rt), v, 0.08 * R), add(add(p, u, -0.4 * rt), v, 0.08 * R), alarm, [0, 0, 1]);
};

/** Electric winch: side plates, rope on the drum, gearbox and motor on the right, rope paid out to a hook on the floor. */
const electricWinch: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  for (const s of [-1, 1]) body.box([0, y0 + 0.03 * h, s * 0.3 * d], [0.9 * w, 0.06 * h, 0.12 * d], darkSteel);
  const rd = Math.min(0.24 * h, 0.28 * d);
  const yc = y0 + 0.1 * h + 1.3 * rd;
  for (const x of [-0.42, 0.18]) body.box([x * w, (y0 + 0.06 * h + yc + 0.9 * rd) / 2, 0], [0.04 * w, yc + 0.9 * rd - y0 - 0.06 * h, 2.4 * rd], c.base);
  body.prism([0, yc, 0], 0, -0.4 * w, 0.16 * w, rd, 12, c.dark);
  for (const x of [-0.37, 0.13]) body.prism([0, yc, 0], 0, x * w - 0.01 * w, x * w + 0.01 * w, 1.25 * rd, 12, c.dark);
  const rope = rgb('#5b5f63');
  body.prism([0, yc, 0], 0, -0.36 * w, 0.06 * w, 1.12 * rd, 12, rope);
  body.box([0.27 * w, yc, 0], [0.14 * w, 1.6 * rd, 1.6 * rd], c.dark);
  body.prism([0, yc, 0], 0, 0.34 * w, 0.47 * w, 0.7 * rd, 10, c.base);
  body.disc([0.47 * w + skin, yc, 0], 0, 0.5 * rd, 10, black, 1);
  body.face([-0.42 * w, yc + 0.2 * rd, 1.2 * rd + skin], [0.03 * w, 0.4 * rd, 0], 2, 1, hazard);
  const rr = Math.min(0.008, 0.05 * rd);
  const out: Vec3 = [-0.1 * w, yc - 0.6 * rd, 0.95 * rd];
  const end: Vec3 = [-0.1 * w, y0 + 0.08 * h, 0.4 * d];
  rod(body, out, end, rr, rope);
  // Hook: block and a J of bars lying on the floor.
  const hb = Math.min(0.05, 0.12 * h, 0.12 * w);
  body.box([end[0], y0 + hb / 2, end[2]], [hb, hb, Math.min(0.03, 0.06 * d)], hazard);
  const hr = Math.min(0.01, 0.2 * hb);
  rod(body, [end[0] + hb / 2, y0 + hr, end[2]], [end[0] + 1.4 * hb, y0 + hr, end[2]], hr, darkSteel);
  rod(body, [end[0] + 1.4 * hb, y0 + hr, end[2]], [end[0] + 1.4 * hb, y0 + hr, end[2] - 0.7 * hb], hr, darkSteel);
};

/** Manual chain hoist hanging from a beam clamp: housing, load chain to the bottom hook, hand chain loop. */
const chainHoist: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, h / 2 - 0.02 * h, 0], [0.7 * w, 0.04 * h, 0.8 * d], darkSteel);
  for (const s of [-1, 1]) body.box([s * 0.3 * w, h / 2 - 0.06 * h, 0], [0.06 * w, 0.06 * h, 0.8 * d], darkSteel);
  const rb = Math.min(0.4 * w, 0.12 * h, 0.45 * d);
  const yb = h / 2 - 0.1 * h - rb;
  rod(body, [0, h / 2 - 0.04 * h, 0], [0, yb + 0.8 * rb, 0], Math.min(0.012, 0.04 * w), darkSteel);
  body.prism([0, yb, 0], 2, -0.3 * d, 0.3 * d, rb, 12, c.base);
  body.prism([0, yb, 0], 2, 0.3 * d, 0.36 * d, 0.85 * rb, 12, c.dark);
  body.face([0, yb, 0.36 * d + skin], [0.6 * rb, 0.25 * rb, 0], 2, 1, white);
  textLines(body, 0, yb, 0.36 * d + 2 * skin, 0.5 * rb, 0.2 * rb, 2, ink);
  const lw = Math.min(0.03, 0.08 * w);
  const yHook = y0 + 0.14 * h;
  chain(body, [0, yb - 0.9 * rb, 0], [0, yHook + 0.04 * h, 0], 10, lw, darkSteel);
  body.box([0, yHook + 0.02 * h, 0], [2.4 * lw, 0.05 * h, 1.4 * lw], c.dark);
  const hr = Math.min(0.01, 0.3 * lw, 0.01 * h);
  const hx = 1.2 * lw;
  const yl = y0 + 0.02 * h + 1.5 * hr;
  rod(body, [0, yHook, 0], [0, y0 + 0.06 * h, 0], hr, darkSteel);
  rod(body, [0, y0 + 0.06 * h, 0], [hx, yl, 0], hr, darkSteel);
  rod(body, [hx, yl, 0], [hx, y0 + 0.08 * h, 0], hr, darkSteel);
  const xh = Math.min(rb + 0.4 * lw, 0.45 * w);
  for (const z of [-0.08 * d, 0.08 * d]) chain(body, [xh, yb - 0.3 * rb, z], [xh, y0 + 0.3 * h, z], 8, 0.6 * lw, steel);
};

/** Hydraulic power unit: oil tank with sight glass, vertical motor on its bell housing, valve stack, gauge, filter, hoses. */
const hydraulicUnit: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const yt = y0 + 0.45 * h;
  body.box([0, (y0 + yt) / 2, -0.05 * d], [0.9 * w, yt - y0, 0.8 * d], c.base);
  body.box([0, yt + 0.01 * h, -0.05 * d], [0.92 * w, 0.02 * h, 0.82 * d], c.dark);
  const zf = 0.35 * d;
  body.face([-0.3 * w, y0 + 0.25 * h, zf + skin], [0.06 * w, 0.28 * h, 0], 2, 1, pale);
  body.face([-0.3 * w, y0 + 0.18 * h, zf + 2 * skin], [0.04 * w, 0.12 * h, 0], 2, 1, oil);
  body.face([0.15 * w, y0 + 0.3 * h, zf + skin], [0.22 * w, 0.1 * h, 0], 2, 1, hazard);
  textLines(body, 0.15 * w, y0 + 0.3 * h, zf + 2 * skin, 0.18 * w, 0.07 * h, 2, ink);
  // Motor and bell housing.
  const rm = Math.min(0.12 * w, 0.25 * d, 0.2 * h);
  const xm = -0.2 * w;
  body.frustum([xm, yt + 0.02 * h + 0.05 * h, -0.05 * d], [1.6 * rm, 0.1 * h, 1.6 * rm], [1.2 * rm, 1.2 * rm], c.dark);
  body.prism([xm, 0, -0.05 * d], 1, yt + 0.12 * h, h / 2 - 0.04 * h, rm, 12, steel);
  body.prism([xm, 0, -0.05 * d], 1, h / 2 - 0.04 * h, h / 2, 0.9 * rm, 12, darkSteel);
  // Valve stack and manifold.
  const xv = 0.25 * w;
  body.box([xv, yt + 0.07 * h, -0.05 * d], [0.3 * w, 0.1 * h, 0.4 * d], c.dark);
  for (const z of [-0.18, 0.08]) {
    body.box([xv, yt + 0.16 * h, z * d], [0.22 * w, 0.08 * h, 0.12 * d], steel);
    body.prism([xv + 0.15 * w, yt + 0.16 * h, 0], 2, z * d - 0.05 * d, z * d + 0.05 * d, Math.min(0.04, 0.05 * w, 0.04 * h), 8, black);
  }
  // Pressure gauge on the manifold front.
  const gr = Math.min(0.05, 0.07 * w, 0.06 * h);
  const yg = yt + 0.07 * h;
  const zm = 0.15 * d;
  body.prism([xv - 0.05 * w, yg, 0], 2, zm, zm + 0.04 * d, gr, 12, darkSteel);
  body.disc([xv - 0.05 * w, yg, zm + 0.04 * d + skin], 2, 0.85 * gr, 12, white, 1);
  stroke(body, [xv - 0.05 * w, yg], [xv - 0.05 * w + 0.6 * gr * Math.cos(0.6), yg + 0.6 * gr * Math.sin(0.6)], 0.08 * gr, zm + 0.04 * d + 2 * skin, alarm);
  stroke(body, [xv - 0.05 * w - 0.7 * gr, yg - 0.3 * gr], [xv - 0.05 * w - 0.55 * gr, yg - 0.2 * gr], 0.06 * gr, zm + 0.04 * d + 2 * skin, ink);
  // Filter and filler cap.
  body.prism([0.05 * w, 0, -0.2 * d], 1, yt + 0.02 * h, yt + 0.2 * h, Math.min(0.05, 0.06 * w, 0.1 * d), 10, c.light);
  body.prism([0.05 * w, 0, 0.15 * d], 1, yt + 0.02 * h, yt + 0.06 * h, Math.min(0.03, 0.04 * w, 0.06 * d), 8, black);
  // Hoses from the manifold down to the floor.
  const hr = Math.min(0.012, 0.02 * w, 0.03 * d);
  for (const [k, x] of [[0, 0.33], [1, 0.4]] as const) {
    const top: Vec3 = [x * w, yt + 0.05 * h, zm];
    const mid: Vec3 = [x * w, yt - 0.05 * h, 0.44 * d];
    const low: Vec3 = [x * w + 0.02 * k * w, y0 + hr, 0.46 * d];
    body.tube(top, mid, hr, 6, hose);
    body.tube(mid, low, hr, 6, hose);
  }
};

/** Tie-rod hydraulic cylinder on two clevis brackets: barrel, end caps, chrome rod with eye, ports and hoses. */
const hydraulicCylinder: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const rc = Math.min(0.3 * h, 0.35 * d);
  const yc = y0 + 0.5 * h;
  body.prism([0, yc, 0], 0, -0.36 * w, 0.06 * w, rc, 12, c.base);
  for (const [a, b] of [[-0.4, -0.36], [0.06, 0.1]] as const) body.box([(a + b) / 2 * w, yc, 0], [(b - a) * w, 2.2 * rc, 2.2 * rc], c.dark);
  const tr = Math.min(0.008, 0.08 * rc);
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) body.prism([0, yc + sy * 0.95 * rc, sz * 0.95 * rc], 0, -0.36 * w, 0.06 * w, tr, 6, chrome);
  body.prism([0, yc, 0], 0, 0.1 * w, 0.38 * w, 0.45 * rc, 10, chrome);
  body.box([0.405 * w, yc, 0], [0.05 * w, 1.2 * rc, 0.8 * rc], c.dark);
  body.box([-0.425 * w, yc, 0], [0.05 * w, 1.2 * rc, 0.8 * rc], c.dark);
  for (const x of [-0.425, 0.405]) {
    for (const s of [-1, 1]) body.box([x * w, (y0 + yc + 0.4 * rc) / 2, s * 0.55 * rc], [0.08 * w, yc + 0.4 * rc - y0, 0.25 * rc], darkSteel);
    body.prism([x * w, yc, 0], 2, -0.75 * rc, 0.75 * rc, Math.min(0.2 * rc, 0.015 * w), 8, chrome);
    body.box([x * w, y0 + 0.02 * h, 0], [0.12 * w, 0.04 * h, 1.8 * rc], darkSteel);
  }
  const pr = Math.min(0.015, 0.2 * rc, 0.04 * w);
  for (const x of [-0.38, 0.08]) {
    body.prism([x * w, 0, 0], 1, yc + 1.1 * rc, yc + 1.1 * rc + 0.04 * h, pr, 6, brass);
    const top: Vec3 = [x * w, yc + 1.1 * rc + 0.04 * h - pr, 0];
    body.tube(top, [x * w - 0.02 * w, yc, -0.42 * d], 0.8 * pr, 6, hose);
    body.tube([x * w - 0.02 * w, yc, -0.42 * d], [x * w - 0.03 * w, y0 + pr, -0.42 * d], 0.8 * pr, 6, hose);
  }
};

/** Motorised butterfly valve on a flanged pipe: actuator with position dome, manual handwheel, status light. */
const motorizedValve: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const rp = Math.min(0.08, 0.12 * h, 0.22 * d, 0.2 * w);
  const yc = y0 + 0.05 * h + 1.6 * rp;
  body.prism([0, yc, 0], 0, -0.5 * w, 0.5 * w, rp, 10, steel);
  for (const x of [-0.16, 0.12]) body.prism([0, yc, 0], 0, x * w, x * w + 0.04 * w, 1.6 * rp, 10, steel);
  body.prism([0, yc, 0], 0, -0.12 * w, 0.12 * w, 1.3 * rp, 10, c.dark);
  for (const x of [-0.38, 0.38]) body.box([x * w, (y0 + yc - 0.9 * rp) / 2, 0], [0.06 * w, yc - 0.9 * rp - y0, 1.4 * rp], darkSteel);
  const ya = y0 + 0.6 * h;
  body.prism([0, 0, 0], 1, yc + 1.2 * rp, ya - 0.1 * h, 0.25 * rp, 8, chrome);
  body.box([0, ya - 0.08 * h, 0], [0.4 * w, 0.04 * h, 0.4 * d], darkSteel);
  const [aw, ah, ad] = [0.6 * w, 0.25 * h, 0.6 * d];
  body.box([0, ya + ah / 2 - 0.06 * h, 0], [aw, ah, ad], c.base);
  const yTop = ya + ah - 0.06 * h;
  const dr = Math.min(0.06, 0.15 * w, 0.2 * d);
  body.prism([0, 0, 0], 1, yTop, h / 2 - 2 * skin, dr, 10, pale);
  body.disc([0, h / 2 - skin, 0], 1, 0.8 * dr, 10, hazard, 1);
  flatQuad(body, 0, 0, h / 2, 0.6 * dr, 0.08 * dr, 0.5, black);
  // Handwheel on the front.
  const zf = ad / 2;
  const hw = Math.min(0.1, 0.2 * w, 0.12 * h);
  const yh = ya + 0.05 * h;
  body.prism([0, yh, 0], 2, zf, zf + 0.06 * d, 0.15 * hw, 6, darkSteel);
  rim(body, 0, yh, zf + 0.06 * d, zf + 0.1 * d, hw, 0.18 * hw, 8, alarm);
  for (const a of [0, Math.PI / 2]) rod(body, [-0.9 * hw * Math.cos(a), yh - 0.9 * hw * Math.sin(a), zf + 0.08 * d], [0.9 * hw * Math.cos(a), yh + 0.9 * hw * Math.sin(a), zf + 0.08 * d], 0.06 * hw, alarm);
  // Status light and plate.
  lamp.face([0.22 * w, yTop - 0.05 * h, zf + skin], [0.06 * w, 0.03 * h, 0], 2, 1, ledGreen);
  body.face([-0.2 * w, yTop - 0.05 * h, zf + skin], [0.14 * w, 0.05 * h, 0], 2, 1, white);
};

/** Centrifugal fan: volute casing, square outlet with flange, bellmouth inlet with guard, motor on a pedestal, rotation arrow. */
const centrifugalFan: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.03 * h, 0], [0.9 * w, 0.06 * h, 0.9 * d], darkSteel);
  const rv = Math.min(0.33 * w, 0.33 * h);
  const [cx, cy] = [-0.08 * w, y0 + 0.1 * h + rv];
  const [z0, z1] = [-0.05 * d, 0.25 * d];
  body.prism([cx, cy, 0], 2, z0, z1, rv, 14, c.base);
  body.box([cx + 0.5 * rv, (cy + h / 2 - 0.03 * h) / 2, (z0 + z1) / 2], [rv, h / 2 - 0.03 * h - cy, z1 - z0], c.base);
  body.box([cx + 0.5 * rv, h / 2 - 0.015 * h, (z0 + z1) / 2], [1.2 * rv, 0.03 * h, 1.3 * (z1 - z0)], c.dark);
  body.box([cx, (y0 + 0.06 * h + cy - 0.8 * rv) / 2, (z0 + z1) / 2], [0.8 * rv, cy - 0.8 * rv - y0 - 0.06 * h, 0.9 * (z1 - z0)], c.dark);
  const ri = 0.5 * rv;
  body.prism([cx, cy, 0], 2, z1, z1 + 0.06 * d, ri, 12, c.light, 0.8 * ri);
  body.disc([cx, cy, z1 + 0.06 * d + skin], 2, 0.75 * ri, 12, black, 1);
  const g = Math.min(0.006, 0.03 * ri);
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    rod(body, [cx - 0.75 * ri * Math.cos(a), cy - 0.75 * ri * Math.sin(a), z1 + 0.06 * d + g], [cx + 0.75 * ri * Math.cos(a), cy + 0.75 * ri * Math.sin(a), z1 + 0.06 * d + g], g, steel);
  }
  // Rotation arrow on the volute front.
  const za = z1 + skin;
  const ra = 0.85 * rv;
  stroke(body, [cx - ra * 0.5, cy + ra * 0.85], [cx + ra * 0.3, cy + ra * 0.95], 0.04 * rv, za, alarm);
  stroke(body, [cx + ra * 0.3, cy + ra * 0.95], [cx + ra * 0.15, cy + ra * 0.82], 0.04 * rv, za, alarm);
  // Motor behind on a pedestal.
  const rm = 0.4 * rv;
  body.box([cx, (y0 + 0.06 * h + cy - rm) / 2, -0.28 * d], [1.4 * rm, cy - rm - y0 - 0.06 * h, 0.3 * d], c.dark);
  body.prism([cx, cy, 0], 2, -0.46 * d, z0, rm, 10, steel);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.prism([sx * 0.4 * w, 0, sz * 0.4 * d], 1, y0 + 0.06 * h, y0 + 0.09 * h, Math.min(0.025, 0.04 * w, 0.04 * d), 6, black);
};

// ——— Control and automation ———

/** Open electrical cabinet: orange mounting plate with breakers, contactors and terminals, cable ducts, doors swung open, pilot lights. */
const electricalCabinet: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const cd = 0.45 * d;
  const zb = -d / 2;
  const zf = zb + cd;
  const t = Math.min(0.03, 0.04 * w, 0.04 * d);
  const sw = 0.94 * w;
  const ph = 0.06 * h;
  body.box([0, y0 + ph / 2, zb + cd / 2], [sw, ph, cd], darkSteel);
  body.box([0, (y0 + ph + h / 2) / 2, zb + t / 2], [sw, h / 2 - y0 - ph, t], c.base);
  for (const s of [-1, 1]) body.box([s * (sw / 2 - t / 2), (y0 + ph + h / 2) / 2, zb + t + (cd - t) / 2], [t, h / 2 - y0 - ph, cd - t], c.base);
  body.box([0, h / 2 - t / 2, zb + t + (cd - t) / 2], [sw - 2 * t, t, cd - t], c.base);
  body.box([0, y0 + ph + t / 2, zb + t + (cd - t) / 2], [sw - 2 * t, t, cd - t], c.base);
  const zp = zb + t + 0.01 * d;
  const [il, ir] = [-sw / 2 + t, sw / 2 - t];
  body.box([0, (y0 + ph + t + h / 2 - t) / 2, zp - 0.005 * d], [ir - il - 0.02 * w, h / 2 - t - y0 - ph - t - 0.02 * h, 0.01 * d], mountPlate);
  const zm = zp;
  // Cable ducts.
  for (const y of [0.83, 0.62, 0.4, 0.2]) body.box([0, y0 + y * h, zm + 0.04 * d], [ir - il - 0.08 * w, 0.04 * h, 0.08 * d], duct);
  for (const s of [-1, 1]) body.box([s * (ir - 0.04 * w), y0 + 0.51 * h, zm + 0.04 * d], [0.05 * w, 0.62 * h, 0.08 * d], duct);
  // Breakers.
  const zc = zm + 0.06 * d;
  for (let k = 0; k < 8; k++) {
    const x = il + 0.1 * w + k * 0.085 * w;
    body.box([x, y0 + 0.725 * h, zc], [0.07 * w, 0.12 * h, 0.12 * d], white);
    body.box([x, y0 + 0.725 * h + (k === 5 ? -0.02 : 0.02) * h, zc + 0.06 * d + 0.01 * d], [0.02 * w, 0.025 * h, 0.02 * d], k === 5 ? alarm : black);
  }
  // Contactors with their lights.
  for (let k = 0; k < 4; k++) {
    const x = il + 0.16 * w + k * 0.18 * w;
    body.box([x, y0 + 0.51 * h, zc + 0.01 * d], [0.13 * w, 0.14 * h, 0.14 * d], pale);
    body.face([x, y0 + 0.53 * h, zc + 0.08 * d + skin], [0.08 * w, 0.03 * h, 0], 2, 1, ink);
    lamp.face([x, y0 + 0.475 * h, zc + 0.08 * d + skin], [0.03 * w, 0.015 * h, 0], 2, 1, k === 2 ? ledAmber : ledGreen);
  }
  // Terminal strip.
  body.box([0, y0 + 0.3 * h, zc], [ir - il - 0.16 * w, 0.08 * h, 0.08 * d], duct);
  for (let k = 0; k < 10; k++) body.face([il + 0.12 * w + k * 0.064 * w, y0 + 0.3 * h, zc + 0.04 * d + skin], [0.03 * w, 0.07 * h, 0], 2, 1, k % 3 === 2 ? rgb('#2a6fb8') : pale);
  // Header with pilot lights, above the doors.
  const hy = h / 2 - 0.04 * h;
  body.face([0, hy, zf + skin], [0.5 * w, 0.05 * h, 0], 2, 1, slate);
  ([ledGreen, ledAmber, ledRed] as const).forEach((col, k) => lamp.disc([(-0.12 + 0.12 * k) * w, hy, zf + 2 * skin], 2, Math.min(0.02, 0.03 * w, 0.015 * h), 8, col, 1));
  // Doors open square to the front; schematic pocket inside the left one.
  const dw = Math.min(0.45 * w, d - cd - 0.02 * d);
  const dh = 0.84 * h;
  const yd = y0 + ph + 0.02 * h + dh / 2;
  for (const s of [-1, 1]) {
    body.box([s * (sw / 2 - t / 2), yd, zf + dw / 2], [t, dh, dw], c.base);
    body.box([s * (sw / 2 - 1.5 * t), yd, zf + 0.85 * dw], [t, 0.12 * h, 0.04 * dw], black);
  }
  const xi = -sw / 2 + t + skin;
  body.face([xi, yd + 0.1 * h, zf + dw / 2], [0, 0.3 * h, 0.7 * dw], 0, 1, rgb('#c9d1d6'));
  body.face([xi + skin, yd + 0.12 * h, zf + dw / 2], [0, 0.24 * h, 0.6 * dw], 0, 1, white);
  body.face([sw / 2 - t - skin, yd + 0.25 * h, zf + dw / 2], [0, 0.08 * h, 0.4 * dw], 0, -1, hazard);
};

/** Wall-mounted knife switch: slate base, three copper blades swung open on a black insulated bar, jaws, terminals, warning sign. */
const knifeSwitch: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const zb = -d / 2;
  const bt = 0.15 * d;
  body.box([0, 0, zb + bt / 2], [0.9 * w, 0.92 * h, bt], slate);
  const zf = zb + bt;
  const yp = y0 + 0.25 * h;
  const yj = y0 + 0.78 * h;
  const L = yj - yp;
  const cw = Math.min(0.012, 0.03 * w);
  const ch = Math.min(0.04, 0.08 * h);
  const zc = Math.min(0.03, 0.12 * d);
  const a = Math.asin(Math.min(0.7, Math.max(0, (0.3 * d - zf - zc) / L)));
  const dir: Vec3 = [0, Math.cos(a), Math.sin(a)];
  const nrm: Vec3 = [0, -Math.sin(a), Math.cos(a)];
  for (const x of [-0.27 * w, 0, 0.27 * w]) {
    for (const s of [-1, 1]) {
      body.box([x + s * 1.2 * cw, yp, zf + zc / 2], [cw, ch, zc], copper);
      body.box([x + s * 1.2 * cw, yj, zf + zc / 2], [cw, ch, zc], copper);
    }
    const pivot: Vec3 = [x, yp, zf + 0.7 * zc];
    body.orientedBox(add(pivot, dir, L / 2), [[1, 0, 0], dir, nrm], [0.7 * cw, L / 2, 0.15 * zc], copper);
    body.box([x, y0 + 0.12 * h, zf + zc / 2], [2.6 * cw, 0.05 * h, zc], brass);
    rod(body, [x, y0 + 0.12 * h - 0.025 * h, zf + zc / 2], [x, y0 + 0.01 * h, zf + zc / 2], Math.min(0.008, 0.6 * cw), black);
  }
  const bar = add([0, yp, zf + 0.7 * zc], dir, 0.8 * L);
  body.orientedBox(bar, [[1, 0, 0], dir, nrm], [0.33 * w, 0.03 * h, 0.4 * zc], black);
  const hr = Math.min(0.015, 0.04 * w, 0.08 * d);
  const grip = add(bar, nrm, 0.4 * zc + hr);
  const gl = Math.max(0, Math.min(0.12, 0.25 * h, (0.45 * d - grip[2] - hr) / Math.max(dir[2], 0.1)));
  if (gl > 0.004) body.tube(grip, add(grip, dir, gl), hr, 8, black);
  const ys = y0 + 0.9 * h;
  body.face([0, ys, zf + skin], [0.16 * w, 0.06 * h, 0], 2, 1, hazard);
  stroke(body, [0.01 * w, ys + 0.02 * h], [-0.01 * w, ys], Math.min(0.004, 0.01 * w), zf + 2 * skin, black);
  stroke(body, [0.01 * w, ys], [-0.01 * w, ys - 0.02 * h], Math.min(0.004, 0.01 * w), zf + 2 * skin, black);
};

/** Relay rack: open frame, four rows of plug-in relays with a light each (one red), label strips, cable bundles. */
const relayRack: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const p = Math.min(0.04, 0.07 * w, 0.08 * d);
  body.box([0, y0 + 0.03 * h, 0], [w, 0.06 * h, d], darkSteel);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.box([sx * (w / 2 - p / 2), (y0 + 0.06 * h + h / 2) / 2, sz * (d / 2 - p / 2)], [p, h / 2 - y0 - 0.06 * h, p], c.base);
  body.box([0, h / 2 - 0.02 * h, 0], [w - 2 * p, 0.04 * h, d], c.base);
  const zr = -0.1 * d;
  const rw = (w - 2 * p) / 5;
  const rows = [0.25, 0.45, 0.65, 0.85];
  rows.forEach((fy, row) => {
    const y = y0 + fy * h;
    body.box([0, y - 0.06 * h, zr], [w - 2 * p, 0.02 * h, 0.1 * d], c.dark);
    body.face([0, y - 0.085 * h, zr + 0.05 * d + skin], [w - 2 * p - 0.02 * w, 0.02 * h, 0], 2, 1, white);
    for (let k = 0; k < 5; k++) {
      const x = -w / 2 + p + (k + 0.5) * rw;
      body.box([x, y, zr + 0.12 * d], [0.8 * rw, 0.1 * h, 0.3 * d], rgb('#b9c7cf'));
      const col = row === 1 && k === 3 ? ledRed : row === 2 && k === 1 ? ledAmber : ledGreen;
      lamp.face([x, y + 0.03 * h, zr + 0.27 * d + skin], [0.2 * rw, 0.015 * h, 0], 2, 1, col);
      body.face([x, y - 0.015 * h, zr + 0.27 * d + skin], [0.5 * rw, 0.03 * h, 0], 2, 1, ink);
    }
  });
  const br = Math.min(0.03, 0.06 * w, 0.06 * d);
  for (const s of [-1, 1]) body.prism([s * (w / 2 - p - br), 0, -0.4 * d + br], 1, y0 + 0.06 * h, h / 2 - 0.04 * h, br, 8, black);
};

/** Cam timer: drum with pins on five tracks, follower levers and microswitches above, drive motor, numbered tracks. */
const camTimer: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.03 * h, 0], [0.95 * w, 0.06 * h, 0.9 * d], darkSteel);
  const rd = Math.min(0.25 * h, 0.3 * d);
  const yc = y0 + 0.1 * h + rd;
  for (const x of [-0.42, 0.36]) body.box([x * w, (y0 + 0.06 * h + yc + 1.6 * rd) / 2, -0.05 * d], [0.04 * w, yc + 1.6 * rd - y0 - 0.06 * h, 2.4 * rd], c.base);
  body.prism([0, yc, 0], 0, -0.4 * w, 0.34 * w, rd, 12, c.light);
  const tracks = [-0.3, -0.15, 0, 0.15, 0.3];
  const pins: number[][] = [[0.35, -0.5], [-0.2], [0.6, 0, -0.6], [0.15], [-0.35, 0.45]];
  const [pw, ph, pl] = [Math.min(0.04, 0.08 * w), Math.min(0.02, 0.15 * rd), Math.min(0.05, 0.4 * rd)];
  tracks.forEach((fx, k) => {
    const x = fx * w;
    body.face([x, yc, rd * 0.999 + skin], [0.012 * w, 0.3 * rd, 0], 2, 1, c.dark);
    for (const th of pins[k]!) {
      const dir: Vec3 = [0, Math.sin(th), Math.cos(th)];
      const tan: Vec3 = [0, Math.cos(th), -Math.sin(th)];
      body.orientedBox([x + 0.03 * w, yc + dir[1] * (rd + 0.3 * ph), dir[2] * (rd + 0.3 * ph)], [[1, 0, 0], dir, tan], [pw / 2, ph / 2 + 0.2 * ph, pl / 2], alarm);
    }
    // Follower lever and microswitch.
    const ys = yc + 1.45 * rd;
    body.box([x + 0.03 * w, ys, -0.15 * d], [0.07 * w, 0.18 * rd, 0.25 * rd], black);
    rod(body, [x + 0.03 * w, ys - 0.09 * rd, -0.15 * d + 0.1 * rd], [x + 0.03 * w, yc + rd + 0.01 * h, 0.05 * rd], Math.min(0.004, 0.02 * rd), steel);
  });
  body.box([-0.03 * w, yc + 1.45 * rd, -0.15 * d - 0.15 * rd], [0.78 * w, 0.06 * rd, 0.06 * rd], c.dark);
  const rm = 0.5 * rd;
  body.prism([0, yc, -0.05 * d], 0, 0.38 * w, 0.49 * w, rm, 10, steel);
  // Track numbers on the base front.
  body.face([0, y0 + 0.03 * h, 0.45 * d + skin], [0.8 * w, 0.045 * h, 0], 2, 1, white);
  tracks.forEach((fx, k) => number(body, String(k + 1), fx * w + 0.03 * w, y0 + 0.03 * h, Math.min(0.012, 0.03 * w), 0.03 * h, 0.45 * d + 2 * skin, ink));
};

/** Step-by-step selector: back frame, semicircular contact bank in ten levels, wiper on a ratchet shaft, magnet coils, numbered card. */
const stepperSelector: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, 0, -0.42 * d], [0.85 * w, 0.95 * h, 0.08 * d], c.dark);
  const zs = -0.1 * d;
  const rb = Math.min(0.38 * w, 0.42 * d + zs + 0.5 * d - 0.04 * d, 0.5 * d - 0.04 * d + zs);
  const [yb0, yb1] = [y0 + 0.12 * h, y0 + 0.5 * h];
  const n = 6;
  const thick = 0.18 * rb;
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + (k + 0.5) * Math.PI / n;
    const u: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    const v: Vec3 = [Math.cos(a), 0, -Math.sin(a)];
    const half = (rb - thick / 2) * Math.tan(Math.PI / (2 * n));
    const cen: Vec3 = [u[0] * (rb - thick / 2), (yb0 + yb1) / 2, zs + u[2] * (rb - thick / 2)];
    body.orientedBox(cen, [u, [0, 1, 0], v], [thick / 2, (yb1 - yb0) / 2, 1.02 * half], brass);
    const o = add(cen, u, thick / 2 + skin);
    for (let l = 1; l < 10; l++) {
      const y = yb0 + l * (yb1 - yb0) / 10;
      const p = (s: number, t: number): Vec3 => [o[0] + v[0] * s * 0.95 * half, y + t, o[2] + v[2] * s * 0.95 * half];
      body.quad(p(-1, -0.004 * h), p(1, -0.004 * h), p(1, 0.004 * h), p(-1, 0.004 * h), ink, u);
    }
  }
  const sr = Math.min(0.012, 0.04 * w);
  body.prism([0, 0, zs], 1, y0 + 0.05 * h, y0 + 0.85 * h, sr, 8, chrome);
  for (let k = 0; k < 4; k++) body.prism([0, 0, zs], 1, y0 + (0.58 + 0.035 * k) * h, y0 + (0.6 + 0.035 * k) * h, 2.2 * sr, 8, steel);
  const yw = y0 + 0.36 * h;
  rod(body, [0, yw, zs], [0.2 * rb, yw, zs + 0.85 * rb], Math.min(0.006, 0.5 * sr), copper);
  body.box([0, y0 + 0.05 * h, -0.2 * d], [0.3 * w, 0.04 * h, 0.4 * d], c.dark);
  // Vertical and rotary magnets.
  const cr = Math.min(0.05, 0.1 * w, 0.1 * d);
  for (const x of [-0.18, 0.18]) {
    body.prism([x * w, y0 + 0.75 * h, 0], 2, -0.38 * d, -0.38 * d + 0.25 * d, cr, 10, copper);
    body.disc([x * w, y0 + 0.75 * h, -0.13 * d + skin], 2, 0.5 * cr, 8, black, 1);
  }
  body.box([0, y0 + 0.75 * h, -0.08 * d], [0.5 * w, 0.03 * h, 0.04 * d], steel);
  body.prism([0, 0, -0.3 * d], 1, y0, y0 + 0.12 * h, Math.min(0.03, 0.06 * w, 0.15 * d), 8, black);
  // Numbered card on the frame top.
  const yc = y0 + 0.92 * h;
  body.face([0, yc, -0.38 * d + skin], [0.3 * w, 0.06 * h, 0], 2, 1, white);
  number(body, '37', 0, yc, Math.min(0.02, 0.05 * w), 0.04 * h, -0.38 * d + 2 * skin, ink);
};

/** Wall-mounted mechanical counter: case with five number wheels (04718), reset knob, drive shaft on the left. */
const mechanicalCounter: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const zb = -d / 2;
  body.box([0, 0, zb + 0.06 * d], [w, 0.9 * h, 0.12 * d], c.dark);
  const cd = 0.7 * d;
  body.box([0.05 * w, 0, zb + 0.12 * d + cd / 2], [0.8 * w, 0.7 * h, cd], c.base);
  const zf = zb + 0.12 * d + cd;
  body.face([0.02 * w, 0.05 * h, zf + skin], [0.6 * w, 0.32 * h, 0], 2, 1, black);
  const cell = 0.1 * w;
  [...'04718'].forEach((ch, k) => {
    const x = 0.02 * w + (k - 2) * 0.115 * w;
    body.face([x, 0.05 * h, zf + 2 * skin], [cell, 0.26 * h, 0], 2, 1, white);
    digit(body, ch, x, 0.05 * h, 0.5 * cell, 0.18 * h, Math.min(0.003, 0.08 * cell), zf + 3 * skin, ink);
  });
  const kr = Math.min(0.015, 0.06 * w, 0.1 * h);
  body.prism([0.36 * w, -0.2 * h, 0], 2, zf, Math.min(zf + 0.2 * d, d / 2), kr, 8, alarm);
  textLines(body, -0.1 * w, -0.24 * h, zf + skin, 0.3 * w, 0.08 * h, 2, pale);
  body.prism([0, 0.05 * h, zb + 0.5 * d], 0, -0.5 * w, -0.35 * w, Math.min(0.008, 0.06 * h), 6, chrome);
};

/** Roller limit switch on a base plate, its lever pressed by a trip dog on a slide rail, cable to the floor. */
const limitSwitch: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.02 * h, 0], [0.95 * w, 0.04 * h, 0.9 * d], darkSteel);
  const [sx, sy] = [-0.2 * w, y0 + 0.45 * h];
  body.box([sx, sy, -0.1 * d], [0.35 * w, 0.5 * h, 0.4 * d], c.base);
  body.box([sx, y0 + 0.13 * h, -0.1 * d], [0.45 * w, 0.06 * h, 0.5 * d], c.dark);
  const hr = Math.min(0.04, 0.12 * w, 0.12 * h);
  const yh = sy + 0.25 * h + 0.6 * hr;
  body.prism([sx, yh - 0.6 * hr, 0], 2, -0.25 * d, 0.12 * d, hr, 10, c.dark);
  const arm0: Vec3 = [sx, yh - 0.6 * hr, 0.12 * d];
  const arm1: Vec3 = [0.18 * w, y0 + 0.34 * h, 0.12 * d];
  rod(body, arm0, arm1, Math.min(0.008, 0.03 * w), steel);
  const rr = Math.min(0.03, 0.1 * w, 0.08 * h);
  body.prism([arm1[0], arm1[1], 0], 2, 0.06 * d, 0.18 * d, rr, 10, black);
  // Slide rail and trip dog.
  body.box([0.1 * w, y0 + 0.07 * h, 0.12 * d], [0.75 * w, 0.06 * h, 0.2 * d], steel);
  const yr = y0 + 0.1 * h;
  const top = arm1[1] - rr;
  const corners: Vec3[] = [];
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? 0.42 * w : 0.02 * w;
    const y = i & 2 ? (i & 1 ? top : yr + 0.3 * (top - yr)) : yr;
    const z = i & 4 ? 0.2 * d : 0.04 * d;
    corners.push([x, y, z]);
  }
  body.hexahedron(corners, hazard);
  body.face([sx, sy + 0.05 * h, 0.1 * d + skin], [0.25 * w, 0.12 * h, 0], 2, 1, white);
  textLines(body, sx, sy + 0.05 * h, 0.1 * d + 2 * skin, 0.2 * w, 0.09 * h, 2, ink);
  const gr = Math.min(0.012, 0.05 * w, 0.1 * h);
  body.prism([sx, 0, -0.1 * d], 1, sy - 0.25 * h - 0.05 * h, sy - 0.25 * h, gr, 6, black);
  rod(body, [sx - 0.2 * w, y0 + 0.16 * h, -0.1 * d], [-0.42 * w, y0 + 0.04 * h + gr, -0.3 * d], gr, black);
  rod(body, [sx, y0 + 0.16 * h, -0.1 * d], [sx - 0.2 * w, y0 + 0.16 * h, -0.1 * d], gr, black);
};

/** Lifting electromagnet hanging from the ceiling: striped disc magnet holding a steel plate, three chains to a shackle, cable. */
const liftingMagnet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const pt = Math.min(0.02, 0.03 * h);
  body.box([0.03 * w, y0 + pt / 2, -0.02 * d], [0.94 * w, pt, 0.9 * d], rgb('#6b5a4c'));
  const R = 0.42 * Math.min(w, d);
  const yb = y0 + pt;
  const ym = yb + 0.12 * h;
  body.prism([0, 0, 0], 1, yb, ym, R, 12, c.base);
  body.prism([0, 0, 0], 1, ym, ym + 0.04 * h, 1.02 * R, 12, hazard);
  body.prism([0, 0, 0], 1, ym + 0.04 * h, ym + 0.06 * h, 0.8 * R, 12, c.dark);
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2;
    body.orientedBox([0.45 * R * Math.cos(a), ym + 0.06 * h + 0.02 * h, 0.45 * R * Math.sin(a)], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [0.35 * R, 0.02 * h, 0.04 * R], c.dark);
  }
  const yr = h / 2 - 0.22 * h;
  const lw = Math.min(0.03, 0.04 * w, 0.04 * h);
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + 2 * Math.PI * k / 3;
    const lug: Vec3 = [0.6 * R * Math.cos(a), ym + 0.06 * h + 0.03 * h, 0.6 * R * Math.sin(a)];
    body.box(lug, [0.06 * R + lw, 0.06 * h, lw], c.dark);
    chain(body, add(lug, [0, 1, 0], 0.03 * h), [0, yr - 0.02 * h, 0], 5, lw, darkSteel);
  }
  body.box([0, yr, 0], [3 * lw, 0.05 * h, 2 * lw], c.dark);
  const hr = Math.min(0.015, 0.4 * lw);
  rod(body, [0, yr + 0.025 * h, 0], [0, h / 2 - 0.03 * h, 0], hr, darkSteel);
  body.box([0, h / 2 - 0.015 * h, 0], [Math.min(0.2, 0.3 * w), 0.03 * h, Math.min(0.2, 0.3 * d)], darkSteel);
  const cr = Math.min(0.012, 0.3 * lw);
  rod(body, [0.3 * R, ym + 0.06 * h, -0.3 * R], [0.12 * w, h / 2 - 0.03 * h, -0.08 * d], cr, black);
};

/** Motor-generator set on a skid: motor, guarded coupling, generator with terminal box, control post with two meters and lights. */
const motorGeneratorSet: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.03 * h, 0], [0.98 * w, 0.06 * h, 0.9 * d], darkSteel);
  const rm = Math.min(0.28 * h, 0.32 * d);
  const yc = y0 + 0.1 * h + 1.1 * rm;
  body.prism([0, yc, 0], 0, -0.46 * w, -0.12 * w, rm, 12, steel);
  body.prism([0, yc, 0], 0, -0.49 * w, -0.46 * w, 0.85 * rm, 12, darkSteel);
  body.prism([0, yc, 0], 0, -0.12 * w, -0.03 * w, 0.4 * rm, 10, darkSteel);
  body.box([-0.075 * w, yc + 0.2 * rm, 0], [0.07 * w, 1.0 * rm, 1.0 * rm], hazard);
  body.prism([0, yc, 0], 0, -0.03 * w, 0.3 * w, 1.1 * rm, 12, c.base);
  body.prism([0, yc, 0], 0, 0.3 * w, 0.34 * w, 0.8 * rm, 12, c.dark);
  for (const [x0, x1] of [[-0.4, -0.18], [0.0, 0.27]] as const) body.box([(x0 + x1) / 2 * w, (y0 + 0.06 * h + yc) / 2, 0], [(x1 - x0) * w, yc - y0 - 0.06 * h, 1.6 * rm], c.dark);
  body.box([0.12 * w, yc + 1.1 * rm + 0.04 * h, 0], [0.12 * w, 0.1 * h, 0.8 * rm], c.dark);
  body.box([-0.3 * w, yc + rm + 0.03 * h, 0], [0.1 * w, 0.08 * h, 0.7 * rm], c.dark);
  // Control post at the right end.
  const [px0, px1] = [0.37 * w, 0.48 * w];
  const pz1 = 0.42 * d;
  body.box([(px0 + px1) / 2, (y0 + 0.06 * h + h / 2) / 2, (pz1 - 0.3 * d) / 2], [px1 - px0, h / 2 - y0 - 0.06 * h, pz1 + 0.3 * d], c.light);
  const mx = (px0 + px1) / 2;
  const mr = Math.min(0.045, 0.4 * (px1 - px0), 0.06 * h);
  for (const [k, y] of [[0, 0.82], [1, 0.62]] as const) {
    const yy = y0 + y * h;
    body.disc([mx, yy, pz1 + skin], 2, mr, 10, white, 1);
    stroke(body, [mx, yy - 0.5 * mr], [mx + 0.6 * mr * Math.cos(k ? 2.1 : 1.0), yy - 0.5 * mr + 0.6 * mr * Math.sin(k ? 2.1 : 1.0)], 0.08 * mr, pz1 + 2 * skin, alarm);
  }
  lamp.disc([mx - 0.25 * (px1 - px0), y0 + 0.45 * h, pz1 + skin], 2, Math.min(0.012, 0.15 * (px1 - px0)), 8, ledGreen, 1);
  lamp.disc([mx + 0.25 * (px1 - px0), y0 + 0.45 * h, pz1 + skin], 2, Math.min(0.012, 0.15 * (px1 - px0)), 8, ledRed, 1);
};

/** Coil winding machine: bed, headstock with a lit turn counter (250) and crank, bobbin with copper wire, tailstock, wire spool and guide. */
const coilWinder: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.04 * h, 0], [0.95 * w, 0.08 * h, 0.8 * d], c.dark);
  const yc = y0 + 0.42 * h;
  const [hx0, hx1] = [-0.42 * w, -0.2 * w];
  body.box([(hx0 + hx1) / 2, (y0 + 0.08 * h + y0 + 0.62 * h) / 2, 0], [hx1 - hx0, 0.54 * h, 0.5 * d], c.base);
  const zf = 0.25 * d;
  lamp.face([(hx0 + hx1) / 2, y0 + 0.52 * h, zf + skin], [0.8 * (hx1 - hx0), 0.1 * h, 0], 2, 1, screenBg);
  number(lamp, '250', (hx0 + hx1) / 2, y0 + 0.52 * h, 0.15 * (hx1 - hx0), 0.06 * h, zf + 2 * skin, ledAmber);
  body.face([(hx0 + hx1) / 2, y0 + 0.3 * h, zf + skin], [0.5 * (hx1 - hx0), 0.08 * h, 0], 2, 1, white);
  const kr = Math.min(0.02, 0.08 * (hx1 - hx0), 0.04 * h);
  body.prism([(hx0 + hx1) / 2, y0 + 0.18 * h, 0], 2, zf, zf + 0.03 * d, kr, 8, black);
  // Crank on the left side.
  const cr = Math.min(0.008, 0.02 * h, 0.01 * w);
  rod(body, [hx0, yc, 0], [hx0 - 0.04 * w, yc, 0], cr, chrome);
  rod(body, [hx0 - 0.04 * w, yc, 0], [hx0 - 0.04 * w, yc - 0.15 * h, 0.05 * d], cr, chrome);
  rod(body, [hx0 - 0.04 * w, yc - 0.15 * h, 0.05 * d], [hx0 - 0.06 * w, yc - 0.15 * h, 0.05 * d], 2 * cr, black);
  // Spindle, bobbin and copper winding.
  const sr = Math.min(0.012, 0.03 * h);
  body.prism([0, yc, 0], 0, hx1, 0.2 * w, sr, 8, chrome);
  const rb = Math.min(0.12 * h, 0.25 * d);
  for (const x of [-0.12, 0.08]) body.prism([0, yc, 0], 0, x * w - 0.008 * w, x * w + 0.008 * w, rb, 12, black);
  body.prism([0, yc, 0], 0, -0.112 * w, 0.072 * w, 0.75 * rb, 12, copper);
  body.box([0.25 * w, (y0 + 0.08 * h + yc + 0.05 * h) / 2, 0], [0.1 * w, yc + 0.05 * h - y0 - 0.08 * h, 0.25 * d], c.base);
  // Wire spool behind, guide arm and wire.
  const xs = 0.38 * w;
  const zs = -0.25 * d;
  body.prism([xs, 0, zs], 1, y0 + 0.08 * h, y0 + 0.2 * h, Math.min(0.012, 0.02 * w), 6, chrome);
  const spr = Math.min(0.06, 0.1 * w, 0.15 * d);
  body.prism([xs, 0, zs], 1, y0 + 0.2 * h, y0 + 0.36 * h, 0.6 * spr, 10, copper);
  for (const y of [0.2, 0.36]) body.prism([xs, 0, zs], 1, y0 + y * h - 0.01 * h, y0 + y * h + 0.005 * h, spr, 10, black);
  const gx = -0.02 * w;
  rod(body, [gx, y0 + 0.08 * h, -0.3 * d], [gx, yc + rb + 0.06 * h, -0.3 * d], cr, steel);
  rod(body, [gx, yc + rb + 0.06 * h, -0.3 * d], [gx, yc + rb + 0.06 * h, -0.1 * d], cr, steel);
  const wr = Math.min(0.002, 0.3 * cr);
  rod(body, [xs, y0 + 0.36 * h + 0.005 * h, zs], [gx, yc + rb + 0.06 * h, -0.1 * d], wr, copper);
  rod(body, [gx, yc + rb + 0.06 * h, -0.1 * d], [gx, yc + 0.75 * rb, 0], wr, copper);
};

export const decorLot21Builders = {
  'electric-motor': electricMotor, 'gear-reducer': gearReducer, 'belt-drive': beltDrive, flywheel,
  'electric-winch': electricWinch, 'chain-hoist': chainHoist, 'hydraulic-unit': hydraulicUnit, 'hydraulic-cylinder': hydraulicCylinder,
  'motorized-valve': motorizedValve, 'centrifugal-fan': centrifugalFan, 'electrical-cabinet': electricalCabinet, 'knife-switch': knifeSwitch,
  'relay-rack': relayRack, 'cam-timer': camTimer, 'stepper-selector': stepperSelector, 'mechanical-counter': mechanicalCounter,
  'limit-switch': limitSwitch, 'lifting-magnet': liftingMagnet, 'motor-generator-set': motorGeneratorSet, 'coil-winder': coilWinder,
} satisfies Partial<Record<KitAssetId, Builder>>;
