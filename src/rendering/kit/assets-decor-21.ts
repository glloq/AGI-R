import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, digit, flatQuad, hazard, rod, shades, skin, steel, stroke, white,
  type Builder,
} from './parts';

/*
 * Lot 21 of the decor kit (docs/38): electromechanics, for a closed machine room. The valve light
 * is a `lamp` face; nothing turns or travels (belt, drums, cams are still), the existing lever,
 * crank, selector and counter mechanisms stay separate assets. Same
 * rules as the rest of the kit (ADR 0045): front is +z, the entity box is centred on the origin,
 * flat details sit `skin` proud of their support, nothing floats.
 */

const ledGreen = rgb('#38d86a');
const ink = rgb('#3a3f44');
const pale = rgb('#d6dade');
const chrome = rgb('#c9d1d6');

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

/** A ring in the xy plane (handwheel) from `n` straight segments, between z0 and z1. */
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

export const decorLot21Builders = {
  'belt-drive': beltDrive, 'electric-winch': electricWinch, 'chain-hoist': chainHoist, 'motorized-valve': motorizedValve,
  'centrifugal-fan': centrifugalFan, 'cam-timer': camTimer, 'mechanical-counter': mechanicalCounter,
} satisfies Partial<Record<KitAssetId, Builder>>;
