import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, copper, darkSteel, digit, fitted, hazard, rod, shades, skin, steel, stroke, white,
  type Builder,
} from './parts';

/*
 * Lot 20 of the decor kit (docs/38): roof and technical exterior. Displays, status lights, the
 * obstacle light and the sign letters are `lamp` faces. Same rules as the rest of the kit
 * (ADR 0045): front is +z, the entity box is centred on the origin, flat details sit `skin` proud
 * of their support, nothing floats. Nothing turns: anemometer cups, fans and the windsock are still.
 */

const concrete = rgb('#9a9890');
const galvanised = rgb('#a9b3b8');
const ledGreen = rgb('#38d86a');
const ledAmber = rgb('#ffb02e');
const ledRed = rgb('#ff3b30');
const screenBg = rgb('#1d2b36');
const cellBlue = rgb('#1f3554');
const cellLine = rgb('#9fb3c8');
const brick = rgb('#9c4a32');
const mortar = rgb('#c9bfae');
const clay = rgb('#b4643c');
const soot = rgb('#2a2522');
const lead = rgb('#6f7478');
const membrane = rgb('#3b3d40');
const ink = rgb('#3a3f44');
const pale = rgb('#d6dade');
const orange = rgb('#e8642a');
const pigeonGrey = rgb('#7d8590');
const pigeonDark = rgb('#4d545e');
const neckGreen = rgb('#4f7f6a');
const pink = rgb('#c9707a');

const unit = (v: Vec3): Vec3 => {
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
};
const add = (p: Vec3, v: Vec3, k = 1): Vec3 => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k];

/** Horizontal printed lines on a label facing +z. */
function textLines(m: Mesher, x: number, y: number, z: number, width: number, height: number, lines: number, color: RGB) {
  for (let k = 0; k < lines; k++) {
    const yy = y + height / 2 - (k + 0.5) * height / lines;
    m.face([x - 0.08 * width * (k % 2), yy, z], [width * (k % 2 ? 0.75 : 0.9), 0.35 * height / lines, 0], 2, 1, color);
  }
}

// ——— Masts and receivers ———

/** Lattice telecom mast on concrete pads, three sector panels, a microwave dish and a red obstacle light on top. */
const relayAntenna: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.02, 0.025 * w, 0.025 * d, 0.01 * h);
  const ph = Math.min(0.12, 0.05 * h);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.box([sx * 0.36 * w, y0 + ph / 2, sz * 0.36 * d], [0.2 * w, ph, 0.2 * d], concrete);
  const yTop = y0 + 0.72 * h;
  const corner = (t: number, sx: number, sz: number): Vec3 => {
    const k = 0.36 - 0.26 * t;
    return [sx * k * w, y0 + ph + t * (yTop - y0 - ph), sz * k * d];
  };
  const sides: [number, number, number, number][] = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(body, corner(0, sx, sz), corner(1, sx, sz), half, c.base);
  for (const t of [0.34, 0.67, 1]) for (const [ax, az, bx, bz] of sides) rod(body, corner(t, ax, az), corner(t, bx, bz), 0.8 * half, c.base);
  for (const [t0, t1] of [[0, 0.34], [0.34, 0.67]] as const) {
    for (const [k, [ax, az, bx, bz]] of sides.entries()) {
      const [p, q] = k % 2 ? [corner(t0, ax, az), corner(t1, bx, bz)] : [corner(t0, bx, bz), corner(t1, ax, az)];
      rod(body, p, q, 0.6 * half, c.base);
    }
  }
  const lh = Math.min(0.08, 0.035 * h);
  const pr = Math.min(0.03, 0.04 * w, 0.04 * d);
  body.prism([0, 0, 0], 1, yTop - 0.1 * h, h / 2 - lh, pr, 8, c.dark);
  // Sector panels on short arms: front and both sides.
  const yp = yTop + 0.12 * h;
  const [pw, pt, pl] = [Math.min(0.12, 0.08 * w), Math.min(0.05, 0.03 * d), Math.min(0.5, 0.16 * h)];
  const arm = 0.3;
  body.box([0, yp, arm * d], [pw, pl, pt], white);
  rod(body, [0, yp, 0], [0, yp, arm * d - pt / 2], 0.6 * half, c.dark);
  for (const s of [-1, 1]) {
    body.box([s * arm * w, yp, 0], [pt, pl, Math.min(0.12, 0.08 * d)], white);
    rod(body, [0, yp, 0], [s * (arm * w - pt / 2), yp, 0], 0.6 * half, c.dark);
  }
  // Microwave link dish facing front, lower down.
  const r = Math.min(0.14, 0.12 * w, 0.06 * h);
  const yd = yTop - 0.04 * h;
  body.prism([0, yd, 0], 2, pr, 0.2 * d, 0.45 * r, 10, white, r);
  body.disc([0, yd, 0.2 * d + skin], 2, 0.9 * r, 10, pale, 1);
  // Obstacle light.
  body.prism([0, 0, 0], 1, h / 2 - lh, h / 2 - 0.6 * lh, 1.3 * pr, 8, c.dark);
  lamp.prism([0, 0, 0], 1, h / 2 - 0.6 * lh, h / 2, pr, 8, ledRed);
};

/** Satellite dish on a ballasted roof frame: mast, tilted reflector, feed arm and LNB, coax down the mast. */
const satelliteDish: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const rh = Math.min(0.06, 0.06 * h);
  for (const s of [-1, 1]) body.box([s * 0.3 * w, y0 + rh / 2, 0], [Math.min(0.06, 0.08 * w), rh, 0.9 * d], galvanised);
  body.box([0, y0 + rh / 2, -0.1 * d], [0.6 * w - Math.min(0.06, 0.08 * w), rh * 0.8, Math.min(0.06, 0.08 * d)], galvanised);
  const bh = Math.min(0.1, 0.08 * h);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    body.box([sx * 0.3 * w, y0 + rh + bh / 2, sz * 0.36 * d], [0.18 * w, bh, 0.16 * d], concrete);
  }
  const e = 0.6;
  const n: Vec3 = [0, Math.sin(e), Math.cos(e)];
  const v: Vec3 = [0, Math.cos(e), -Math.sin(e)];
  const R = Math.min(0.55, 0.42 * w, 0.28 * h, 0.55 * d);
  const C: Vec3 = [0, y0 + 0.6 * h, 0];
  const back = add(C, n, -0.18 * R);
  const front = add(C, n, 0.12 * R);
  body.tube(back, front, R, 16, c.base, 0.25 * R);
  body.tube(add(back, n, -0.04 * R), back, 0.32 * R, 8, c.dark);
  const mast = Math.min(0.03, 0.03 * w, 0.03 * d);
  const mastTop = add(back, n, -0.04 * R);
  body.prism([0, 0, mastTop[2]], 1, y0 + rh * 0.8, mastTop[1], mast, 8, darkSteel);
  for (const s of [-1, 1]) rod(body, [s * 0.3 * w, y0 + rh, mastTop[2]], [0, y0 + 0.35 * h, mastTop[2]], 0.5 * mast, darkSteel);
  // Feed arm from the bottom of the rim to the LNB at the focus.
  const rim = add(C, v, -0.92 * R);
  const focus = add(C, n, 0.75 * R);
  rod(body, add(rim, n, 0.05 * R), focus, Math.min(0.012, 0.03 * R), darkSteel);
  body.orientedBox(focus, [[1, 0, 0], v, n], [0.06 * R, 0.06 * R, 0.1 * R], pale);
  // Coax cable down the mast.
  const cr = Math.min(0.006, 0.2 * mast);
  rod(body, add(focus, n, -0.1 * R), [mast + cr, mastTop[1] - 0.05 * h, mastTop[2]], cr, black);
  rod(body, [mast + cr, mastTop[1] - 0.05 * h, mastTop[2]], [mast + cr, y0 + rh + cr, mastTop[2]], cr, black);
};

/** Ballasted lightning rod: concrete block, tapered mast, copper point and early-streamer head, copper tape down to the roof. */
const lightningRod: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const bh = Math.min(0.15, 0.08 * h);
  body.frustum([0, y0 + bh / 2, 0], [0.8 * w, bh, 0.8 * d], [0.6 * w, 0.6 * d], concrete);
  const r = Math.min(0.025, 0.1 * w, 0.1 * d);
  const yTip = h / 2 - 0.12 * h;
  body.prism([0, 0, 0], 1, y0 + bh, yTip - 0.08 * h, r, 8, c.base, 0.5 * r);
  const hr = Math.min(0.05, 0.2 * w, 0.2 * d);
  body.prism([0, 0, 0], 1, yTip - 0.08 * h, yTip - 0.06 * h, 0.5 * r, 8, copper, hr);
  body.prism([0, 0, 0], 1, yTip - 0.06 * h, yTip, hr, 8, galvanised);
  body.prism([0, 0, 0], 1, yTip, h / 2, 0.4 * r, 6, copper, 0);
  // Copper tape down the mast and across the roof to the front.
  const t = Math.min(0.004, 0.2 * r);
  const tw = Math.min(0.02, 0.8 * r);
  body.box([0, (y0 + bh + yTip - 0.1 * h) / 2, r + t / 2], [tw, yTip - 0.1 * h - y0 - bh, t], copper);
  body.box([0, y0 + bh + t / 2, (r + 0.3 * d) / 2 + t], [tw, t, 0.3 * d - r], copper);
  const along = unit([0, -bh, 0.1 * d]);
  const out = unit([0, 0.1 * d, bh]);
  const slopeMid: Vec3 = [0, y0 + bh / 2, 0.35 * d];
  body.orientedBox(add(slopeMid, out, t / 2 + skin), [[1, 0, 0], along, out], [tw / 2, Math.hypot(bh, 0.1 * d) / 2, t / 2], copper);
  body.box([0, y0 + t / 2, 0.44 * d], [tw, t, 0.08 * d], copper);
};

/** Weather station on a tripod: mast, cup anemometer and vane on a cross arm, radiation shield, rain gauge, panel and logger display. */
const weatherStation: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const mr = Math.min(0.02, 0.04 * w, 0.04 * d);
  const half = Math.min(0.012, 0.03 * w, 0.03 * d, 0.02 * h);
  const yHub = y0 + 0.3 * h;
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + 2 * Math.PI * k / 3;
    rod(body, [0, yHub, 0], [0.42 * w * Math.cos(a), y0 + 2 * half, 0.42 * d * Math.sin(a)], half, c.dark);
  }
  const yArm = h / 2 - 0.1 * h;
  body.prism([0, 0, 0], 1, y0 + 0.2 * h, yArm + 0.03 * h, mr, 8, c.base);
  rod(body, [-0.42 * w, yArm, 0], [0.42 * w, yArm, 0], half, c.base);
  // Anemometer: post, three arms with cones.
  const xa = 0.38 * w;
  const ya = yArm + 0.05 * h;
  body.prism([xa, 0, 0], 1, yArm, ya, 0.8 * half, 6, c.dark);
  const reach = Math.min(0.1, 0.08 * w, 0.15 * d);
  const cup = Math.min(0.03, 0.3 * reach, 0.04 * h);
  for (let k = 0; k < 3; k++) {
    const a = 2 * Math.PI * k / 3;
    const end: Vec3 = [xa + reach * Math.cos(a), ya, reach * Math.sin(a)];
    rod(body, [xa, ya, 0], end, 0.4 * half, c.dark);
    const tang: Vec3 = [-Math.sin(a), 0, Math.cos(a)];
    body.tube(add(end, tang, -0.6 * cup), add(end, tang, 0.6 * cup), cup, 6, white, 0.2 * cup);
  }
  // Wind vane on the other end.
  const xv = -0.38 * w;
  body.prism([xv, 0, 0], 1, yArm, ya, 0.8 * half, 6, c.dark);
  rod(body, [xv, ya, -0.3 * d], [xv, ya, 0.3 * d], 0.5 * half, c.dark);
  body.prism([xv, ya, 0], 2, 0.3 * d - 0.05 * d, 0.3 * d, Math.min(2 * half, 0.04 * h), 6, c.dark, 0);
  body.box([xv, ya + 0.02 * h, -0.24 * d], [Math.min(0.006, 0.3 * half), 0.04 * h, 0.1 * d], white);
  // Radiation shield: stacked plates on a side bracket.
  const ys = y0 + 0.62 * h;
  const sr = Math.min(0.07, 0.14 * w, 0.14 * d);
  const zs = 0.22 * d;
  rod(body, [0, ys + 0.03 * h, 0], [0, ys + 0.03 * h, zs - sr], half, c.base);
  for (let k = 0; k < 4; k++) {
    const y = ys + k * 0.02 * h;
    body.prism([0, 0, zs], 1, y, y + 0.008 * h, sr * (1 - 0.06 * k), 8, white);
  }
  body.prism([0, 0, zs], 1, ys - 0.012 * h, ys, 0.4 * sr, 8, pale);
  // Rain gauge on the other side.
  const zr = -0.22 * d;
  rod(body, [0, ys, 0], [0, ys, zr + sr], half, c.base);
  body.prism([0, 0, zr], 1, ys - 0.06 * h, ys + 0.04 * h, sr, 8, pale);
  body.disc([0, ys + 0.04 * h + skin, zr], 1, 0.8 * sr, 8, black, 1);
  // Solar panel and logger with temperature display.
  const yl = y0 + 0.42 * h;
  const lw = Math.min(0.18, 0.28 * w);
  const lh = Math.min(0.22, 0.12 * h);
  const ld = Math.min(0.1, 0.2 * d);
  body.box([0, yl, mr + ld / 2], [lw, lh, ld], white);
  const zf = mr + ld;
  lamp.face([0, yl + 0.15 * lh, zf + skin], [0.7 * lw, 0.35 * lh, 0], 2, 1, screenBg);
  digit(lamp, '1', -0.08 * lw, yl + 0.15 * lh, 0.12 * lw, 0.24 * lh, Math.min(0.004, 0.02 * lw), zf + 2 * skin, ledGreen);
  digit(lamp, '2', 0.1 * lw, yl + 0.15 * lh, 0.12 * lw, 0.24 * lh, Math.min(0.004, 0.02 * lw), zf + 2 * skin, ledGreen);
  lamp.face([0.3 * lw, yl - 0.25 * lh, zf + skin], [0.08 * lw, 0.08 * lh, 0], 2, 1, ledGreen);
  textLines(body, -0.1 * lw, yl - 0.25 * lh, zf + skin, 0.4 * lw, 0.2 * lh, 2, ink);
  const yp = y0 + 0.55 * h;
  const pa = Math.min(0.16, 0.28 * w, 0.3 * h, 0.3 * d);
  body.orientedBox([0, yp, -mr - 0.6 * ld], [[1, 0, 0], unit([0, 0.7, 0.7]), unit([0, -0.7, 0.7])], [pa / 2, 0.4 * pa, Math.min(0.01, 0.02 * d)], cellBlue);
  rod(body, [0, yp, -mr], [0, yp, -mr - 0.5 * ld], half, c.base);
};

// ——— Energy and air ———

/** Solar panel on a ballasted A-frame: framed glass with a grid of cells, tilted to the front, junction box and cable. */
const solarPanel: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const t = Math.min(0.04, 0.05 * h, 0.05 * d);
  const front: Vec3 = [0, y0 + 0.22 * h, 0.42 * d];
  const backEdge: Vec3 = [0, h / 2 - 0.5 * t - 0.01 * h, -0.42 * d];
  const along = unit([0, backEdge[1] - front[1], backEdge[2] - front[2]]);
  const normal: Vec3 = [0, along[2], -along[1]];
  const up: Vec3 = normal[1] > 0 ? normal : [0, -normal[1], -normal[2]];
  const len = Math.hypot(backEdge[1] - front[1], backEdge[2] - front[2]);
  const mid: Vec3 = [0, (front[1] + backEdge[1]) / 2, (front[2] + backEdge[2]) / 2];
  const pw = 0.96 * w;
  body.orientedBox(mid, [[1, 0, 0], along, up], [pw / 2, len / 2, t / 2], c.base);
  const top = add(mid, up, t / 2 + skin);
  const fw = Math.min(0.03, 0.03 * w);
  const cellW = pw - 2 * fw;
  const cellL = len - 2 * fw;
  const q = (cx: number, cl: number, hw: number, hl: number, k: number, col: RGB) => {
    const o = add(top, up, k * skin);
    const p = (su: number, sv: number): Vec3 => add([cx + su * hw, o[1], o[2]], along, cl + sv * hl);
    body.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), col, up);
  };
  q(0, 0, cellW / 2, cellL / 2, 0, cellBlue);
  const lw = Math.min(0.006, 0.006 * w);
  for (let k = 1; k < 6; k++) q(-cellW / 2 + k * cellW / 6, 0, lw / 2, cellL / 2, 1, cellLine);
  for (let k = 1; k < 3; k++) q(0, -cellL / 2 + k * cellL / 3, cellW / 2, lw / 2, 2, cellLine);
  // A-frames at both ends, ballast trays under them.
  const half = Math.min(0.015, 0.02 * w, 0.02 * d);
  const bh = Math.min(0.08, 0.08 * h);
  for (const s of [-1, 1]) {
    const x = s * 0.4 * w;
    body.box([x, y0 + bh / 2, 0], [Math.min(0.2, 0.15 * w), bh, 0.92 * d], concrete);
    const under = (k: number) => add(add([x, mid[1], mid[2]], along, (k - 0.5) * len * 0.9), up, -t / 2);
    rod(body, [x, y0 + bh, 0.4 * d], under(0.04), half, c.dark);
    rod(body, [x, y0 + bh, -0.4 * d], under(0.96), half, c.dark);
    rod(body, [x, y0 + bh, 0.4 * d], [x, y0 + bh + 0.3 * (under(0.96)[1] - y0 - bh), -0.4 * d], 0.7 * half, c.dark);
  }
  // Junction box under the panel, cable to the frame.
  const jb = add(add(mid, along, 0.25 * len), up, -t / 2 - Math.min(0.02, 0.4 * t));
  body.orientedBox(jb, [[1, 0, 0], along, up], [Math.min(0.06, 0.05 * w), Math.min(0.05, 0.06 * len), Math.min(0.02, 0.4 * t)], black);
  rod(body, add(jb, up, -Math.min(0.02, 0.4 * t)), [0.38 * w, y0 + bh + half, -0.1 * d], Math.min(0.005, 0.3 * half), black);
};

/** Wall-mounted solar inverter: finned case, lit power display and LEDs, red-on-yellow DC isolator, cable glands and conduits. */
const solarInverter: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const zb = -d / 2;
  const cd = 0.7 * d;
  const yc = y0 + 0.62 * h;
  const ch = 0.7 * h;
  body.box([0, yc, zb + cd / 2], [0.86 * w, ch, cd], c.base);
  const zf = zb + cd;
  // Cooling fins on the sides.
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    body.box([s * (0.43 * w + 0.03 * w), yc - 0.3 * ch + k * 0.2 * ch, zb + cd / 2], [0.06 * w, 0.04 * ch, 0.8 * cd], c.dark);
  }
  // Display and LEDs.
  const yd = yc + 0.25 * ch;
  lamp.face([0, yd, zf + skin], [0.5 * w, 0.18 * ch, 0], 2, 1, screenBg);
  const dw = 0.08 * w;
  const line = Math.min(0.004, 0.012 * w, 0.012 * h);
  digit(lamp, '3', -0.06 * w, yd, dw, 0.11 * ch, line, zf + 2 * skin, ledGreen);
  digit(lamp, '2', 0.06 * w, yd, dw, 0.11 * ch, line, zf + 2 * skin, ledGreen);
  lamp.face([0, yd - 0.045 * ch, zf + 2 * skin], [0.015 * w, 0.015 * ch, 0], 2, 1, ledGreen);
  ([ledGreen, ledAmber, ledRed] as const).forEach((col, k) => lamp.face([(-0.12 + 0.12 * k) * w, yc + 0.06 * ch, zf + skin], [0.05 * w, 0.03 * ch, 0], 2, 1, col));
  textLines(body, 0, yc - 0.06 * ch, zf + skin, 0.5 * w, 0.08 * ch, 2, pale);
  // DC isolator.
  const yi = yc - 0.28 * ch;
  const iw = Math.min(0.1, 0.22 * w, 0.2 * h);
  body.face([0, yi, zf + skin], [iw, iw, 0], 2, 1, hazard);
  const ir = 0.32 * iw;
  const zk = Math.min(0.03, 0.12 * d);
  body.prism([0, yi, 0], 2, zf + 2 * skin - 0.01 * d, zf + zk, ir, 8, alarm);
  body.box([0, yi, zf + zk + Math.min(0.012, 0.05 * d) / 2], [0.4 * ir, 1.9 * ir, Math.min(0.012, 0.05 * d)], alarm);
  // Glands and conduits down the wall.
  const gr = Math.min(0.015, 0.04 * w);
  const yBot = yc - ch / 2;
  for (const x of [-0.25, 0, 0.25]) {
    body.prism([x * w, 0, zb + cd / 2], 1, yBot - 0.03 * h, yBot, gr, 6, black);
    if (x !== 0) body.prism([x * w, 0, zb + cd / 2], 1, y0, yBot - 0.03 * h, 0.7 * gr, 6, galvanised);
  }
};

/** Rooftop condensing unit on rails: coil grilles, two fans with guards on top, electrical box, insulated copper pipes. */
const rooftopAcUnit: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const put = fitted(size);
  for (const z of [-0.36, 0.36]) put(body, [-0.5, 0.5], [0, 0.07], [z - 0.06, z + 0.06], darkSteel);
  put(body, [-0.48, 0.48], [0.07, 0.92], [-0.42, 0.42], c.base);
  put(body, [-0.49, 0.49], [0.92, 0.96], [-0.44, 0.44], c.light);
  // Coil grille on the front and back: dark field with horizontal fins.
  for (const s of [-1, 1] as const) {
    const z = s * (0.42 * d + skin);
    body.face([-0.08 * w, y0 + 0.5 * h, z], [0.74 * w, 0.66 * h, 0], 2, s, c.dark);
    for (let k = 0; k < 8; k++) body.face([-0.08 * w, y0 + (0.2 + k * 0.085) * h, z + s * skin], [0.74 * w, 0.012 * h, 0], 2, s, c.light);
  }
  // Fans on top.
  const yt = y0 + 0.96 * h;
  const fr = Math.min(0.32, 0.2 * w, 0.38 * d);
  for (const x of [-0.23, 0.23]) {
    const cx = x * w;
    const g = Math.min(0.006, 0.02 * fr, 0.0025 * h);
    const yr = Math.min(yt + 0.02 * h, h / 2 - 3 * skin - 4 * g);
    body.prism([cx, 0, 0], 1, y0 + 0.5 * h, yr, fr, 12, c.dark);
    body.disc([cx, yr + skin, 0], 1, 0.92 * fr, 12, black, 1);
    for (let k = 0; k < 3; k++) {
      const a = k * 2 * Math.PI / 3;
      const p: Vec3 = [cx + 0.5 * fr * Math.cos(a), yr + 2 * skin, 0.5 * fr * Math.sin(a)];
      const u: Vec3 = [Math.cos(a), 0, Math.sin(a)];
      const t: Vec3 = [-Math.sin(a), 0, Math.cos(a)];
      body.quad(add(add(p, u, -0.4 * fr), t, -0.1 * fr), add(add(p, u, 0.4 * fr), t, -0.18 * fr), add(add(p, u, 0.4 * fr), t, 0.18 * fr), add(add(p, u, -0.4 * fr), t, 0.1 * fr), steel, [0, 1, 0]);
    }
    body.prism([cx, 0, 0], 1, yr, h / 2 - 4 * g, 0.15 * fr, 8, steel);
    rod(body, [cx - 0.92 * fr, h / 2 - 3 * g, 0], [cx + 0.92 * fr, h / 2 - 3 * g, 0], g, darkSteel);
    rod(body, [cx, h / 2 - g, -0.92 * fr], [cx, h / 2 - g, 0.92 * fr], g, darkSteel);
  }
  // Electrical box and label on the right end, pipes leaving the front.
  put(body, [0.32, 0.46], [0.3, 0.7], [0.42, 0.46], c.light);
  body.face([0.39 * w, y0 + 0.62 * h, 0.46 * d + skin], [0.1 * w, 0.08 * h, 0], 2, 1, hazard);
  body.face([0.39 * w, y0 + 0.45 * h, 0.46 * d + skin], [0.1 * w, 0.12 * h, 0], 2, 1, white);
  textLines(body, 0.39 * w, y0 + 0.45 * h, 0.46 * d + 2 * skin, 0.08 * w, 0.1 * h, 3, ink);
  const pr = Math.min(0.025, 0.04 * d, 0.03 * h);
  for (const [k, r] of [[0, pr], [1, 0.6 * pr]] as const) {
    const x = (0.36 + 0.06 * k) * w;
    body.prism([x, y0 + 0.22 * h, 0], 2, 0.4 * d, 0.48 * d - r, r, 6, k ? copper : black);
    body.prism([x, 0, 0.48 * d - r], 1, y0 + 0.07 * h, y0 + 0.22 * h + r, r, 6, k ? copper : black);
  }
};

/** Mushroom vent: lead flashing on the roof, pipe, mesh band and a cap held by four struts. */
const mushroomVent: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const fh = Math.min(0.06, 0.08 * h);
  body.frustum([0, y0 + fh / 2, 0], [0.8 * w, fh, 0.8 * d], [0.45 * w, 0.45 * d], lead);
  const r = 0.2 * Math.min(w, d);
  const yp = y0 + 0.6 * h;
  body.prism([0, 0, 0], 1, y0 + fh, yp, r, 12, c.base);
  body.prism([0, 0, 0], 1, yp - 0.06 * h, yp - 0.05 * h, 1.05 * r, 12, c.dark);
  const ym = yp + 0.12 * h;
  body.prism([0, 0, 0], 1, yp, ym, 0.94 * r, 12, black);
  const half = Math.min(0.008, 0.05 * r);
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2;
    const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
    rod(body, [x, yp - 0.02 * h, z], [x, ym + 0.02 * h, z], half, c.dark);
  }
  const R = 0.48 * Math.min(w, d);
  body.prism([0, 0, 0], 1, ym, ym + 0.06 * h, R, 12, c.base);
  body.prism([0, 0, 0], 1, ym + 0.06 * h, h / 2, R, 12, c.light, 0.3 * R);
};

/** Square roof light: flashing skirt, insulated upstand, opal dome in two tiers, opening actuator. */
const skylightDome: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const fh = Math.min(0.04, 0.08 * h);
  body.frustum([0, y0 + fh / 2, 0], [w, fh, d], [0.86 * w, 0.86 * d], membrane);
  const uh = 0.42 * h;
  body.box([0, y0 + fh + uh / 2, 0], [0.8 * w, uh, 0.8 * d], c.base);
  const yu = y0 + fh + uh;
  body.box([0, yu + 0.02 * h, 0], [0.84 * w, 0.04 * h, 0.84 * d], c.dark);
  const dh = h / 2 - yu - 0.04 * h;
  const opal = rgb('#dfe9ec');
  const y1 = yu + 0.04 * h + 0.55 * dh;
  body.frustum([0, (yu + 0.04 * h + y1) / 2, 0], [0.8 * w, 0.55 * dh, 0.8 * d], [0.62 * w, 0.62 * d], opal);
  body.frustum([0, (y1 + h / 2) / 2, 0], [0.62 * w, h / 2 - y1, 0.62 * d], [0.25 * w, 0.25 * d], opal);
  // Actuator on the right side.
  const ar = Math.min(0.02, 0.03 * w, 0.06 * h);
  const xa = 0.4 * w + ar;
  rod(body, [xa, y0 + fh + 0.1 * uh, 0], [xa, yu + 0.02 * h, -0.2 * d], ar, darkSteel);
  // Label on the upstand.
  body.face([0, y0 + fh + 0.55 * uh, 0.4 * d + skin], [0.3 * w, 0.3 * uh, 0], 2, 1, white);
  body.face([0, y0 + fh + 0.55 * uh, 0.4 * d + 2 * skin], [0.24 * w, 0.06 * uh, 0], 2, 1, alarm);
};

// ——— Structures and water ———

/** Water tank on a steel tower: braced legs, deck, cylindrical tank with a conical roof, ladder, level board, outlet pipe. */
const waterTower: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.03, 0.03 * w, 0.03 * d);
  const yd = y0 + 0.45 * h;
  const leg = 0.36;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rod(body, [sx * leg * w, y0 + half, sz * leg * d], [sx * leg * w, yd, sz * leg * d], half, darkSteel);
    body.box([sx * leg * w, y0 + 0.01 * h, sz * leg * d], [4 * half, 0.02 * h, 4 * half], darkSteel);
  }
  const yb = y0 + 0.22 * h;
  for (const s of [-1, 1]) {
    rod(body, [-leg * w, y0 + 0.04 * h, s * leg * d], [leg * w, yb + 0.15 * h, s * leg * d], 0.6 * half, darkSteel);
    rod(body, [s * leg * w, y0 + 0.04 * h, -leg * d], [s * leg * w, yb + 0.15 * h, leg * d], 0.6 * half, darkSteel);
  }
  body.box([0, yd + 0.015 * h, 0], [0.82 * w, 0.03 * h, 0.82 * d], c.dark);
  const r = 0.4 * Math.min(w, d);
  const yt = yd + 0.03 * h;
  const yTop = yt + 0.38 * h;
  body.prism([0, 0, 0], 1, yt, yTop, r, 12, c.base);
  for (const y of [0.33, 0.66]) body.prism([0, 0, 0], 1, yt + y * (yTop - yt) - 0.006 * h, yt + y * (yTop - yt) + 0.006 * h, 1.02 * r, 12, c.dark);
  body.prism([0, 0, 0], 1, yTop, h / 2 - 0.02 * h, 1.02 * r, 12, c.light, 0.15 * r);
  body.prism([0, 0, 0], 1, h / 2 - 0.02 * h, h / 2, 0.12 * r, 6, c.dark);
  // Ladder up the front leg plane, to the tank roof.
  const zl = leg * d + half + Math.min(0.03, 0.04 * d);
  const lx = Math.min(0.2, 0.18 * w);
  for (const s of [-1, 1]) rod(body, [s * lx, y0 + half, zl], [s * lx, yTop, zl], 0.5 * half, galvanised);
  for (let k = 1; k <= 8; k++) {
    const y = y0 + k * (yTop - y0) / 9;
    rod(body, [-lx, y, zl], [lx, y, zl], 0.4 * half, galvanised);
  }
  rod(body, [lx, yTop, zl], [lx, yTop, 0.98 * r * Math.cos(Math.asin(Math.min(1, lx / r)))], 0.4 * half, galvanised);
  // Level board on the right side of the tank: scale and float pointer.
  const xb = r + 0.006 * w;
  const lh = yTop - yt;
  body.face([xb, yt + 0.5 * lh, 0], [0, 0.85 * lh, 0.16 * r], 0, 1, white);
  for (let k = 1; k < 5; k++) body.face([xb + skin, yt + (0.075 + k * 0.17) * lh, -0.03 * r], [0, 0.01 * h, 0.1 * r], 0, 1, ink);
  body.face([xb + 2 * skin, yt + 0.6 * lh, 0.02 * r], [0, 0.025 * h, 0.12 * r], 0, 1, orange);
  // Outlet pipe down the middle.
  body.prism([0, 0, 0], 1, y0, yd, Math.min(0.05, 0.08 * r), 8, galvanised);
};

/** Step-over walkway: grated steps up and down, platform over two pipes, handrails both sides. */
const roofWalkway: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const yp = y0 + 0.42 * h;
  const pt = Math.min(0.04, 0.04 * h);
  const xp = 0.18 * w;
  const sd = 0.8 * d;
  body.box([0, yp - pt / 2, 0], [2 * xp, pt, sd], c.base);
  const steps = 3;
  for (const s of [-1, 1]) {
    for (let k = 0; k < steps; k++) {
      const y = y0 + (k + 1) * (yp - y0) / (steps + 1);
      const x = s * (0.45 - k * (0.27 / steps)) * w;
      body.box([x, y - pt / 2, 0], [0.09 * w, pt, sd], c.base);
    }
    // Stringers on both sides of the stairs.
    for (const sz of [-1, 1]) {
      const z = sz * (sd / 2 + Math.min(0.02, 0.03 * d));
      const sh = Math.min(0.02, 0.025 * d, 0.02 * h, 0.02 * w);
      rod(body, [s * (0.5 * w - 1.5 * sh), y0 + 1.5 * sh, z], [s * xp, yp - pt / 2, z], sh, c.dark);
    }
  }
  // Legs under the platform.
  const half = Math.min(0.025, 0.03 * d, 0.02 * w);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rod(body, [sx * (xp - half), y0, sz * (sd / 2 - half)], [sx * (xp - half), yp - pt, sz * (sd / 2 - half)], half, c.dark);
  }
  // Pipes underneath, running along z.
  const pr = Math.min(0.08, 0.12 * (yp - pt - y0), 0.05 * w);
  for (const x of [-0.06, 0.06]) {
    body.prism([x * w, y0 + pr + 0.01 * h, 0], 2, -d / 2, d / 2, pr, 8, x < 0 ? galvanised : rgb('#5d7f98'));
  }
  // Handrails both sides: posts and sloped rails.
  const rh = 0.5 * h;
  const rz = 0.48 * d;
  const rr = Math.min(0.015, 0.02 * d, 0.012 * h, 0.03 * w);
  const posts: Vec3[] = [];
  for (const x of [-0.44, -xp / w, xp / w, 0.44]) {
    const xx = x * w;
    const yFoot = Math.abs(x) > 0.3 ? y0 + (yp - y0) / (steps + 1) - pt : yp - pt;
    posts.push([xx, yFoot, 0]);
  }
  for (const sz of [-1, 1]) {
    const tops: Vec3[] = [];
    for (const p of posts) {
      const yTopRail = Math.min(p[1] + pt + rh, h / 2 - rr);
      rod(body, [p[0], p[1], sz * rz], [p[0], yTopRail, sz * rz], rr, hazard);
      tops.push([p[0], yTopRail, sz * rz]);
    }
    for (let k = 0; k < tops.length - 1; k++) rod(body, tops[k]!, tops[k + 1]!, rr, hazard);
  }
};

/** Brick chimney stack: lead flashing, brick courses with mortar joints, concrete capping and two clay pots. */
const brickChimney: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const fh = Math.min(0.06, 0.06 * h);
  body.frustum([0, y0 + fh / 2, 0], [0.96 * w, fh, 0.96 * d], [0.8 * w, 0.8 * d], lead);
  const yc = y0 + 0.72 * h;
  const [sw, sdp] = [0.78 * w, 0.78 * d];
  body.box([0, (y0 + fh / 2 + yc) / 2, 0], [sw, yc - y0 - fh / 2, sdp], brick);
  // Mortar beds on the four faces, head joints staggered on the front and the right.
  const courses = 9;
  const lw = Math.min(0.008, 0.008 * h);
  for (let k = 1; k <= courses; k++) {
    const y = y0 + fh + k * (yc - y0 - fh) / (courses + 1);
    for (const s of [-1, 1] as const) {
      body.face([0, y, s * (sdp / 2 + skin)], [sw, lw, 0], 2, s, mortar);
      body.face([s * (sw / 2 + skin), y, 0], [0, lw, sdp], 0, s, mortar);
    }
    const yy = y + 0.5 * (yc - y0 - fh) / (courses + 1);
    if (k < courses) {
      for (const x of k % 2 ? [-0.25, 0.25] : [0]) body.face([x * sw, yy, sdp / 2 + 2 * skin], [lw, (yc - y0 - fh) / (courses + 1) - lw, 0], 2, 1, mortar);
      for (const z of k % 2 ? [0] : [-0.25, 0.25]) body.face([sw / 2 + 2 * skin, yy, z * sdp], [0, (yc - y0 - fh) / (courses + 1) - lw, lw], 0, 1, mortar);
    }
  }
  const ch = Math.min(0.06, 0.05 * h);
  body.box([0, yc + ch / 2, 0], [0.94 * w, ch, 0.94 * d], concrete);
  const pr = Math.min(0.1, 0.16 * Math.min(w, d));
  for (const x of [-0.2, 0.2]) {
    body.prism([x * w, 0, 0], 1, yc + ch, h / 2 - skin, pr, 8, clay, 0.8 * pr);
    body.disc([x * w, h / 2, 0], 1, 0.6 * pr, 8, soot, 1);
  }
};

/** Smoke vent: upstand with a lid hinged at the back and held open by two gas struts, warning band on the front. */
const smokeVent: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const fh = Math.min(0.04, 0.06 * h);
  body.frustum([0, y0 + fh / 2, 0], [w, fh, d], [0.86 * w, 0.86 * d], membrane);
  const yu = y0 + 0.4 * h;
  const [uw, ud] = [0.8 * w, 0.8 * d];
  const wt = Math.min(0.06, 0.08 * Math.min(w, d));
  for (const s of [-1, 1]) {
    body.box([0, (y0 + fh + yu) / 2, s * (ud / 2 - wt / 2)], [uw, yu - y0 - fh, wt], c.base);
    body.box([s * (uw / 2 - wt / 2), (y0 + fh + yu) / 2, 0], [wt, yu - y0 - fh, ud - 2 * wt], c.base);
  }
  body.face([0, yu - 0.1 * h, 0], [uw - 2 * wt, 0, ud - 2 * wt], 1, 1, black);
  body.face([0, y0 + fh + 0.5 * (yu - y0 - fh), ud / 2 + skin], [uw, 0.18 * (yu - y0), 0], 2, 1, alarm);
  body.face([0, y0 + fh + 0.5 * (yu - y0 - fh), ud / 2 + 2 * skin], [0.5 * uw, 0.05 * (yu - y0), 0], 2, 1, white);
  // Lid hinged on the back edge.
  const t = Math.min(0.05, 0.06 * h, 0.06 * d);
  const L = 0.84 * d;
  const hinge: Vec3 = [0, yu, -0.4 * d];
  const a = Math.asin(Math.min(0.85, (h / 2 - yu - t) / L));
  const along: Vec3 = [0, Math.sin(a), Math.cos(a)];
  const up: Vec3 = [0, Math.cos(a), -Math.sin(a)];
  const centre = add(add(hinge, along, L / 2), up, t / 2);
  body.orientedBox(centre, [[1, 0, 0], along, up], [0.43 * w, L / 2, t / 2], c.light);
  const rib = add(add(hinge, along, L / 2), up, -skin);
  body.quad(add(add(rib, [1, 0, 0], -0.35 * w), along, -0.4 * L), add(add(rib, [1, 0, 0], 0.35 * w), along, -0.4 * L),
    add(add(rib, [1, 0, 0], 0.35 * w), along, 0.4 * L), add(add(rib, [1, 0, 0], -0.35 * w), along, 0.4 * L), c.dark, [-up[0], -up[1], -up[2]]);
  body.box([0, yu, -0.4 * d], [0.76 * w, Math.min(0.03, 0.05 * h), Math.min(0.03, 0.05 * d)], darkSteel);
  const sr = Math.min(0.012, 0.02 * w);
  for (const s of [-1, 1]) {
    const x = s * (uw / 2 - wt - sr);
    const lidPoint = add(hinge, along, 0.55 * L);
    rod(body, [x, yu - 0.05 * h, 0.2 * d], [x, lidPoint[1], lidPoint[2]], sr, black);
  }
};

/** Roof lifeline: three anchor posts on base plates, steel cable, yellow shock absorber, sliding shuttle with an orange lanyard. */
const lifeline: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const bt = Math.min(0.02, 0.04 * h);
  const pr = Math.min(0.03, 0.12 * d, 0.02 * w, 0.08 * h);
  const yc = y0 + 0.8 * h;
  const xs = [-0.46, 0, 0.46];
  for (const x of xs) {
    body.box([x * w, y0 + bt / 2, 0], [Math.min(0.2, 0.08 * w), bt, 0.8 * d], darkSteel);
    body.prism([x * w, 0, 0], 1, y0 + bt, yc + pr, pr, 8, c.base);
    body.box([x * w, yc + pr, 0], [2.6 * pr, 1.2 * pr, 1.4 * pr], c.dark);
  }
  const cr = Math.min(0.005, 0.2 * pr);
  const yCable = yc + pr;
  const absorberEnd = -0.46 * w + Math.min(0.3, 0.14 * w);
  body.prism([0, yCable, 0], 0, -0.46 * w + 1.3 * pr, absorberEnd, 1.6 * cr + 0.6 * pr, 8, hazard);
  body.prism([0, yCable, 0], 0, absorberEnd, 0.46 * w - 1.3 * pr, cr, 6, galvanised);
  // Shuttle and lanyard.
  const xs2 = 0.22 * w;
  body.box([xs2, yCable, 0], [Math.min(0.06, 0.04 * w), 2.4 * pr, 1.4 * pr], c.dark);
  rod(body, [xs2, yCable - 1.2 * pr, 0], [xs2 + 0.05 * w, y0 + 0.2 * h, 0.3 * d], Math.min(0.01, 0.3 * pr), orange);
  rod(body, [xs2 + 0.05 * w, y0 + 0.2 * h, 0.3 * d], [xs2 + 0.12 * w, y0 + bt + Math.min(0.01, 0.3 * pr), 0.3 * d], Math.min(0.01, 0.3 * pr), orange);
  // Anchor sign on the middle post.
  body.face([0, y0 + 0.5 * h, pr + skin], [Math.min(0.1, 0.05 * w), 0.25 * h, 0], 2, 1, hazard);
  body.face([0, y0 + 0.5 * h, pr + 2 * skin], [Math.min(0.06, 0.03 * w), 0.06 * h, 0], 2, 1, black);
};

/** Packaged cooling tower: louvred air inlets, panelled casing, access door, fan stack with guard, water pipes. */
const coolingTower: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const put = fitted(size);
  const xe = Math.min(0.46 * w, w / 2 - 3 * skin);
  const ze = Math.min(0.46 * d, d / 2 - 3 * skin);
  put(body, [-0.48, 0.48], [0, 0.1], [-0.48, 0.48], c.dark);
  body.box([0, y0 + 0.44 * h, 0], [2 * xe, 0.68 * h, 2 * ze], c.base);
  // Louvres on all four sides of the lower part.
  for (let k = 0; k < 6; k++) {
    const y = y0 + (0.14 + k * 0.045) * h;
    for (const s of [-1, 1] as const) {
      body.face([0, y, s * (ze + skin)], [0.86 * w, 0.02 * h, 0], 2, s, c.dark);
      body.face([s * (xe + skin), y, 0], [0, 0.02 * h, 0.86 * d], 0, s, c.dark);
    }
  }
  // Panel seams.
  for (const x of [-0.15, 0.15]) body.face([x * w, y0 + 0.6 * h, ze + skin], [0.008 * w, 0.32 * h, 0], 2, 1, c.dark);
  // Access door on the right side.
  body.face([xe + skin, y0 + 0.6 * h, 0.1 * d], [0, 0.28 * h, 0.3 * d], 0, 1, c.light);
  body.face([xe + 2 * skin, y0 + 0.6 * h, -0.02 * d], [0, 0.04 * h, 0.02 * d], 0, 1, black);
  // Fan stack.
  put(body, [-0.46, 0.46], [0.78, 0.82], [-0.46, 0.46], c.light);
  const r = 0.4 * Math.min(w, d);
  const ys = y0 + 0.82 * h;
  const g = Math.min(0.008, 0.02 * r, 0.004 * h);
  const yTop = h / 2 - 2 * g - skin;
  body.prism([0, 0, 0], 1, ys, yTop, r, 12, c.base, 1.05 * r);
  body.disc([0, yTop + skin, 0], 1, r, 12, black, 1);
  rod(body, [-r, yTop + skin + g, 0], [r, yTop + skin + g, 0], g, galvanised);
  rod(body, [0, yTop + skin + g, -r], [0, yTop + skin + g, r], 0.8 * g, galvanised);
  body.prism([0, 0, 0], 1, yTop - 0.02 * h, yTop + skin + g, 0.15 * r, 8, steel);
  // Pipes leaving the front.
  const pr = Math.min(0.06, 0.06 * h, 0.08 * w);
  for (const [x, col] of [[-0.25, galvanised], [0.25, rgb('#5d7f98')]] as const) {
    body.prism([x * w, y0 + 0.2 * h, 0], 2, ze, 0.5 * d, pr, 8, col);
    body.prism([x * w, y0 + 0.2 * h, 0], 2, ze - skin, ze + 0.01 * d, 1.3 * pr, 8, darkSteel);
  }
};

/** Rooftop sign: steel frame on ballast, dark board with lit letters spelling AGI-R. */
const rooftopSign: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const bh = Math.min(0.12, 0.08 * h);
  const half = Math.min(0.03, 0.04 * d, 0.02 * w);
  const yb = y0 + 0.4 * h;
  const bd = Math.min(0.1, 0.25 * d);
  for (const x of [-0.38, 0.38]) {
    body.box([x * w, y0 + bh / 2, 0], [Math.min(0.3, 0.14 * w), bh, 0.9 * d], concrete);
    rod(body, [x * w, y0 + bh, 0.1 * d], [x * w, yb, 0.1 * d], half, c.dark);
    rod(body, [x * w, y0 + bh, -0.4 * d], [x * w, yb + 0.3 * h, 0.1 * d - bd / 2], half, c.dark);
  }
  rod(body, [-0.38 * w, y0 + 0.25 * h, 0.1 * d], [0.38 * w, y0 + 0.25 * h, 0.1 * d], 0.7 * half, c.dark);
  const zb = 0.1 * d;
  body.box([0, (yb + h / 2) / 2, zb], [w, h / 2 - yb, bd], black);
  // Letters: strokes in unit cells, lit.
  const letters: [number, number, number, number][][] = [
    [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.25, 0.45, 0.75, 0.45]],
    [[0, 1, 1, 1], [0, 0, 0, 1], [0, 0, 1, 0], [1, 0, 1, 0.45], [0.5, 0.45, 1, 0.45]],
    [[0.5, 0, 0.5, 1]],
    [[0.15, 0.5, 0.85, 0.5]],
    [[0, 0, 0, 1], [0, 1, 0.9, 1], [0.9, 1, 0.9, 0.5], [0.9, 0.5, 0, 0.5], [0.4, 0.5, 1, 0]],
  ];
  const cell = Math.min(0.15 * w, 0.6 * (h / 2 - yb));
  const ch = 0.62 * (h / 2 - yb);
  const gap = (0.9 * w - letters.length * cell) / (letters.length - 1);
  const line = Math.min(0.04, 0.18 * cell, 0.15 * ch);
  const z = zb + bd / 2 + skin;
  const yc = (yb + h / 2) / 2;
  letters.forEach((strokes, k) => {
    const x0 = -0.45 * w + k * (cell + gap);
    strokes.forEach(([ax, ay, bx, by], j) => {
      stroke(lamp, [x0 + ax * cell, yc - ch / 2 + ay * ch], [x0 + bx * cell, yc - ch / 2 + by * ch], line, z + j * skin, rgb('#ff5a3c'));
    });
  });
};

/** Rain gutter and downpipe on the wall: gutter along the top, swan neck, pipe with three clips, shoe and splash block. */
const downpipe: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const zb = -d / 2;
  const gh = Math.min(0.1, 0.06 * h);
  const fb = Math.min(0.03, 0.15 * d);
  body.box([0, h / 2 - gh, zb + fb / 2], [w, 2 * gh, fb], rgb('#e8eef0'));
  const gz = zb + fb + 0.3 * d;
  body.box([0, h / 2 - gh / 2 - skin / 2, gz], [w, gh - skin, 0.58 * d], c.base);
  body.face([0, h / 2, gz], [0.98 * w, 0, 0.5 * d], 1, 1, c.dark);
  const r = Math.min(0.04, 0.16 * w, 0.14 * d, 0.02 * h);
  const zp = zb + fb + r;
  const yn = h / 2 - gh;
  const yk = yn - 0.12 * h;
  body.prism([0, 0, gz], 1, yn - 0.03 * h, yn, 1.1 * r, 8, c.base);
  body.tube([0, yn - 0.03 * h, gz], [0, yk, zp], r, 8, c.base);
  body.prism([0, 0, zp], 1, y0 + 0.12 * h, yk, r, 8, c.base);
  for (const t of [0.3, 0.55, 0.8]) {
    const y = y0 + t * h;
    body.box([0, y, zp], [2.4 * r, 0.02 * h, 2.2 * r], c.dark);
    body.box([0, y, zb + fb / 2], [0.6 * r, 0.02 * h, fb], c.dark);
  }
  body.tube([0, y0 + 0.12 * h, zp], [0, y0 + 0.04 * h + r, zp + 0.2 * d], r, 8, c.base);
  const sb = Math.min(0.05, 0.03 * h);
  body.box([0, y0 + sb / 2, 0.2 * d], [0.8 * w, sb, 0.55 * d], concrete);
};

/** Pigeons on the roof: two standing, one hunched down, and droppings. */
const pigeons: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const s = Math.min(1, w / 0.9, h / 0.3, d / 0.5, Math.min(w, d) / 0.4);
  const L = 0.26 * s;
  const r = 0.62 * L;
  const bird = (fx: number, fz: number, yaw: number, low: boolean) => {
    const cx = fx * (w / 2 - r);
    const cz = fz * (d / 2 - r);
    const f: Vec3 = [Math.cos(yaw), 0, Math.sin(yaw)];
    const side: Vec3 = [-Math.sin(yaw), 0, Math.cos(yaw)];
    const lift = low ? -0.15 : 0;
    const at = (x: number, y: number, z = 0): Vec3 => [cx + (f[0] * x + side[0] * z) * L, y0 + (y + lift) * L, cz + (f[2] * x + side[2] * z) * L];
    if (!low) for (const z of [-0.05, 0.05]) rod(body, at(0, 0.2, z), at(0.02, 0.012, z), 0.012 * L, pink);
    body.sphere(at(0.08, 0.33), 0.16 * L, 6, 4, () => pigeonGrey);
    body.tube(at(0.08, 0.35), at(-0.4, 0.4), 0.15 * L, 6, pigeonGrey, 0.05 * L);
    for (const z of [-1, 1]) body.orientedBox(at(-0.14, 0.41, z * 0.12), [f, [0, 1, 0], side], [0.2 * L, 0.05 * L, 0.025 * L], pigeonDark);
    body.orientedBox(at(-0.48, 0.39), [f, [0, 1, 0], side], [0.1 * L, 0.015 * L, 0.06 * L], pigeonDark);
    const head = at(0.24, low ? 0.56 : 0.64);
    body.tube(at(0.12, 0.42), head, 0.08 * L, 6, neckGreen, 0.06 * L);
    body.sphere(head, 0.08 * L, 6, 3, () => pigeonGrey);
    body.tube(add(head, f, 0.06 * L), add(head, f, 0.13 * L), 0.02 * L, 4, rgb('#3a3a3a'), 0);
  };
  bird(-0.7, -0.3, 0.3, false);
  bird(0.6, -0.4, 2.6, false);
  bird(0.05, 0.7, -1.2, true);
  for (const [x, z] of [[-0.2, 0.3], [0.3, 0.1], [0.6, 0.6]] as const) body.disc([x * (w / 2 - r), y0 + skin, z * (d / 2 - r)], 1, 0.05 * L, 6, white, 1);
};

/** Outdoor equipment cabinet: plinth, two doors with handles and louvres, rain hood, status LEDs, ID plate, conduit. */
const outdoorCabinet: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const put = fitted(size);
  put(body, [-0.46, 0.46], [0, 0.08], [-0.44, 0.38], concrete);
  put(body, [-0.45, 0.45], [0.08, 0.93], [-0.42, 0.36], c.base);
  body.frustum([0, h / 2 - 0.035 * h, -0.02 * d], [0.96 * w, 0.07 * h, 0.9 * d], [0.86 * w, 0.8 * d], c.light);
  const zf = 0.36 * d;
  for (const s of [-1, 1]) {
    const x = s * 0.225 * w;
    body.face([x, y0 + 0.5 * h, zf + skin], [0.42 * w, 0.8 * h, 0], 2, 1, c.light);
    for (let k = 0; k < 4; k++) body.face([x, y0 + (0.18 + k * 0.03) * h, zf + 2 * skin], [0.3 * w, 0.012 * h, 0], 2, 1, c.dark);
    for (let k = 0; k < 4; k++) body.face([x, y0 + (0.74 + k * 0.03) * h, zf + 2 * skin], [0.3 * w, 0.012 * h, 0], 2, 1, c.dark);
    const hz = Math.min(0.03, 0.06 * d);
    body.box([s * 0.04 * w, y0 + 0.5 * h, zf + hz / 2], [Math.min(0.03, 0.04 * w), 0.1 * h, hz], black);
  }
  // ID plate with its number, lightning sign, LEDs.
  body.face([-0.225 * w, y0 + 0.6 * h, zf + 2 * skin], [0.2 * w, 0.06 * h, 0], 2, 1, white);
  digit(body, '1', -0.25 * w, y0 + 0.6 * h, 0.03 * w, 0.04 * h, Math.min(0.004, 0.006 * w, 0.004 * h), zf + 3 * skin, ink);
  digit(body, '2', -0.2 * w, y0 + 0.6 * h, 0.03 * w, 0.04 * h, Math.min(0.004, 0.006 * w, 0.004 * h), zf + 3 * skin, ink);
  body.face([0.225 * w, y0 + 0.6 * h, zf + 2 * skin], [0.12 * w, 0.08 * h, 0], 2, 1, hazard);
  stroke(body, [0.235 * w, y0 + 0.63 * h], [0.215 * w, y0 + 0.6 * h], Math.min(0.006, 0.01 * w), zf + 3 * skin, black);
  stroke(body, [0.235 * w, y0 + 0.6 * h], [0.215 * w, y0 + 0.57 * h], Math.min(0.006, 0.01 * w), zf + 3 * skin, black);
  for (const [k, col] of [[0, ledGreen], [1, ledAmber], [2, ledRed]] as const) {
    lamp.face([(-0.06 + 0.06 * k) * w, y0 + 0.86 * h, zf + 3 * skin], [0.03 * w, 0.02 * h, 0], 2, 1, col);
  }
  // Conduit into the plinth.
  const cr = Math.min(0.03, 0.05 * w, 0.05 * d);
  body.prism([0.3 * w, 0, -0.44 * d + cr], 1, y0 + 0.01 * h, y0 + 0.12 * h, cr, 6, galvanised);
};

/** Windsock: mast on a base plate, swivel arm and a striped orange-white sock drooping slightly downwind (+x). */
const windsock: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const bt = Math.min(0.02, 0.02 * h);
  const xm = -0.42 * w;
  body.box([xm, y0 + bt / 2, 0], [0.14 * w, bt, Math.min(0.9 * d, 0.3)], darkSteel);
  const mr = Math.min(0.03, 0.04 * w, 0.1 * d);
  const R = Math.min(0.15, 0.08 * h, 0.4 * d, 0.1 * w);
  const yTop = h / 2 - 0.02 * h - R;
  body.prism([xm, 0, 0], 1, y0 + bt, yTop + 0.02 * h, mr, 8, c.base, 0.7 * mr);
  body.prism([xm, 0, 0], 1, yTop - 0.02 * h, yTop + 0.01 * h, 1.4 * mr, 8, darkSteel);
  const x0 = xm + 0.08 * w;
  rod(body, [xm, yTop, 0], [x0, yTop, 0], Math.min(0.01, 0.5 * mr), darkSteel);
  const segs = 5;
  const len = 0.48 * w - x0;
  for (let k = 0; k < segs; k++) {
    const a: Vec3 = [x0 + k * len / segs, yTop - 0.15 * R * k * k / segs, 0];
    const b: Vec3 = [x0 + (k + 1) * len / segs, yTop - 0.15 * R * (k + 1) * (k + 1) / segs, 0];
    const ra = R * (1 - 0.5 * k / segs);
    const rb = R * (1 - 0.5 * (k + 1) / segs);
    body.tube(a, b, ra, 8, k % 2 ? white : orange, rb);
  }
  body.tube([x0 - Math.min(0.02, 0.02 * w), yTop, 0], [x0, yTop, 0], 1.04 * R, 8, darkSteel);
};

export const decorLot20Builders = {
  'relay-antenna': relayAntenna, 'satellite-dish': satelliteDish, 'lightning-rod': lightningRod, 'weather-station': weatherStation,
  'solar-panel': solarPanel, 'solar-inverter': solarInverter, 'rooftop-ac-unit': rooftopAcUnit, 'mushroom-vent': mushroomVent,
  'skylight-dome': skylightDome, 'water-tower': waterTower, 'roof-walkway': roofWalkway, 'brick-chimney': brickChimney,
  'smoke-vent': smokeVent, lifeline, 'cooling-tower': coolingTower, 'rooftop-sign': rooftopSign, downpipe, pigeons,
  'outdoor-cabinet': outdoorCabinet, windsock,
} satisfies Partial<Record<KitAssetId, Builder>>;
