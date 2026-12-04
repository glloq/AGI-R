import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  black, darkSteel, digit, fitted, flatQuad, grass, rod, sand, shades, skin, steel, stroke, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 16 of the decor kit (docs/38): greenhouse and indoor garden, beside the potted plants, the
 * snake plant, the cactus and the weeds already in the kit. Same rules as the rest of the kit
 * (ADR 0045): front is +z, the entity box is centred on the origin, flat details sit `skin` proud
 * of their support, nothing floats. Plants are faceted mounds and leaf plates, never alpha cut-outs.
 */

export const soil = rgb('#4a3526');
const terracotta = rgb('#c0643a');
const leaf = grass;
export const leafLight = rgb('#6fb55a');
export const growLed = rgb('#e06be0');
export const tomato = rgb('#d23a2a');
export const galv = rgb('#a9b3b8');
const hoseGreen = rgb('#2f8a3a');
export const water = rgb('#5d8fa8');
export const frosted = rgb('#d9e4e8');
export const flower = rgb('#e985b8');
const alarmRed = rgb('#c0392b');

/** Bounds [a, b] mirrored to the left side when `side` is −1. */
export const mirrored = (side: number, a: number, b: number) => (side > 0 ? [a, b] : [-b, -a]) as [number, number];

/** Round flower pot standing on y0 at (x, z): tapered body, rolled rim, soil; returns the soil height. */
export function pot(m: Mesher, x: number, z: number, y0: number, r: number, h: number, color: RGB, seg = 8): number {
  m.prism([x, 0, z], 1, y0, y0 + 0.8 * h, 0.72 * r, seg, color, 0.92 * r);
  m.prism([x, 0, z], 1, y0 + 0.8 * h, y0 + h, r, seg, color);
  m.disc([x, y0 + h + skin, z], 1, 0.84 * r, seg, soil, 1);
  return y0 + h + skin;
}

/** Leafy mound standing on y at (x, z): flared dark base and a lighter heart (lettuce, foliage). */
export function mound(m: Mesher, x: number, z: number, y: number, s: number, height: number) {
  m.frustum([x, y + 0.25 * height, z], [0.6 * s, 0.5 * height, 0.6 * s], [s, s], leaf);
  m.frustum([x, y + 0.75 * height, z], [0.9 * s, 0.5 * height, 0.9 * s], [0.4 * s, 0.4 * s], leafLight);
}

/** A flat leaf plate sticking out of a stem at `base`, heading `heading`, tilted up by `tilt`. */
function leafPlate(m: Mesher, base: Vec3, heading: number, tilt: number, length: number, width: number, color: RGB) {
  const [ch, sh, ct, st] = [Math.cos(heading), Math.sin(heading), Math.cos(tilt), Math.sin(tilt)];
  const u: Vec3 = [ch * ct, st, sh * ct];
  const v: Vec3 = [-ch * st, ct, -sh * st];
  const t: Vec3 = [-sh, 0, ch];
  m.orientedBox([base[0] + u[0] * length / 2, base[1] + u[1] * length / 2, base[2] + u[2] * length / 2], [u, v, t], [length / 2, Math.min(0.004, 0.1 * width), width / 2], color);
}

// ——— Growing ———

/** Grow shelf: four steel levels, trays of seedlings, LED bars that light magenta under each shelf. */
const growShelf: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.47, 0.5), [0, 1], mirrored(sz, 0.44, 0.5), c.base);
  const levels = [0.05, 0.38, 0.71];
  for (const s of [...levels, 0.96]) put(body, [-0.49, 0.49], [s, s + 0.02], [-0.47, 0.47], c.base);
  levels.forEach((s, k) => {
    const above = k < 2 ? levels[k + 1]! : 0.96;
    for (const sz of [-1, 1]) {
      put(body, [-0.44, 0.44], [above - 0.025, above], mirrored(sz, 0.1, 0.2), darkSteel);
      lamp.face([0, y0 + (above - 0.025) * h - skin, sz * 0.15 * d], [0.86 * w, 0, 0.08 * d], 1, -1, growLed);
    }
    const yT = y0 + (s + 0.05) * h;
    for (const sx of [-1, 1]) {
      const xc = sx * 0.24 * w;
      put(body, mirrored(sx, 0.02, 0.46), [s + 0.02, s + 0.05], [-0.42, 0.42], black);
      body.face([xc, yT + skin, 0], [0.42 * w, 0, 0.8 * d], 1, 1, soil);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const g = 0.7 + 0.15 * ((i * 3 + j + k) % 3) + 0.1 * k;
        const r = Math.min(0.035 * w, 0.09 * d) * g;
        flatQuad(body, xc + (i - 1.5) * 0.1 * w, (j - 1) * 0.26 * d, yT + 2 * skin, r, r, 0.4 * (i + j), (i + j + k) % 2 ? leaf : leafLight, true);
      }
    }
  });
};

/** Seedling tray: 24 cells of soil, young plants of uneven heights, three cells still empty. */
const seedlingTray: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.35], [-0.5, 0.5], c.base);
  const yT = y0 + 0.35 * h;
  body.face([0, yT + skin, 0], [0.96 * w, 0, 0.94 * d], 1, 1, soil);
  for (let i = 1; i < 6; i++) body.face([(-0.48 + 0.16 * i) * w, yT + 2 * skin, 0], [0.012 * w, 0, 0.94 * d], 1, 1, c.light);
  for (let j = 1; j < 4; j++) body.face([0, yT + 2 * skin, (-0.47 + 0.235 * j) * d], [0.96 * w, 0, 0.012 * d], 1, 1, c.light);
  const cell = Math.min(0.16 * w, 0.235 * d);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    if ((i === 4 && j === 1) || (i === 1 && j === 3) || (i === 5 && j === 3)) continue;
    const x = (-0.4 + 0.16 * i) * w;
    const z = (-0.3525 + 0.235 * j) * d;
    const hs = Math.min(0.5 * h, 0.05) * (0.55 + 0.15 * ((i * 7 + j * 3) % 4));
    const s = 0.18 * cell;
    body.frustum([x, yT + 3 * skin + hs / 2, z], [s, hs, s], [0.3 * s, 0.3 * s], leaf);
    const yl = yT + 3 * skin + hs + skin;
    flatQuad(body, x, z, yl, 1.9 * s, 0.7 * s, 0.7 * (i + 2 * j), leafLight, true);
    flatQuad(body, x, z, yl + skin, 1.5 * s, 0.6 * s, 0.7 * (i + 2 * j) + Math.PI / 2, leaf, true);
  }
};

/** Galvanised watering can: body, filler, long spout with its rose, arched handle. */
const wateringCan: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.008, 0.03 * h, 0.04 * d);
  const R = Math.min(0.48 * d, 0.2 * w, 0.4 * h);
  const xb = -0.5 * w + R + 2 * half;
  const yb = y0 + 0.62 * h;
  body.prism([xb, 0, 0], 1, y0, yb, R, 10, c.base);
  body.prism([xb, 0, 0], 1, y0 + 0.3 * h, y0 + 0.34 * h, 1.03 * R, 10, c.dark);
  body.disc([xb - 0.3 * R, yb + skin, 0], 1, 0.45 * R, 8, black, 1);
  const rr = Math.min(0.03, 0.12 * h, 0.4 * d);
  const tip: Vec3 = [0.5 * w - 2 * rr, y0 + 0.75 * h, 0];
  rod(body, [xb + 0.8 * R, y0 + 0.12 * h, 0], tip, half, c.base);
  body.prism([0, tip[1], 0], 0, tip[0], 0.5 * w - skin, 0.4 * rr, 8, c.base, rr);
  body.disc([0.5 * w, tip[1], 0], 0, 0.85 * rr, 8, c.dark, 1);
  const top = h / 2 - 2 * half;
  const grip: Vec3[] = [[xb - 0.7 * R, yb - 0.02 * h, 0], [xb - 0.3 * R, top, 0], [xb + 0.6 * R, top, 0], [xb + 0.8 * R, yb - 0.02 * h, 0]];
  for (let k = 0; k < 3; k++) rod(body, grip[k]!, grip[k + 1]!, half, c.dark);
};

/** Hose reel cart: A-frame, drum of coiled green hose with flanges, crank, hose run to a spray gun. */
const hoseReel: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.012, 0.03 * w, 0.03 * d, 0.02 * h);
  const ya = y0 + 0.5 * h;
  const Rh = Math.min(0.2, 0.4 * d, 0.3 * h);
  const xs = 0.5 * w - 2 * half;
  for (const s of [-1, 1]) {
    rod(body, [s * xs, y0 + half, 0.5 * d - 2 * half], [s * xs, ya, 0], half, c.base);
    rod(body, [s * xs, y0 + half, -0.5 * d + 2 * half], [s * xs, ya, 0], half, c.base);
    rod(body, [s * xs, ya, 0], [s * xs, h / 2 - 2 * half, -0.3 * d], half, c.base);
  }
  rod(body, [-xs, h / 2 - 2 * half, -0.3 * d], [xs, h / 2 - 2 * half, -0.3 * d], half, black);
  rod(body, [-xs, ya, 0], [xs, ya, 0], half, darkSteel);
  body.prism([0, ya, 0], 0, -0.28 * w, 0.28 * w, Rh, 12, hoseGreen);
  for (const s of [-1, 1]) body.prism([0, ya, 0], 0, ...mirrored(s, 0.28 * w, 0.31 * w), 1.15 * Rh, 12, c.dark);
  rod(body, [0.36 * w, ya, 0], [0.36 * w, ya + 0.6 * Rh, 0.4 * Rh], half, c.dark);
  rod(body, [0.36 * w, ya + 0.6 * Rh, 0.4 * Rh], [0.43 * w, ya + 0.6 * Rh, 0.4 * Rh], 1.3 * half, black);
  const hh = Math.min(0.01, 0.02 * h, 0.03 * d);
  const zf = 0.5 * d - 2 * hh;
  const yh = y0 + 1.5 * hh;
  rod(body, [0.1 * w, ya - 0.7 * Rh, 0.7 * Rh], [0.15 * w, yh, zf], hh, hoseGreen);
  rod(body, [0.15 * w, yh, zf], [-0.2 * w, yh, zf], hh, hoseGreen);
  rod(body, [-0.2 * w, yh, zf], [-0.36 * w, yh, zf], 1.5 * hh, black);
};

/** Potting bench: slatted top with a soil heap, three pots, a trowel; back board and shelf; pots stacked underneath. */
const pottingBench: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) {
    put(body, mirrored(sx, 0.44, 0.48), [0, 0.63], [0.4, 0.46], c.dark);
    put(body, mirrored(sx, 0.44, 0.48), [0, 0.86], [-0.46, -0.4], c.dark);
  }
  put(body, [-0.5, 0.5], [0.63, 0.67], [-0.5, 0.5], c.base);
  const yt = y0 + 0.67 * h;
  for (const z of [-0.17, 0.17]) body.face([0, yt + skin, z * d], [w, 0, 0.012 * d], 1, 1, c.dark);
  put(body, [-0.46, 0.46], [0.67, 0.85], [-0.45, -0.42], c.base);
  put(body, [-0.5, 0.5], [0.85, 0.88], [-0.5, -0.25], c.base);
  put(body, [-0.46, 0.46], [0.12, 0.15], [-0.4, 0.4], c.base);
  body.frustum([-0.25 * w, yt + 2 * skin + 0.04 * h, 0.05 * d], [0.35 * w, 0.08 * h, 0.5 * d], [0.12 * w, 0.15 * d], soil);
  const r = Math.min(0.07, 0.05 * w, 0.14 * d);
  const ph = Math.min(0.12, 0.1 * h);
  [0.1, 0.22, 0.34].forEach((x, i) => {
    const ys = pot(body, x * w, 0.12 * d, yt + 2 * skin, r, ph, terracotta, 6);
    if (i === 1) mound(body, x * w, 0.12 * d, ys, 1.4 * r, Math.min(0.1, 0.08 * h));
  });
  const tt = Math.min(0.004, 0.01 * h);
  body.box([0.05 * w, yt + 2 * skin + tt / 2, -0.28 * d], [0.08 * w, tt, 0.06 * d], steel);
  rod(body, [0.09 * w, yt + 2 * skin + 0.012, -0.28 * d], [0.2 * w, yt + 2 * skin + 0.012, -0.28 * d], Math.min(0.012, 0.03 * d), wood);
  const yS = y0 + 0.88 * h;
  for (const x of [-0.3, -0.15]) pot(body, x * w, -0.38 * d, yS, Math.min(0.05, 0.1 * d, 0.07 * w), Math.min(0.08, 0.09 * h), terracotta, 6);
  const ys0 = y0 + 0.15 * h;
  const rt = Math.min(0.08, 0.06 * w, 0.18 * d);
  body.prism([-0.25 * w, 0, 0], 1, ys0, ys0 + 0.25 * h, 0.72 * rt, 8, terracotta, 0.92 * rt);
  for (let k = 0; k < 4; k++) body.prism([-0.25 * w, 0, 0], 1, ys0 + (0.04 + 0.055 * k) * h, ys0 + (0.065 + 0.055 * k) * h, (0.8 + 0.035 * k) * rt, 8, terracotta);
};

/** Bags of potting compost: two lying side by side, one across on top and open, a little spill. */
const soilBags: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const band = rgb('#7a4e2d');
  const bag = (x0: number, x1: number, ya: number, yb: number, z0: number, z1: number, open: boolean) => {
    const [cx, bw] = [(x0 + x1) / 2 * w, (x1 - x0) * w];
    const [cy, bh] = [y0 + (ya + yb) / 2 * h, (yb - ya) * h];
    const [cz, bd] = [(z0 + z1) / 2 * d, (z1 - z0) * d];
    body.frustum([cx, cy, cz], [bw, bh, bd], [0.88 * bw, 0.85 * bd], c.base);
    // Print on the sloping front: a brown band and a white label with a leaf.
    const n: Vec3 = [0, 0.075 * bd, bh];
    const len = Math.hypot(n[1], n[2]);
    const nn: Vec3 = [0, n[1] / len, n[2] / len];
    const at = (x: number, t: number, lift: number): Vec3 => [cx + x, cy - bh / 2 + t * bh + nn[1] * lift, cz + bd / 2 * (1 - 0.15 * t) + nn[2] * lift];
    const strip = (t0: number, t1: number, xw: number, lift: number, col: RGB) => body.quad(at(-xw, t0, lift), at(xw, t0, lift), at(xw, t1, lift), at(-xw, t1, lift), col, nn);
    strip(0.25, 0.75, 0.4 * bw, skin, band);
    strip(0.35, 0.65, 0.15 * bw, 2 * skin, white);
    strip(0.42, 0.58, 0.05 * bw, 3 * skin, leaf);
    const top = cy + bh / 2 + skin;
    if (open) body.face([cx, top, cz], [0.6 * bw, 0, 0.5 * bd], 1, 1, soil);
    else body.face([cx, top, cz], [0.7 * bw, 0, 0.12 * bd], 1, 1, band);
  };
  bag(-0.5, -0.01, 0, 0.45, -0.5, 0.3, false);
  bag(0.01, 0.5, 0, 0.45, -0.5, 0.3, false);
  bag(-0.4, 0.35, 0.45, 0.88, -0.42, 0.22, true);
  body.frustum([0.2 * w, y0 + 0.04 * h, 0.4 * d], [0.3 * w, 0.08 * h, 0.18 * d], [0.1 * w, 0.06 * d], soil);
};

/** Terracotta pots: a tower of nested pots, one lying on its side, a stack of saucers. */
const terracottaPots: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(0.11, 0.24 * Math.min(w, d), 0.3 * h);
  const [xt, zt] = [-0.2 * w, -0.15 * d];
  const bodyR = (f: number) => 0.65 * r + 0.2 * r * f / 0.85;
  body.prism([xt, 0, zt], 1, y0, y0 + 0.85 * h, 0.65 * r, 8, c.base, 0.85 * r);
  for (let k = 0; k < 4; k++) {
    const f = 0.2 + 0.17 * k;
    body.prism([xt, 0, zt], 1, y0 + f * h, y0 + (f + 0.06) * h, bodyR(f + 0.06) + 0.08 * r, 8, c.base);
  }
  body.prism([xt, 0, zt], 1, y0 + 0.85 * h, y0 + 0.92 * h, 0.95 * r, 8, c.base);
  body.disc([xt, y0 + 0.92 * h + skin, zt], 1, 0.78 * r, 8, c.dark, 1);
  const r2 = Math.min(0.08, 0.18 * Math.min(w, d), 0.25 * h);
  const yl = y0 + 0.88 * r2;
  const zl = 0.5 * d - 0.95 * r2;
  body.prism([0, yl, zl], 0, 0, 0.3 * w, 0.6 * r2, 8, c.base, 0.8 * r2);
  body.prism([0, yl, zl], 0, 0.3 * w, 0.35 * w, 0.88 * r2, 8, c.base);
  body.disc([0.35 * w + skin, yl, zl], 0, 0.7 * r2, 8, c.dark, 1);
  const r3 = Math.min(0.08, 0.18 * Math.min(w, d));
  for (let k = 0; k < 3; k++) body.prism([0.22 * w, 0, -0.25 * d], 1, y0 + 0.04 * k * h, y0 + 0.04 * (k + 1) * h, r3 * (1 - 0.04 * k), 8, k % 2 ? c.light : c.base, r3 * (1.04 - 0.04 * k));
};

/** Raised wooden bed: plank walls, corner posts, soil, two rows of lettuces and a row of carrot tops. */
const raisedBed: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const tx = Math.min(0.05, 0.08 * d, 0.08 * w) / w;
  const tz = Math.min(0.05, 0.08 * d, 0.08 * w) / d;
  const ox = 0.5 - 1.5 * skin / w;
  const oz = 0.5 - 1.5 * skin / d;
  for (const s of [-1, 1]) {
    put(body, [-ox, ox], [0, 0.9], mirrored(s, oz - tz, oz), c.base);
    put(body, mirrored(s, ox - tx, ox), [0, 0.9], [-oz, oz], c.base);
    for (const sz of [-1, 1]) put(body, mirrored(s, ox - 2 * tx, ox - tx), [0.01, 0.96], mirrored(sz, oz - 2 * tz, oz - tz), c.dark);
  }
  for (const y of [0.3, 0.6]) {
    body.face([0, y0 + y * h, oz * d + skin], [2 * ox * w, 0.012 * h, 0], 2, 1, c.dark);
    for (const s of [-1, 1]) body.face([s * (ox * w + skin), y0 + y * h, 0], [0, 0.012 * h, 2 * oz * d], 0, s as 1 | -1, c.dark);
  }
  put(body, [-ox + tx, ox - tx], [0, 0.82], [-oz + tz, oz - tz], soil);
  const ys = y0 + 0.82 * h;
  const s = Math.min(0.18, 0.12 * w, 0.25 * d);
  const lh = Math.min(0.15, 0.16 * h);
  for (const z of [-0.2, 0.06]) for (const x of [-0.33, -0.11, 0.11, 0.33]) mound(body, x * w, z * d, ys, s, lh);
  for (let k = 0; k < 6; k++) {
    const x = (-0.35 + 0.14 * k) * w;
    const z = 0.3 * d;
    const r = Math.min(0.012, 0.03 * d, 0.02 * w);
    body.disc([x, ys + skin, z], 1, r, 6, rgb('#e07b2a'), 1);
    flatQuad(body, x - 1.5 * r, z, ys + 2 * skin, 2.5 * r, r, 0.5, leafLight, true);
    flatQuad(body, x + 1.5 * r, z, ys + 2 * skin, 2.5 * r, r, -0.5, leafLight, true);
  }
};

/** Hydroponic rack: four PVC gutters on a frame, lettuces in their net pots, reservoir, pump riser and returns. */
const hydroponicRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.46, 0.5), [0, 1], mirrored(sz, 0.42, 0.5), c.dark);
  const levels = [0.3, 0.48, 0.66, 0.84];
  const s = Math.min(0.12, 0.1 * w, 0.24 * d);
  const lh = Math.min(0.12, 0.07 * h);
  levels.forEach((l, k) => {
    for (const sx of [-1, 1]) put(body, mirrored(sx, 0.46, 0.5), [l - 0.015, l], [-0.42, 0.42], c.dark);
    put(body, [-0.49, 0.49], [l, l + 0.05], [-0.07, 0.07], white);
    const yt = y0 + (l + 0.05) * h;
    for (let i = 0; i < 4; i++) {
      const x = (-0.33 + 0.22 * i) * w;
      body.prism([x, 0, 0], 1, yt + skin, yt + lh, 0.3 * s, 5, (i + k) % 2 ? leaf : leafLight, 0.55 * s);
    }
  });
  put(body, [-0.4, 0.1], [0, 0.18], [-0.35, 0.35], c.base);
  put(body, [-0.38, 0.08], [0.18, 0.2], [-0.33, 0.33], c.light);
  const half = Math.min(0.01, 0.015 * w, 0.03 * d);
  const yTank = y0 + 0.2 * h;
  const yLvl = (k: number) => y0 + (levels[k]! + 0.025) * h;
  rod(body, [0, yTank, 0.15 * d], [0.42 * w, yTank, 0.15 * d], half, black);
  rod(body, [0.42 * w, yTank, 0.15 * d], [0.42 * w, yLvl(3), 0.15 * d], half, black);
  rod(body, [0.42 * w, yLvl(3), 0.15 * d], [0.42 * w, yLvl(3), 0], half, black);
  for (let k = 3; k > 0; k--) {
    const x = (k % 2 ? -0.43 : 0.36) * w;
    rod(body, [x, yLvl(k), 0], [x, yLvl(k - 1), 0], half, c.light);
  }
  rod(body, [-0.3 * w, yLvl(0), 0], [-0.3 * w, yTank, 0], half, c.light);
};

/** Horticultural LED lamp hung from the ceiling: housing, driver, three LED bars that light magenta. */
const growLamp: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.06, 0.16], [-0.5, 0.5], c.base);
  put(body, [-0.15, 0.15], [0.16, 0.24], [-0.3, 0.3], c.dark);
  for (const z of [-0.3, 0, 0.3]) {
    put(body, [-0.46, 0.46], [0.03, 0.06], [z - 0.08, z + 0.08], darkSteel);
    lamp.face([0, y0 + 0.03 * h - skin, z * d], [0.9 * w, 0, 0.14 * d], 1, -1, growLed);
  }
  const half = Math.min(0.003, 0.01 * w, 0.02 * d);
  for (const sx of [-1, 1]) {
    put(body, mirrored(sx, 0.36, 0.44), [0.96, 1], [-0.2, 0.2], white);
    const hook: Vec3 = [sx * 0.4 * w, y0 + 0.36 * h, 0];
    for (const sz of [-1, 1]) rod(body, [sx * 0.45 * w, y0 + 0.16 * h, sz * 0.4 * d], hook, half, steel);
    rod(body, hook, [sx * 0.4 * w, y0 + 0.96 * h, 0], half, steel);
  }
};

/** Climate controller on the wall: lit screen with temperature and humidity, three buttons. */
const climateController: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.2], c.base);
  const z = 0.2 * d + skin;
  lamp.face([0, y0 + 0.62 * h, z], [0.84 * w, 0.56 * h, 0], 2, 1, rgb('#1f3b2a'));
  const glow = rgb('#8ff0a8');
  const cw = Math.min(0.1 * w, 0.12 * h);
  const ch = 0.18 * h;
  for (const [row, value] of [[0.75, '24'], [0.49, '68']] as const) {
    const y = y0 + row * h;
    digit(lamp, value[0]!, 0.06 * w, y, cw, ch, 0.22 * cw, z + skin, glow);
    digit(lamp, value[1]!, 0.06 * w + 1.5 * cw, y, cw, ch, 0.22 * cw, z + skin, glow);
  }
  const ix = -0.25 * w;
  stroke(lamp, [ix, y0 + 0.7 * h], [ix, y0 + 0.82 * h], 0.03 * w, z + skin, glow);
  lamp.face([ix, y0 + 0.69 * h, z + skin], [0.06 * w, 0.05 * h, 0], 2, 1, glow);
  const dy = y0 + 0.49 * h;
  const dr = Math.min(0.04 * w, 0.06 * h);
  lamp.quad([ix, dy + 1.6 * dr, z + skin], [ix - dr, dy, z + skin], [ix, dy - dr, z + skin], [ix + dr, dy, z + skin], glow, [0, 0, 1]);
  [rgb('#c9ced2'), rgb('#c9ced2'), rgb('#2e9e5b')].forEach((col, i) =>
    body.disc([(-0.25 + 0.25 * i) * w, y0 + 0.17 * h, z], 2, Math.min(0.06 * w, 0.07 * h), 8, col, 1));
};

/** Wheelbarrow full of soil: steel tray, wheel with its hub, tube frame, legs and grips. */
const wheelbarrow: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const R = Math.min(0.17, 0.15 * d, 0.28 * h);
  const zw = 0.5 * d - R;
  const wh = Math.min(0.04, 0.08 * w);
  body.prism([0, y0 + R, zw], 0, -wh, wh, R, 12, black);
  for (const s of [-1, 1]) body.disc([s * (wh + skin), y0 + R, zw], 0, 0.4 * R, 8, galv, s as 1 | -1);
  body.frustum([0, y0 + 0.65 * h, 0.05 * d], [0.5 * w, 0.46 * h, 0.45 * d], [0.96 * w, 0.8 * d], c.base, [0, 0.05 * d]);
  const yt = y0 + 0.88 * h;
  body.face([0, yt + skin, 0.1 * d], [0.86 * w, 0, 0.7 * d], 1, 1, soil);
  body.frustum([0, yt + skin + 0.03 * h, 0.08 * d], [0.6 * w, 0.06 * h, 0.5 * d], [0.3 * w, 0.25 * d], soil);
  const half = Math.min(0.012, 0.03 * w, 0.02 * h);
  rod(body, [-0.12 * w, y0 + R, zw], [0.12 * w, y0 + R, zw], half, galv);
  for (const s of [-1, 1]) {
    const knee: Vec3 = [s * 0.3 * w, y0 + 0.4 * h, -0.15 * d];
    const end: Vec3 = [s * (0.5 * w - 2 * half), y0 + 0.5 * h, -0.5 * d + 2 * half];
    rod(body, [s * 0.12 * w, y0 + R, zw], knee, half, galv);
    rod(body, knee, end, half, galv);
    const grip: Vec3 = [end[0] - s * 0.03 * w, end[1] - 0.02 * h, end[2] + 0.15 * d];
    rod(body, grip, end, 1.4 * half, black);
    rod(body, knee, [s * 0.3 * w, y0 + half, -0.25 * d], half, galv);
  }
};

/** Garden tools on a wall board: rake, spade, fork and hoe hung on a rail. */
const gardenToolsRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.1, 0.9], [-0.5, -0.2], c.base);
  put(body, [-0.48, 0.48], [0.8, 0.84], [-0.2, 0.05], darkSteel);
  const half = Math.min(0.015, 0.02 * w, 0.1 * d);
  const z = 0.05 * d + half;
  const ash = rgb('#d9b77e');
  const handle = (x: number, from: number) => rod(body, [x, y0 + from * h, z], [x, y0 + 0.95 * h, z], half, ash);
  const plate = (x: number, y: number, sx: number, sy: number) => body.box([x, y0 + y * h, z], [sx, sy * h, Math.min(0.01, 2 * half)], steel);
  // Rake.
  let x = -0.36 * w;
  handle(x, 0.25);
  plate(x, 0.235, 0.2 * w, 0.03);
  for (let k = 0; k < 5; k++) plate(x + (k - 2) * 0.045 * w, 0.185, Math.min(0.008, 0.01 * w), 0.07);
  // Spade.
  x = -0.12 * w;
  handle(x, 0.35);
  plate(x, 0.95, 0.08 * w, 0.02);
  plate(x, 0.24, 0.18 * w, 0.26);
  plate(x, 0.355, 0.15 * w, 0.015);
  // Fork.
  x = 0.12 * w;
  handle(x, 0.36);
  plate(x, 0.345, 0.13 * w, 0.025);
  for (let k = 0; k < 4; k++) plate(x + (k - 1.5) * 0.04 * w, 0.23, Math.min(0.01, 0.012 * w), 0.21);
  // Hoe.
  x = 0.36 * w;
  handle(x, 0.2);
  plate(x, 0.17, 0.16 * w, 0.08);
};

/** Tomato plant in a big pot: three tied canes, zigzag stem, leaves, ripe and green tomatoes. */
const tomatoPlant: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = Math.min(0.2, 0.4 * Math.min(w, d));
  const ys = pot(body, 0, 0, y0, r, Math.min(0.3, 0.22 * h), black, 10);
  const half = Math.min(0.006, 0.01 * w, 0.01 * d);
  for (let k = 0; k < 3; k++) {
    const a = 2 * Math.PI * k / 3 + 0.3;
    rod(body, [0.5 * r * Math.cos(a), ys - 0.02 * h, 0.5 * r * Math.sin(a)], [0.12 * r * Math.cos(a), h / 2 - 2 * half, 0.12 * r * Math.sin(a)], half, sand);
  }
  const H = h / 2 - ys;
  const stem: Vec3[] = [[0, ys, 0], [0.1 * w, ys + 0.25 * H, 0.05 * d], [-0.05 * w, ys + 0.5 * H, -0.05 * d], [0.05 * w, ys + 0.75 * H, 0.05 * d], [0, ys + 0.93 * H, 0]];
  const sh = Math.min(0.008, 0.015 * w, 0.015 * d);
  for (let k = 0; k < 4; k++) rod(body, stem[k]!, stem[k + 1]!, sh, leaf);
  const len = Math.min(0.12, 0.2 * Math.min(w, d));
  const lw = Math.min(0.06, 0.1 * Math.min(w, d));
  [[1, 0.4, 0.3], [1, 3.2, 0.2], [2, 1.8, 0.35], [2, 4.6, 0.25], [3, 0.9, 0.3], [3, 3.9, 0.2], [4, 2.5, -0.15], [4, 5.4, -0.25]].forEach(([k, heading, tilt], i) =>
    leafPlate(body, stem[k!]!, heading!, tilt!, len, lw, i % 2 ? leaf : leafLight));
  const tr = Math.min(0.03, 0.06 * Math.min(w, d));
  const fruits: [number, number, number, RGB][] = [
    [0.1, 0.18, 0.12, tomato], [0.16, 0.14, 0.06, tomato], [0.05, 0.13, 0.12, rgb('#7fae3a')],
    [-0.1, 0.42, -0.08, tomato], [-0.13, 0.38, 0.0, rgb('#e86a2a')], [0.08, 0.66, 0.1, rgb('#7fae3a')], [0.12, 0.7, 0.02, tomato],
  ];
  for (const [fx, fy, fz, col] of fruits) body.sphere([fx * w, ys + fy * H, fz * d], tr, 6, 3, () => col);
};

/** Slatted wooden compost bin: corner posts, slats (the top front one removed), compost and peelings, a fork stuck in. */
const compostBin: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.44, 0.5), [0, 1], mirrored(sz, 0.44, 0.5), c.dark);
  for (let k = 0; k < 4; k++) {
    const y: [number, number] = [0.05 + 0.23 * k, 0.22 + 0.23 * k];
    for (const s of [-1, 1]) {
      if (!(s > 0 && k === 3)) put(body, [-0.47, 0.47], y, mirrored(s, 0.45, 0.49), c.base);
      put(body, mirrored(s, 0.45, 0.49), y, [-0.47, 0.47], c.base);
    }
  }
  put(body, [-0.44, 0.44], [0, 0.72], [-0.44, 0.44], soil);
  const yc = y0 + 0.72 * h + skin;
  const scraps: [number, number, RGB][] = [[-0.2, 0.1, leafLight], [0.15, -0.2, rgb('#c9a24a')], [0.05, 0.25, rgb('#e07b2a')], [-0.25, -0.25, leaf], [0.28, 0.05, leafLight], [-0.05, -0.05, rgb('#c9a24a')]];
  scraps.forEach(([x, z, col], i) => flatQuad(body, x * w, z * d, yc, Math.min(0.05 * w, 0.05 * d), 0.03 * Math.min(w, d), i, col, true));
  const half = Math.min(0.012, 0.02 * w, 0.02 * d);
  const top: Vec3 = [0.25 * w, h / 2 - 2 * half, -0.05 * d];
  rod(body, [0.1 * w, y0 + 0.6 * h, 0.05 * d], top, half, wood);
  body.box([top[0], top[1], top[2]], [0.08 * w, 2 * half, 2 * half], black);
};

/** Rain barrel on blocks: ribbed drum, lid with the downpipe, brass tap, sight tube showing the level. */
const rainBarrel: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const s of [-1, 1]) put(body, mirrored(s, 0.05, 0.4), [0, 0.2], [-0.4, 0.4], rgb('#8f969b'));
  const R = 0.42 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0 + 0.2 * h, y0 + 0.92 * h, R, 10, c.base);
  for (const f of [0.4, 0.7]) body.prism([0, 0, 0], 1, y0 + f * h, y0 + (f + 0.03) * h, 1.04 * R, 10, c.dark);
  body.prism([0, 0, 0], 1, y0 + 0.92 * h, y0 + 0.95 * h, 1.03 * R, 10, c.dark);
  const hp = Math.min(0.03, 0.06 * w, 0.06 * d);
  rod(body, [0.15 * w, y0 + 0.94 * h, -0.15 * d], [0.15 * w, h / 2 - 2 * hp, -0.15 * d], hp, galv);
  body.disc([-0.1 * w, y0 + 0.95 * h + skin, 0.1 * d], 1, 0.3 * R, 8, black, 1);
  const ht = Math.min(0.01, 0.02 * h, 0.03 * d);
  const yTap = y0 + 0.28 * h;
  rod(body, [0, yTap, 0.9 * R], [0, yTap, 0.5 * d - 2 * ht], ht, rgb('#c9a227'));
  body.box([0, yTap + 2 * ht, 0.9 * R + 0.5 * (0.5 * d - 2 * ht - 0.9 * R)], [4 * ht, 1.5 * ht, 1.5 * ht], alarmRed);
  const a = -Math.PI / 4;
  const rt = R + Math.min(0.03, 0.06 * Math.min(w, d));
  const [tx, tz] = [rt * Math.sin(a), rt * Math.cos(a)];
  const hs = Math.min(0.008, 0.015 * Math.min(w, d));
  const yLevel = y0 + 0.62 * h;
  rod(body, [tx, y0 + 0.25 * h, tz], [tx, yLevel, tz], hs, water);
  rod(body, [tx, yLevel, tz], [tx, y0 + 0.88 * h, tz], hs, frosted);
  for (const f of [0.3, 0.84]) rod(body, [tx, y0 + f * h, tz], [0.9 * R * Math.sin(a), y0 + f * h, 0.9 * R * Math.cos(a)], 0.7 * hs, darkSteel);
};

/** Seed cabinet: sixteen labelled drawers with a colour tag per vegetable, one pulled out with seed packets. */
const seedCabinet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.15, 1], [-0.5, 0.3], c.base);
  put(body, [-0.47, 0.47], [0, 0.15], [-0.45, 0.25], c.dark);
  const tags = [tomato, rgb('#e07b2a'), leafLight, rgb('#7d5ba6'), rgb('#e985b8'), rgb('#e2b13c'), rgb('#3d6b35'), rgb('#9b2d5a')];
  const z = 0.3 * d;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = (-0.375 + 0.25 * i) * w;
    const y = y0 + (0.27 + 0.2 * j) * h;
    const tag = tags[(i * 3 + j * 5) % tags.length]!;
    if (i === 2 && j === 1) {
      body.face([x, y, z + skin], [0.23 * w, 0.18 * h, 0], 2, 1, black);
      const yb = y - 0.09 * h;
      body.box([x, yb + 0.01 * h, 0.38 * d], [0.21 * w, 0.02 * h, 0.16 * d], c.light);
      for (const s of [-1, 1]) body.box([x + s * 0.105 * w, yb + 0.06 * h, 0.38 * d], [0.01 * w, 0.1 * h, 0.16 * d], c.light);
      const zf = 0.5 * d - skin - 0.0001;
      body.box([x, yb + 0.09 * h, zf - 0.015 * d], [0.23 * w, 0.18 * h, 0.03 * d], c.light);
      [tag, tags[3]!, tags[5]!].forEach((col, k) => body.box([x + (k - 1) * 0.06 * w, yb + 0.02 * h + 0.06 * h, (0.33 + 0.045 * k) * d], [0.05 * w, 0.12 * h, 0.01 * d], col));
      body.face([x, y + 0.04 * h, zf + skin], [0.12 * w, 0.05 * h, 0], 2, 1, white);
      continue;
    }
    body.face([x, y, z + skin], [0.23 * w, 0.18 * h, 0], 2, 1, c.light);
    body.face([x, y + 0.04 * h, z + 2 * skin], [0.14 * w, 0.05 * h, 0], 2, 1, white);
    body.face([x - 0.05 * w, y + 0.04 * h, z + 3 * skin], [0.025 * w, 0.03 * h, 0], 2, 1, tag);
    body.face([x, y - 0.045 * h, z + 2 * skin], [0.06 * w, 0.02 * h, 0], 2, 1, c.dark);
  }
};

/** Greenhouse circulation fan: square housing, motor on its struts, three blades, front guard grid. */
const greenhouseFan: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.92, 1], [-0.5, 0.5], c.base);
  put(body, [-0.5, 0.5], [0, 0.08], [-0.5, 0.5], c.base);
  for (const s of [-1, 1]) put(body, mirrored(s, 0.42, 0.5), [0.08, 0.92], [-0.5, 0.5], c.base);
  put(body, [-0.42, 0.42], [0.47, 0.53], [-0.4, -0.3], c.dark);
  put(body, [-0.03, 0.03], [0.08, 0.92], [-0.4, -0.3], c.dark);
  const yc = y0 + 0.5 * h;
  const rm = Math.min(0.06, 0.12 * w, 0.12 * h);
  body.prism([0, yc, 0], 2, -0.3 * d, 0.1 * d, rm, 8, darkSteel);
  body.prism([0, yc, 0], 2, 0.1 * d, 0.16 * d, 0.5 * rm, 8, c.light);
  const L = (Math.min(0.42 * w, 0.42 * h) - 0.5 * rm - 0.03 * Math.min(w, h)) / 2;
  const p = 0.5;
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + 2 * Math.PI * k / 3;
    const u: Vec3 = [Math.cos(a), Math.sin(a), 0];
    const v: Vec3 = [-Math.sin(a) * Math.cos(p), Math.cos(a) * Math.cos(p), Math.sin(p)];
    const n: Vec3 = [Math.sin(a) * Math.sin(p), -Math.cos(a) * Math.sin(p), Math.cos(p)];
    const r0 = 0.5 * rm + L;
    body.orientedBox([u[0] * r0, yc + u[1] * r0, 0.13 * d], [u, v, n], [L, Math.min(0.06 * h, 0.4 * L), 0.004], c.light);
  }
  const zg = 0.5 * d - skin;
  for (let k = -2; k <= 2; k++) {
    stroke(body, [k * 0.16 * w, y0 + 0.08 * h], [k * 0.16 * w, y0 + 0.92 * h], 0.01 * w, zg, darkSteel);
    stroke(body, [-0.42 * w, yc + k * 0.16 * h], [0.42 * w, yc + k * 0.16 * h], 0.01 * h, zg, darkSteel);
  }
};

/** Plant trolley on casters: galvanised base, two wire shelves, push bars, sixteen potted plants, some in flower. */
const plantTrolley: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.05, 0.03 * h, 0.08 * Math.min(w, d));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.prism([0, y0 + r, sz * (0.42 * d)], 0, sx * 0.4 * w - 0.4 * r, sx * 0.4 * w + 0.4 * r, r, 6, black);
  const b0 = 2 * r / h;
  put(body, [-0.5, 0.5], [b0, b0 + 0.025], [-0.5, 0.5], c.base);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.42, 0.48), [b0 + 0.025, 1], mirrored(sz, 0.44, 0.5), c.base);
  const shelves = [0.4, 0.68];
  for (const s of shelves) put(body, [-0.47, 0.47], [s, s + 0.012], [-0.47, 0.47], c.light);
  const half = Math.min(0.012, 0.02 * w, 0.02 * d);
  for (const sz of [-1, 1]) rod(body, [-0.45 * w, h / 2 - 2 * half, sz * 0.47 * d], [0.45 * w, h / 2 - 2 * half, sz * 0.47 * d], half, black);
  const ps = Math.min(0.17, 0.36 * w, 0.3 * d);
  const levels: [number, number[]][] = [[b0 + 0.025, [-0.25, 0.25]], [0.412, [-0.25, 0.25]], [0.692, [0]]];
  levels.forEach(([lv, zs], k) => {
    const yl = y0 + lv * h;
    const room = (k < 2 ? (shelves[k]! - lv) : (1 - lv)) * h - 0.03 * h;
    const ph = Math.min(0.14, 0.4 * room);
    const fh = Math.min(0.22, room - ph);
    for (const sx of [-1, 1]) for (const zf of zs) {
      const x = sx * 0.22 * w;
      const z = zf * d;
      body.frustum([x, yl + ph / 2, z], [0.8 * ps, ph, 0.8 * ps], [ps, ps], black);
      const i = k + (sx > 0 ? 1 : 0) + Math.round(zf * 3);
      mound(body, x, z, yl + ph, 1.5 * ps, fh);
      if (i % 3 === 0) flatQuad(body, x, z, yl + ph + fh + skin, 0.3 * ps, 0.3 * ps, 0.4, flower, true);
    }
  });
};

/** Nutrient station: solution tank with a sight tube, wall panel with three dosing pumps and a lit pH display, bottles. */
const nutrientTank: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const R = Math.min(0.2, 0.3 * w, 0.4 * d);
  const xt = -0.5 * w + R + 0.01 * w;
  const zt = 0.05 * d;
  body.prism([xt, 0, zt], 1, y0, y0 + 0.75 * h, R, 10, rgb('#dfe6e8'));
  body.prism([xt, 0, zt], 1, y0 + 0.75 * h, y0 + 0.78 * h, 0.45 * R, 8, c.dark);
  const hs = Math.min(0.006, 0.015 * Math.min(w, d));
  const tz = zt + R + 0.02 * d;
  rod(body, [xt, y0 + 0.05 * h, tz], [xt, y0 + 0.45 * h, tz], hs, water);
  rod(body, [xt, y0 + 0.45 * h, tz], [xt, y0 + 0.72 * h, tz], hs, frosted);
  for (const f of [0.08, 0.7]) rod(body, [xt, y0 + f * h, tz], [xt, y0 + f * h, zt + 0.9 * R], 0.7 * hs, darkSteel);
  put(body, [0.28, 0.34], [0, 0.35], [-0.5, -0.4], c.dark);
  put(body, [0.1, 0.5], [0.35, 0.95], [-0.5, -0.42], c.base);
  const pumps = [0.17, 0.3, 0.43];
  pumps.forEach((px) => {
    put(body, [px - 0.05, px + 0.05], [0.48, 0.62], [-0.42, -0.25], c.light);
    body.disc([px * w, y0 + 0.56 * h, -0.25 * d + skin], 2, Math.min(0.03, 0.04 * w, 0.04 * h), 8, darkSteel, 1);
    lamp.face([(px + 0.03) * w, y0 + 0.5 * h, -0.25 * d + skin], [0.015 * w, 0.015 * h, 0], 2, 1, rgb('#3fdc6a'));
    rod(body, [px * w, y0 + 0.62 * h, -0.33 * d], [xt + 0.3 * R, y0 + 0.78 * h, zt], Math.min(0.004, 0.01 * w), frosted);
  });
  put(body, [0.15, 0.47], [0.74, 0.9], [-0.42, -0.32], darkSteel);
  const zs = -0.32 * d + skin;
  lamp.face([0.31 * w, y0 + 0.82 * h, zs], [0.28 * w, 0.12 * h, 0], 2, 1, rgb('#123a4a'));
  const cw = Math.min(0.05 * w, 0.06 * h);
  const glow = rgb('#7fe3ff');
  digit(lamp, '6', 0.26 * w, y0 + 0.82 * h, cw, 0.08 * h, 0.22 * cw, zs + skin, glow);
  lamp.face([0.26 * w + 0.9 * cw, y0 + 0.785 * h, zs + skin], [0.2 * cw, 0.2 * cw, 0], 2, 1, glow);
  digit(lamp, '2', 0.26 * w + 1.8 * cw, y0 + 0.82 * h, cw, 0.08 * h, 0.22 * cw, zs + skin, glow);
  const br = Math.min(0.04, 0.06 * w, 0.08 * d);
  [[0.18, rgb('#2a6fb8')], [0.31, rgb('#c0392b')], [0.44, rgb('#e2b13c')]].forEach(([bx, col]) => {
    const x = (bx as number) * w;
    body.prism([x, 0, 0.25 * d], 1, y0, y0 + 0.2 * h, br, 6, col as RGB);
    body.prism([x, 0, 0.25 * d], 1, y0 + 0.2 * h, y0 + 0.24 * h, 0.4 * br, 6, white);
    rod(body, [x, y0 + 0.24 * h, 0.25 * d], [x, y0 + 0.48 * h, -0.3 * d], Math.min(0.004, 0.01 * w), frosted);
  });
};

export const decorLot16Builders = {
  'grow-shelf': growShelf, 'seedling-tray': seedlingTray, 'watering-can': wateringCan, 'hose-reel': hoseReel,
  'potting-bench': pottingBench, 'soil-bags': soilBags, 'terracotta-pots': terracottaPots, 'raised-bed': raisedBed,
  'hydroponic-rack': hydroponicRack, 'grow-lamp': growLamp, 'climate-controller': climateController, wheelbarrow,
  'garden-tools-rack': gardenToolsRack, 'tomato-plant': tomatoPlant, 'compost-bin': compostBin, 'rain-barrel': rainBarrel,
  'seed-cabinet': seedCabinet, 'greenhouse-fan': greenhouseFan, 'plant-trolley': plantTrolley, 'nutrient-tank': nutrientTank,
} satisfies Partial<Record<KitAssetId, Builder>>;
