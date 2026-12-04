import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  black, caster, darkSteel, digit, fitted, paper, rod, shades, skin, steel, stroke, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 14 of the decor kit (docs/38): canteen and catering kitchen, beside the fridge, the counter
 * with its sink, the coffee machine, the microwave, the vending machine, the water cooler, the
 * table, the chair and the mug already in the kit. Same rules as the rest of the kit (ADR 0045):
 * front is +z, the entity box is centred on the origin, flat details sit `skin` proud of their
 * support, nothing floats. Glass is opaque and pale (or frames only).
 */

const inox = rgb('#c3ccd1');
const inoxDark = rgb('#8c979e');
const chalk = rgb('#e9ece4');
const board = rgb('#2c3b33');
const plate = rgb('#f3f1ea');
const bread = rgb('#c98a3f');
const flame = rgb('#3d8bff');
const heat = rgb('#ff9a3d');
const frosted = rgb('#d7e9ee');
const food = [rgb('#d9822b'), rgb('#6aa84f'), rgb('#e8d9a8'), rgb('#a8432f')] as const;

/** Bounds [a, b] mirrored to the left side when `side` is −1. */
const mirrored = (side: number, a: number, b: number) => (side > 0 ? [a, b] : [-b, -a]) as [number, number];

/**
 * An open round vessel standing on y0: outer wall, inner wall (thickness t), rim, bottom, and a
 * flat content (soup, cutlery, liquid) at `fill` (0 = empty bottom, 1 = brim).
 */
function vessel(m: Mesher, x: number, z: number, y0: number, y1: number, r: number, n: number, color: RGB, inside: RGB,
  fill = 0, content: RGB = inside, rBottom = r) {
  const t = Math.min(0.006, 0.12 * r);
  const at = (rr: number, y: number, i: number): Vec3 => {
    const a = Math.PI / n + 2 * Math.PI * i / n;
    return [x + rr * Math.cos(a), y, z + rr * Math.sin(a)];
  };
  const yb = y0 + Math.min(t, 0.1 * (y1 - y0));
  for (let i = 0; i < n; i++) {
    const a = Math.PI / n + 2 * Math.PI * (i + 0.5) / n;
    const o: Vec3 = [Math.cos(a), 0, Math.sin(a)];
    m.quad(at(rBottom, y0, i), at(rBottom, y0, i + 1), at(r, y1, i + 1), at(r, y1, i), color, o);
    m.quad(at(rBottom - t, yb, i), at(rBottom - t, yb, i + 1), at(r - t, y1, i + 1), at(r - t, y1, i), inside, [-o[0], 0, -o[2]]);
    m.quad(at(r - t, y1, i), at(r - t, y1, i + 1), at(r, y1, i + 1), at(r, y1, i), color, [0, 1, 0]);
  }
  m.disc([x, y0, z], 1, rBottom, n, color, -1);
  const yc = yb + fill * (y1 - yb) * 0.97;
  const rc = rBottom - t + (r - rBottom) * (yc - yb) / (y1 - yb);
  m.disc([x, yc, z], 1, rc, n, fill > 0 ? content : inside, 1);
}

/** A sheet-metal runner seen from above and from the front: two faces where a box costs twelve. */
function runner(m: Mesher, x: number, width: number, y: number, length: number, color: RGB) {
  m.face([x, y, 0], [width, 0, length], 1, 1, color);
  m.face([x, y - 0.004, length / 2], [width, 0.008, 0], 2, 1, color);
}

// ——— Dining room ———

/** Canteen table: laminate top on a steel frame with two benches attached, one piece. */
const canteenTable: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0.955, 1], [-0.24, 0.24], c.light);
  put(body, [-0.49, 0.49], [0.94, 0.955], [-0.23, 0.23], c.dark);
  for (const side of [-1, 1]) {
    put(body, [-0.48, 0.48], [0.575, 0.62], mirrored(side, 0.34, 0.5), c.base);
    put(body, [-0.47, 0.47], [0.56, 0.575], mirrored(side, 0.35, 0.49), c.dark);
  }
  for (const x of [-0.36, 0.36]) {
    const xs: [number, number] = [x - 0.015, x + 0.015];
    put(body, xs, [0.04, 0.94], [-0.025, 0.025], darkSteel);
    put(body, xs, [0.52, 0.56], [-0.48, 0.48], darkSteel);
    put(body, [x - 0.03, x + 0.03], [0, 0.04], [-0.2, 0.2], darkSteel);
  }
  put(body, [-0.345, 0.345], [0.8, 0.83], [-0.02, 0.02], darkSteel);
};

/** Stack of five plastic stacking chairs on chrome frames, nested one on the other. */
const stackedChairs: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const seat = Math.min(0.45, 0.35 * h);
  const step = Math.min(0.065, 0.12 * (h - seat) / 2);
  const back = Math.min(0.42, h - seat - 4 * step - 0.03 * h);
  const half = Math.min(0.009, 0.03 * w, 0.03 * d);
  const tilt = Math.min(0.18, Math.asin(Math.min(1, 0.12 * d / back)));
  for (let k = 0; k < 5; k++) {
    const y = y0 + seat + k * step;
    const zb = -0.32 * d + k * 0.012 * d;
    const shell = k % 2 ? c.base : mix(c.base, c.dark, 0.25);
    body.box([0, y + 0.01 * h, 0.06 * d], [(0.86 - 0.012 * k) * w, 0.02 * h, 0.8 * d], shell);
    const top: Vec3 = [0, y + 0.02 * h + back * Math.cos(tilt) / 2, zb - back * Math.sin(tilt) / 2];
    body.orientedBox(top, [[1, 0, 0], [0, Math.cos(tilt), -Math.sin(tilt)], [0, Math.sin(tilt), Math.cos(tilt)]], [(0.4 - 0.006 * k) * w, back / 2, Math.min(0.01, 0.03 * d)], shell);
    // Front legs splay out and down to the chair below (or to the floor).
    const foot = k === 0 ? y0 : y - step;
    for (const s of [-1, 1]) {
      rod(body, [s * (0.4 * w - half), y, 0.4 * d - half - k * 0.004 * d], [s * (0.47 * w - half), foot + half, 0.44 * d - half - k * 0.004 * d], half, inoxDark);
      if (k === 0) rod(body, [s * (0.4 * w - half), y, zb + 0.02 * d], [s * (0.47 * w - half), y0 + half, -0.46 * d + half], half, inoxDark);
    }
  }
};

// ——— Serving line ———

/** Self-service counter: heated cabinet, three food pans, tray slide, sneeze guard and heat lamps that light. */
const servingCounter: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.04], [-0.48, 0.22], black);
  put(body, [-0.5, 0.5], [0.04, 0.64], [-0.5, 0.24], c.base);
  for (const x of [-0.33, 0, 0.33]) body.face([x * w, y0 + 0.36 * h, 0.24 * d + skin], [0.3 * w, 0.52 * h, 0], 2, 1, c.light);
  put(body, [-0.5, 0.5], [0.64, 0.66], [-0.5, 0.26], inox);
  // Food pans sitting in the hot well.
  for (let i = 0; i < 3; i++) {
    const x = (-0.3 + 0.3 * i) * w;
    body.box([x, y0 + 0.67 * h, -0.12 * d], [0.26 * w, 0.02 * h, 0.5 * d], inoxDark);
    body.face([x, y0 + 0.68 * h + skin, -0.12 * d], [0.23 * w, 0, 0.44 * d], 1, 1, food[i]!);
  }
  // Tray slide: three tubes on brackets.
  const half = Math.min(0.01, 0.02 * h, 0.04 * d);
  for (const x of [-0.45, 0, 0.45]) put(body, [x - 0.01, x + 0.01], [0.58, 0.62], [0.24, 0.47], inoxDark);
  for (const z of [0.3, 0.38, 0.46]) rod(body, [-0.5 * w + half, y0 + 0.62 * h + half, z * d], [0.5 * w - half, y0 + 0.62 * h + half, z * d], half, inox);
  // Sneeze guard: posts, slanted pale pane, top shelf with heat lamps underneath.
  for (const x of [-0.48, 0.48]) put(body, [x - 0.012, x + 0.012], [0.66, 0.98], [0.06, 0.1], inoxDark);
  const pane = Math.min(0.006, 0.02 * d);
  const a = 0.35;
  const ph = 0.24 * h;
  body.orientedBox([0, y0 + 0.73 * h + ph / 2 * Math.cos(a), 0.2 * d - ph / 2 * Math.sin(a)], [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], [0.47 * w, ph / 2, pane], frosted);
  put(body, [-0.5, 0.5], [0.98, 1], [-0.3, 0.12], inox);
  for (const x of [-0.3, 0, 0.3]) lamp.face([x * w, y0 + 0.98 * h - skin, -0.1 * d], [0.2 * w, 0, 0.08 * d], 1, -1, heat);
};

/** Stack of canteen trays on a low wheeled dolly. */
const trayStack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.46, 0.46], [0.1, 0.16], [-0.46, 0.46], darkSteel);
  const r = Math.min(0.03, 0.08 * Math.min(w, d), 0.05 * h);
  for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) caster(body, x * w, z * d, -h / 2, r);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const y0 = 0.16 + 0.84 * i / n;
    const y1 = 0.16 + 0.84 * (i + 1) / n;
    const dx = ((i * 7) % 3 - 1) * 0.012;
    put(body, [-0.47 + dx, 0.47 + dx], [y0, y1], [-0.48, 0.48], i % 2 ? c.base : c.dark);
  }
};

/** Tray return trolley: side panels, eight runners, four trays left with plates, cups and cutlery. */
const trayReturn: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.04, 0.08 * Math.min(w, d), 0.03 * h);
  for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) caster(body, x * w, z * d, y0, r);
  const yb = 2 * r / h;
  for (const side of [-1, 1]) put(body, mirrored(side, 0.45, 0.5), [yb, 1], [-0.5, 0.5], c.base);
  put(body, [-0.45, 0.45], [yb, yb + 0.03], [-0.5, 0.5], c.dark);
  put(body, [-0.45, 0.45], [0.97, 1], [-0.5, 0.5], c.dark);
  const levels = 8;
  const span = 0.97 - yb - 0.03;
  for (let i = 0; i < levels; i++) {
    const y = yb + 0.03 + span * (i + 0.5) / levels;
    for (const side of [-1, 1]) runner(body, side * 0.44 * w, 0.02 * w, y0 + y * h, 0.96 * d, inoxDark);
    if (i % 2 === 0) {
      const yt = y0 + y * h;
      body.box([0, yt + 0.006 * h, 0], [0.86 * w, 0.012 * h, 0.94 * d], rgb('#7b5a3c'));
      const top = yt + 0.012 * h;
      const pr = Math.min(0.1, 0.16 * w, 0.18 * d);
      body.prism([-0.15 * w, 0, 0.05 * d], 1, top, top + 0.012 * h, 0.8 * pr, 10, plate, pr);
      body.face([-0.15 * w, top + 0.012 * h + skin, 0.05 * d], [0.8 * pr, 0, 0.6 * pr], 1, 1, food[i / 2 % 4]!);
      if (i < 6) body.prism([0.25 * w, 0, -0.2 * d], 1, top, top + 0.05 * h, Math.min(0.03, 0.06 * w), 8, white, 0.8 * Math.min(0.03, 0.06 * w));
      body.face([0.22 * w, top + skin, 0.25 * d], [0.2 * w, 0, 0.02 * d], 1, 1, inox);
    }
  }
};

// ——— Kitchen ———

/** Six-burner range: two oven doors, knobs, cast grates over burners whose flames light, flue riser. */
const industrialStove: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.06], [-0.46, 0.42], black);
  put(body, [-0.5, 0.5], [0.06, 0.92], [-0.5, 0.44], c.base);
  put(body, [-0.5, 0.5], [0.92, 1], [-0.5, -0.42], c.base);
  const zf = 0.44 * d;
  for (const x of [-0.25, 0.25]) {
    body.face([x * w, y0 + 0.4 * h, zf + skin], [0.46 * w, 0.52 * h, 0], 2, 1, c.light);
    body.face([x * w, y0 + 0.42 * h, zf + 2 * skin], [0.26 * w, 0.16 * h, 0], 2, 1, darkSteel);
    put(body, [x - 0.18, x + 0.18], [0.62, 0.65], [0.44, 0.48], inox);
  }
  for (let i = 0; i < 6; i++) body.prism([(-0.4 + 0.16 * i) * w, y0 + 0.78 * h, 0], 2, zf, zf + 0.04 * d, Math.min(0.022, 0.03 * w, 0.04 * h), 8, black);
  const top = y0 + 0.92 * h;
  const half = Math.min(0.008, 0.02 * Math.min(w, d), 0.012 * h);
  for (let i = 0; i < 6; i++) {
    const x = (-0.33 + 0.33 * (i % 3)) * w;
    const z = (i < 3 ? -0.18 : 0.2) * d;
    const rb = Math.min(0.1, 0.12 * w, 0.16 * d);
    body.disc([x, top + skin, z], 1, rb, 8, darkSteel, 1);
    lamp.disc([x, top + 2 * skin, z], 1, 0.45 * rb, 8, flame, 1);
    rod(body, [x - 1.1 * rb, top + half, z], [x + 1.1 * rb, top + half, z], half, black);
    rod(body, [x, top + 3 * half, z - 1.1 * rb], [x, top + 3 * half, z + 1.1 * rb], half, black);
  }
};

/** Wall canopy hood over the cooking line: skirt, sloped front, chimney, grease filters and two lights underneath. */
const rangeHood: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const yb = Math.max(0.03, 3 * skin / h);
  put(body, [-0.5, 0.5], [yb, 0.28], [-0.5, 0.5], c.base);
  const under = y0 + yb * h;
  body.hexahedron([
    [-0.5 * w, y0 + 0.28 * h, -0.5 * d], [0.5 * w, y0 + 0.28 * h, -0.5 * d], [-0.42 * w, y0 + 0.72 * h, -0.5 * d], [0.42 * w, y0 + 0.72 * h, -0.5 * d],
    [-0.5 * w, y0 + 0.28 * h, 0.5 * d], [0.5 * w, y0 + 0.28 * h, 0.5 * d], [-0.42 * w, y0 + 0.72 * h, -0.1 * d], [0.42 * w, y0 + 0.72 * h, -0.1 * d],
  ], mix(c.base, c.light, 0.4));
  put(body, [-0.15, 0.15], [0.72, 1], [-0.5, -0.2], c.base);
  const grid = rgb('#5a646b');
  for (const x of [-0.28, 0.28]) {
    body.face([x * w, under - skin, -0.05 * d], [0.4 * w, 0, 0.6 * d], 1, -1, grid);
    for (let k = -2; k <= 2; k++) body.face([x * w + k * 0.07 * w, under - 2 * skin, -0.05 * d], [0.012 * w, 0, 0.6 * d], 1, -1, darkSteel);
  }
  for (const x of [-0.42, 0.42]) lamp.face([x * w, under - skin, 0.35 * d], [0.1 * w, 0, 0.1 * d], 1, -1, white);
};

/** Large stockpot of soup with two side handles and a ladle resting in it. */
const stockpot: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = 0.4 * Math.min(w, d);
  vessel(body, 0, 0, y0, y0 + 0.72 * h, r, 14, c.base, c.dark, 0.85, rgb('#b5652c'));
  const half = Math.min(0.008, 0.03 * r);
  for (const s of [-1, 1]) {
    rod(body, [s * r, y0 + 0.62 * h, -0.12 * d], [s * (r + 0.07 * w), y0 + 0.62 * h, -0.12 * d], half, c.dark);
    rod(body, [s * (r + 0.07 * w), y0 + 0.62 * h, -0.12 * d], [s * (r + 0.07 * w), y0 + 0.62 * h, 0.12 * d], half, c.dark);
    rod(body, [s * (r + 0.07 * w), y0 + 0.62 * h, 0.12 * d], [s * r, y0 + 0.62 * h, 0.12 * d], half, c.dark);
  }
  rod(body, [0.05 * w, y0 + 0.62 * h, 0.05 * d], [-0.3 * w, h / 2 - 2 * half, -0.3 * d], half, inoxDark);
};

/** Hood-type dishwasher: cabinet, raised hood on its posts, rack of plates in the open chamber, side tables. */
const dishwasherHood: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.04], [-0.46, 0.44], black);
  put(body, [-0.5, 0.5], [0.04, 0.58], [-0.5, 0.46], c.base);
  body.face([0, y0 + 0.3 * h, 0.46 * d + skin], [0.9 * w, 0.44 * h, 0], 2, 1, c.light);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(body, mirrored(x, 0.46, 0.5), [0.58, 0.8], mirrored(z, 0.42, 0.46), inoxDark);
  put(body, [-0.5, 0.5], [0.8, 1], [-0.5, 0.48], c.base);
  put(body, [-0.3, 0.3], [0.82, 0.86], [0.48, 0.5], inoxDark);
  put(body, [-0.45, 0.45], [0.58, 0.6], [-0.44, 0.44], darkSteel);
  for (let i = 0; i < 6; i++) {
    const z = (-0.3 + 0.12 * i) * d;
    const pr = Math.min(0.1, 0.09 * h, 0.2 * w);
    body.prism([-0.05 * w, y0 + 0.6 * h + pr, 0], 2, z - 0.005, z + 0.005, pr, 8, plate);
  }
  put(body, [0.25, 0.4], [0.6, 0.66], [-0.3, 0.3], darkSteel);
  body.face([0.1 * w, y0 + 0.7 * h, 0.48 * d + skin], [0.12 * w, 0.06 * h, 0], 2, 1, black);
};

/** Stainless prep table: upstand, undershelf with pans, chopping board, knife, vegetables and a mixing bowl. */
const prepTable: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.8, 0.85], [-0.5, 0.5], c.base);
  put(body, [-0.5, 0.5], [0.85, 0.93], [-0.5, -0.47], c.base);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(body, mirrored(x, 0.44, 0.47), [0, 0.8], mirrored(z, 0.42, 0.46), inoxDark);
  put(body, [-0.44, 0.44], [0.15, 0.18], [-0.42, 0.42], c.base);
  for (const x of [-0.25, 0.1]) put(body, [x - 0.14, x + 0.14], [0.18, 0.25], [-0.3, 0.3], inoxDark);
  // On the top: chopping board and knife, a pepper, a cabbage, a mixing bowl.
  const top = y0 + 0.85 * h;
  const bt = Math.min(0.02, 0.02 * h);
  body.box([-0.15 * w, top + bt / 2, 0.05 * d], [0.32 * w, bt, 0.5 * d], wood);
  const kh = Math.min(0.004, 0.004 * h);
  rod(body, [-0.22 * w, top + bt + kh, 0.12 * d], [-0.02 * w, top + bt + kh, -0.02 * d], kh, steel);
  rod(body, [-0.02 * w, top + bt + 2 * kh, -0.02 * d], [0.04 * w, top + bt + 2 * kh, -0.06 * d], 2 * kh, black);
  const vr = Math.min(0.045, 0.05 * w, 0.08 * d, 0.06 * h);
  body.sphere([-0.3 * w, top + bt + vr, -0.1 * d], vr, 6, 4, () => food[3]!);
  body.sphere([0.06 * w, top + vr, 0.3 * d], vr, 6, 4, () => food[1]!);
  vessel(body, 0.3 * w, 0.05 * d, top, top + Math.min(0.1, 0.12 * h), Math.min(0.15, 0.12 * w, 0.2 * d), 10, inox, inoxDark, 0.4, food[2]!, Math.min(0.08, 0.06 * w, 0.1 * d));
};

/** Cold room door leaf: thick insulated slab, gaskets, heavy latch handle outside, red safety release inside, thermometer. */
const coldRoomDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.36, 0.36], c.base);
  for (const sz of [-1, 1] as const) {
    const z: [number, number] = sz > 0 ? [0.36, 0.42] : [-0.42, -0.36];
    put(body, [-0.44, 0.44], [0.04, 0.96], z, c.light);
    put(body, [-0.44, 0.44], [0.04, 0.16], sz > 0 ? [0.42, 0.46] : [-0.46, -0.42], inox);
    for (const [x, y] of [[[-0.5, 0.5], [0, 0.02]], [[-0.5, 0.5], [0.98, 1]], [[-0.5, -0.48], [0.02, 0.98]], [[0.48, 0.5], [0.02, 0.98]]] as const) {
      put(body, x, y, sz > 0 ? [0.36, 0.4] : [-0.4, -0.36], darkSteel);
    }
  }
  // Outside: latch block and lever handle, hinges, thermometer.
  put(body, [0.34, 0.44], [0.44, 0.56], [0.42, 0.5], inox);
  const half = Math.min(0.012, 0.08 * d, 0.02 * w);
  rod(body, [0.38 * w, y0 + 0.5 * h, 0.5 * d - half], [0.08 * w, y0 + 0.47 * h, 0.5 * d - half], half, inox);
  for (const y of [[0.15, 0.25], [0.75, 0.85]] as const) put(body, [-0.48, -0.36], y, [0.42, 0.48], inox);
  body.face([0, y0 + 0.82 * h, 0.42 * d + skin], [0.16 * w, 0.06 * h, 0], 2, 1, black);
  const dw = 0.03 * w;
  digit(body, '0', -0.02 * w, y0 + 0.82 * h, dw, 0.04 * h, 0.2 * dw, 0.42 * d + 2 * skin, rgb('#ff4a3d'));
  digit(body, '4', 0.03 * w, y0 + 0.82 * h, dw, 0.04 * h, 0.2 * dw, 0.42 * d + 2 * skin, rgb('#ff4a3d'));
  // Inside: mushroom safety release.
  body.prism([0.39 * w, y0 + 0.5 * h, 0], 2, -0.5 * d, -0.42 * d, Math.min(0.025, 0.04 * w, 0.02 * h), 8, rgb('#c0392b'));
};

/** Dry store shelving: chrome posts, four shelves, flour sacks, big tins, cartons and an oil drum. */
const dryStoreShelf: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(body, mirrored(x, 0.48, 0.5), [0, 1], mirrored(z, 0.46, 0.5), inox);
  const shelves = [0.06, 0.34, 0.62, 0.9];
  for (const y of shelves) put(body, [-0.48, 0.48], [y, y + 0.015], [-0.48, 0.48], c.base);
  const lift = (y: number) => y0 + (y + 0.015) * h;
  // Bottom: three flour sacks lying down.
  for (let i = 0; i < 3; i++) {
    const x = (-0.3 + 0.3 * i) * w;
    const yb = lift(shelves[0]!);
    const sh = Math.min(0.16 * h, 0.2);
    body.hexahedron([
      [x - 0.13 * w, yb, -0.4 * d], [x + 0.13 * w, yb, -0.4 * d], [x - 0.1 * w, yb + sh, -0.32 * d], [x + 0.1 * w, yb + sh, -0.32 * d],
      [x - 0.13 * w, yb, 0.4 * d], [x + 0.13 * w, yb, 0.4 * d], [x - 0.1 * w, yb + sh, 0.32 * d], [x + 0.1 * w, yb + sh, 0.32 * d],
    ], rgb('#e6dcc3'));
    body.face([x, yb + 0.55 * sh, 0.36 * d + skin], [0.12 * w, 0.3 * sh, 0], 2, 1, rgb('#2a5f9e'));
  }
  // Second shelf: six big tins.
  const tr = Math.min(0.075, 0.06 * w, 0.18 * d);
  for (let i = 0; i < 6; i++) {
    const x = (-0.38 + 0.152 * i) * w;
    const yb = lift(shelves[1]!);
    body.prism([x, 0, 0], 1, yb, yb + Math.min(0.18, 0.13 * h), tr, 8, inox);
    body.face([x, yb + Math.min(0.09, 0.065 * h), tr * Math.cos(Math.PI / 8) + skin], [0.7 * tr, Math.min(0.1, 0.07 * h), 0], 2, 1, i % 2 ? food[0]! : food[3]!);
  }
  // Third shelf: cartons.
  for (const [x0, x1, top] of [[-0.46, -0.12, 0.22], [-0.1, 0.18, 0.18], [0.2, 0.46, 0.24]] as const) {
    put(body, [x0, x1], [shelves[2]! + 0.015, shelves[2]! + top], [-0.42, 0.38], rgb('#b88a5a'));
  }
  // Top: an oil drum and a stack of trays.
  const yt = lift(shelves[3]!);
  body.prism([-0.25 * w, 0, 0], 1, yt, h / 2 - 0.005 * h, Math.min(0.12, 0.15 * w, 0.3 * d), 8, rgb('#d9b42f'));
  put(body, [0.05, 0.45], [shelves[3]! + 0.015, 0.97], [-0.35, 0.35], inoxDark);
};

/** Wall chalkboard menu: wooden frame, title, four dishes with two-digit prices, chalk tray. */
const menuBoard: Builder = ({ body }, { size, color }) => {
  const [w, h] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0], board);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.46, 0.5), [0, 1], [0, 0.5], c.base);
  for (const y of [[0, 0.06], [0.94, 1]] as const) put(body, [-0.46, 0.46], y, [0, 0.5], c.base);
  const z = skin;
  stroke(body, [-0.22 * w, y0 + 0.84 * h], [0.22 * w, y0 + 0.84 * h], 0.05 * h, z, chalk);
  stroke(body, [-0.18 * w, y0 + 0.78 * h], [0.18 * w, y0 + 0.78 * h], 0.012 * h, z, chalk);
  const prices = ['45', '38', '62', '15'];
  prices.forEach((price, j) => {
    const y = y0 + (0.64 - 0.14 * j) * h;
    stroke(body, [-0.38 * w, y], [(0.05 - 0.05 * (j % 2)) * w, y], 0.025 * h, z, chalk);
    const cw = Math.min(0.045 * w, 0.06 * h);
    digit(body, price[0]!, 0.28 * w, y, cw, 0.08 * h, 0.2 * cw, z, chalk);
    digit(body, price[1]!, 0.28 * w + 1.4 * cw, y, cw, 0.08 * h, 0.2 * cw, z, chalk);
  });
  stroke(body, [-0.38 * w, y0 + 0.12 * h], [-0.1 * w, y0 + 0.12 * h], 0.03 * h, z, rgb('#e8b84a'));
};

/** Cutlery station: cabinet with a caddy of forks, knives and spoons, a napkin dispenser and stacked glasses. */
const cutleryStation: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.03], [-0.46, 0.44], black);
  put(body, [-0.5, 0.5], [0.03, 0.8], [-0.5, 0.46], c.base);
  body.face([0, y0 + 0.42 * h, 0.46 * d + skin], [0.9 * w, 0.7 * h, 0], 2, 1, c.light);
  put(body, [-0.1, 0.1], [0.62, 0.65], [0.46, 0.5], inoxDark);
  const top = y0 + 0.8 * h;
  const cr = Math.min(0.045, 0.1 * w, 0.12 * d);
  for (let i = 0; i < 3; i++) {
    const x = (-0.3 + 0.17 * i) * w;
    const z = 0.15 * d;
    vessel(body, x, z, top, top + 0.1 * h, cr, 8, inox, inoxDark, 0.2);
    for (let k = 0; k < 3; k++) rod(body, [x + (k - 1) * 0.3 * cr, top + 0.03 * h, z], [x + (k - 1) * 0.45 * cr, top + 0.17 * h, z + (k - 1) * 0.2 * cr], 0.12 * cr, [black, rgb('#2a5f9e'), food[3]!][i]!);
  }
  put(body, [0.15, 0.42], [0.8, 0.92], [-0.1, 0.3], white);
  body.face([0.285 * w, top + 0.06 * h, 0.3 * d + skin], [0.18 * w, 0.03 * h, 0], 2, 1, darkSteel);
  const gr = Math.min(0.035, 0.08 * w, 0.1 * d);
  for (const x of [-0.3, 0.05]) body.prism([x * w, 0, -0.25 * d], 1, top, top + 0.19 * h, gr, 8, frosted, 0.85 * gr);
};

/** Canteen meal tray left behind: plate with leftovers, bowl, glass, cutlery and a crumpled napkin. */
const mealTray: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 0.18], [-0.5, 0.5], c.base);
  for (const side of [-1, 1]) {
    put(body, mirrored(side, 0.46, 0.5), [0.18, 0.3], [-0.5, 0.5], c.dark);
    put(body, [-0.46, 0.46], [0.18, 0.3], mirrored(side, 0.44, 0.5), c.dark);
  }
  const y = -h / 2 + 0.18 * h;
  const pr = Math.min(0.11, 0.26 * w, 0.32 * d);
  body.prism([-0.15 * w, 0, 0.05 * d], 1, y, y + 0.15 * h, 0.85 * pr, 10, plate, pr);
  body.face([-0.2 * w, y + 0.15 * h + skin, 0.02 * d], [0.5 * pr, 0, 0.4 * pr], 1, 1, food[0]!);
  body.face([-0.08 * w, y + 0.15 * h + skin, 0.12 * d], [0.3 * pr, 0, 0.3 * pr], 1, 1, food[1]!);
  const br = Math.min(0.05, 0.12 * w, 0.15 * d);
  vessel(body, 0.25 * w, -0.25 * d, y, y + Math.min(0.04, 0.5 * h), br, 8, plate, plate, 0.5, food[2]!, 0.7 * br);
  const gr = Math.min(0.03, 0.08 * w, 0.1 * d);
  body.prism([0.3 * w, 0, 0.22 * d], 1, y, h / 2 - 2 * skin, gr, 8, frosted, 1.1 * gr);
  body.face([0.08 * w, y + skin, -0.36 * d], [0.32 * w, 0, 0.04 * d], 1, 1, inox);
  body.face([0.08 * w, y + skin, -0.27 * d], [0.32 * w, 0, 0.03 * d], 1, 1, inox);
  body.sphere([0.36 * w, y + 0.6 * gr, -0.02 * d], 0.6 * gr, 5, 3, () => paper);
};

/** Two stacked bread crates: baguettes and round loaves, the top crate half empty. */
const breadCrates: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const [ya, yb] of [[0, 0.46], [0.5, 0.96]] as const) {
    put(body, [-0.5, 0.5], [ya, ya + 0.04], [-0.5, 0.5], c.dark);
    const zo = Math.min(0.49, 0.5 - 1.5 * skin / d);
    for (const side of [-1, 1]) {
      put(body, mirrored(side, 0.46, 0.5), [ya + 0.04, yb], [-zo, zo], c.base);
      put(body, [-0.46, 0.46], [ya + 0.04, yb], mirrored(side, zo - 0.04, zo), c.base);
      for (const x of [-0.25, 0, 0.25]) body.face([x * w, y0 + (ya + yb) / 2 * h, side * (zo * d + skin)], [0.16 * w, 0.18 * h, 0], 2, side as 1 | -1, c.dark);
    }
  }
  const br = Math.min(0.035, 0.08 * Math.min(w, d), 0.08 * h);
  for (let i = 0; i < 5; i++) {
    const x = (-0.36 + 0.18 * i) * w;
    const y = y0 + 0.04 * h + br;
    body.prism([x, y, 0], 2, -0.44 * d, 0.44 * d, br, 6, bread, 0.8 * br);
  }
  for (const x of [-0.25, 0.2]) {
    const y = y0 + 0.54 * h;
    rod(body, [x * w, y + br, -0.4 * d], [(x + 0.05) * w, y0 + 0.99 * h - 1.5 * br, 0.3 * d], br, bread);
  }
  const lr = Math.min(0.07, 0.12 * w, 0.15 * d, 0.12 * h);
  body.sphere([0.32 * w, y0 + 0.54 * h + lr * 0.8, 0.25 * d], lr, 6, 4, (_, ring) => (ring === 3 ? mix(bread, white, 0.3) : bread));
};

/** Wall pan rack: rail on two brackets, S-hooks, two frying pans, a saucepan, a ladle and a whisk. */
const panRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [-0.45, 0.45]) put(body, [x - 0.03, x + 0.03], [0.88, 0.98], [-0.5, -0.1], c.dark);
  const half = Math.min(0.01, 0.04 * d, 0.02 * h);
  const yr = y0 + 0.93 * h;
  const zr = -0.2 * d;
  rod(body, [-0.46 * w, yr, zr], [0.46 * w, yr, zr], half, c.base);
  const hang = (x: number, len: number) => {
    rod(body, [x, yr - half, zr], [x, yr - 0.08 * h, zr], 0.4 * half, inoxDark);
    return yr - 0.08 * h - len;
  };
  for (const [fx, r] of [[-0.32, 0.12], [0.02, 0.1]] as const) {
    const x = fx * w;
    const rr = Math.min(r, 0.27 * h, 0.12 * w);
    const yc = hang(x, 0.25 * h) - rr;
    rod(body, [x, yr - 0.08 * h, zr + 0.1 * d], [x, yc + rr, zr + 0.1 * d], half, black);
    body.prism([x, yc, 0], 2, zr, zr + 0.12 * d, rr, 10, darkSteel, 0.9 * rr);
  }
  {
    const x = 0.28 * w;
    const rr = Math.min(0.08, 0.3 * h, 0.08 * w, 0.4 * d);
    const yc = hang(x, 0.2 * h) - rr;
    rod(body, [x, yr - 0.08 * h, zr], [x, yc + rr, zr], half, black);
    body.prism([x, yc, 0], 2, zr - 0.25 * d, zr + 0.5 * d, rr, 10, inox);
  }
  {
    const x = 0.42 * w;
    const end = hang(x, 0.45 * h);
    rod(body, [x, yr - 0.08 * h, zr], [x, end, zr], 0.5 * half, inox);
    const wr = Math.min(0.04, 0.05 * w, 0.2 * d);
    body.sphere([x, end + wr, zr], wr, 6, 3, () => inox);
  }
  {
    const x = -0.12 * w;
    const end = hang(x, 0.4 * h);
    rod(body, [x, yr - 0.08 * h, zr], [x, end + 0.1 * h, zr], 0.6 * half, black);
    body.prism([x, 0, zr], 1, end, end + 0.1 * h, Math.min(0.03, 0.04 * w, 0.15 * d), 6, inox, 0.3 * Math.min(0.03, 0.04 * w, 0.15 * d));
  }
};

/** Tall gastronorm rack trolley: runners, six lidded pans slid in, push handle, casters. */
const gastronormTrolley: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.04, 0.08 * Math.min(w, d), 0.03 * h);
  for (const x of [-0.38, 0.38]) for (const z of [-0.4, 0.4]) caster(body, x * w, z * d, y0, r);
  const yb = 2 * r / h;
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(body, mirrored(x, 0.44, 0.48), [yb, 0.94], mirrored(z, 0.44, 0.48), c.base);
  put(body, [-0.44, 0.44], [yb, yb + 0.02], [-0.44, 0.44], c.dark);
  put(body, [-0.48, 0.48], [0.94, 0.96], [-0.48, 0.48], c.dark);
  const half = Math.min(0.01, 0.02 * w, 0.03 * d, 0.01 * h);
  const zh = -0.5 * d + 1.5 * half;
  for (const x of [-0.4, 0.4]) rod(body, [x * w, y0 + 0.96 * h, zh], [x * w, h / 2 - 1.5 * half, zh], half, inoxDark);
  rod(body, [-0.4 * w, h / 2 - 1.5 * half, zh], [0.4 * w, h / 2 - 1.5 * half, zh], half, inoxDark);
  const levels = 8;
  for (let i = 0; i < levels; i++) {
    const y = yb + 0.02 + (0.92 - yb - 0.02) * (i + 0.5) / levels;
    for (const side of [-1, 1]) runner(body, side * 0.43 * w, 0.02 * w, y0 + y * h, 0.88 * d, inoxDark);
    if ([0, 1, 3, 5, 6].includes(i)) {
      put(body, [-0.42, 0.42], [y, y + 0.04], [-0.42, 0.44], inox);
      put(body, [-0.41, 0.41], [y + 0.04, y + 0.047], [-0.41, 0.43], i % 3 ? c.light : inoxDark);
    }
  }
};

/** Waste sorting station: four bins with coloured lids, slots and pictograms (glass, paper, packaging, food). */
const wasteSorting: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const lids = [rgb('#2e9e5b'), rgb('#2a6fb8'), rgb('#e2b13c'), rgb('#7a5240')];
  const z = 0.46 * d + skin;
  lids.forEach((lid, i) => {
    const x0 = -0.5 + 0.25 * i;
    put(body, [x0 + 0.01, x0 + 0.24], [0, 0.84], [-0.46, 0.46], rgb('#5f6b75'));
    put(body, [x0, x0 + 0.25], [0.84, 0.92], [-0.48, 0.48], lid);
    const xc = (x0 + 0.125) * w;
    body.face([xc, y0 + 0.92 * h + skin, 0.2 * d], [0.14 * w, 0, 0.1 * d], 1, 1, black);
    body.face([xc, y0 + 0.62 * h, z], [0.19 * w, 0.2 * h, 0], 2, 1, lid);
    const p = Math.min(0.06 * w, 0.08 * h);
    const pz = z + skin;
    const py = y0 + 0.62 * h;
    if (i === 0) {
      stroke(body, [xc, py - p], [xc, py + 0.4 * p], 0.6 * p, pz, white);
      stroke(body, [xc, py + 0.4 * p], [xc, py + p], 0.25 * p, pz, white);
    } else if (i === 1) {
      for (let k = 0; k < 3; k++) stroke(body, [xc - 0.6 * p, py + (0.6 - 0.6 * k) * p], [xc + 0.6 * p, py + (0.6 - 0.6 * k) * p], 0.2 * p, pz, white);
    } else if (i === 2) {
      stroke(body, [xc - 0.7 * p, py - 0.7 * p], [xc + 0.7 * p, py + 0.7 * p], 0.25 * p, pz, white);
      stroke(body, [xc - 0.7 * p, py + 0.7 * p], [xc + 0.7 * p, py - 0.7 * p], 0.25 * p, pz, white);
    } else {
      stroke(body, [xc, py - 0.8 * p], [xc, py + 0.8 * p], 0.5 * p, pz, white);
      stroke(body, [xc, py + 0.8 * p], [xc + 0.5 * p, py + 1.0 * p], 0.15 * p, pz, white);
    }
  });
  put(body, [-0.5, 0.5], [0.97, 1], [-0.5, -0.46], darkSteel);
  put(body, [-0.5, -0.48], [0.92, 0.97], [-0.5, -0.46], darkSteel);
  put(body, [0.48, 0.5], [0.92, 0.97], [-0.5, -0.46], darkSteel);
};

/** Countertop drink dispenser: base with drip tray, two juice tanks (orange, red) under lids, taps. */
const drinkDispenser: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.18], [-0.5, 0.3], c.base);
  put(body, [-0.46, 0.46], [0, 0.04], [0.3, 0.5], darkSteel);
  body.face([0, y0 + 0.04 * h + skin, 0.4 * d], [0.88 * w, 0, 0.18 * d], 1, 1, black);
  for (const [side, juice] of [[-1, rgb('#f29a2e')], [1, rgb('#c23a4a')]] as const) {
    const x = mirrored(side, 0.03, 0.47);
    put(body, x, [0.18, 0.78], [-0.4, 0.26], juice);
    put(body, x, [0.78, 0.9], [-0.4, 0.26], frosted);
    put(body, [x[0] - 0.01, x[1] + 0.01], [0.9, 0.96], [-0.42, 0.28], c.dark);
    put(body, [(x[0] + x[1]) / 2 - 0.04, (x[0] + x[1]) / 2 + 0.04], [0.96, 1], [-0.1, 0], c.dark);
    const xc = (x[0] + x[1]) / 2 * w;
    put(body, [(x[0] + x[1]) / 2 - 0.05, (x[0] + x[1]) / 2 + 0.05], [0.12, 0.17], [0.3, 0.4], darkSteel);
    put(body, [(x[0] + x[1]) / 2 - 0.02, (x[0] + x[1]) / 2 + 0.02], [0.17, 0.22], [0.34, 0.38], white);
    body.face([xc, y0 + 0.5 * h, 0.26 * d + skin], [0.16 * w, 0.12 * h, 0], 2, 1, white);
  }
};

export const decorLot14Builders = {
  'canteen-table': canteenTable, 'stacked-chairs': stackedChairs, 'serving-counter': servingCounter, 'tray-stack': trayStack,
  'tray-return': trayReturn, 'industrial-stove': industrialStove, 'range-hood': rangeHood, stockpot,
  'dishwasher-hood': dishwasherHood, 'prep-table': prepTable, 'cold-room-door': coldRoomDoor, 'dry-store-shelf': dryStoreShelf,
  'menu-board': menuBoard, 'cutlery-station': cutleryStation, 'meal-tray': mealTray, 'bread-crates': breadCrates,
  'pan-rack': panRack, 'gastronorm-trolley': gastronormTrolley, 'waste-sorting': wasteSorting, 'drink-dispenser': drinkDispenser,
} satisfies Partial<Record<KitAssetId, Builder>>;
