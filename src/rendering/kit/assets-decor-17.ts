import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  black, darkSteel, digit, fitted, flatQuad, grass, rod, sand, shades, skin, stroke, white, wood,
  type Builder,
} from './parts';
import { frosted, galv, growLed, leafLight, mirrored, mound, soil, water } from './assets-decor-16';

/*
 * Lot 17 of the decor kit (docs/38): hydroponic and controlled-environment agriculture, after the
 * greenhouse of lot 16 (grow shelf, hydroponic rack, grow lamp, nutrient station, seedling tray).
 * Same rules as the rest of the kit (ADR 0045): front is +z, the entity box is centred on the origin,
 * flat details sit `skin` proud of their support, nothing floats. Water and plastic are opaque.
 */

const leaf = grass;
const pondGreen = rgb('#3f7f7a');
const pvc = rgb('#d6dade');
const lcd = rgb('#9fb8a0');
const lcdInk = rgb('#1f2a22');
const strawberry = rgb('#d0283a');
const oyster = rgb('#eee9df');
const brass = rgb('#c9a227');

/** Hydroponic lettuce in its net pot at (x, z) on y: an open rosette. */
function lettuce(m: Mesher, x: number, z: number, y: number, s: number, height: number, color: RGB) {
  m.prism([x, 0, z], 1, y, y + height, 0.3 * s, 5, color, 0.55 * s);
}

/** Open harvest crate standing on y0: four walls with hand slots and a floor; returns the floor top. */
function crate(m: Mesher, cx: number, cz: number, y0: number, [cw, ch, cd]: Vec3, color: RGB): number {
  const t = Math.min(0.012, 0.06 * cw, 0.06 * cd);
  const hw = cw / 2 - skin;
  for (const s of [-1, 1]) {
    m.box([cx, y0 + ch / 2, cz + s * (cd / 2 - t / 2)], [2 * hw, ch, t], color);
    m.box([cx + s * (hw - t / 2), y0 + ch / 2, cz], [t, ch, cd - 2 * t], color);
    m.face([cx + s * (hw + skin), y0 + 0.75 * ch, cz], [0, 0.18 * ch, 0.35 * cd], 0, s as 1 | -1, black);
  }
  m.box([cx, y0 + 0.04 * ch, cz], [2 * hw - 2 * t, 0.08 * ch, cd - 2 * t], color);
  return y0 + 0.08 * ch;
}

// ——— Growing systems ———

/** NFT table: six white gutters on a steel bench, lettuces in a row, feed pipe and collecting gutter. */
const nftTable: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) put(body, mirrored(sx, 0.44, 0.46), [0, 0.82], mirrored(sz, 0.42, 0.46), c.dark);
    put(body, [-0.48, 0.48], [0.82, 0.86], mirrored(sx, 0.4, 0.46), c.dark);
    put(body, mirrored(sx, 0.43, 0.47), [0.82, 0.86], [-0.4, 0.4], c.dark);
  }
  put(body, [0.45, 0.5], [0.78, 0.9], [-0.48, 0.48], c.base);
  body.face([0.475 * w, y0 + 0.9 * h + skin, 0], [0.04 * w, 0, 0.94 * d], 1, 1, black);
  const s = Math.min(0.2, 0.12 * w, 0.14 * d);
  const lh = Math.min(0.12, 0.08 * h);
  const yt = y0 + 0.92 * h;
  for (let k = 0; k < 6; k++) {
    const z = -0.4 + 0.16 * k;
    put(body, [-0.47, 0.45], [0.86, 0.92], [z - 0.045, z + 0.045], pvc);
    for (const [i, x] of [-0.3, 0, 0.3].entries()) lettuce(body, x * w, z * d, yt, s, lh, (i + k) % 2 ? leaf : leafLight);
  }
  const half = Math.min(0.012, 0.01 * h, 0.02 * d, 0.04 * w);
  rod(body, [-0.44 * w, yt + half, -0.45 * d], [-0.44 * w, yt + half, 0.45 * d], half, black);
};

/** Deep-water culture basin: lined tank, nutrient water, two floating rafts of lettuces, air bubbles. */
const dwcRaftBed: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const t = Math.min(0.04, 0.04 * w, 0.06 * d);
  const [tx, tz] = [t / w, t / d];
  for (const s of [-1, 1]) {
    put(body, [-0.5, 0.5], [0, 1], mirrored(s, 0.5 - tz, 0.5), c.base);
    put(body, mirrored(s, 0.5 - tx, 0.5), [0, 1], [-0.5 + tz, 0.5 - tz], c.base);
  }
  put(body, [-0.5 + tx, 0.5 - tx], [0, 0.75], [-0.5 + tz, 0.5 - tz], water);
  const s = Math.min(0.18, 0.1 * w, 0.2 * d);
  const lh = Math.min(0.15, 0.17 * h);
  for (const sx of [-1, 1]) {
    put(body, mirrored(sx, 0.01, 0.49 - tx), [0.75, 0.83], [-0.48 + tz, 0.48 - tz], white);
    for (let i = 0; i < 4; i++) for (const zf of [-0.22, 0.22]) {
      const x = sx * (0.07 + 0.105 * i) * w;
      lettuce(body, x, zf * d, y0 + 0.83 * h, s, lh, (i + (zf > 0 ? 1 : 0)) % 2 ? leaf : leafLight);
    }
  }
  for (const zf of [-0.3, 0, 0.3]) flatQuad(body, 0, zf * d, y0 + 0.75 * h + skin, 0.004 * w, 0.01 * d, 0, white, true);
};

/** Aeroponic tower: reservoir, white column with twenty-four planting pockets in a staggered spiral. */
const aeroponicTower: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  const R0 = 0.45 * m;
  body.prism([0, 0, 0], 1, y0, y0 + 0.22 * h, R0, 8, c.dark);
  body.prism([0, 0, 0], 1, y0 + 0.22 * h, y0 + 0.25 * h, 1.04 * R0, 8, c.base);
  const r = Math.min(0.07, 0.12 * m);
  body.prism([0, 0, 0], 1, y0 + 0.25 * h, y0 + 0.97 * h, r, 8, white);
  body.prism([0, 0, 0], 1, y0 + 0.97 * h, h / 2, 1.1 * r, 8, c.base);
  const s = Math.min(0.11, (0.48 * m - r) / 1.31);
  const rp = r + 0.6 * s;
  for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) {
    const a = k * Math.PI / 4 + j * Math.PI / 2;
    const y = y0 + (0.33 + 0.11 * k) * h;
    body.frustum([rp * Math.cos(a), y, rp * Math.sin(a)], [0.5 * s, 0.5 * s, 0.5 * s], [s, s], (k + j) % 2 ? leaf : leafLight);
  }
};

/** Ebb-and-flow table: flooding tray on legs with a water film, six potted plants, reservoir and pipes below. */
const ebbFlowTable: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.44, 0.48), [0, 0.7], mirrored(sz, 0.4, 0.46), galv);
  put(body, [-0.5, 0.5], [0.7, 0.74], [-0.5, 0.5], c.base);
  for (const s of [-1, 1]) {
    put(body, [-0.5, 0.5], [0.74, 0.8], mirrored(s, 0.48, 0.5), c.base);
    put(body, mirrored(s, 0.48, 0.5), [0.74, 0.8], [-0.48, 0.48], c.base);
  }
  const yf = y0 + 0.74 * h;
  body.face([0, yf + skin, 0], [0.96 * w, 0, 0.96 * d], 1, 1, water);
  put(body, [-0.3, 0.3], [0, 0.3], [-0.35, 0.35], darkSteel);
  put(body, [-0.28, 0.28], [0.3, 0.32], [-0.33, 0.33], c.dark);
  const half = Math.min(0.015, 0.02 * w, 0.03 * d);
  for (const x of [-0.15, 0.15]) rod(body, [x * w, y0 + 0.32 * h - half, 0], [x * w, yf - 0.02 * h, 0], half, black);
  const ps = Math.min(0.14, 0.1 * w, 0.16 * d);
  const ph = Math.min(0.14, 0.12 * h);
  const fh = Math.min(0.16, 0.13 * h);
  for (const x of [-0.3, 0, 0.3]) for (const z of [-0.22, 0.22]) {
    body.frustum([x * w, yf + ph / 2, z * d], [0.8 * ps, ph, 0.8 * ps], [ps, ps], black);
    mound(body, x * w, z * d, yf + ph, 1.3 * ps, fh);
  }
};

/** Germination cabinet: open steel carcass behind a frame-only door, four trays of sprouts, LED strips that light, humidity display. */
const germinationCabinet: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.45], c.base);
  for (const s of [-1, 1]) put(body, mirrored(s, 0.46, 0.5), [0, 1], [-0.45, 0.4], c.base);
  put(body, [-0.46, 0.46], [0.94, 1], [-0.45, 0.4], c.base);
  put(body, [-0.46, 0.46], [0, 0.12], [-0.45, 0.4], c.base);
  put(body, [-0.5, 0.5], [0, 0.12], [0.4, 0.46], c.dark);
  const shelves = [0.31, 0.53, 0.75];
  for (const s of shelves) put(body, [-0.46, 0.46], [s, s + 0.01], [-0.45, 0.38], galv);
  for (const s of [...shelves, 0.94]) lamp.face([0, y0 + s * h - skin, -0.05 * d], [0.8 * w, 0, 0.06 * d], 1, -1, growLed);
  [0.12, 0.32, 0.54, 0.76].forEach((lv, k) => {
    put(body, [-0.42, 0.42], [lv, lv + 0.025], [-0.4, 0.3], black);
    const yt = y0 + (lv + 0.025) * h;
    body.face([0, yt + skin, -0.05 * d], [0.8 * w, 0, 0.66 * d], 1, 1, soil);
    for (let i = 0; i < 3; i++) for (const zf of [-0.22, 0.12]) {
      const r = Math.min(0.03 * w, 0.06 * d) * (0.7 + 0.1 * k);
      flatQuad(body, (-0.25 + 0.25 * i) * w, zf * d, yt + 2 * skin, r, r, i + k, (i + k) % 2 ? leaf : leafLight, true);
    }
  });
  for (const s of [-1, 1]) put(body, mirrored(s, 0.45, 0.5), [0.12, 1], [0.4, 0.46], c.dark);
  put(body, [-0.45, 0.45], [0.12, 0.16], [0.4, 0.46], c.dark);
  put(body, [-0.45, 0.45], [0.96, 1], [0.4, 0.46], c.dark);
  put(body, [0.38, 0.42], [0.45, 0.6], [0.46, 0.5], black);
  const z = 0.46 * d + skin;
  lamp.face([0, y0 + 0.06 * h, z], [0.3 * w, 0.07 * h, 0], 2, 1, rgb('#123a2a'));
  const cw = Math.min(0.06 * w, 0.03 * h);
  for (const [i, v] of ['8', '5'].entries()) digit(lamp, v, (-0.04 + 0.08 * i) * w, y0 + 0.06 * h, cw, 0.045 * h, 0.22 * cw, z + skin, rgb('#8ff0a8'));
};

/** Pallet of rock-wool slabs: wooden pallet, six printed bales, the top one cut open on its grid of cubes. */
const rockwoolPallet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [-0.46, 0, 0.46]) put(body, [x - 0.04, x + 0.04], [0, 0.1], [-0.5, 0.5], rgb('#6e5038'));
  put(body, [-0.5, 0.5], [0.1, 0.14], [-0.5, 0.5], wood);
  const zb = Math.min(0.48, 0.5 - 2.5 * skin / d);
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const y: [number, number] = [0.14 + 0.27 * k, 0.41 + 0.27 * k];
    put(body, mirrored(s, 0.01, 0.48), y, [-zb, zb], c.base);
    const x = s * 0.245 * w;
    const yc = y0 + (y[0] + 0.135) * h;
    body.face([x, yc, zb * d + skin], [0.46 * w, 0.08 * h, 0], 2, 1, rgb('#e2b13c'));
    body.face([x, yc, zb * d + 2 * skin], [0.16 * w, 0.06 * h, 0], 2, 1, white);
  }
  const yt = y0 + 0.95 * h + skin;
  for (let i = 1; i < 4; i++) body.face([(0.01 + 0.1175 * i) * w, yt, 0], [0.006 * w, 0, 0.96 * d], 1, 1, c.dark);
  for (let j = 1; j < 4; j++) body.face([0.245 * w, yt + skin, (-0.48 + 0.24 * j) * d], [0.47 * w, 0, 0.006 * d], 1, 1, c.dark);
};

/** Pocket pH meter, standing on its cap: probe, body, grey-green screen reading 5.8, two buttons. */
const phMeter: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  body.prism([0, 0, 0], 1, y0, y0 + 0.12 * h, 0.25 * Math.min(w, d), 8, darkSteel);
  put(body, [-0.5, 0.5], [0.12, 0.85], [-0.5, 0.25], c.base);
  put(body, [-0.45, 0.45], [0.85, 1], [-0.45, 0.2], c.dark);
  const z = 0.25 * d + skin;
  body.face([0, y0 + 0.68 * h, z], [0.76 * w, 0.14 * h, 0], 2, 1, lcd);
  const cw = 0.24 * w;
  digit(body, '5', -0.17 * w, y0 + 0.68 * h, cw, 0.09 * h, 0.22 * cw, z + skin, lcdInk);
  body.face([0.0, y0 + 0.645 * h, z + skin], [0.05 * w, 0.012 * h, 0], 2, 1, lcdInk);
  digit(body, '8', 0.17 * w, y0 + 0.68 * h, cw, 0.09 * h, 0.22 * cw, z + skin, lcdInk);
  for (const [i, col] of [black, rgb('#2e9e5b')].entries()) body.face([(-0.2 + 0.4 * i) * w, y0 + 0.45 * h, z], [0.26 * w, 0.06 * h, 0], 2, 1, col);
};

/** 1000 L IBC tank: plastic pallet, frosted tank with its level and marks, cap, outlet valve, galvanised cage. */
const ibcTank: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.1], [-0.5, 0.48], darkSteel);
  for (const x of [-0.25, 0.25]) body.face([x * w, y0 + 0.05 * h, 0.48 * d + skin], [0.2 * w, 0.05 * h, 0], 2, 1, black);
  put(body, [-0.46, 0.46], [0.1, 0.93], [-0.44, 0.42], frosted);
  const zf = 0.42 * d + skin;
  body.face([0, y0 + 0.33 * h, zf], [0.88 * w, 0.44 * h, 0], 2, 1, rgb('#9fc3d6'));
  for (let k = 1; k <= 4; k++) body.face([0.38 * w, y0 + (0.1 + 0.166 * k) * h, zf + skin], [0.05 * w, 0.008 * h, 0], 2, 1, c.dark);
  body.prism([0, 0, -0.1 * d], 1, y0 + 0.93 * h, y0 + 0.97 * h, Math.min(0.15, 0.13 * w, 0.15 * d), 8, c.dark);
  const vr = Math.min(0.04, 0.05 * h, 0.05 * w, 0.08 * d);
  body.prism([0, y0 + 0.17 * h, 0], 2, 0.42 * d, 0.48 * d, vr, 8, black);
  body.box([0, y0 + 0.17 * h + 1.2 * vr, 0.45 * d], [3 * vr, 0.5 * vr, 0.5 * vr], rgb('#c0392b'));
  const half = Math.min(0.008, 0.008 * w, 0.01 * d, 0.008 * h);
  const [xe, ze] = [0.5 * w - half, 0.5 * d - half];
  const yb = y0 + 0.1 * h;
  const yTop = h / 2 - half;
  for (const sz of [-1, 1]) for (const x of [-xe, -xe / 3, xe / 3, xe]) rod(body, [x, yb, sz * ze], [x, yTop, sz * ze], half, galv);
  for (const sx of [-1, 1]) for (const z of [-ze / 3, ze / 3]) rod(body, [sx * xe, yb, z], [sx * xe, yTop, z], half, galv);
  for (const y of [y0 + 0.4 * h, y0 + 0.7 * h, yTop]) for (const s of [-1, 1]) {
    rod(body, [-xe, y, s * ze], [xe, y, s * ze], half, galv);
    rod(body, [s * xe, y, -ze], [s * xe, y, ze], half, galv);
  }
};

/** Water chiller: cabinet on feet, top fan behind its guard, side louvres, temperature display, coloured pipe stubs. */
const waterChiller: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.38, 0.46), [0, 0.04], mirrored(sz, 0.3, 0.4), black);
  const yt = h / 2 - 4 * skin;
  const xo = Math.min(0.48, 0.5 - 1.5 * skin / w);
  put(body, [-xo, xo], [0.04, yt / h + 0.5], [-0.42, 0.45], c.base);
  const fr = 0.3 * Math.min(w, d);
  body.disc([0, yt + skin, 0], 1, fr, 10, black, 1);
  for (let k = 0; k < 3; k++) flatQuad(body, 0, 0, yt + 2 * skin, 0.9 * fr, 0.25 * fr, k * Math.PI / 3, galv, true);
  for (const a of [0, Math.PI / 2]) flatQuad(body, 0, 0, yt + 3 * skin, 1.05 * fr, 0.03 * fr, a, darkSteel, false);
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) body.face([s * (xo * w + skin), y0 + (0.5 + 0.08 * k) * h, 0], [0, 0.02 * h, 0.6 * d], 0, s as 1 | -1, c.dark);
  const z = 0.45 * d + skin;
  body.face([0, y0 + 0.82 * h, z], [0.36 * w, 0.12 * h, 0], 2, 1, rgb('#123a4a'));
  const cw = Math.min(0.08 * w, 0.06 * h);
  for (const [i, v] of ['1', '8'].entries()) digit(body, v, (-0.06 + 0.12 * i) * w, y0 + 0.82 * h, cw, 0.08 * h, 0.22 * cw, z + skin, rgb('#7fe3ff'));
  for (let i = 0; i < 3; i++) body.face([(-0.12 + 0.12 * i) * w, y0 + 0.68 * h, z], [0.06 * w, 0.04 * h, 0], 2, 1, i === 2 ? rgb('#2e9e5b') : darkSteel);
  const ph = Math.min(0.02, 0.04 * w, 0.04 * h);
  for (const [x, band] of [[-0.25, rgb('#2a6fb8')], [0.25, rgb('#c0392b')]] as const) {
    const y = y0 + 0.3 * h;
    rod(body, [x * w, y, -0.42 * d], [x * w, y, -0.5 * d + ph], ph, black);
    rod(body, [x * w, y, -0.44 * d], [x * w, y, -0.47 * d], 1.2 * ph, band);
  }
};

/** Filtration skid: sand filter with multiport valve and gauge, pump, UV steriliser whose window lights, control box. */
const uvFilterSkid: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.05], [-0.5, 0.5], darkSteel);
  const xf = -0.28 * w;
  const R = Math.min(0.22, 0.2 * w, 0.4 * d);
  body.prism([xf, 0, 0], 1, y0 + 0.05 * h, y0 + 0.6 * h, R, 10, c.base);
  body.prism([xf, 0, 0], 1, y0 + 0.6 * h, y0 + 0.72 * h, R, 10, c.base, 0.45 * R);
  body.prism([xf, 0, 0], 1, y0 + 0.72 * h, y0 + 0.8 * h, 0.35 * R, 8, black);
  const half = Math.min(0.015, 0.02 * w, 0.03 * d, 0.015 * h);
  rod(body, [xf - 0.3 * R, y0 + 0.8 * h + half, 0], [xf + 0.6 * R, y0 + 0.8 * h + half, 0], half, rgb('#c0392b'));
  const gy = y0 + 0.76 * h;
  rod(body, [xf, gy, 0.3 * R], [xf, gy, 0.5 * R], 0.6 * half, darkSteel);
  const gr = Math.min(0.04, 0.05 * h, 0.4 * R);
  body.prism([xf, gy, 0], 2, 0.5 * R, 0.5 * R + 0.02 * d, gr, 8, darkSteel);
  body.disc([xf, gy, 0.5 * R + 0.02 * d + skin], 2, 0.8 * gr, 8, white, 1);
  stroke(body, [xf, gy], [xf + 0.5 * gr, gy + 0.4 * gr], 0.1 * gr, 0.5 * R + 0.02 * d + 2 * skin, black);
  // Pump: motor and volute on a foot.
  const pr = Math.min(0.08, 0.12 * h, 0.25 * d);
  const py = y0 + 0.05 * h + 0.3 * pr + pr;
  put(body, [-0.02, 0.22], [0.05, 0.05 + 0.3 * pr / h], [-0.2, 0.2], c.dark);
  body.prism([0, py, 0], 0, 0.02 * w, 0.22 * w, pr, 8, rgb('#2a6fb8'));
  body.prism([0, py, 0], 0, -0.06 * w, 0.02 * w, 1.15 * pr, 8, c.dark);
  // UV steriliser on two brackets.
  const ur = Math.min(0.05, 0.08 * h, 0.15 * d);
  const uy = y0 + 0.75 * h;
  const uz = 0.2 * d;
  for (const x of [0.12, 0.38]) rod(body, [x * w, y0 + 0.05 * h + half, uz], [x * w, uy, uz], half, darkSteel);
  body.prism([0, uy, uz], 0, 0.05 * w, 0.45 * w, ur, 8, galv);
  for (const [a, b] of [[0.03, 0.06], [0.44, 0.47]] as const) body.prism([0, uy, uz], 0, a * w, b * w, 1.15 * ur, 8, black);
  body.box([0.25 * w, uy, uz + ur], [0.12 * w, 0.6 * ur, 0.5 * ur], black);
  lamp.face([0.25 * w, uy, uz + 1.25 * ur + skin], [0.1 * w, 0.4 * ur, 0], 2, 1, rgb('#9b5cff'));
  // Plumbing: filter → pump → UV → out.
  rod(body, [xf + R, y0 + 0.2 * h, 0], [-0.06 * w, py, 0], half, pvc);
  rod(body, [0.0, py + 1.15 * pr, 0], [0.0, uy, uz], half, pvc);
  rod(body, [0.0, uy, uz], [0.03 * w, uy, uz], half, pvc);
  rod(body, [0.47 * w, uy, uz], [0.47 * w, h / 2 - half, uz], half, pvc);
  // Control box with its pilot light.
  put(body, [0.3, 0.48], [0.05, 0.45], [-0.45, -0.25], rgb('#8f989f'));
  lamp.face([0.39 * w, y0 + 0.38 * h, -0.25 * d + skin], [0.04 * w, 0.03 * h, 0], 2, 1, rgb('#3fdc6a'));
};

// ——— Harvest and handling ———

/** Harvest cart: platform on casters with a push handle, three crates, two of them full of lettuces. */
const harvestCart: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.05, 0.05 * h, 0.08 * Math.min(w, d));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.prism([0, y0 + r, sz * 0.4 * d], 0, sx * 0.38 * w - 0.4 * r, sx * 0.38 * w + 0.4 * r, r, 6, black);
  const b0 = 2 * r / h;
  put(body, [-0.5, 0.5], [b0, b0 + 0.04], [-0.5, 0.5], galv);
  const yb = y0 + (b0 + 0.04) * h;
  const half = Math.min(0.012, 0.02 * w, 0.01 * d);
  const zh = -0.5 * d + half;
  const top = h / 2 - half;
  for (const s of [-1, 1]) rod(body, [s * 0.42 * w, yb, zh], [s * 0.42 * w, top, zh], half, black);
  rod(body, [-0.42 * w, top, zh], [0.42 * w, top, zh], half, black);
  const dims: Vec3 = [0.9 * w, 0.22 * h, 0.46 * d];
  const s = Math.min(0.2, 0.42 * w, 0.2 * d);
  const fh = 0.95 * dims[1];
  const fill = (cz: number, y: number) => {
    for (const x of [-0.2, 0.2]) for (const z of [-0.1, 0.1]) mound(body, x * w, cz + z * d, y, s, fh);
  };
  crate(body, 0, -0.25 * d, yb, dims, c.dark);
  fill(-0.25 * d, crate(body, 0, -0.25 * d, yb + dims[1], dims, c.base));
  fill(0.25 * d, crate(body, 0, 0.25 * d, yb, dims, c.base));
};

/** Two stacked harvest crates, the top one full of lettuces. */
const harvestCrates: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const dims: Vec3 = [w, 0.42 * h, d];
  crate(body, 0, 0, y0, dims, c.dark);
  const yf = crate(body, 0, 0, y0 + dims[1], dims, c.base);
  const s = Math.min(0.2, 0.36 * w, 0.5 * d);
  const fh = h / 2 - yf - skin;
  for (const x of [-0.3, 0, 0.3]) for (const z of [-0.22, 0.22]) mound(body, x * w, z * d, yf, s, fh);
};

/** Stack of three microgreens trays, the top one a dense green carpet. */
const microgreensTrays: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const dims: Vec3 = [0.96 * w, 0.25 * h, 0.94 * d];
  let y = y0;
  for (let k = 0; k < 2; k++) {
    crate(body, 0, 0, y, dims, c.base);
    y += 0.2 * h;
  }
  const yf = crate(body, 0, 0, y, dims, c.base);
  const top = h / 2 - 2 * skin;
  body.frustum([0, (yf + top) / 2, 0], [0.84 * w, top - yf, 0.82 * d], [0.86 * w, 0.84 * d], leafLight);
  const specks: [number, number, RGB][] = [[-0.3, -0.2, leaf], [0.1, 0.25, leaf], [0.32, -0.1, rgb('#e2d36a')], [-0.12, 0.05, rgb('#e2d36a')], [0.2, -0.3, leaf], [-0.35, 0.28, leaf], [0.0, -0.05, rgb('#b04a6a')], [0.38, 0.3, rgb('#b04a6a')]];
  const sp = 0.04 * Math.min(w, d);
  specks.forEach(([x, z, col], i) => flatQuad(body, x * w, z * d, top + skin, sp, 1.5 * sp, i, col, true));
};

/** Mushroom rack: steel shelving, substrate bags with clusters of oyster mushrooms, mist line under the top. */
const mushroomRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.46, 0.5), [0, 1], mirrored(sz, 0.42, 0.5), c.base);
  const levels = [0.03, 0.27, 0.51, 0.75];
  for (const s of [...levels, 0.97]) put(body, [-0.49, 0.49], [s - 0.015, s], [-0.47, 0.47], c.base);
  const rb = Math.min(0.1, 0.18 * w, 0.3 * d);
  const bh = 0.17 * h;
  const cs = Math.min(0.1, 0.9 * rb, 0.5 * (0.48 * d - rb));
  levels.forEach((lv, k) => {
    for (const x of [-0.24, 0.24]) {
      const xc = x * w;
      const y = y0 + lv * h;
      body.prism([xc, 0, 0], 1, y, y + bh, rb, 6, rgb('#a98a5c'));
      body.frustum([xc, y + 0.55 * bh, rb + 0.25 * cs], [0.5 * cs, 0.25 * cs, 0.5 * cs], [1.2 * cs, 1.2 * cs], k % 2 ? oyster : rgb('#d8d2c6'));
      body.frustum([xc + rb + 0.25 * cs * Math.sign(-x), y + 0.8 * bh, 0], [0.4 * cs, 0.2 * cs, 0.4 * cs], [cs, cs], oyster);
    }
  });
  const half = Math.min(0.006, 0.01 * w, 0.02 * d);
  rod(body, [-0.46 * w, y0 + 0.95 * h - half, 0], [0.46 * w, y0 + 0.95 * h - half, 0], half, black);
};

/** Beehive for pollination: stand, landing board and entrance, brood box and super, roof with a brick, a few bees. */
const beehive: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.36, 0.42), [0, 0.3], mirrored(sz, 0.32, 0.38), wood);
  put(body, [-0.42, 0.42], [0.3, 0.34], [-0.4, 0.5], c.dark);
  put(body, [-0.42, 0.42], [0.34, 0.62], [-0.4, 0.4], c.base);
  put(body, [-0.42, 0.42], [0.62, 0.78], [-0.4, 0.4], c.light);
  body.face([0, y0 + 0.36 * h, 0.4 * d + skin], [0.5 * w, 0.025 * h, 0], 2, 1, black);
  for (const s of [-1, 1]) for (const y of [0.52, 0.71]) body.face([s * (0.42 * w + skin), y0 + y * h, 0], [0, 0.03 * h, 0.3 * d], 0, s as 1 | -1, c.dark);
  put(body, [-0.47, 0.47], [0.78, 0.86], [-0.45, 0.45], galv);
  put(body, [0.05, 0.3], [0.86, 0.94], [-0.12, 0.12], rgb('#a5523a'));
  const yb = y0 + 0.34 * h + skin;
  const bee = Math.min(0.008, 0.02 * w, 0.02 * d);
  [[-0.1, 0.44, 0.4], [0.05, 0.46, 1.2], [0.15, 0.43, 2.4], [-0.2, 0.47, 3.1]].forEach(([x, z, a]) => {
    flatQuad(body, x! * w, z! * d, yb, 1.4 * bee, 0.7 * bee, a!, rgb('#2b2116'), true);
    flatQuad(body, x! * w, z! * d, yb + skin, 0.6 * bee, 0.5 * bee, a!, rgb('#e2a92c'), true);
  });
};

/** Strawberry gutter on two T-stands: grow bag, five plants with white flowers, berries hanging over the edge, drip line. */
const strawberryGutter: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const s of [-1, 1]) {
    put(body, mirrored(s, 0.38, 0.42), [0.03, 0.78], [-0.03, 0.03], galv);
    put(body, mirrored(s, 0.36, 0.44), [0, 0.03], [-0.45, 0.45], galv);
    put(body, [-0.5, 0.5], [0.8, 0.88], mirrored(s, 0.17, 0.2), c.base);
  }
  put(body, [-0.5, 0.5], [0.78, 0.8], [-0.2, 0.2], c.base);
  put(body, [-0.48, 0.48], [0.8, 0.86], [-0.17, 0.17], rgb('#efefe8'));
  const yt = y0 + 0.86 * h;
  const s = Math.min(0.2, 0.12 * w, 0.5 * d);
  const fh = Math.min(0.14, 0.12 * h - 2 * skin);
  for (let i = 0; i < 5; i++) {
    const x = (-0.4 + 0.2 * i) * w;
    mound(body, x, 0, yt, s, fh);
    flatQuad(body, x + 0.15 * s, 0.1 * s, yt + fh + skin, 0.12 * s, 0.12 * s, i, white, true);
  }
  const half = Math.min(0.005, 0.01 * h, 0.02 * d);
  rod(body, [-0.47 * w, yt + half, -0.12 * d], [0.47 * w, yt + half, -0.12 * d], half, black);
  const br = Math.min(0.03, 0.02 * w, 0.08 * d);
  for (let k = 0; k < 8; k++) {
    const x = (-0.42 + 0.12 * k) * w;
    const y = y0 + (0.8 - 0.03 * (k % 3)) * h;
    body.frustum([x, y, 0.2 * d + 0.6 * br], [0.2 * br, 1.6 * br, 0.2 * br], [1.4 * br, 1.4 * br], k % 4 === 3 ? rgb('#e8d070') : strawberry);
  }
};

/** Tray seeder: legged frame, conveyor with two trays (one seeded), hopper on a gantry, seeding drum, control box. */
const traySeeder: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.44, 0.48), [0, 0.6], mirrored(sz, 0.32, 0.38), c.dark);
  put(body, [-0.5, 0.5], [0.6, 0.66], [-0.4, 0.4], c.dark);
  put(body, [-0.48, 0.48], [0.66, 0.69], [-0.35, 0.35], black);
  for (const s of [-1, 1]) put(body, [-0.5, 0.5], [0.66, 0.72], mirrored(s, 0.36, 0.4), galv);
  const yb = y0 + 0.69 * h;
  for (const [i, x0] of [-0.45, 0.05].entries()) {
    put(body, [x0, x0 + 0.35], [0.69, 0.73], [-0.3, 0.3], black);
    const yt = yb + 0.04 * h;
    body.face([(x0 + 0.175) * w, yt + skin, 0], [0.33 * w, 0, 0.58 * d], 1, 1, soil);
    if (i === 1) for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) flatQuad(body, (x0 + 0.05 + 0.083 * a) * w, (-0.2 + 0.2 * b) * d, yt + 2 * skin, 0.008 * w, 0.015 * d, 0.6, sand, true);
  }
  body.frustum([0, y0 + 0.87 * h, 0], [0.12 * w, 0.14 * h, 0.2 * d], [0.3 * w, 0.6 * d], galv);
  body.face([0, y0 + 0.94 * h + skin, 0], [0.26 * w, 0, 0.52 * d], 1, 1, sand);
  body.prism([0, y0 + 0.77 * h, 0], 2, -0.3 * d, 0.3 * d, Math.min(0.04 * h, 0.15 * w, 0.06), 8, c.base);
  for (const s of [-1, 1]) put(body, mirrored(s, 0.17, 0.2), [0.72, 0.95], [-0.4, -0.36], c.dark);
  put(body, [-0.2, 0.2], [0.9, 0.95], [-0.4, -0.3], c.dark);
  put(body, [0.3, 0.48], [0.72, 0.92], [0.2, 0.42], rgb('#e4e6e8'));
  const z = 0.42 * d + skin;
  body.disc([0.35 * w, y0 + 0.82 * h, z], 2, Math.min(0.02, 0.03 * w, 0.04 * h), 8, rgb('#2e9e5b'), 1);
  body.disc([0.43 * w, y0 + 0.82 * h, z], 2, Math.min(0.025, 0.035 * w, 0.05 * h), 8, rgb('#c0392b'), 1);
};

// ——— Water and climate ———

/** Irrigation manifold on a wall board: inlet, filter, pressure gauge, flow meter, four zone valves (one closed) with numbered tags. */
const irrigationManifold: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.3], wood);
  const half = Math.min(0.025, 0.06 * h, 0.12 * d, 0.03 * w);
  const z = 0.05 * d;
  const ym = y0 + 0.75 * h;
  rod(body, [-0.45 * w, ym, z], [0.42 * w, ym, z], half, c.base);
  const yIn = y0 + Math.max(0.03 * h, half);
  rod(body, [-0.45 * w, yIn, z], [-0.45 * w, ym, z], half, c.base);
  rod(body, [-0.45 * w, yIn, z], [-0.45 * w, yIn, -0.3 * d], half, c.base);
  const xf = -0.3 * w;
  body.prism([xf, 0, z], 1, y0 + 0.5 * h, ym, 2.2 * half, 8, frosted);
  body.prism([xf, 0, z], 1, ym, y0 + 0.82 * h, 2.4 * half, 8, c.dark);
  const xg = -0.15 * w;
  rod(body, [xg, ym, z], [xg, y0 + 0.86 * h, z], 0.5 * half, brass);
  const gr = Math.min(0.06 * h, 0.05 * w, 0.4 * d);
  body.prism([xg, y0 + 0.86 * h + gr, 0], 2, z - 0.5 * half, z + half, gr, 8, darkSteel);
  body.disc([xg, y0 + 0.86 * h + gr, z + half + skin], 2, 0.85 * gr, 8, white, 1);
  stroke(body, [xg, y0 + 0.86 * h + gr], [xg + 0.6 * gr, y0 + 0.86 * h + 1.4 * gr], 0.08 * gr, z + half + 2 * skin, rgb('#c0392b'));
  put(body, [-0.05, 0.05], [0.68, 0.82], [-0.1, 0.25], darkSteel);
  const zl = 0.25 * d + skin;
  body.face([0, y0 + 0.77 * h, zl], [0.08 * w, 0.06 * h, 0], 2, 1, lcd);
  const cw = Math.min(0.025 * w, 0.03 * h);
  for (const [i, v] of ['1', '2'].entries()) digit(body, v, (-0.015 + 0.03 * i) * w, y0 + 0.77 * h, cw, 0.04 * h, 0.22 * cw, zl + skin, lcdInk);
  const closed = 1;
  for (let k = 0; k < 4; k++) {
    const x = (0.12 + 0.1 * k) * w;
    rod(body, [x, ym, z], [x, y0 + 0.08 * h, z], 0.8 * half, c.base);
    rod(body, [x, y0 + 0.08 * h, z], [x, y0 + 0.08 * h, -0.3 * d], 0.8 * half, c.base);
    const yv = y0 + 0.5 * h;
    body.box([x, yv, z], [2.6 * half, 3 * half, 2.6 * half], brass);
    const lever = Math.min(0.08 * h, 0.05 * w);
    if (k === closed) body.box([x + lever / 2, yv, z + 1.6 * half], [lever, 0.8 * half, 0.6 * half], rgb('#c0392b'));
    else body.box([x, yv + lever / 2, z + 1.6 * half], [0.8 * half, lever, 0.6 * half], rgb('#c0392b'));
    const zt = -0.3 * d + skin;
    body.face([x, y0 + 0.25 * h, zt], [0.06 * w, 0.08 * h, 0], 2, 1, white);
    digit(body, String(k + 1), x, y0 + 0.25 * h, 0.025 * w, 0.05 * h, 0.006 * w, zt + skin, black);
  }
};

/** Climate sensor pole: weighted base, pole, radiation shield on an arm, logger with a lit reading, small solar panel. */
const climateSensorPole: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.03 * h, 0.45 * m, 8, darkSteel);
  const half = Math.min(0.012, 0.03 * m);
  rod(body, [0, y0 + 0.03 * h, 0], [0, y0 + 0.92 * h, 0], half, galv);
  const xs = 0.22 * m;
  rod(body, [0, y0 + 0.75 * h, 0], [xs, y0 + 0.75 * h, 0], 0.8 * half, galv);
  const sr = Math.min(0.08, 0.2 * m, 0.5 * (0.5 * m - xs) + 0.04);
  const rs = Math.min(sr, 0.48 * m - xs);
  for (let k = 0; k < 4; k++) {
    const y = y0 + (0.62 + 0.035 * k) * h;
    body.prism([xs, 0, 0], 1, y, y + 0.008 * h, rs * (1 - 0.05 * k), 6, white);
  }
  rod(body, [xs, y0 + 0.62 * h, 0], [xs, y0 + 0.75 * h, 0], 0.6 * half, white);
  put(body, [-0.15, 0.15], [0.4, 0.52], [0.04, 0.3], c.base);
  const z = 0.3 * d + skin;
  lamp.face([0, y0 + 0.47 * h, z], [0.24 * w, 0.06 * h, 0], 2, 1, rgb('#123a2a'));
  const cw = Math.min(0.06 * w, 0.025 * h);
  for (const [i, v] of ['2', '3'].entries()) digit(lamp, v, (-0.04 + 0.08 * i) * w, y0 + 0.47 * h, cw, 0.04 * h, 0.22 * cw, z + skin, rgb('#8ff0a8'));
  rod(body, [0.1 * w, y0 + 0.4 * h, 0.15 * d], [0.1 * w, y0 + 0.03 * h, 0.15 * d], 0.4 * half, black);
  const L = Math.min(0.12, 0.04 * h, 0.4 * m);
  const a = 0.5;
  body.orientedBox([0, y0 + 0.92 * h + Math.sin(a) * L / 2, -Math.cos(a) * L / 2 + 0.01 * d],
    [[1, 0, 0], [0, Math.sin(a), -Math.cos(a)], [0, Math.cos(a), Math.sin(a)]], [Math.min(0.12, 0.4 * w), L / 2, Math.min(0.006, 0.02 * h)], rgb('#1e3a6a'));
};

/** Aquaponic unit: fish tank with fish and bubbles, grow bed of clay pebbles on legs, pump riser and siphon return. */
const aquaponicTank: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const t = Math.min(0.03, 0.03 * w, 0.05 * d);
  const [tx, tz] = [t / w, t / d];
  for (const s of [-1, 1]) put(body, [-0.5, 0.05], [0, 0.72], mirrored(s, 0.5 - tz, 0.5), c.base);
  put(body, [-0.5, -0.5 + tx], [0, 0.72], [-0.5 + tz, 0.5 - tz], c.base);
  put(body, [0.05 - tx, 0.05], [0, 0.72], [-0.5 + tz, 0.5 - tz], c.base);
  put(body, [-0.5 + tx, 0.05 - tx], [0, 0.65], [-0.5 + tz, 0.5 - tz], pondGreen);
  const yw = y0 + 0.65 * h + skin;
  [[-0.35, -0.2, 0.3, rgb('#e8742a')], [-0.15, 0.15, 2.2, rgb('#e8742a')], [-0.3, 0.25, 1.1, rgb('#8f989f')], [-0.05, -0.25, 3.6, rgb('#e8742a')], [-0.2, -0.02, 5, rgb('#8f989f')]].forEach(([x, z, a, col]) =>
    flatQuad(body, (x as number) * w, (z as number) * d, yw, Math.min(0.07 * w, 0.12 * d), 0.035 * Math.min(w, d), a as number, col as RGB, true));
  for (const z of [-0.1, 0.05, 0.3]) flatQuad(body, -0.4 * w, z * d, yw + skin, 0.008 * w, 0.012 * d, 0, white, true);
  for (const sx of [0.12, 0.46]) for (const sz of [-1, 1]) put(body, [sx, sx + 0.03], [0, 0.55], mirrored(sz, 0.4, 0.45), galv);
  put(body, [0.1, 0.5], [0.55, 0.72], [-0.48, 0.48], c.dark);
  const yp = y0 + 0.72 * h;
  body.face([0.3 * w, yp + skin, 0], [0.38 * w, 0, 0.92 * d], 1, 1, rgb('#b8743a'));
  const s = Math.min(0.2, 0.15 * w, 0.3 * d);
  for (const z of [-0.28, 0, 0.28]) mound(body, 0.3 * w, z * d, yp + skin, s, Math.min(0.22, 0.25 * h));
  const half = Math.min(0.012, 0.015 * w, 0.02 * d);
  const yr = y0 + 0.8 * h;
  rod(body, [-0.1 * w, y0 + 0.55 * h, 0.35 * d], [-0.1 * w, yr, 0.35 * d], half, black);
  rod(body, [-0.1 * w, yr, 0.35 * d], [0.2 * w, yr, 0.35 * d], half, black);
  rod(body, [0.2 * w, yr, 0.35 * d], [0.2 * w, yp + 0.02 * h, 0.35 * d], half, black);
  rod(body, [0.11 * w, y0 + 0.6 * h, -0.3 * d], [0.04 * w, y0 + 0.6 * h, -0.3 * d], 1.3 * half, pvc);
};

export const decorLot17Builders = {
  'nft-table': nftTable, 'dwc-raft-bed': dwcRaftBed, 'aeroponic-tower': aeroponicTower, 'ebb-flow-table': ebbFlowTable,
  'germination-cabinet': germinationCabinet, 'rockwool-pallet': rockwoolPallet, 'ph-meter': phMeter, 'ibc-tank': ibcTank,
  'water-chiller': waterChiller, 'uv-filter-skid': uvFilterSkid, 'harvest-cart': harvestCart, 'harvest-crates': harvestCrates,
  'microgreens-trays': microgreensTrays, 'mushroom-rack': mushroomRack, beehive, 'strawberry-gutter': strawberryGutter,
  'tray-seeder': traySeeder, 'irrigation-manifold': irrigationManifold, 'climate-sensor-pole': climateSensorPole, 'aquaponic-tank': aquaponicTank,
} satisfies Partial<Record<KitAssetId, Builder>>;
