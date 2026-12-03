import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  black, caster, darkSteel, digit, fitted, glass, paper, rod, shades, skin, steel, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 18 of the decor kit (docs/38): staff quarters, a dormitory and its laundry room.
 * Same rules as the rest of the kit (ADR 0045): front is +z, the entity box is centred on the origin,
 * flat details sit `skin` proud of their support, nothing floats. Fabric is faceted and opaque.
 */

const mattress = rgb('#d8dde0');
const navy = rgb('#2f4a6b');
const blanketRed = rgb('#8e3b3b');
const denim = rgb('#3a5f8a');
const towelYellow = rgb('#e2b13c');
const towelBlue = rgb('#5f8fb8');
const orange = rgb('#e8742a');
const red = rgb('#c0392b');
const leather = rgb('#8a4b2a');
const chrome = rgb('#a9b3b8');
const lcd = rgb('#123a2a');
const lcdInk = rgb('#7dffb0');
const ink = rgb('#3a3f44');

/** Corner and centre helpers for symmetric parts: ±(a..b) on one axis. */
const mirrored = (s: number, a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);

/** A short line of fake handwriting or print: a few dark strokes on a label facing +z. */
function textLines(m: Mesher, x: number, y: number, z: number, width: number, height: number, lines: number, color: RGB) {
  for (let k = 0; k < lines; k++) {
    const yy = y + height / 2 - (k + 0.5) * height / lines;
    m.face([x - 0.08 * width * (k % 2), yy, z], [width * (k % 2 ? 0.75 : 0.9), 0.35 * height / lines, 0], 2, 1, color);
  }
}

// ——— Dormitory ———

/** Steel bunk bed: corner posts, two frames with mattresses, pillows and folded-back blankets, guard rail, ladder. */
const bunkBed: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const pw = Math.min(0.04, 0.06 * w);
  const pd = Math.min(0.04, 0.06 * d);
  const rh = Math.min(0.05, 0.04 * h);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.box([sx * (w / 2 - pw / 2), 0, sz * (d / 2 - pd / 2)], [pw, h, pd], c.base);
  const side = (y: number, s: number, xb: number, xe: number) => body.box([(xb + xe) / 2, y, s * (d / 2 - pd / 2)], [xe - xb, rh, pd], c.base);
  const ends = (y: number) => {
    for (const s of [-1, 1]) body.box([s * (w / 2 - pw / 2), y, 0], [pw, rh, d - 2 * pd], c.base);
  };
  const mh = Math.min(0.14, 0.08 * h);
  const bed = (y: number, blanket: RGB) => {
    for (const s of [-1, 1]) side(y, s, -w / 2 + pw, w / 2 - pw);
    ends(y);
    // Plywood deck between the rails, the mattress lying on it.
    body.box([0, y - rh / 4, 0], [w - 2 * pw, rh / 2, d - 2 * pd], c.dark);
    const top = y + mh;
    body.box([0, (y + top) / 2, 0], [w - 2 * pw - 2 * skin, mh, d - 2 * pd - 2 * skin], mattress);
    const xb = -0.15 * w;
    const xe = w / 2 - pw;
    const bt = Math.min(0.03, 0.02 * h);
    body.box([(xb + xe) / 2, top - mh / 4 + bt / 2, 0], [xe - xb, mh / 2 + bt, d - 2 * pd], blanket);
    body.face([xb + 0.04 * w, top + bt + skin, 0], [0.06 * w, 0, d - 2 * pd - 0.01], 1, 1, white);
    const pl = Math.min(0.35, 0.16 * w);
    const ph = Math.min(0.06, 0.04 * h);
    body.box([-w / 2 + pw + 0.02 * w + pl / 2, top + ph / 2, 0], [pl, ph, 0.6 * (d - 2 * pd)], white);
  };
  const yUp = y0 + 0.62 * h;
  bed(y0 + 0.2 * h, navy);
  bed(yUp, blanketRed);
  // Guard rails around the top bunk: full length at the back and the ends, on the front up to the ladder.
  const xg = 0.3 * w;
  for (const y of [y0 + 0.81 * h, h / 2 - rh / 2]) {
    side(y, -1, -w / 2 + pw, w / 2 - pw);
    side(y, 1, -w / 2 + pw, xg - pw / 2);
    ends(y);
  }
  body.box([xg, (yUp + rh / 2 + h / 2) / 2, d / 2 - pd / 2], [pw, h / 2 - yUp - rh / 2, pd], c.base);
  // Ladder hooked over the top rail, rungs evenly spaced up to it.
  const half = Math.min(0.012, 0.3 * pd, 0.01 * h);
  const zl = d / 2 - pd / 2;
  const [xa, xb] = [xg + 0.06 * w, w / 2 - pw - 0.03 * w];
  const yh = h / 2 - half;
  for (const x of [xa, xb]) rod(body, [x, y0 + half, zl], [x, yh, zl], half, c.dark);
  for (let k = 1; k <= 5; k++) {
    const y = y0 + k * (yh - y0) / 6;
    rod(body, [xa, y, zl], [xb, y, zl], half, c.dark);
  }
};

/** Wooden wardrobe: plinth, cornice, two doors with raised panels and handles, bottom drawer, keyhole, name card. */
const wardrobe: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0, 0.04], [-0.46, 0.42], c.dark);
  put(body, [-0.5, 0.5], [0.04, 0.97], [-0.5, 0.44], c.base);
  put(body, [-0.5, 0.5], [0.97, 1], [-0.5, 0.5], c.dark);
  const zf = 0.44 * d + skin;
  const hd = Math.min(0.02, 0.025 * d);
  for (const s of [-1, 1]) {
    body.face([s * 0.245 * w, y0 + 0.585 * h, zf], [0.47 * w, 0.73 * h, 0], 2, 1, c.light);
    for (const y of [0.4, 0.77]) body.face([s * 0.245 * w, y0 + y * h, zf + skin], [0.34 * w, 0.28 * h, 0], 2, 1, c.base);
    body.box([s * 0.035 * w, y0 + 0.58 * h, zf + hd / 2], [Math.min(0.015, 0.02 * w), 0.08 * h, hd], darkSteel);
  }
  body.face([0, y0 + 0.13 * h, zf], [0.96 * w, 0.14 * h, 0], 2, 1, c.light);
  body.face([0, y0 + 0.15 * h, zf + skin], [0.25 * w, 0.025 * h, 0], 2, 1, c.dark);
  body.face([0.06 * w, y0 + 0.63 * h, zf + skin], [0.012 * w, 0.02 * h, 0], 2, 1, black);
  body.face([-0.245 * w, y0 + 0.585 * h, zf + skin], [0.12 * w, 0.04 * h, 0], 2, 1, paper);
  textLines(body, -0.245 * w, y0 + 0.585 * h, zf + 2 * skin, 0.09 * w, 0.03 * h, 2, ink);
};

/** Bedside table: legs, drawer with knob, open niche with books, reading lamp, a book and a glass of water on top. */
const nightstand: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.42, 0.5), [0, 0.1], sz > 0 ? [0.37, 0.45] : [-0.5, -0.42], c.dark);
  put(body, [-0.5, 0.5], [0.1, 0.66], [-0.5, 0.45], c.base);
  put(body, [-0.5, 0.5], [0.66, 0.7], [-0.5, 0.5], c.dark);
  const zf = 0.45 * d + skin;
  body.face([0, y0 + 0.555 * h, zf], [0.9 * w, 0.15 * h, 0], 2, 1, c.light);
  body.prism([0, y0 + 0.555 * h, 0], 2, zf, zf + Math.min(0.02, 0.03 * d), Math.min(0.012, 0.03 * w, 0.02 * h), 6, steel);
  body.face([0, y0 + 0.29 * h, zf], [0.88 * w, 0.3 * h, 0], 2, 1, rgb('#3b2a1c'));
  [[-0.32, 0.22, denim], [-0.24, 0.25, red], [-0.16, 0.2, towelYellow], [-0.08, 0.24, white]].forEach(([x, hh, col]) =>
    body.face([(x as number) * w, y0 + (0.15 + (hh as number) / 2) * h, zf + skin], [0.07 * w, (hh as number) * h, 0], 2, 1, col as RGB));
  const top = y0 + 0.7 * h;
  const lr = Math.min(0.05, 0.12 * w, 0.12 * d);
  body.prism([-0.25 * w, 0, -0.1 * d], 1, top, top + 0.03 * h, lr, 8, darkSteel);
  const half = Math.min(0.006, 0.015 * w, 0.015 * d);
  rod(body, [-0.25 * w, top + 0.03 * h, -0.1 * d], [-0.25 * w, top + 0.18 * h, -0.1 * d], half, darkSteel);
  const sw = Math.min(0.16, 0.4 * w, 0.5 * d);
  body.frustum([-0.25 * w, top + 0.22 * h, -0.1 * d], [sw, 0.1 * h, sw], [0.6 * sw, 0.6 * sw], paper);
  put(body, [0.0, 0.42], [0.7, 0.74], [-0.35, 0.15], navy);
  body.face([0.21 * w, y0 + 0.74 * h + skin, -0.1 * d], [0.3 * w, 0, 0.4 * d], 1, 1, rgb('#3e5d82'));
  const gr = Math.min(0.03, 0.08 * w, 0.08 * d);
  body.prism([0.3 * w, 0, 0.32 * d], 1, top, top + 0.14 * h, gr, 8, glass);
  body.disc([0.3 * w, top + 0.09 * h, 0.32 * d], 1, 0.9 * gr, 8, rgb('#8cc4dc'), 1);
};

/** Chest of drawers: plinth, six drawers with knobs, the top right one pulled out with folded clothes, framed photo on top. */
const dresser: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0, 0.04], [-0.48, 0.28], c.dark);
  put(body, [-0.5, 0.5], [0.04, 0.82], [-0.5, 0.3], c.base);
  put(body, [-0.5, 0.5], [0.82, 0.85], [-0.5, 0.33], c.dark);
  const zf = 0.3 * d + skin;
  const kr = Math.min(0.012, 0.02 * w, 0.03 * h);
  for (const [row, y] of [0.17, 0.43, 0.69].entries()) for (const s of [-1, 1]) {
    if (row === 2 && s > 0) continue;
    body.face([s * 0.25 * w, y0 + y * h, zf], [0.47 * w, 0.24 * h, 0], 2, 1, c.light);
    body.prism([s * 0.25 * w, y0 + y * h, 0], 2, zf, zf + Math.min(0.02, 0.05 * d), kr, 6, darkSteel);
  }
  body.face([0.25 * w, y0 + 0.69 * h, zf], [0.47 * w, 0.24 * h, 0], 2, 1, rgb('#2a1f15'));
  put(body, [0.03, 0.47], [0.58, 0.76], [0.1, 0.47], c.base);
  put(body, [0.025, 0.475], [0.57, 0.81], [0.47, 0.5], c.light);
  put(body, [0.06, 0.24], [0.76, 0.79], [0.14, 0.44], denim);
  put(body, [0.26, 0.44], [0.76, 0.785], [0.14, 0.44], rgb('#9a9fa3'));
  put(body, [-0.4, -0.16], [0.85, 0.99], [-0.25, -0.2], darkSteel);
  body.face([-0.28 * w, y0 + 0.92 * h, -0.2 * d + skin], [0.18 * w, 0.1 * h, 0], 2, 1, rgb('#9cc7d9'));
  body.face([-0.28 * w, y0 + 0.9 * h, -0.2 * d + 2 * skin], [0.1 * w, 0.05 * h, 0], 2, 1, rgb('#5b7a3c'));
  put(body, [0.1, 0.34], [0.85, 0.9], [-0.3, 0.2], white);
};

/** Footlocker: olive trunk on runners, lid, metal corners, two straps, latch, end handles, name plate. */
const footlocker: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const s of [-1, 1]) put(body, [-0.46, 0.46], [0, 0.03], mirrored(s, 0.3, 0.4), darkSteel);
  put(body, [-0.48, 0.48], [0.03, 0.76], [-0.45, 0.45], c.base);
  put(body, [-0.49, 0.49], [0.76, 0.97], [-0.46, 0.46], c.base);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(body, mirrored(sx, 0.44, 0.5), [0, 0.14], mirrored(sz, 0.42, 0.5), chrome);
    put(body, mirrored(sx, 0.44, 0.5), [0.85, 1], mirrored(sz, 0.42, 0.5), chrome);
  }
  const strap = rgb('#3b3b30');
  for (const x of [-0.25, 0.25]) {
    body.face([x * w, y0 + 0.43 * h, 0.45 * d + skin], [0.06 * w, 0.62 * h, 0], 2, 1, strap);
    body.face([x * w, y0 + 0.865 * h, 0.46 * d + skin], [0.06 * w, 0.21 * h, 0], 2, 1, strap);
    body.face([x * w, y0 + 0.97 * h + skin, 0], [0.06 * w, 0, 0.8 * d], 1, 1, strap);
  }
  put(body, [-0.05, 0.05], [0.66, 0.84], [0.46, 0.5], chrome);
  for (const s of [-1, 1]) put(body, mirrored(s, 0.49, 0.5), [0.55, 0.62], [-0.15, 0.15], darkSteel);
  body.face([0.12 * w, y0 + 0.87 * h, 0.46 * d + skin], [0.14 * w, 0.1 * h, 0], 2, 1, paper);
  textLines(body, 0.12 * w, y0 + 0.87 * h, 0.46 * d + 2 * skin, 0.11 * w, 0.07 * h, 2, ink);
  body.face([0, y0 + 0.97 * h + skin, 0], [0.3 * w, 0, 0.25 * d], 1, 1, rgb(color, 1.15));
};

/** One shoe on y with its toe towards +z: sole and a tapering upper. */
function shoe(m: Mesher, x: number, z: number, y: number, sw: number, sh: number, length: number, color: RGB) {
  const st = Math.min(0.015, 0.25 * sh);
  m.box([x, y + st / 2, z], [sw, st, length], black);
  m.frustum([x, y + st + (sh - st) / 2, z], [0.92 * sw, sh - st, 0.96 * length], [0.8 * sw, 0.5 * length], color, [0, -0.2 * length]);
}

/** Wooden shoe rack: two side panels, slatted shelves, a top board, five pairs of shoes and a boot. */
const shoeRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const s of [-1, 1]) put(body, mirrored(s, 0.46, 0.5), [0, 1], [-0.5, 0.5], c.base);
  for (const y of [0.1, 0.5]) for (const z of [[-0.44, -0.12], [0.06, 0.38]] as const) put(body, [-0.46, 0.46], [y, y + 0.04], z, c.light);
  put(body, [-0.46, 0.46], [0.94, 1], [-0.5, 0.5], c.base);
  const sw = Math.min(0.1, 0.1 * w);
  const sh = Math.min(0.1, 0.16 * h);
  const length = Math.min(0.28, 0.85 * d);
  const gap = Math.min(0.01, 0.02 * w);
  const pair = (x: number, y: number, col: RGB, tall = 1) => {
    for (const s of [-1, 1]) shoe(body, x + s * (sw / 2 + gap / 2), 0, y, sw, sh * tall, length, col);
  };
  const y1 = y0 + 0.14 * h;
  pair(-0.29 * w, y1, black);
  pair(0, y1, leather);
  pair(0.29 * w, y1, white);
  const y2 = y0 + 0.54 * h;
  pair(-0.29 * w, y2, red);
  pair(0, y2, navy);
  shoe(body, 0.29 * w, 0, y2, sw, Math.min(0.3, 0.38 * h), length, rgb('#3b3b30'));
};

/** Laundry hamper: tapered wicker basket with darker bands, a lid lifted by the clothes, a sleeve hanging out. */
const laundryHamper: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const top = 0.8;
  const at = (y: number) => 0.86 + 0.1 * y / top;
  body.frustum([0, y0 + top * h / 2, 0], [0.86 * w, top * h, 0.86 * d], [0.96 * w, 0.96 * d], c.base);
  const e = Math.min(2 * skin, 0.04 * w, 0.04 * d);
  for (const [a, b] of [[0.05, 0.1], [0.36, 0.41], [0.7, 0.75]] as const) {
    body.frustum([0, y0 + (a + b) / 2 * h, 0], [at(a) * w + e, (b - a) * h, at(a) * d + e], [at(b) * w + e, at(b) * d + e], c.dark);
  }
  body.face([0, y0 + top * h + skin, 0], [0.86 * w, 0, 0.86 * d], 1, 1, denim);
  const ld = 0.94 * d;
  const t = Math.min(0.015, 0.03 * h, 0.03 * d);
  const a = Math.asin(Math.min(0.34, 0.14 * h / ld));
  const L: Vec3 = [0, Math.sin(a), Math.cos(a)];
  const N: Vec3 = [0, Math.cos(a), -Math.sin(a)];
  const hinge: Vec3 = [0, y0 + top * h + skin, -0.46 * d];
  const center: Vec3 = [0, hinge[1] + L[1] * ld / 2 + N[1] * t / 2, hinge[2] + L[2] * ld / 2 + N[2] * t / 2];
  body.orientedBox(center, [[1, 0, 0], N, L], [0.48 * w, t / 2, ld / 2], c.light);
  const r = Math.min(0.02, 0.04 * w, 0.03 * d);
  body.tube([0.1 * w, y0 + 0.82 * h, 0.38 * d], [0.14 * w, y0 + 0.5 * h, 0.47 * d - r], r, 6, red);
  body.tube([-0.2 * w, y0 + 0.81 * h, 0.4 * d], [-0.24 * w, y0 + 0.62 * h, 0.47 * d - 0.7 * r], 0.7 * r, 6, white);
};

// ——— Laundry room ———

/** Front-loading appliance shared by the washer and the dryer: feet, cabinet, porthole door, control strip, lit display. */
function appliance(body: Mesher, lamp: Mesher, size: Vec3, color: string, reading: string, dryer: boolean) {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.38, 0.46), [0, 0.03], mirrored(sz, 0.3, 0.38), black);
  put(body, [-0.5, 0.5], [0.03, 1], [-0.5, 0.4], c.base);
  const zf = 0.4 * d + skin;
  body.face([0, y0 + 0.92 * h, zf], [0.96 * w, 0.12 * h, 0], 2, 1, rgb('#d6dade'));
  if (!dryer) {
    body.face([-0.3 * w, y0 + 0.92 * h, zf + skin], [0.3 * w, 0.08 * h, 0], 2, 1, white);
    body.face([-0.3 * w, y0 + 0.9 * h, zf + 2 * skin], [0.12 * w, 0.015 * h, 0], 2, 1, ink);
  } else {
    for (const k of [0, 1, 2]) body.face([(-0.38 + 0.08 * k) * w, y0 + 0.92 * h, zf + skin], [0.04 * w, 0.03 * h, 0], 2, 1, ink);
  }
  const dw = 0.18 * w;
  const dh = 0.06 * h;
  lamp.face([0.08 * w, y0 + 0.92 * h, zf + 2 * skin], [dw, dh, 0], 2, 1, lcd);
  const cw = dw / 2.6;
  for (const [i, ch] of [...reading].entries()) digit(body, ch, 0.08 * w + (i - 0.5) * 1.3 * cw, y0 + 0.92 * h, 0.8 * cw, 0.7 * dh, 0.15 * cw, zf + 3 * skin, lcdInk);
  body.prism([0.35 * w, y0 + 0.92 * h, 0], 2, zf, zf + Math.min(0.025, 0.035 * d), Math.min(0.035, 0.07 * w, 0.045 * h), 8, chrome);
  const R = Math.min(0.2, 0.33 * w, 0.3 * h);
  const yc = y0 + 0.48 * h;
  const zd = Math.min(0.03, 0.035 * d);
  body.prism([0, yc, 0], 2, 0.4 * d, 0.4 * d + zd, R, 12, dryer ? white : chrome);
  const zg = 0.4 * d + zd + skin;
  body.disc([0, yc, zg], 2, 0.76 * R, 12, dryer ? rgb('#2c343a') : rgb('#3a4a55'), 1);
  if (dryer) {
    body.disc([0, yc, zg + skin], 2, 0.5 * R, 12, rgb('#4b5a64'), 1);
    body.face([0, yc - 0.6 * R, zg + 2 * skin], [0.5 * R, 0.08 * R, 0], 2, 1, rgb('#8f989f'));
    for (const k of [0, 1, 2]) body.face([0, y0 + (0.08 + 0.03 * k) * h, zf], [0.6 * w, 0.01 * h, 0], 2, 1, rgb('#b4bcc2'));
  } else {
    body.disc([0.12 * R, yc - 0.32 * R, zg + skin], 2, 0.34 * R, 8, denim, 1);
    body.disc([-0.25 * R, yc - 0.3 * R, zg + 2 * skin], 2, 0.22 * R, 8, red, 1);
    body.face([0.35 * w, y0 + 0.08 * h, zf], [0.12 * w, 0.08 * h, 0], 2, 1, rgb('#d6dade'));
  }
  body.box([0.9 * R, yc, 0.4 * d + zd / 2], [Math.min(0.03, 0.1 * w), 0.35 * R, zd + 2 * skin], darkSteel);
}

/** Front-loading washing machine: porthole with laundry inside, detergent drawer, programme knob, lit display « 40 ». */
const washingMachine: Builder = ({ body, light: lamp }, { size, color }) => appliance(body, lamp, size, color, '40', false);

/** Tumble dryer: white door ring, dark drum, lint filter, vent slots, programme knob, lit display « 45 ». */
const tumbleDryer: Builder = ({ body, light: lamp }, { size, color }) => appliance(body, lamp, size, color, '45', true);

/** Ironing board: tapered padded top on a steel plate, crossed legs with feet, iron and its cord, a folded shirt. */
const ironingBoard: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const yb = y0 + 0.84 * h;
  const yt = y0 + 0.88 * h;
  body.box([-0.125 * w, (yb + yt) / 2, 0], [0.75 * w, yt - yb, 0.9 * d], c.base);
  const corners: Vec3[] = [];
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? 0.5 * w : 0.25 * w;
    const y = i & 2 ? yt : yb;
    const zw = (i & 1 ? 0.15 : 0.45) * d;
    corners.push([x, y, i & 4 ? zw : -zw]);
  }
  body.hexahedron(corners, c.base);
  for (const [k, x] of [-0.4, -0.15, 0.1].entries()) body.face([x * w, yt + skin, 0], [0.06 * w, 0, 0.8 * d], 1, 1, k % 2 ? c.light : c.dark);
  body.box([-0.1 * w, yb - Math.min(0.01, 0.01 * h), 0], [0.6 * w, Math.min(0.02, 0.02 * h), 0.6 * d], steel);
  const half = Math.min(0.01, 0.02 * d, 0.012 * h, 0.01 * w);
  const yl = yb - Math.min(0.02, 0.02 * h);
  for (const z of [-0.3 * d, 0.3 * d]) {
    rod(body, [-0.32 * w, y0 + 2 * half, z], [0.12 * w, yl, z], half, steel);
    rod(body, [0.12 * w, y0 + 2 * half, z], [-0.32 * w, yl, z], half, steel);
  }
  for (const x of [-0.32, 0.12]) body.box([x * w, y0 + half, 0], [4 * half, 2 * half, 0.7 * d], black);
  const il = Math.min(0.26, 0.2 * w);
  const iw = Math.min(0.11, 0.25 * d);
  const ih = Math.min(0.12, 0.1 * h);
  const xi = -0.3 * w;
  const st = Math.min(0.015, 0.2 * ih);
  body.frustum([xi, yt + st / 2, 0], [il, st, iw], [il, iw], chrome);
  body.frustum([xi - 0.05 * il, yt + st + 0.25 * ih, 0], [0.9 * il, 0.5 * ih - st, iw], [0.6 * il, 0.8 * iw], red, [-0.15 * il, 0]);
  const hh = Math.min(0.012, 0.15 * iw, 0.08 * il);
  rod(body, [xi - 0.3 * il, yt + 0.5 * ih, 0], [xi - 0.25 * il, yt + ih - hh, 0], hh, black);
  rod(body, [xi - 0.25 * il, yt + ih - hh, 0], [xi + 0.2 * il, yt + ih - hh, 0], hh, black);
  rod(body, [xi + 0.2 * il, yt + ih - hh, 0], [xi + 0.25 * il, yt + 0.5 * ih, 0], hh, black);
  const ch = Math.min(0.005, 0.5 * half);
  rod(body, [xi - 0.5 * il, yt + 0.2 * ih, 0], [-0.47 * w, yt - 0.02 * h, 0.2 * d], ch, black);
  rod(body, [-0.47 * w, yt - 0.02 * h, 0.2 * d], [-0.45 * w, y0 + 0.3 * h, 0.35 * d], ch, black);
  const sx = 0.05 * w;
  const sl = Math.min(0.32, 0.22 * w);
  body.box([sx, yt + Math.min(0.012, 0.03 * h) / 2, 0], [sl, Math.min(0.012, 0.03 * h), 0.6 * d], white);
  body.face([sx + 0.4 * sl, yt + Math.min(0.012, 0.03 * h) + skin, 0], [0.12 * sl, 0, 0.3 * d], 1, 1, rgb('#c9ced2'));
};

/** Laundry cart: steel frame on casters, canvas bag, pile of sheets and towels. */
const laundryCart: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(0.04, 0.05 * h, 0.08 * Math.min(w, d));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) caster(body, sx * 0.4 * w, sz * 0.38 * d, y0, r);
  const yb = y0 + 2 * r;
  const pt = Math.min(0.02, 0.03 * h);
  body.box([0, yb + pt / 2, 0], [0.92 * w, pt, 0.88 * d], c.dark);
  const half = Math.min(0.012, 0.015 * w, 0.02 * d);
  const [xe, ze] = [0.5 * w - half, 0.5 * d - half];
  const top = h / 2 - half;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(body, [sx * xe, yb, sz * ze], [sx * xe, top, sz * ze], half, c.base);
  for (const s of [-1, 1]) {
    rod(body, [-xe, top, s * ze], [xe, top, s * ze], half, c.base);
    rod(body, [s * xe, top, -ze], [s * xe, top, ze], half, c.base);
  }
  const canvas = rgb('#5f7f9e');
  const bt = Math.min(0.01, 0.02 * w, 0.02 * d);
  const [bw, bd] = [w - 4 * half - 2 * skin, d - 4 * half - 2 * skin];
  const y1 = yb + pt;
  const bh = 0.75 * (top - half - y1);
  for (const s of [-1, 1]) {
    body.box([0, y1 + bh / 2, s * (bd / 2 - bt / 2)], [bw, bh, bt], canvas);
    body.box([s * (bw / 2 - bt / 2), y1 + bh / 2, 0], [bt, bh, bd - 2 * bt], canvas);
  }
  const yf = y1 + 0.8 * bh;
  body.box([0, (y1 + yf) / 2, 0], [bw - 2 * bt, yf - y1, bd - 2 * bt], white);
  body.frustum([-0.15 * w, yf + 0.125 * h, 0.05 * d], [0.5 * w, 0.25 * h, 0.6 * d], [0.3 * w, 0.4 * d], towelYellow);
  body.frustum([0.2 * w, yf + 0.1 * h, -0.1 * d], [0.4 * w, 0.2 * h, 0.5 * d], [0.25 * w, 0.3 * d], towelBlue);
  body.face([0, y1 + 0.5 * bh, bd / 2 + skin], [0.2 * w, 0.1 * h, 0], 2, 1, paper);
  textLines(body, 0, y1 + 0.5 * bh, bd / 2 + 2 * skin, 0.15 * w, 0.07 * h, 2, ink);
};

/** Folding drying rack: two A-frames, rails on both wings, towels laid over them, socks on the top rail. */
const dryingRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.008, 0.012 * w, 0.02 * d, 0.01 * h);
  const zb = 0.45 * d;
  const yp = y0 + 0.95 * h;
  const xe = 0.45 * w;
  const at = (t: number, s: number): [number, number] => [y0 + 2 * half + t * (yp - y0 - 2 * half), s * zb * (1 - t)];
  for (const x of [-xe, xe]) for (const s of [-1, 1]) {
    const [yb, z] = at(0, s);
    rod(body, [x, yb, z], [x, yp, 0], half, c.base);
    body.box([x, y0 + half, z], [3 * half, 2 * half, 4 * half], black);
  }
  rod(body, [-xe, yp, 0], [xe, yp, 0], half, c.dark);
  for (const s of [-1, 1]) for (const t of [0.25, 0.45, 0.65, 0.85]) {
    const [y, z] = at(t, s);
    rod(body, [-xe, y, z], [xe, y, z], half, c.dark);
  }
  const towel = (s: number, x: number, tw: number, t0: number, t1: number, col: RGB) => {
    const [ya, za] = at(t0, s);
    const [yb, zb2] = at(t1, s);
    const len = Math.hypot(yb - ya, zb2 - za);
    const along: Vec3 = [0, (yb - ya) / len, (zb2 - za) / len];
    const rise = yp - y0 - 2 * half;
    const nn: Vec3 = [0, zb / Math.hypot(rise, zb), s * rise / Math.hypot(rise, zb)];
    const tt = Math.min(0.01, 0.015 * d);
    const off = half + tt / 2 + skin;
    body.orientedBox([x, (ya + yb) / 2 + nn[1] * off, (za + zb2) / 2 + nn[2] * off], [[1, 0, 0], nn, along], [tw / 2, tt / 2, len / 2], col);
  };
  towel(1, -0.24 * w, 0.28 * w, 0.45, 0.95, towelBlue);
  towel(1, 0.18 * w, 0.24 * w, 0.6, 0.95, white);
  towel(-1, 0.05 * w, 0.4 * w, 0.5, 0.95, towelYellow);
  const sk = Math.min(0.06, 0.06 * w);
  for (const [i, x] of [-0.38, -0.3, 0.3].entries()) {
    const sh = Math.min(0.2, 0.18 * h);
    body.box([x * w, yp - half - sh / 2, 0], [sk, sh, Math.min(0.012, 0.02 * d)], i === 2 ? red : navy);
  }
};

/** Two stacks of folded linen: towels in alternating colours and sheets, with fold edges. */
const foldedLinen: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const stack = (x: number, n: number, height: number, cols: RGB[], wide: number) => {
    const lh = height / n;
    for (let k = 0; k < n; k++) {
      const lw = (wide - 0.012 * (k % 3)) * w;
      const ld = (0.86 - 0.02 * (k % 2)) * d;
      const y = y0 + (k + 0.5) * lh;
      const col = cols[k % cols.length]!;
      body.box([x + 0.006 * w * ((k * 7) % 3 - 1), y, 0], [lw, lh, ld], col);
      body.face([x + 0.006 * w * ((k * 7) % 3 - 1), y + 0.15 * lh, ld / 2 + skin], [0.9 * lw, 0.25 * lh, 0], 2, 1, mix(col, black, 0.3));
    }
  };
  stack(-0.25 * w, 7, h, [c.base, towelBlue, c.base, towelYellow], 0.46);
  stack(0.25 * w, 5, 0.6 * h, [rgb('#c9ced2'), rgb('#efe6c8'), c.base], 0.46);
};

/** One jug of detergent on y: body, cap, handle and label. */
function jug(m: Mesher, x: number, z: number, y: number, jw: number, jh: number, jd: number, col: RGB) {
  m.box([x, y + jh / 2, z], [jw, jh, jd], col);
  m.prism([x - 0.25 * jw, 0, z], 1, y + jh, y + jh + 0.15 * jh, 0.18 * jw, 6, white);
  m.box([x + 0.2 * jw, y + jh + 0.08 * jh, z], [0.35 * jw, 0.16 * jh, 0.25 * jd], col);
  m.face([x, y + 0.45 * jh, z + jd / 2 + skin], [0.7 * jw, 0.4 * jh, 0], 2, 1, white);
}

/** Steel shelving with detergent jugs, powder boxes, a spray bottle, cloths and a box of tablets. */
const detergentShelf: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.47, 0.5), [0, 1], mirrored(sz, 0.44, 0.5), c.dark);
  const levels = [0.04, 0.34, 0.64, 0.94];
  for (const y of levels) put(body, [-0.47, 0.47], [y, y + 0.02], [-0.5, 0.5], c.base);
  const jw = Math.min(0.14, 0.15 * w);
  const jh = Math.min(0.24, 0.17 * h);
  const jd = Math.min(0.1, 0.3 * d);
  const y1 = y0 + 0.06 * h;
  jug(body, -0.3 * w, 0, y1, jw, jh, jd, rgb('#2a6fb8'));
  jug(body, -0.1 * w, 0.05 * d, y1, jw, jh, jd, rgb('#2a6fb8'));
  jug(body, 0.12 * w, 0, y1, jw, jh, jd, orange);
  put(body, [0.24, 0.44], [0.06, 0.24], [-0.3, 0.2], rgb('#e8eef0'));
  body.face([0.34 * w, y0 + 0.15 * h, 0.2 * d + skin], [0.16 * w, 0.1 * h, 0], 2, 1, rgb('#2a6fb8'));
  const y2 = y0 + 0.36 * h;
  for (const [i, x] of [-0.32, -0.08].entries()) {
    put(body, [x - 0.1, x + 0.1], [0.36, 0.54], [-0.3, 0.2], i ? rgb('#3f8f4a') : orange);
    body.face([x * w, y0 + 0.47 * h, 0.2 * d + skin], [0.14 * w, 0.07 * h, 0], 2, 1, white);
  }
  const sr = Math.min(0.035, 0.05 * w, 0.1 * d);
  body.prism([0.18 * w, 0, 0.05 * d], 1, y2, y2 + 0.13 * h, sr, 8, rgb('#7fc4e8'));
  body.box([0.18 * w, y2 + 0.15 * h, 0.05 * d + 0.3 * sr], [1.4 * sr, 0.04 * h, 2.2 * sr], white);
  jug(body, 0.36 * w, 0, y2, 0.8 * jw, 0.8 * jh, jd, rgb('#c94d8a'));
  const y3 = y0 + 0.66 * h;
  for (const [k, col] of [towelBlue, white, towelYellow, white].entries()) put(body, [-0.42, -0.02], [0.66 + 0.035 * k, 0.695 + 0.035 * k], [-0.35 + 0.01 * k, 0.35 - 0.01 * k], col);
  body.prism([0.15 * w, 0, 0], 1, y3, y3 + 0.18 * h, Math.min(0.12, 0.12 * w, 0.4 * d), 8, rgb('#d8dde0'));
  body.prism([0.15 * w, 0, 0], 1, y3 + 0.18 * h, y3 + 0.19 * h, Math.min(0.12, 0.12 * w, 0.4 * d) * 0.95, 8, rgb('#2a6fb8'));
  put(body, [-0.3, 0.3], [0.96, 0.995], [-0.3, 0.3], rgb('#3f8f4a'));
};

/** Utility sink: deep steel tub on legs, mixer tap with hot and cold handles, soap bar, bucket on the low shelf. */
const laundrySink: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(body, mirrored(sx, 0.42, 0.47), [0, 0.55], mirrored(sz, 0.4, 0.45), c.dark);
  put(body, [-0.42, 0.42], [0.15, 0.18], [-0.4, 0.4], c.dark);
  const tx = Math.min(0.02, 0.05 * w) / w;
  const tz = Math.min(0.02, 0.05 * d) / d;
  const [ya, yb] = [0.55, 0.84];
  for (const s of [-1, 1]) {
    put(body, [-0.5, 0.5], [ya, yb], mirrored(s, 0.5 - tz, 0.5), c.base);
    put(body, mirrored(s, 0.5 - tx, 0.5), [ya, yb], [-0.5 + tz, 0.5 - tz], c.base);
  }
  put(body, [-0.5 + tx, 0.5 - tx], [ya, ya + 0.03], [-0.5 + tz, 0.5 - tz], c.base);
  body.face([0, y0 + (ya + 0.03) * h + skin, 0], [0.1 * w, 0, 0.1 * d], 1, 1, black);
  const half = Math.min(0.012, 0.03 * w, 0.02 * d, 0.02 * h);
  const zt = -0.5 * d + 1.3 * half;
  const ytap = h / 2 - 1.2 * half;
  rod(body, [0, y0 + yb * h, zt], [0, ytap, zt], 1.2 * half, chrome);
  rod(body, [0, ytap, zt], [0, ytap, -0.2 * d], half, chrome);
  rod(body, [0, ytap, -0.2 * d], [0, ytap - 0.05 * h, -0.2 * d], half, chrome);
  for (const [s, col] of [[-1, red], [1, rgb('#2a6fb8')]] as const) {
    rod(body, [0, y0 + 0.9 * h, zt], [s * 0.1 * w, y0 + 0.9 * h, zt], half, chrome);
    body.box([s * 0.1 * w, y0 + 0.92 * h, zt], [2.5 * half, 0.04 * h, 2.5 * half], col);
  }
  put(body, [0.25, 0.38], [0.84, 0.87], [-0.5 + tz + 0.01, -0.5 + 2 * tz + 0.04], rgb('#e8d6a8'));
  const br = Math.min(0.13, 0.2 * w, 0.25 * d);
  body.prism([0.15 * w, 0, 0], 1, y0 + 0.18 * h, y0 + 0.4 * h, 0.8 * br, 10, rgb('#2a6fb8'), br);
  body.disc([0.15 * w, y0 + 0.4 * h + skin, 0], 1, 0.9 * br, 10, rgb('#1d4f86'), 1);
  put(body, [-0.38, -0.1], [0.18, 0.21], [-0.3, 0.3], white);
};

/** Clothes rail on casters: two uprights, a top bar, hangers with a lab coat, overalls and jackets, boots on the low bar. */
const clothesRail: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(0.03, 0.03 * h, 0.06 * Math.min(w, d));
  const half = Math.min(0.012, 0.012 * w, 0.03 * d, 0.01 * h);
  const xe = 0.46 * w;
  for (const s of [-1, 1]) {
    for (const z of [-0.38 * d, 0.38 * d]) caster(body, s * xe, z, y0, r);
    body.box([s * xe, y0 + 2 * r + half, 0], [2 * half, 2 * half, 0.9 * d], c.dark);
    rod(body, [s * xe, y0 + 2 * r + 2 * half, 0], [s * xe, h / 2 - half, 0], half, c.base);
  }
  const top = h / 2 - half;
  rod(body, [-xe, top, 0], [xe, top, 0], half, c.base);
  const yl = y0 + 0.16 * h;
  for (const z of [-0.12 * d, 0.12 * d]) rod(body, [-xe, yl, z], [xe, yl, z], half, c.dark);
  const sw = Math.min(0.1, 0.07 * w);
  const sl = Math.min(0.28, 0.5 * d);
  for (const s of [-1, 1]) shoe(body, 0.25 * w + s * 0.6 * sw, 0, yl + half, sw, Math.min(0.3, 0.2 * h), sl, rgb('#3b3b30'));
  const garments: [number, number, RGB][] = [
    [-0.36, 0.58, white], [-0.24, 0.6, orange], [-0.12, 0.36, navy], [0.0, 0.32, denim], [0.12, 0.38, rgb('#8f989f')], [0.24, 0.55, white], [0.36, 0.34, rgb('#3f8f4a')],
  ];
  const gt = Math.min(0.05, 0.035 * w);
  const gd = 0.8 * d;
  for (const [x, len, col] of garments) {
    const yh = top - half - 0.04 * h;
    rod(body, [x * w, top, 0], [x * w, yh, 0], 0.5 * half, darkSteel);
    body.box([x * w, yh - 0.01 * h, 0], [gt + 2 * skin, 0.02 * h, 0.75 * gd], wood);
    const gh = len * h;
    body.frustum([x * w, yh - 0.02 * h - gh / 2, 0], [gt, gh, gd], [gt, 0.85 * gd], col);
  }
};

/** Canister vacuum cleaner: body on two wheels, hose in an arc, wand standing on its floor head. */
const vacuumCleaner: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.47, -0.02], [0.02, 0.3], [-0.4, 0.2], c.base);
  put(body, [-0.44, -0.05], [0.3, 0.33], [-0.36, 0.16], c.dark);
  const wr = Math.min(0.06, 0.08 * h, 0.15 * d);
  for (const [a, b] of [[-0.5, -0.46], [-0.03, 0.01]] as const) body.prism([0, y0 + wr, -0.25 * d], 0, a * w, b * w, wr, 8, black);
  const hr = Math.min(0.022, 0.05 * w, 0.07 * d, 0.03 * h);
  const p0: Vec3 = [-0.24 * w, y0 + 0.15 * h, 0.2 * d];
  body.prism([p0[0], p0[1], 0], 2, 0.2 * d, 0.25 * d, 1.4 * hr, 8, c.dark);
  const pts: Vec3[] = [[p0[0], p0[1], 0.25 * d], [-0.12 * w, y0 + 0.38 * h, 0.34 * d], [0.08 * w, y0 + 0.62 * h, 0.32 * d], [0.26 * w, y0 + 0.8 * h, 0.2 * d]];
  for (let i = 0; i < pts.length - 1; i++) body.tube(pts[i]!, pts[i + 1]!, hr, 6, rgb('#3b4248'));
  const fh = Math.min(0.04, 0.05 * h);
  put(body, [0.12, 0.48], [0, fh / h], [-0.05, 0.4], darkSteel);
  body.face([0.3 * w, y0 + fh / 2, 0.4 * d + skin], [0.34 * w, 0.4 * fh, 0], 2, 1, black);
  const wr2 = Math.min(0.014, 0.04 * w, 0.05 * d, 0.02 * h);
  body.prism([0.3 * w, 0, 0.17 * d], 1, y0 + fh, y0 + 0.8 * h, wr2, 6, chrome);
  rod(body, [0.3 * w, y0 + 0.8 * h, 0.17 * d], [0.3 * w, y0 + 0.92 * h, 0.17 * d], 1.4 * wr2, c.dark);
  body.box([0.3 * w, y0 + 0.92 * h, 0.17 * d - 0.08 * d], [2.8 * wr2, 2.8 * wr2, 0.16 * d], c.dark);
  for (const x of [-0.35, -0.15]) body.disc([x * w, y0 + 0.33 * h + skin, -0.1 * d], 1, Math.min(0.02, 0.05 * w, 0.06 * d), 8, x < -0.2 ? black : rgb('#d6dade'), 1);
};

/** Wall laundry chute: back plate, hood, tilted hopper door with handle, dark opening, label and warning sticker. */
const laundryChute: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.3], c.dark);
  put(body, [-0.42, 0.42], [0.1, 0.8], [-0.3, 0.2], c.base);
  body.face([0, y0 + 0.47 * h, 0.2 * d + skin], [0.74 * w, 0.6 * h, 0], 2, 1, black);
  const t = Math.min(0.015, 0.05 * d);
  const dl = 0.62 * h;
  const a = Math.asin(Math.min(0.3, 0.18 * d / dl));
  const up: Vec3 = [0, Math.cos(a), Math.sin(a)];
  const n: Vec3 = [0, -Math.sin(a), Math.cos(a)];
  const hinge: Vec3 = [0, y0 + 0.15 * h, 0.2 * d + 2 * skin];
  const center: Vec3 = [0, hinge[1] + up[1] * dl / 2 + n[1] * t / 2, hinge[2] + up[2] * dl / 2 + n[2] * t / 2];
  body.orientedBox(center, [[1, 0, 0], up, n], [0.38 * w, dl / 2, t / 2], c.light);
  const ho = t + Math.min(0.01, 0.03 * d);
  const hc: Vec3 = [0, hinge[1] + up[1] * 0.85 * dl + n[1] * ho, hinge[2] + up[2] * 0.85 * dl + n[2] * ho];
  body.orientedBox(hc, [[1, 0, 0], up, n], [0.15 * w, 0.03 * h, Math.min(0.01, 0.03 * d)], darkSteel);
  body.face([0, y0 + 0.9 * h, -0.3 * d + skin], [0.5 * w, 0.12 * h, 0], 2, 1, paper);
  textLines(body, 0, y0 + 0.9 * h, -0.3 * d + 2 * skin, 0.4 * w, 0.08 * h, 1, ink);
  body.face([0.3 * w, y0 + 0.9 * h, -0.3 * d + skin], [0.1 * w, 0.1 * h, 0], 2, 1, towelYellow);
  body.face([0.3 * w, y0 + 0.9 * h, -0.3 * d + 2 * skin], [0.03 * w, 0.06 * h, 0], 2, 1, black);
};

/** Lost-and-found tub: labelled plastic box with a scarf over the rim, a cap, a water bottle, a phone and a folded umbrella. */
const lostAndFound: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const [cw, ch, cd] = [0.96 * w, 0.6 * h, 0.88 * d];
  const t = Math.min(0.012, 0.05 * cw, 0.05 * cd);
  for (const s of [-1, 1]) {
    body.box([0, y0 + ch / 2, s * (cd / 2 - t / 2)], [cw, ch, t], c.base);
    body.box([s * (cw / 2 - t / 2), y0 + ch / 2, 0], [t, ch, cd - 2 * t], c.base);
  }
  body.box([0, y0 + 0.03 * h, 0], [cw - 2 * t, 0.06 * h, cd - 2 * t], c.base);
  body.box([0, y0 + 0.3 * h, 0], [cw - 2 * t, 0.06 * h, cd - 2 * t], rgb('#5b5f63'));
  const yf = y0 + 0.33 * h;
  body.face([0.15 * w, y0 + 0.35 * h, cd / 2 + skin], [0.4 * w, 0.18 * h, 0], 2, 1, white);
  textLines(body, 0.15 * w, y0 + 0.35 * h, cd / 2 + 2 * skin, 0.32 * w, 0.12 * h, 2, ink);
  const st = Math.min(0.01, 0.015 * d);
  const sw = 0.2 * w;
  body.box([-0.25 * w, y0 + ch + st / 2, 0.1 * d], [sw, st, cd - 0.25 * d], red);
  body.box([-0.25 * w, y0 + ch - 0.15 * h, cd / 2 + st / 2 + skin], [sw, 0.3 * h, st], red);
  for (const k of [0, 1, 2]) body.face([(-0.31 + 0.06 * k) * w, y0 + ch - 0.29 * h, cd / 2 + st + 2 * skin], [0.015 * w, 0.03 * h, 0], 2, 1, white);
  const cr = Math.min(0.09, 0.2 * w, 0.25 * d);
  body.prism([0.22 * w, 0, -0.12 * d], 1, yf + 0.2 * h, yf + 0.3 * h, cr, 8, navy, 0.75 * cr);
  body.prism([0.22 * w, 0, -0.12 * d], 1, yf + 0.3 * h, yf + 0.33 * h, 0.75 * cr, 8, navy, 0.4 * cr);
  body.box([0.22 * w, yf + 0.205 * h, -0.12 * d + cr], [1.2 * cr, 0.01 * h, 0.9 * cr], navy);
  body.box([0.22 * w, (yf + yf + 0.2 * h) / 2, -0.12 * d], [1.6 * cr, 0.2 * h, 1.4 * cr], rgb('#6a7a5c'));
  const br = Math.min(0.035, 0.07 * w, 0.08 * d);
  body.tube([0.36 * w, yf, 0.15 * d], [0.3 * w, h / 2 - br - 0.02 * h, 0.2 * d], br, 8, rgb('#7fc4e8'));
  const ur = Math.min(0.02, 0.04 * w, 0.05 * d);
  body.tube([-0.38 * w, yf, -0.3 * d], [-0.32 * w, h / 2 - ur - 0.01 * h, -0.25 * d], ur, 6, black, 0.5 * ur);
  body.box([0.0, yf + 0.06 * h, 0.1 * d], [0.14 * w, 0.12 * h, 0.03 * d], black);
  body.face([0.0, yf + 0.06 * h, 0.1 * d + 0.015 * d + skin], [0.11 * w, 0.1 * h, 0], 2, 1, rgb('#2a3a4a'));
};

/** Luggage: two suitcases lying stacked with straps and handles, a hard-shell one upright on wheels with its handle out and a tag. */
const suitcases: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.04], [0, 0.26], [-0.48, 0.4], c.base);
  body.face([-0.23 * w, y0 + 0.13 * h, 0.4 * d + skin], [0.54 * w, 0.012 * h, 0], 2, 1, black);
  put(body, [-0.3, -0.14], [0.11, 0.17], [0.4, 0.44], black);
  put(body, [-0.46, 0.0], [0.26, 0.45], [-0.44, 0.34], leather);
  for (const x of [-0.36, -0.1]) {
    body.face([x * w, y0 + 0.355 * h, 0.34 * d + skin], [0.04 * w, 0.19 * h, 0], 2, 1, rgb('#4a2a17'));
    body.face([x * w, y0 + 0.45 * h + skin, -0.05 * d], [0.04 * w, 0, 0.78 * d], 1, 1, rgb('#4a2a17'));
  }
  put(body, [-0.29, -0.17], [0.45, 0.48], [-0.08, 0.04], rgb('#4a2a17'));
  const wr = Math.min(0.03, 0.04 * h, 0.06 * d, 0.05 * w);
  for (const x of [0.13, 0.47]) for (const z of [-0.3, 0.25]) body.prism([0, y0 + wr, z * d], 0, x * w - 0.4 * wr, x * w + 0.4 * wr, wr, 6, black);
  const yb = 2 * wr / h;
  const shell = rgb('#2a6fb8');
  put(body, [0.1, 0.5], [yb, 0.72], [-0.35, 0.3], shell);
  for (const x of [0.2, 0.3, 0.4]) body.face([x * w, y0 + (yb + 0.72) / 2 * h, 0.3 * d + skin], [0.02 * w, (0.72 - yb) * 0.85 * h, 0], 2, 1, rgb('#1d4f86'));
  const half = Math.min(0.008, 0.02 * w, 0.03 * d);
  for (const x of [0.2, 0.4]) rod(body, [x * w, y0 + 0.72 * h, -0.25 * d], [x * w, h / 2 - 2 * half, -0.25 * d], half, chrome);
  rod(body, [0.2 * w, h / 2 - 2 * half, -0.25 * d], [0.4 * w, h / 2 - 2 * half, -0.25 * d], 1.5 * half, black);
  body.face([0.45 * w, y0 + 0.62 * h, 0.3 * d + 2 * skin], [0.06 * w, 0.08 * h, 0], 2, 1, rgb('#f1c40f'));
  body.face([0.45 * w, y0 + 0.62 * h, 0.3 * d + 3 * skin], [0.04 * w, 0.01 * h, 0], 2, 1, ink);
};

export const decorLot18Builders = {
  'bunk-bed': bunkBed, wardrobe, nightstand, dresser, footlocker, 'shoe-rack': shoeRack, 'laundry-hamper': laundryHamper,
  'washing-machine': washingMachine, 'tumble-dryer': tumbleDryer, 'ironing-board': ironingBoard, 'laundry-cart': laundryCart,
  'drying-rack': dryingRack, 'folded-linen': foldedLinen, 'detergent-shelf': detergentShelf, 'laundry-sink': laundrySink,
  'clothes-rail': clothesRail, 'vacuum-cleaner': vacuumCleaner, 'laundry-chute': laundryChute, 'lost-and-found': lostAndFound,
  suitcases,
} satisfies Partial<Record<KitAssetId, Builder>>;
