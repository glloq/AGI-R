import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, digit, fitted, hazard, paper, rod, shades, skin, starBase, steel, stroke, white,
  type Builder,
} from './parts';

/*
 * Lot 19 of the decor kit (docs/38): control room and security post. Screens, mimic boards and
 * indicators are `lamp` faces, so they light with the entity's state; what they show (camera views,
 * plans, readings) is drawn on the same lit mesher. Same rules as the rest of the kit (ADR 0045):
 * front is +z, the entity box is centred on the origin, flat details sit `skin` proud of their
 * support, nothing floats. Windows are frames only.
 */

const screenBg = rgb('#1d2b36');
const viewSky = rgb('#5d7f98');
const viewFloor = rgb('#4b6273');
const viewWall = rgb('#30495b');
const viewGreen = rgb('#3f6b4a');
const ledGreen = rgb('#38d86a');
const ledAmber = rgb('#ffb02e');
const ledRed = rgb('#ff3b30');
const textInk = rgb('#3a3f44');
const pale = rgb('#d6dade');
const chrome = rgb('#a9b3b8');

/** ±(a..b) on one axis, for parts placed symmetrically. */
const mirrored = (s: number, a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);

/** A few printed lines on a label facing +z. */
function textLines(m: Mesher, x: number, y: number, z: number, width: number, height: number, lines: number, color: RGB) {
  for (let k = 0; k < lines; k++) {
    const yy = y + height / 2 - (k + 0.5) * height / lines;
    m.face([x - 0.08 * width * (k % 2), yy, z], [width * (k % 2 ? 0.75 : 0.9), 0.35 * height / lines, 0], 2, 1, color);
  }
}

/**
 * A camera view on a screen facing +z, all on the lit mesher: background, a scene picked by `kind`
 * (corridor, room with a crate, outdoor fence, test bars), a time strip and the camera number.
 */
function cameraView(m: Mesher, cx: number, cy: number, z: number, sw: number, sh: number, kind: number, number: string) {
  const [l, r, b, t] = [cx - sw / 2, cx + sw / 2, cy - sh / 2, cy + sh / 2];
  m.face([cx, cy, z], [sw, sh, 0], 2, 1, screenBg);
  const z1 = z + skin;
  if (kind === 0) {
    m.quad([l, b, z1], [r, b, z1], [cx + 0.15 * sw, cy, z1], [cx - 0.15 * sw, cy, z1], viewFloor, [0, 0, 1]);
    m.face([cx, cy + 0.15 * sh, z1], [0.16 * sw, 0.3 * sh, 0], 2, 1, viewWall);
  } else if (kind === 1) {
    m.face([cx, b + 0.18 * sh, z1], [sw, 0.36 * sh, 0], 2, 1, viewFloor);
    m.face([cx + 0.15 * sw, b + 0.3 * sh, z1 + skin], [0.25 * sw, 0.3 * sh, 0], 2, 1, rgb('#8a6a3c'));
  } else if (kind === 2) {
    m.face([cx, cy + 0.25 * sh, z1], [sw, 0.5 * sh, 0], 2, 1, viewSky);
    m.face([cx, b + 0.25 * sh, z1], [sw, 0.5 * sh, 0], 2, 1, viewGreen);
    for (const x of [-0.3, -0.1, 0.1, 0.3]) m.face([cx + x * sw, cy, z1 + skin], [0.02 * sw, 0.3 * sh, 0], 2, 1, rgb('#9aa7b0'));
  } else {
    const bars = [rgb('#e8eef0'), rgb('#e2d36a'), rgb('#5fc6d6'), rgb('#5fbf6a'), rgb('#c45fb8'), rgb('#c0392b')];
    bars.forEach((col, k) => m.face([l + (k + 0.5) * sw / bars.length, cy + 0.1 * sh, z1], [sw / bars.length, 0.8 * sh, 0], 2, 1, col));
  }
  m.face([l + 0.22 * sw, t - 0.07 * sh, z1 + 2 * skin], [0.34 * sw, 0.05 * sh, 0], 2, 1, white);
  digit(m, number, r - 0.08 * sw, t - 0.1 * sh, 0.06 * sw, 0.12 * sh, 0.02 * sw, z1 + 2 * skin, white);
}

/** Axes of a part turned by `a` about the vertical: right, up, front. */
function yawAxes(a: number): [Vec3, Vec3, Vec3] {
  return [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]];
}

/** A flat rectangle on a turned panel: local centre (lx, ly), half sizes, `off` in front of the panel centre `c`. */
function yawQuad(m: Mesher, c: Vec3, a: number, lx: number, ly: number, hw: number, hh: number, off: number, color: RGB) {
  const [u, , t] = yawAxes(a);
  const p = (su: number, sv: number): Vec3 => [
    c[0] + u[0] * (lx + su * hw) + t[0] * off, c[1] + ly + sv * hh, c[2] + u[2] * (lx + su * hw) + t[2] * off,
  ];
  m.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), color, t);
}

// ——— Control room ———

/** Freestanding monitor wall: feet, uprights, a black panel of nine camera screens numbered 1 to 9, status LED. */
const monitorWall: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const s of [-1, 1]) {
    put(body, mirrored(s, 0.37, 0.43), [0, 0.03], [-0.5, 0.5], c.dark);
    put(body, mirrored(s, 0.38, 0.42), [0.03, 0.2], [-0.2, 0.0], c.base);
  }
  put(body, [-0.5, 0.5], [0.2, 1], [-0.3, 0.1], black);
  const zf = 0.1 * d + skin;
  const [cw, ch] = [w / 3, 0.78 * h / 3];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const k = row * 3 + col;
    cameraView(lamp, (col - 1) * cw, y0 + (0.21 + (2.5 - row) * 0.26) * h, zf, 0.94 * cw, 0.92 * ch, [0, 1, 2, 1, 0, 3, 2, 0, 1][k]!, String(k + 1));
  }
  lamp.face([0.4 * w, y0 + 0.205 * h, zf], [0.03 * w, 0.006 * h, 0], 2, 1, ledGreen);
};

/** Supervision desk: two pedestals, modesty panel, three monitors (cameras, site plan, event log), keyboards, PTZ joystick. */
const supervisionDesk: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.6, 0.63], [-0.5, 0.5], c.light);
  for (const s of [-1, 1]) {
    put(body, mirrored(s, 0.28, 0.48), [0, 0.6], [-0.45, 0.4], c.base);
    for (const y of [0.15, 0.3, 0.45]) body.face([s * 0.38 * w, y0 + y * h, 0.4 * d + skin], [0.18 * w, 0.13 * h, 0], 2, 1, c.dark);
  }
  put(body, [-0.28, 0.28], [0.1, 0.6], [-0.45, -0.42], c.base);
  const yt = y0 + 0.63 * h;
  const mw = Math.min(0.55, 0.24 * w, 1.2 * d);
  const mh = Math.min(0.34, 0.26 * h);
  const md = Math.min(0.04, 0.06 * d);
  const sr = Math.min(0.012, 0.02 * w, 0.02 * d);
  [[-0.31, 0.35], [0, 0], [0.31, -0.35]].forEach(([x, a], i) => {
    const zc = -0.25 * d;
    const xc = x! * w;
    body.box([xc, yt + 0.005 * h, zc], [0.4 * mw, 0.01 * h, 0.15 * d], darkSteel);
    rod(body, [xc, yt + 0.01 * h, zc], [xc, yt + 0.08 * h, zc], sr, darkSteel);
    const center: Vec3 = [xc, yt + 0.08 * h + mh / 2, zc];
    body.orientedBox(center, yawAxes(a!), [mw / 2, mh / 2, md / 2], black);
    const off = md / 2 + skin;
    const [hw, hh] = [0.46 * mw, 0.42 * mh];
    yawQuad(lamp, center, a!, 0, 0, hw, hh, off, screenBg);
    if (i === 0) {
      for (const [lx, ly] of [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]] as const) {
        yawQuad(lamp, center, a!, lx * hw, ly * hh, 0.46 * hw, 0.45 * hh, off + skin, [viewFloor, viewWall, viewGreen, viewSky][(lx > 0 ? 1 : 0) + (ly > 0 ? 0 : 2)]!);
      }
    } else if (i === 1) {
      for (const [lx, ly, sx, sy] of [[-0.5, 0.4, 0.35, 0.35], [0.3, 0.4, 0.5, 0.35], [-0.3, -0.45, 0.6, 0.3], [0.55, -0.45, 0.3, 0.3]]) {
        yawQuad(lamp, center, a!, lx! * hw, ly! * hh, sx! * hw, sy! * hh, off + skin, rgb('#2d4a3a'));
      }
      yawQuad(lamp, center, a!, 0.3 * hw, 0.4 * hh, 0.06 * hw, 0.08 * hh, off + 2 * skin, ledRed);
    } else {
      for (let k = 0; k < 6; k++) yawQuad(lamp, center, a!, -0.1 * hw, (0.75 - 0.3 * k) * hh, 0.8 * hw, 0.05 * hh, off + skin, k === 1 ? ledRed : rgb('#9fb8c8'));
    }
  });
  for (const x of [-0.15, 0.15]) body.box([x * w, yt + 0.006 * h, 0.1 * d], [0.18 * w, 0.012 * h, 0.16 * d], darkSteel);
  body.box([0.3 * w, yt + 0.006 * h, 0.12 * d], [0.03 * w, 0.012 * h, 0.06 * d], darkSteel);
  const jx = -0.36 * w;
  const jz = 0.15 * d;
  body.box([jx, yt + 0.015 * h, jz], [0.08 * w, 0.03 * h, 0.15 * d], black);
  rod(body, [jx, yt + 0.03 * h, jz], [jx, yt + 0.09 * h, jz], Math.min(0.008, 0.01 * w, 0.02 * d), black);
  body.prism([jx, 0, jz], 1, yt + 0.09 * h, yt + 0.12 * h, Math.min(0.016, 0.02 * w, 0.04 * d), 6, alarm);
};

/** Mimic board: framed panel with the site plan, coloured networks, room indicators that light, a title band and a legend. */
const mimicBoard: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.49, 0.49], [0.02, 0.98], [-0.5, 0.2], c.base);
  for (const s of [-1, 1]) {
    put(body, [-0.5, 0.5], s > 0 ? [0.98, 1] : [0, 0.02], [-0.5, 0.5], darkSteel);
    put(body, mirrored(s, 0.49, 0.5), [0.02, 0.98], [-0.5, 0.5], darkSteel);
  }
  const z = 0.2 * d + skin;
  body.face([0, y0 + 0.9 * h, z], [0.94 * w, 0.1 * h, 0], 2, 1, darkSteel);
  textLines(body, -0.25 * w, y0 + 0.9 * h, z + skin, 0.4 * w, 0.06 * h, 1, pale);
  const lw = Math.min(0.012, 0.006 * w, 0.01 * h);
  const rooms: [number, number, number, number][] = [
    [-0.42, 0.55, -0.18, 0.8], [-0.15, 0.55, 0.1, 0.8], [0.13, 0.55, 0.42, 0.8], [-0.42, 0.2, -0.1, 0.45], [-0.05, 0.2, 0.18, 0.45], [0.22, 0.2, 0.42, 0.45],
  ];
  const at = (x: number, y: number): [number, number] => [x * w, y0 + y * h];
  for (const [x0, ya, x1, yb] of rooms) {
    stroke(body, at(x0, ya), at(x1, ya), lw, z, textInk);
    stroke(body, at(x0, yb), at(x1, yb), lw, z, textInk);
    stroke(body, at(x0, ya + 0.01), at(x0, yb - 0.01), lw, z, textInk);
    stroke(body, at(x1, ya + 0.01), at(x1, yb - 0.01), lw, z, textInk);
  }
  const water = rgb('#2a6fb8');
  const power = rgb('#c0392b');
  const pipe = (points: [number, number][], col: RGB, zz: number) => {
    for (let k = 0; k < points.length - 1; k++) stroke(body, at(...points[k]!), at(...points[k + 1]!), 1.6 * lw, zz, col);
  };
  pipe([[-0.46, 0.5], [0.46, 0.5]], water, z + skin);
  pipe([[-0.3, 0.5], [-0.3, 0.62]], water, z + 2 * skin);
  pipe([[0.3, 0.5], [0.3, 0.62]], water, z + 2 * skin);
  pipe([[-0.46, 0.12], [0.3, 0.12], [0.3, 0.28]], power, z + skin);
  pipe([[-0.25, 0.12], [-0.25, 0.28]], power, z + 2 * skin);
  const lr = Math.min(0.02, 0.012 * w, 0.02 * h);
  const lights: [number, number, RGB][] = [[-0.3, 0.7, ledGreen], [-0.03, 0.7, ledGreen], [0.28, 0.7, ledRed], [-0.26, 0.35, ledGreen], [0.06, 0.35, ledAmber], [0.32, 0.35, ledGreen]];
  for (const [x, y, col] of lights) lamp.disc([x * w, y0 + y * h, z + skin], 2, lr, 8, col, 1);
  body.face([0.36 * w, y0 + 0.08 * h, z], [0.18 * w, 0.1 * h, 0], 2, 1, white);
  for (const [k, col] of [ledGreen, ledAmber, ledRed].entries()) {
    lamp.face([0.29 * w, y0 + (0.11 - 0.03 * k) * h, z + 3 * skin], [0.012 * w, 0.018 * h, 0], 2, 1, col);
    body.face([0.38 * w, y0 + (0.11 - 0.03 * k) * h, z + skin], [0.1 * w, 0.008 * h, 0], 2, 1, textInk);
  }
};

/** 24-hour operator chair: five-star base, gas lift, padded seat, tall reclined back with headrest, armrests. */
const operatorChair: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const hub = starBase(body, size, darkSteel);
  const ys = y0 + 0.38 * h;
  body.prism([0, 0, 0], 1, hub, ys, Math.min(0.025, 0.05 * Math.min(w, d)), 8, chrome);
  const st = Math.min(0.08, 0.07 * h);
  body.box([0, ys + st / 2, 0.02 * d], [0.8 * w, st, 0.8 * d], c.base);
  const L = 0.5 * h;
  const bt = Math.min(0.07, 0.08 * d);
  const b = Math.atan(Math.min(0.15, 0.1 * d / L));
  const up: Vec3 = [0, Math.cos(b), -Math.sin(b)];
  const nrm: Vec3 = [0, Math.sin(b), Math.cos(b)];
  const foot: Vec3 = [0, ys + st, -0.28 * d];
  const along = (t: number): Vec3 => [0, foot[1] + up[1] * t, foot[2] + up[2] * t];
  const back = along(0.38 * L);
  body.orientedBox([0, back[1] - nrm[1] * bt / 2, back[2] - nrm[2] * bt / 2], [[1, 0, 0], up, nrm], [0.4 * w, 0.38 * L, bt / 2], c.base);
  const head = along(0.88 * L);
  body.orientedBox([0, head[1] - nrm[1] * bt / 2, head[2] - nrm[2] * bt / 2], [[1, 0, 0], up, nrm], [0.22 * w, 0.1 * L, bt / 2], c.dark);
  const half = Math.min(0.012, 0.02 * w, 0.02 * d);
  for (const s of [-1, 1]) {
    const x = s * (0.4 * w - half);
    rod(body, [x, ys + st, -0.05 * d], [x, ys + st + 0.15 * h, -0.05 * d], half, darkSteel);
    body.box([x, ys + st + 0.15 * h + half, 0], [Math.min(0.06, 0.1 * w), 2 * half, 0.4 * d], black);
  }
};

/** Points of a sloping desk panel: x across, v from its front edge (0) to its back edge (1), `off` above it. */
function slope(front: [number, number], backEdge: [number, number]) {
  const [yf, zf] = front;
  const [yb, zb] = backEdge;
  const length = Math.hypot(yb - yf, zb - zf);
  const n: Vec3 = [0, -(zb - zf) / length, (yb - yf) / length];
  const at = (x: number, v: number, off = 0): Vec3 => [x, yf + v * (yb - yf) + n[1] * off, zf + v * (zb - zf) + n[2] * off];
  const quad = (m: Mesher, x: number, v: number, hx: number, hv: number, off: number, color: RGB) =>
    m.quad(at(x - hx, v - hv, off), at(x + hx, v - hv, off), at(x + hx, v + hv, off), at(x - hx, v + hv, off), color, n);
  return { at, quad, n, length };
}

/** Control console: cabinet, sloping panel with push buttons, key switch, toggles and lit indicators, meter bridge with gauges. */
const controlConsole: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.04, 0.62], [-0.5, 0.45], c.base);
  put(body, [-0.48, 0.48], [0, 0.04], [-0.48, 0.4], black);
  const yf = y0 + 0.64 * h;
  const yb = y0 + 0.8 * h;
  const zf = 0.5 * d;
  const zb = -0.25 * d;
  const corners: Vec3[] = [];
  for (let i = 0; i < 8; i++) {
    const x = (i & 1 ? 0.5 : -0.5) * w;
    const back = !(i & 4);
    const z = back ? zb : zf;
    corners.push([x, i & 2 ? (back ? yb : yf) : y0 + 0.62 * h, z]);
  }
  body.hexahedron(corners, c.light);
  put(body, [-0.5, 0.5], [0.62, 1], [-0.5, -0.25], c.base);
  const sl = slope([yf, zf], [yb, zb]);
  sl.quad(body, 0, 0.5, 0.46 * w, 0.42, skin, rgb('#3b444b'));
  const br = Math.min(0.022, 0.03 * w, 0.06 * sl.length);
  const bh = Math.min(0.015, 0.02 * h);
  const buttons: [number, number, RGB][] = [[-0.35, 0.3, ledGreen], [-0.25, 0.3, alarm], [-0.15, 0.3, hazard], [-0.35, 0.65, rgb('#2a6fb8')], [-0.25, 0.65, white], [-0.15, 0.65, ledGreen]];
  for (const [x, v, col] of buttons) body.tube(sl.at(x * w, v, 2 * skin), sl.at(x * w, v, bh), br, 6, col);
  const er = Math.min(0.035, 0.05 * w, 0.1 * sl.length);
  body.tube(sl.at(0.35 * w, 0.45, 2 * skin), sl.at(0.35 * w, 0.45, bh), 0.7 * er, 6, hazard);
  body.tube(sl.at(0.35 * w, 0.45, bh), sl.at(0.35 * w, 0.45, 2 * bh), er, 8, alarm);
  for (const [k, x] of [0.02, 0.09, 0.16].entries()) {
    const half = Math.min(0.004, 0.006 * w);
    rod(body, sl.at(x * w, 0.35, 2 * skin), sl.at(x * w, 0.35 + (k === 1 ? -0.12 : 0.12), 1.5 * bh), half, chrome);
  }
  sl.quad(body, 0.09 * w, 0.7, 0.03 * w, 0.06, 2 * skin, chrome);
  sl.quad(body, 0.09 * w, 0.7, 0.008 * w, 0.03, 3 * skin, black);
  for (const [k, col] of [ledGreen, ledGreen, ledAmber, ledRed, ledGreen].entries()) {
    sl.quad(lamp, (-0.36 + 0.1 * k) * w, 0.12, 0.025 * w, 0.04, 2 * skin, col);
  }
  const zm = -0.25 * d + skin;
  const gr = Math.min(0.06, 0.1 * w, 0.08 * h);
  for (const [k, x] of [-0.3, 0, 0.3].entries()) {
    const yg = y0 + 0.9 * h;
    body.disc([x * w, yg, zm], 2, gr, 12, white, 1);
    const a = [2.2, 1.2, 0.5][k]!;
    stroke(body, [x * w, yg], [x * w + 0.8 * gr * Math.cos(a), yg + 0.8 * gr * Math.sin(a)], 0.08 * gr, zm + skin, alarm);
    body.face([x * w, yg - 0.75 * gr, zm + skin], [0.6 * gr, 0.12 * gr, 0], 2, 1, textInk);
  }
};

/** Radio rack: 19-inch cabinet with two transceivers showing their channel, a power supply with a meter, speaker, hanging microphone. */
const radioRack: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.02, 1], [-0.5, 0.38], c.base);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.42, 0.48), [0, 0.02], mirrored(sz, 0.38, 0.45), black);
  for (const s of [-1, 1]) put(body, mirrored(s, 0.4, 0.46), [0.04, 0.98], [0.38, 0.42], steel);
  const unit = (ya: number, yb: number, col: RGB) => put(body, [-0.4, 0.4], [ya, yb], [0.38, 0.44], col);
  const zf = 0.44 * d + skin;
  for (const [k, [ya, yb]] of ([[0.72, 0.84], [0.56, 0.68]] as const).entries()) {
    unit(ya, yb, darkSteel);
    const yc = y0 + (ya + yb) / 2 * h;
    lamp.face([-0.12 * w, yc, zf], [0.3 * w, 0.06 * h, 0], 2, 1, rgb('#3a2a0a'));
    const ch = k ? '27' : '14';
    for (const [i, v] of [...ch].entries()) digit(lamp, v, (-0.17 + 0.1 * i) * w, yc, 0.06 * w, 0.04 * h, 0.012 * w, zf + skin, ledAmber);
    for (const x of [0.15, 0.28]) body.prism([x * w, yc, 0], 2, 0.44 * d, 0.44 * d + Math.min(0.02, 0.04 * d), Math.min(0.025, 0.05 * w, 0.04 * h), 8, black);
    lamp.face([-0.34 * w, yc + 0.02 * h, zf], [0.02 * w, 0.01 * h, 0], 2, 1, k ? ledGreen : ledRed);
  }
  unit(0.36, 0.5, c.dark);
  body.disc([-0.2 * w, y0 + 0.43 * h, zf], 2, Math.min(0.05, 0.1 * w, 0.05 * h), 10, white, 1);
  stroke(body, [-0.2 * w, y0 + 0.43 * h], [-0.17 * w, y0 + 0.46 * h], Math.min(0.004, 0.006 * w), zf + skin, black);
  for (let k = 0; k < 5; k++) body.face([0.2 * w, y0 + (0.39 + 0.02 * k) * h, zf], [0.25 * w, 0.006 * h, 0], 2, 1, black);
  unit(0.2, 0.32, black);
  for (let k = 0; k < 6; k++) body.face([(-0.25 + 0.1 * k) * w, y0 + 0.26 * h, zf], [0.06 * w, 0.06 * h, 0], 2, 1, k % 2 ? darkSteel : rgb('#3b444b'));
  const half = Math.min(0.01, 0.02 * w, 0.012 * d);
  const hx = 0.35 * w;
  body.box([hx, y0 + 0.9 * h, 0.44 * d + half], [2 * half, 0.02 * h, 2 * half], steel);
  const mic: Vec3 = [hx, y0 + 0.82 * h, 0.44 * d + 2.5 * half];
  body.box(mic, [Math.min(0.05, 0.12 * w), Math.min(0.1, 0.1 * h), 3 * half], black);
  const ch = Math.min(0.004, 0.5 * half);
  rod(body, [hx, mic[1] - Math.min(0.05, 0.05 * h), mic[2]], [hx - 0.05 * w, y0 + 0.62 * h, 0.44 * d + 3 * ch], ch, black);
  rod(body, [hx - 0.05 * w, y0 + 0.62 * h, 0.44 * d + 3 * ch], [0.28 * w, y0 + 0.69 * h, 0.44 * d + 3 * ch], ch, black);
};

/** Operator headset: padded headband, two ear cups, microphone boom. */
const headset: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const cw = Math.min(0.03, 0.2 * w);
  const cr = Math.min(0.04, 0.3 * h, 0.45 * d);
  const xc = w / 2 - cw / 2;
  const yc = y0 + cr;
  for (const s of [-1, 1]) {
    body.prism([0, yc, 0], 0, s * (xc - cw / 2), s * (xc + cw / 2), cr, 8, black);
    body.prism([0, yc, 0], 0, s * (xc - cw / 2 - Math.min(0.008, 0.05 * w)), s * (xc - cw / 2), 0.8 * cr, 8, c.base);
  }
  const half = Math.min(0.008, 0.06 * w, 0.2 * d, 0.04 * h);
  const R = xc;
  const top = h / 2 - half;
  const arc: Vec3[] = [];
  for (let k = 0; k <= 6; k++) {
    const a = Math.PI * k / 6;
    arc.push([-R * Math.cos(a), yc + (top - yc) * Math.sin(a), 0]);
  }
  for (let k = 0; k < arc.length - 1; k++) rod(body, arc[k]!, arc[k + 1]!, half, darkSteel);
  body.box([0, top - 0.5 * half, 0], [0.25 * w, 2 * half, 3 * half], c.dark);
  const mh = Math.min(0.004, 0.5 * half);
  const tip: Vec3 = [-0.15 * w, y0 + 0.4 * cr, d / 2 - 2 * mh];
  rod(body, [-xc, yc - 0.3 * cr, 0.3 * d], tip, mh, darkSteel);
  body.box(tip, [Math.min(0.02, 0.1 * w), 2.5 * mh, 3 * mh], black);
};

/** Patrol log clipboard: hardboard, clip, ruled sheet with ticked rounds, pencil on a string. */
const patrolClipboard: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.92], [-0.5, -0.1], c.base);
  const z = -0.1 * d + skin;
  body.face([0, y0 + 0.44 * h, z], [0.86 * w, 0.8 * h, 0], 2, 1, paper);
  for (let k = 0; k < 9; k++) body.face([0, y0 + (0.12 + 0.07 * k) * h, z + skin], [0.8 * w, 0.004 * h, 0], 2, 1, textInk);
  for (const x of [-0.2, 0.1]) body.face([x * w, y0 + 0.43 * h, z + skin], [0.004 * w, 0.64 * h, 0], 2, 1, textInk);
  for (let k = 0; k < 6; k++) {
    const y = y0 + (0.71 - 0.07 * k) * h;
    stroke(body, [0.16 * w, y - 0.01 * h], [0.19 * w, y - 0.025 * h], 0.012 * w, z + 2 * skin, rgb('#2a6fb8'));
    stroke(body, [0.19 * w, y - 0.025 * h], [0.26 * w, y + 0.015 * h], 0.012 * w, z + 2 * skin, rgb('#2a6fb8'));
    body.face([-0.32 * w, y - 0.005 * h, z + 2 * skin], [0.2 * w, 0.008 * h, 0], 2, 1, rgb('#2a6fb8'));
  }
  put(body, [-0.22, 0.22], [0.82, 0.95], [-0.1, 0.3], chrome);
  put(body, [-0.1, 0.1], [0.95, 1], [-0.1, 0.1], chrome);
  const pr = Math.min(0.004, 0.1 * d, 0.02 * w);
  rod(body, [0.22 * w, y0 + 0.88 * h, 0.3 * d], [0.44 * w, y0 + 0.62 * h, 0.3 * d], Math.min(0.0015, 0.5 * pr), white);
  body.tube([0.44 * w, y0 + 0.62 * h, 0.3 * d], [0.44 * w, y0 + 0.3 * h, 0.3 * d], pr, 6, hazard);
};

// ——— Security post ———

/** Wall-mounted CCTV camera: wall plate, arm, housing with a sunshield, lens and a red LED that lights. */
const cctvCamera: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.3, 0.3], [0.05, 0.6], [-0.5, -0.45], c.dark);
  put(body, [-0.08, 0.08], [0.25, 0.45], [-0.45, -0.05], c.dark);
  put(body, [-0.4, 0.4], [0.4, 0.8], [-0.2, 0.42], c.base);
  put(body, [-0.46, 0.46], [0.8, 0.86], [-0.25, 0.5], c.light);
  const zf = 0.42 * d + skin;
  const lr = Math.min(0.035, 0.28 * w, 0.18 * h);
  body.disc([0, y0 + 0.6 * h, zf], 2, lr, 10, black, 1);
  body.disc([0, y0 + 0.6 * h, zf + skin], 2, 0.55 * lr, 10, rgb('#2a3a5a'), 1);
  lamp.disc([0.3 * w, y0 + 0.47 * h, zf], 2, Math.min(0.006, 0.05 * w, 0.03 * h), 6, ledRed, 1);
};

/** Ceiling dome camera: mounting base, smoked dome, LED that lights. */
const domeCamera: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0 + 0.75 * h, h / 2, 0.98 * r, 12, c.base);
  const smoke = rgb('#2b3238');
  body.prism([0, 0, 0], 1, y0 + 0.4 * h, y0 + 0.75 * h, 0.72 * r, 12, smoke, 0.85 * r);
  body.prism([0, 0, 0], 1, y0 + 0.1 * h, y0 + 0.4 * h, 0.45 * r, 12, smoke, 0.72 * r);
  body.prism([0, 0, 0], 1, y0, y0 + 0.1 * h, 0.2 * r, 12, smoke, 0.45 * r);
  lamp.box([0, y0 + 0.8 * h, 0.95 * r], [0.08 * r, 0.06 * h, 0.06 * r], ledRed);
};

/** Emergency hotline: red wall box with a handset on its hook, coiled cord, label and a red light that lights. */
const hotlinePhone: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.9], [-0.5, 0.05], c.base);
  put(body, [-0.45, 0.45], [0.05, 0.85], [0.05, 0.1], c.dark);
  const z = 0.1 * d;
  put(body, [-0.12, 0.12], [0.3, 0.72], [0.1, 0.35], black);
  put(body, [-0.18, 0.18], [0.7, 0.8], [0.1, 0.45], black);
  put(body, [-0.18, 0.18], [0.24, 0.34], [0.1, 0.45], black);
  body.face([0.28 * w, y0 + 0.75 * h, z + skin], [0.26 * w, 0.08 * h, 0], 2, 1, white);
  textLines(body, 0.28 * w, y0 + 0.75 * h, z + 2 * skin, 0.2 * w, 0.05 * h, 1, alarm);
  const half = Math.min(0.004, 0.02 * w, 0.02 * d);
  const pts: Vec3[] = [];
  for (let k = 0; k <= 6; k++) pts.push([(k % 2 ? 0.08 : -0.08) * w + 0.25 * w * k / 6, y0 + (0.24 - 0.025 * k) * h, z + 2 * half]);
  for (let k = 0; k < pts.length - 1; k++) rod(body, pts[k]!, pts[k + 1]!, half, black);
  lamp.prism([0, 0, 0], 1, y0 + 0.9 * h, h / 2, Math.min(0.04, 0.2 * w, 0.4 * d), 8, ledRed);
};

/** Fire alarm control panel: red cabinet, lit display, eight zone LEDs (zone 3 in alarm), labels, buttons and a key switch. */
const fireAlarmPanel: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.3], c.base);
  const z = 0.3 * d + skin;
  body.face([0, y0 + 0.5 * h, z], [0.9 * w, 0.9 * h, 0], 2, 1, rgb('#d9dcdf'));
  lamp.face([0, y0 + 0.82 * h, z + skin], [0.7 * w, 0.14 * h, 0], 2, 1, rgb('#6fb36a'));
  textLines(body, 0, y0 + 0.82 * h, z + 2 * skin, 0.6 * w, 0.1 * h, 2, rgb('#1f2a22'));
  for (let k = 0; k < 8; k++) {
    const y = y0 + (0.66 - 0.06 * k) * h;
    lamp.face([-0.3 * w, y, z + skin], [0.04 * w, 0.03 * h, 0], 2, 1, k === 2 ? ledRed : ledGreen);
    body.face([-0.05 * w, y, z + skin], [0.35 * w, 0.035 * h, 0], 2, 1, white);
    digit(body, String(k + 1), -0.2 * w, y, 0.025 * w, 0.025 * h, 0.006 * w, z + 2 * skin, textInk);
  }
  for (const [k, col] of [hazard, ledGreen, rgb('#2a6fb8'), alarm].entries()) {
    put(body, [0.2 + 0.06 * (k % 2), 0.25 + 0.06 * (k % 2)], [0.5 - 0.08 * Math.floor(k / 2), 0.55 - 0.08 * Math.floor(k / 2)], [0.3, 0.38], col);
  }
  body.disc([0.32 * w, y0 + 0.22 * h, z + skin], 2, Math.min(0.02, 0.06 * w, 0.04 * h), 8, chrome, 1);
  body.face([0.32 * w, y0 + 0.22 * h, z + 2 * skin], [0.008 * w, 0.03 * h, 0], 2, 1, black);
};

/** Wall sounder and strobe: red base, round sounder with grille rings, clear lens that flashes. */
const strobeSiren: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.45, 0.45], [0, 0.7], [-0.5, -0.3], c.base);
  const rr = Math.min(0.08, 0.4 * w, 0.3 * h);
  const ys = y0 + 0.4 * h;
  body.prism([0, ys, 0], 2, -0.3 * d, 0.3 * d, rr, 12, c.base, 0.9 * rr);
  for (const [k, col] of [c.dark, c.base, c.dark].entries()) body.disc([0, ys, 0.3 * d + (k + 1) * skin], 2, (0.75 - 0.2 * k) * 0.9 * rr, 12, col, 1);
  const lr = Math.min(0.04, 0.2 * w, 0.14 * h);
  lamp.prism([0, y0 + 0.84 * h, 0], 2, -0.3 * d, 0.2 * d, lr, 8, rgb('#ff6a3c'));
};

/** Tower UPS: black cabinet on feet, lit display with the output voltage and a battery gauge, buttons, vent slots. */
const upsUnit: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const s of [-1, 1]) put(body, [-0.45, 0.45], [0, 0.02], mirrored(s, 0.3, 0.45), black);
  put(body, [-0.5, 0.5], [0.02, 1], [-0.5, 0.44], c.base);
  const z = 0.44 * d + skin;
  body.face([0, y0 + 0.51 * h, z], [0.9 * w, 0.96 * h, 0], 2, 1, c.light);
  lamp.face([0, y0 + 0.82 * h, z + skin], [0.6 * w, 0.1 * h, 0], 2, 1, rgb('#14324a'));
  for (const [i, v] of [...'230'].entries()) digit(lamp, v, (-0.18 + 0.12 * i) * w, y0 + 0.83 * h, 0.08 * w, 0.06 * h, 0.015 * w, z + 2 * skin, rgb('#7fd4ff'));
  for (let k = 0; k < 4; k++) lamp.face([(0.16 + 0.025 * k) * w, y0 + 0.83 * h, z + 2 * skin], [0.016 * w, 0.05 * h, 0], 2, 1, k < 3 ? ledGreen : rgb('#25404f'));
  for (const [k, col] of [ledGreen, black, black].entries()) body.disc([(-0.2 + 0.2 * k) * w, y0 + 0.68 * h, z + skin], 2, Math.min(0.015, 0.05 * w, 0.03 * h), 8, col, 1);
  for (let k = 0; k < 10; k++) body.face([0, y0 + (0.1 + 0.04 * k) * h, z + skin], [0.6 * w, 0.012 * h, 0], 2, 1, c.dark);
  body.face([0, y0 + 0.58 * h, z + skin], [0.3 * w, 0.03 * h, 0], 2, 1, pale);
};

/** Boom barrier: housing with a lit warning light, pivot, red and white striped arm resting on a forked post. */
const boomBarrier: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, -0.4], [0, 0.03], [-0.5, 0.5], darkSteel);
  put(body, [-0.49, -0.41], [0.03, 0.82], [-0.4, 0.4], c.base);
  body.face([-0.45 * w, y0 + 0.4 * h, 0.4 * d + skin], [0.06 * w, 0.5 * h, 0], 2, 1, c.dark);
  body.face([-0.45 * w, y0 + 0.4 * h, 0.4 * d + 2 * skin], [0.008 * w, 0.03 * h, 0], 2, 1, black);
  lamp.prism([-0.45 * w, 0, 0], 1, y0 + 0.82 * h, y0 + 0.9 * h, Math.min(0.06, 0.03 * w, 0.3 * d), 8, ledAmber);
  const ya = y0 + 0.72 * h;
  const bh = Math.min(0.08, 0.08 * h, 0.4 * d);
  const bd = Math.min(0.05, 0.25 * d);
  body.prism([-0.45 * w, ya, 0], 2, 0.4 * d, 0.4 * d + Math.min(0.03, 0.08 * d), Math.min(0.06, 0.03 * w, 0.15 * h), 10, black);
  const xa = -0.41 * w;
  const xe = 0.48 * w;
  const za = 0.47 * d - bd / 2 - skin;
  body.box([(xa + xe) / 2, ya, za], [xe - xa, bh, bd], white);
  const n = 7;
  for (let k = 0; k < n; k += 2) {
    const x0 = xa + (k + 0.5) * (xe - xa) / (n + 1);
    body.box([x0 + (xe - xa) / (n + 1) / 2, ya, za], [(xe - xa) / (n + 1), bh + 2 * skin, bd + 2 * skin], alarm);
  }
  put(body, [0.42, 0.46], [0.02, 0.66], [0.25, 0.35], c.base);
  for (const z of [0.18, 0.4]) put(body, [0.41, 0.47], [0.62, 0.78], [z, z + 0.04], c.dark);
  put(body, [0.4, 0.48], [0, 0.02], [0.15, 0.45], darkSteel);
};

/** Walk-through metal detector: two side panels with LED bars that light, header with a counter display, floor mat. */
const metalDetector: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const s of [-1, 1]) {
    put(body, mirrored(s, 0.38, 0.5), [0, 0.015], [-0.5, 0.5], darkSteel);
    put(body, mirrored(s, 0.4, 0.5), [0.015, 0.9], [-0.46, 0.46], c.base);
    for (let k = 0; k < 8; k++) {
      lamp.face([s * 0.45 * w, y0 + (0.3 + 0.07 * k) * h, 0.46 * d + skin], [0.04 * w, 0.05 * h, 0], 2, 1, k < 5 ? ledGreen : k < 7 ? ledAmber : ledRed);
    }
  }
  put(body, [-0.5, 0.5], [0.9, 1], [-0.46, 0.46], c.dark);
  lamp.face([0, y0 + 0.95 * h, 0.46 * d + skin], [0.2 * w, 0.06 * h, 0], 2, 1, rgb('#3a2a0a'));
  for (const [i, v] of [...'07'].entries()) digit(lamp, v, (-0.04 + 0.08 * i) * w, y0 + 0.95 * h, 0.05 * w, 0.035 * h, Math.min(0.01 * w, 0.006 * h), 0.46 * d + 2 * skin, ledAmber);
  body.face([0, y0 + skin, 0], [0.76 * w, 0, 0.9 * d], 1, 1, black);
  body.face([0.3 * w, y0 + 0.95 * h, 0.46 * d + skin], [0.15 * w, 0.04 * h, 0], 2, 1, pale);
};

/** Baggage X-ray scanner: tunnel with lead curtains, in and out rollers, a tray with a bag, operator screen that lights, stop button. */
const xrayScanner: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.25, 0.25], [0.05, 0.85], [-0.45, 0.45], c.base);
  put(body, [-0.24, 0.24], [0, 0.05], [-0.42, 0.42], black);
  for (const s of [-1, 1]) {
    const x = s * (0.25 * w + skin);
    body.face([x, y0 + 0.5 * h, 0], [0, 0.34 * h, 0.7 * d], 0, s as 1 | -1, black);
    for (let k = 0; k < 6; k++) body.face([x + s * skin, y0 + 0.5 * h, (-0.29 + 0.116 * k) * d], [0, 0.32 * h, 0.1 * d], 0, s as 1 | -1, rgb('#3b444b'));
    put(body, mirrored(s, 0.25, 0.5), [0.3, 0.35], [-0.35, 0.35], darkSteel);
    body.face([s * 0.375 * w, y0 + 0.35 * h + skin, 0], [0.24 * w, 0, 0.66 * d], 1, 1, black);
    for (const x2 of [0.3, 0.47]) for (const z of [-0.3, 0.3]) put(body, mirrored(s, x2, x2 + 0.02), [0, 0.3], [z - 0.03, z + 0.03], darkSteel);
  }
  put(body, [-0.46, -0.3], [0.35, 0.39], [-0.25, 0.25], rgb('#8f989f'));
  put(body, [-0.43, -0.33], [0.39, 0.47], [-0.15, 0.15], rgb('#2a3a2a'));
  body.face([-0.38 * w, y0 + 0.47 * h + skin, 0], [0.04 * w, 0, 0.2 * d], 1, 1, black);
  body.face([0, y0 + 0.75 * h, 0.45 * d + skin], [0.3 * w, 0.06 * h, 0], 2, 1, hazard);
  const half = Math.min(0.02, 0.01 * w, 0.03 * d);
  const xm = 0.38 * w;
  const zm = -0.4 * d;
  rod(body, [xm, y0 + 0.35 * h, zm], [xm, y0 + 0.75 * h, zm], half, darkSteel);
  const mw = Math.min(0.45, 0.2 * w);
  const mh = Math.min(0.3, 0.2 * h);
  put(body, [0.38 - mw / w / 2, 0.38 + mw / w / 2], [0.75, 0.75 + mh / h], [-0.45, -0.38], black);
  const zs = -0.38 * d + skin;
  const ys = y0 + (0.75 * h + mh / 2);
  lamp.face([xm, ys, zs], [0.9 * mw, 0.85 * mh, 0], 2, 1, rgb('#1d3550'));
  lamp.face([xm - 0.1 * mw, ys, zs + skin], [0.5 * mw, 0.45 * mh, 0], 2, 1, ledAmber);
  lamp.face([xm - 0.05 * mw, ys + 0.05 * mh, zs + 2 * skin], [0.2 * mw, 0.15 * mh, 0], 2, 1, rgb('#3fa0ff'));
  lamp.face([xm + 0.3 * mw, ys - 0.1 * mh, zs + skin], [0.15 * mw, 0.3 * mh, 0], 2, 1, rgb('#5fbf6a'));
  body.prism([0.2 * w, y0 + 0.7 * h, 0], 2, 0.45 * d, 0.45 * d + Math.min(0.03, 0.04 * d), Math.min(0.03, 0.02 * w, 0.04 * h), 8, alarm);
  lamp.face([-0.2 * w, y0 + 0.75 * h, 0.45 * d + skin], [0.03 * w, 0.04 * h, 0], 2, 1, ledGreen);
};

/** Guard booth: plinth, low walls, corner posts, frame-only windows on three sides, door with a small window, roof with a sign, desk and screen inside. */
const guardBooth: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.47, 0.47], [0, 0.03], [-0.47, 0.47], darkSteel);
  const tx = Math.min(0.05, 0.05 * w) / w;
  const tz = Math.min(0.05, 0.05 * d) / d;
  const [xi, zi] = [0.45, 0.45];
  for (const s of [-1, 1]) {
    put(body, [-xi, xi], [0.03, 0.4], mirrored(s, zi - tz, zi), c.base);
    put(body, mirrored(s, xi - tx, xi), [0.03, 0.4], [-zi + tz, zi - tz], c.base);
  }
  put(body, [0.05, 0.4], [0.4, 0.88], [zi - tz, zi], c.base);
  body.face([0.225 * w, y0 + 0.72 * h, zi * d + skin], [0.18 * w, 0.18 * h, 0], 2, 1, black);
  body.face([0.1 * w, y0 + 0.55 * h, zi * d + skin], [0.02 * w, 0.06 * h, 0], 2, 1, chrome);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, xi - tx, xi), [0.4, 0.88], mirrored(sz, zi - tz, zi), c.dark);
  for (const y of [0.4, 0.86]) {
    for (const s of [-1, 1]) put(body, mirrored(s, xi - tx, xi), [y, y + 0.02], [-zi + tz, zi - tz], c.dark);
    put(body, [-xi + tx, xi - tx], [y, y + 0.02], [-zi, -zi + tz], c.dark);
    put(body, [-xi + tx, 0.05], [y, y + 0.02], [zi - tz, zi], c.dark);
  }
  put(body, [-0.2, -0.18], [0.42, 0.86], [zi - tz, zi], c.dark);
  for (const s of [-1, 1]) put(body, mirrored(s, xi - tx, xi), [0.42, 0.86], [-0.01, 0.01], c.dark);
  put(body, [-0.5, 0.5], [0.88, 0.94], [-0.46, 0.46], c.light);
  put(body, [-0.48, 0.48], [0.94, 0.97], [-0.44, 0.44], darkSteel);
  body.face([-0.2 * w, y0 + 0.91 * h, 0.46 * d + skin], [0.4 * w, 0.04 * h, 0], 2, 1, rgb('#2a6fb8'));
  textLines(body, -0.2 * w, y0 + 0.91 * h, 0.46 * d + 2 * skin, 0.3 * w, 0.03 * h, 1, white);
  put(body, [-0.4, 0.4], [0.03, 0.33], [-0.4, -0.2], c.light);
  put(body, [-0.25, 0.0], [0.33, 0.45], [-0.38, -0.33], black);
  body.face([-0.125 * w, y0 + 0.39 * h, -0.33 * d + skin], [0.22 * w, 0.1 * h, 0], 2, 1, rgb('#3a5a78'));
};

/** Radio charging station: base with six slots and their LEDs, three walkie-talkies standing in it, one slot empty. */
const radioCharger: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.3], [-0.5, 0.4], c.base);
  const z = 0.4 * d + skin;
  const n = 4;
  for (let k = 0; k < n; k++) {
    const x = (-0.375 + 0.25 * k) * w;
    body.face([x, y0 + 0.3 * h + skin, -0.05 * d], [0.18 * w, 0, 0.5 * d], 1, 1, black);
    lamp.face([x, y0 + 0.15 * h, z], [0.05 * w, 0.05 * h, 0], 2, 1, k === 2 ? ledRed : k === 1 ? ledAmber : ledGreen);
    if (k === 2) continue;
    const ww = 0.15 * w;
    const wd = 0.4 * d;
    const yb = y0 + 0.3 * h;
    const top = y0 + 0.8 * h;
    body.box([x, (yb + top) / 2, -0.05 * d], [ww, top - yb, wd], k === 3 ? rgb('#3f6b4a') : black);
    const zf = -0.05 * d + wd / 2 + skin;
    for (let j = 0; j < 3; j++) body.face([x, yb + (0.15 + 0.06 * j) * h, zf], [0.7 * ww, 0.012 * h, 0], 2, 1, darkSteel);
    body.face([x, yb + 0.38 * h, zf], [0.6 * ww, 0.06 * h, 0], 2, 1, rgb('#5a6a5a'));
    const ar = Math.min(0.005, 0.1 * ww, 0.05 * d);
    body.prism([x - 0.25 * ww, 0, -0.05 * d], 1, top, h / 2 - ar, ar, 6, black);
    body.prism([x + 0.25 * ww, 0, -0.05 * d], 1, top, top + 0.06 * h, 1.6 * ar, 6, darkSteel);
  }
};

/** Map table: steel legs, top with a site plan under a frame-only glass border, coloured pins, a red circle, ruler and marker. */
const siteMapTable: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.44, 0.48), [0, 0.82], mirrored(sz, 0.42, 0.46), c.dark);
  put(body, [-0.5, 0.5], [0.82, 0.86], [-0.5, 0.5], c.base);
  const yt = y0 + 0.86 * h;
  for (const s of [-1, 1]) {
    put(body, [-0.5, 0.5], [0.86, 0.88], mirrored(s, 0.46, 0.5), darkSteel);
    put(body, mirrored(s, 0.46, 0.5), [0.86, 0.88], [-0.46, 0.46], darkSteel);
  }
  body.face([0, yt + skin, 0], [0.9 * w, 0, 0.9 * d], 1, 1, rgb('#e9e3cf'));
  const lw = Math.min(0.008, 0.005 * w, 0.006 * d);
  const bar = (x0: number, z0: number, x1: number, z1: number) => {
    const horizontal = z0 === z1;
    body.face([(x0 + x1) / 2 * w, yt + 2 * skin, (z0 + z1) / 2 * d], [horizontal ? (x1 - x0) * w + lw : lw, 0, horizontal ? lw : (z1 - z0) * d + lw], 1, 1, textInk);
  };
  const rooms: [number, number, number, number][] = [[-0.4, -0.38, -0.1, -0.05], [-0.05, -0.38, 0.2, -0.05], [0.25, -0.38, 0.4, 0.1], [-0.4, 0.05, 0.0, 0.38], [0.05, 0.05, 0.2, 0.38]];
  for (const [x0, z0, x1, z1] of rooms) {
    bar(x0, z0, x1, z0);
    bar(x0, z1, x1, z1);
    bar(x0, z0, x0, z1);
    bar(x1, z0, x1, z1);
  }
  body.disc([0.12 * w, yt + 3 * skin, 0.2 * d], 1, Math.min(0.08, 0.07 * w, 0.1 * d), 12, alarm, 1);
  body.disc([0.12 * w, yt + 4 * skin, 0.2 * d], 1, 0.8 * Math.min(0.08, 0.07 * w, 0.1 * d), 12, rgb('#e9e3cf'), 1);
  const pr = Math.min(0.003, 0.004 * w, 0.006 * d);
  const pins: [number, number, RGB][] = [[-0.25, -0.2, alarm], [0.08, -0.2, ledGreen], [0.32, -0.1, hazard], [-0.2, 0.2, rgb('#2a6fb8')], [0.12, 0.2, alarm]];
  for (const [x, z, col] of pins) {
    body.prism([x * w, 0, z * d], 1, yt, yt + Math.min(0.03, 0.04 * h), pr, 4, chrome);
    body.box([x * w, yt + Math.min(0.03, 0.04 * h), z * d], [4 * pr, 4 * pr, 4 * pr], col);
  }
  put(body, [-0.35, 0.05], [0.88, 0.89], [0.4, 0.44], rgb('#c9b26a'));
  const mr = Math.min(0.008, 0.01 * w, 0.02 * d, 0.02 * h);
  body.tube([0.25 * w, yt + mr + skin, 0.3 * d], [0.38 * w, yt + mr + skin, 0.38 * d], mr, 6, black);
};

export const decorLot19Builders = {
  'monitor-wall': monitorWall, 'supervision-desk': supervisionDesk, 'mimic-board': mimicBoard, 'operator-chair': operatorChair,
  'control-console': controlConsole, 'radio-rack': radioRack, headset, 'patrol-clipboard': patrolClipboard,
  'cctv-camera': cctvCamera, 'dome-camera': domeCamera, 'hotline-phone': hotlinePhone, 'fire-alarm-panel': fireAlarmPanel,
  'strobe-siren': strobeSiren, 'ups-unit': upsUnit, 'boom-barrier': boomBarrier, 'metal-detector': metalDetector,
  'xray-scanner': xrayScanner, 'guard-booth': guardBooth, 'radio-charger': radioCharger, 'site-map-table': siteMapTable,
} satisfies Partial<Record<KitAssetId, Builder>>;
