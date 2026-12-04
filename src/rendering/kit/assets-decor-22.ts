import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  black, darkSteel, digit, digitSegments, fitted, flatQuad, hazard, rod, shades, skin, slab, steel, stroke, white,
  type Builder,
} from './parts';

/*
 * Lot 22 of the kit (docs/38): basic puzzle objects, each one drawn for an existing mechanism
 * (light, switch, buttons, crank, door, terminal, item, socket) and played in the Lab scene
 * « Objets d'énigme de base ». Same rules as the rest of the kit (ADR 0045): front is +z, the
 * entity box is centred on the origin, flat details sit `skin` proud of their support.
 */

const ink = rgb('#3a3f44');
const pale = rgb('#d6dade');
const brass = rgb('#c9a227');
const chip = rgb('#d4b25a');

const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const add = (p: Vec3, ...vs: Vec3[]): Vec3 => vs.reduce<Vec3>((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]], p);

/**
 * A seven-segment digit on any plane: `right` and `up` span the plane (unit vectors), `normal`
 * faces the viewer. Used on the padlock wheels and the card, whose faces are not facing +z.
 */
function glyph(m: Mesher, value: string, center: Vec3, right: Vec3, up: Vec3, normal: Vec3, width: number, height: number, line: number, color: RGB) {
  const at = (u: number, v: number) => add(center, scale(right, u), scale(up, v));
  const [l, r, t, b] = [-width / 2, width / 2, height / 2, -height / 2];
  const ends: Record<string, [[number, number], [number, number]]> = {
    a: [[l, t], [r, t]], b: [[r, t], [r, 0]], c: [[r, 0], [r, b]], d: [[l, b], [r, b]],
    e: [[l, 0], [l, b]], f: [[l, t], [l, 0]], g: [[l, 0], [r, 0]],
  };
  const half = line / 2;
  for (const segment of digitSegments[value] ?? '') {
    const [[u0, v0], [u1, v1]] = ends[segment]!;
    if (v0 === v1) m.quad(at(u0 + half, v0 - half), at(u1 - half, v0 - half), at(u1 - half, v0 + half), at(u0 + half, v0 + half), color, normal);
    else m.quad(at(u0 - half, v0 - half), at(u0 + half, v0 - half), at(u0 + half, v1 + half), at(u0 - half, v1 + half), color, normal);
  }
}

/**
 * Wall UV lamp: a black-light tube under a dark hood, between two end caps. The tube is the `light`
 * part: it glows violet when the light is on. Meant for a `light` entity (`model: 'uv-lamp'`)
 * whose light reveals a marking (`reveal: 'light'`).
 */
const uvLamp: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0.05, 0.8], [-0.5, -0.3], steel);
  const hood = 0.5 * d - 2 * skin;
  slab(body, [-w / 2, w / 2], [y0 + 0.8 * h, h / 2], [-d / 2, hood], darkSteel);
  put(body, [-0.5, -0.42], [0.05, 0.8], [-0.3, 0.35], darkSteel);
  put(body, [0.42, 0.5], [0.05, 0.8], [-0.3, 0.35], darkSteel);
  // Tube clips, a third of the way from each end.
  for (const x of [-0.25, 0.25]) put(body, [x - 0.02, x + 0.02], [0.05, 0.25], [-0.3, 0.1], steel);
  const r = Math.min(0.22 * h, 0.28 * d);
  lamp.prism([0, y0 + 0.42 * h, 0], 0, -0.42 * w, 0.42 * w, r, 8, c.light);
  // « UV » on the hood front, and a violet sticker.
  const zf = hood + skin;
  const [top, bottom] = [y0 + 0.97 * h, y0 + 0.83 * h];
  const line = Math.min(0.025 * h, 0.012 * w);
  const x0 = -0.3 * w;
  const lw = 0.05 * w;
  stroke(body, [x0, top], [x0, bottom], line, zf, white);
  stroke(body, [x0, bottom], [x0 + lw, bottom], line, zf, white);
  stroke(body, [x0 + lw, bottom], [x0 + lw, top], line, zf, white);
  stroke(body, [x0 + 1.6 * lw, top], [x0 + 2.1 * lw, bottom], line, zf, white);
  stroke(body, [x0 + 2.1 * lw, bottom], [x0 + 2.6 * lw, top], line, zf, white);
  body.face([0.3 * w, y0 + 0.9 * h, zf], [0.2 * w, 0.1 * h, 0], 2, 1, c.base);
};

/**
 * Wall rocker switch at robot height: a plate, a bezel and the rocker (the `light` part, lit when
 * the switch is on). For a `switch` entity on a wall.
 */
const wallSwitch: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.1], white);
  put(body, [-0.36, 0.36], [0.2, 0.8], [-0.1, 0.1], pale);
  const corner = (index: number): Vec3 => {
    const front = index & 4;
    const high = index & 2;
    return [(index & 1 ? 0.28 : -0.28) * w, y0 + (high ? 0.72 : 0.28) * h, (front ? (high ? 0.5 : 0.28) : 0.1) * d];
  };
  lamp.hexahedron(Array.from({ length: 8 }, (_, index) => corner(index)), c.light);
  const zf = -0.1 * d + skin;
  body.face([0, y0 + 0.9 * h, zf], [0.4 * w, 0.05 * h, 0], 2, 1, ink);
  body.disc([0, y0 + 0.1 * h, zf], 2, 0.04 * Math.min(w, h), 6, steel, 1);
};

/**
 * Wall push button: a plate, a steel ring and a round cap (the `light` part). For a counter, a
 * timed button or a step button on a wall.
 */
const wallButton: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const s = Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.1], white);
  body.prism([0, 0, 0], 2, -0.1 * d, 0.15 * d, 0.38 * s, 12, steel);
  lamp.prism([0, 0, 0], 2, 0.15 * d, 0.45 * d, 0.3 * s, 12, c.light, 0.27 * s);
  body.face([0, y0 + 0.06 * h, -0.1 * d + skin], [0.4 * w, 0.05 * h, 0], 2, 1, ink);
};

/**
 * Combination padlock body: a brass block with a bevelled top, the two shackle holes and the
 * dark window where the number wheels (separate `crank` entities) turn. The shackle is a third
 * entity, a `door` that rises when the code is right.
 */
const padlockBody: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.88], [-0.5, 0.3], c.base);
  const top = h / 2 - 1.5 * skin;
  const bevel = top - (y0 + 0.88 * h);
  body.frustum([0, y0 + 0.88 * h + bevel / 2, -0.1 * d], [w, bevel, 0.8 * d], [0.86 * w, 0.6 * d], c.base);
  for (const x of [-0.3, 0.3]) body.disc([x * w, top + skin, -0.1 * d], 1, Math.min(0.06 * w, 0.2 * d), 8, black, 1);
  const zf = 0.3 * d + skin;
  body.face([0, y0 + 0.46 * h, zf], [0.86 * w, 0.34 * h, 0], 2, 1, black);
  body.face([0, y0 + 0.25 * h, zf], [0.86 * w, 0.025 * h, 0], 2, 1, white);
  body.face([0, y0 + 0.12 * h, zf], [0.5 * w, 0.1 * h, 0], 2, 1, c.dark);
  body.face([0, y0 + 0.725 * h, zf], [0.04 * w, 0.1 * h, 0], 2, 1, white);
};

/**
 * Number wheel of the padlock: ten flats showing 0 to 9 between two knurled rims. Drawn for a
 * `crank` of ten stops turning about x: step 1 shows 0 at the front, step k + 1 shows k.
 */
const padlockDial: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const R = 0.49 * Math.min(h, d);
  const r = 0.88 * R;
  body.prism([0, 0, 0], 0, -0.36 * w, 0.36 * w, r, 10, c.base, r, 0);
  body.prism([0, 0, 0], 0, -0.5 * w, -0.36 * w, R, 12, c.dark);
  body.prism([0, 0, 0], 0, 0.36 * w, 0.5 * w, R, 12, c.dark);
  // Flat k faces the front (angle 90° from +y towards +z) once the wheel has turned k stops.
  const apothem = r * Math.cos(Math.PI / 10);
  const flat = 2 * r * Math.sin(Math.PI / 10);
  const height = 0.62 * flat;
  const width = Math.min(0.36 * w, 0.75 * height);
  const line = Math.min(0.16 * width, 0.14 * height);
  for (let k = 0; k < 10; k++) {
    const psi = Math.PI / 2 - k * Math.PI / 5;
    const normal: Vec3 = [0, Math.cos(psi), Math.sin(psi)];
    const up: Vec3 = [0, Math.sin(psi), -Math.cos(psi)];
    glyph(body, String(k), scale(normal, apothem + skin), [1, 0, 0], up, normal, width, height, line, white);
  }
};

/** Padlock shackle: a chromed U, the long leg in the body, the short one free. A `door` that lifts. */
const padlockShackle: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const rr = Math.min(0.4 * d, 0.07 * w, 0.1 * h);
  const rx = 0.5 * w - rr;
  const ya = y0 + 0.45 * h;
  const ry = h / 2 - rr - ya;
  body.tube([-rx, y0, 0], [-rx, ya, 0], rr, 6, c.base);
  body.tube([rx, y0 + 0.25 * h, 0], [rx, ya, 0], rr, 6, c.base);
  const n = 6;
  for (let k = 0; k < n; k++) {
    const a0 = Math.PI - k * Math.PI / n;
    const a1 = Math.PI - (k + 1) * Math.PI / n;
    body.tube([rx * Math.cos(a0), ya + ry * Math.sin(a0), 0], [rx * Math.cos(a1), ya + ry * Math.sin(a1), 0], rr, 6, c.base);
  }
};

/**
 * Digicode: a dark housing, a screen (the `light` part: it lights up once the code is accepted)
 * and twelve keys with their digits, cancel in red and confirm in green. For a `terminal` or a
 * `keypad` entity.
 */
const digicode: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.2], darkSteel);
  put(body, [-0.44, 0.44], [0.04, 0.96], [0.2, 0.3], black);
  const zf = 0.3 * d + skin;
  lamp.face([0, y0 + 0.81 * h, zf], [0.76 * w, 0.17 * h, 0], 2, 1, c.light);
  for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * 0.16 * w;
    stroke(body, [x - 0.05 * w, y0 + 0.77 * h], [x + 0.05 * w, y0 + 0.77 * h], Math.min(0.015 * h, 0.03 * w), zf + skin, black);
  }
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];
  labels.forEach((label, index) => {
    const [row, col] = [Math.floor(index / 3), index % 3];
    const x = (col - 1) * 0.27 * w;
    const y = y0 + (0.6 - row * 0.15) * h;
    const key = label === 'C' ? rgb('#c0392b') : label === 'OK' ? rgb('#2e9e5b') : steel;
    const front = 0.5 * d - 2 * skin;
    slab(body, [x - 0.1 * w, x + 0.1 * w], [y - 0.055 * h, y + 0.055 * h], [0.3 * d, front], key);
    if (label.length === 1 && label !== 'C') {
      digit(body, label, x, y, 0.07 * w, 0.065 * h, Math.min(0.012 * w, 0.01 * h), front + skin, black);
    }
  });
  body.face([0, y0 + 0.035 * h, zf], [0.3 * w, 0.02 * h, 0], 2, 1, white);
};

/**
 * Safe body, open at the front: thick walls on four short feet, a dark lining and a brass plate.
 * The door is a separate `door` entity (`safe-door`); give the body colliders for its walls so
 * that an item fits inside.
 */
const safeBody: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const tx = Math.min(0.1 * w, 0.05);
  const ty = Math.min(0.1 * h, 0.05);
  const tz = Math.min(0.12 * d, 0.05);
  const fh = Math.min(0.05 * h, 0.03);
  const fz = d / 2 - 2 * skin;
  const [xl, xr, yb, yt, zb] = [-w / 2, w / 2, y0 + fh, h / 2, -d / 2];
  for (const x of [xl + tx / 2, xr - tx / 2]) for (const z of [zb + tz / 2, fz - tz / 2]) {
    slab(body, [x - tx / 2, x + tx / 2], [y0, yb], [z - tz / 2, z + tz / 2], black);
  }
  slab(body, [xl, xr], [yb, yt], [zb, zb + tz], c.base);
  slab(body, [xl, xl + tx], [yb, yt], [zb + tz, fz], c.base);
  slab(body, [xr - tx, xr], [yb, yt], [zb + tz, fz], c.base);
  slab(body, [xl + tx, xr - tx], [yt - ty, yt], [zb + tz, fz], c.base);
  slab(body, [xl + tx, xr - tx], [yb, yb + ty], [zb + tz, fz], c.base);
  // Lining, then the plate on the top rail and the bolt holes along the right post.
  const [ix0, ix1, iy0, iy1] = [xl + tx, xr - tx, yb + ty, yt - ty];
  const [mx, my, mz] = [(ix0 + ix1) / 2, (iy0 + iy1) / 2, (zb + tz + fz) / 2];
  body.face([mx, my, zb + tz + skin], [ix1 - ix0, iy1 - iy0, 0], 2, 1, c.dark);
  body.face([mx, iy0 + skin, mz], [ix1 - ix0, 0, fz - zb - tz], 1, 1, c.dark);
  body.face([ix0 + skin, my, mz], [0, iy1 - iy0, fz - zb - tz], 0, 1, c.dark);
  body.face([ix1 - skin, my, mz], [0, iy1 - iy0, fz - zb - tz], 0, -1, c.dark);
  body.face([0, yt - ty / 2, fz + skin], [0.3 * w, 0.6 * ty, 0], 2, 1, brass);
  for (const k of [0.3, 0.5, 0.7]) body.face([xr - tx / 2, yb + k * (yt - yb), fz + skin], [0.4 * tx, 0.04 * (yt - yb), 0], 2, 1, black);
};

/**
 * Safe door: a thick plate with a raised panel, a three-spoke handle wheel, hinge straps on the
 * left and a brass name plate. A `door` that slides open.
 */
const safeDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const s = Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.1], c.base);
  put(body, [-0.4, 0.4], [0.1, 0.9], [0.1, 0.3], c.light);
  for (const [a, b] of [[0.15, 0.3], [0.7, 0.85]] as const) put(body, [-0.48, -0.43], [a, b], [0.1, 0.25], steel);
  const boss = 0.08 * s;
  body.prism([0, 0, 0], 2, 0.3 * d, 0.42 * d, boss, 8, steel);
  const half = Math.min(0.012 * s, 0.07 * d);
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + k * 2 * Math.PI / 3;
    const tip: Vec3 = [0.2 * s * Math.cos(a), 0.2 * s * Math.sin(a), 0.38 * d];
    rod(body, [0, 0, 0.38 * d], tip, half, steel);
    body.prism([tip[0], tip[1], 0], 2, 0.3 * d, 0.5 * d, Math.min(0.025 * s, 0.1 * d), 6, black);
  }
  const zp = 0.3 * d + skin;
  body.face([0, y0 + 0.8 * h, zp], [0.3 * w, 0.06 * h, 0], 2, 1, brass);
  body.face([0, y0 + 0.8 * h, zp + skin], [0.2 * w, 0.012 * h, 0], 2, 1, ink);
};

/**
 * Access card lying flat: white card, coloured band, gold chip, photo and number. An `item` to
 * carry to a reader (`socket`).
 */
const accessCard: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const top = h / 2 - 1.5 * skin;
  slab(body, [-w / 2, w / 2], [y0, top], [-d / 2, d / 2], white);
  const y = top + skin;
  flatQuad(body, 0, -0.3 * d, y, 0.5 * w, 0.18 * d, 0, c.base);
  flatQuad(body, -0.28 * w, 0.1 * d, y, 0.1 * w, 0.12 * d, 0, chip);
  flatQuad(body, 0.28 * w, 0.2 * d, y, 0.13 * w, 0.12 * d, 0, pale);
  flatQuad(body, 0.28 * w, -0.02 * d, y, 0.13 * w, 0.06 * d, 0, ink);
  const [cell, tall] = [0.07 * w, 0.14 * d];
  const line = Math.min(0.012 * w, 0.025 * d);
  [...'038'].forEach((ch, k) => glyph(body, ch, [-0.3 * w + k * 1.5 * cell, y, 0.36 * d], [1, 0, 0], [0, 0, -1], [0, 1, 0], cell, tall, line, ink));
};

/**
 * Robot flap: a guillotine panel sized for R-01, hazard band at the top, a robot pictogram and a
 * finger slot. A `door` that rises into the wall.
 */
const robotFlap: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.06, 1], [-0.5, 0.3], c.base);
  put(body, [-0.5, 0.5], [0, 0.06], [-0.3, 0.3], black);
  const zf = 0.3 * d + skin;
  body.face([0, y0 + 0.92 * h, zf], [w, 0.1 * h, 0], 2, 1, hazard);
  for (let k = 0; k < 7; k++) {
    const x = -0.5 * w + (k + 0.25) * w / 7;
    const [b, t] = [y0 + 0.875 * h, y0 + 0.965 * h];
    const lean = 0.04 * w;
    body.quad([x, b, zf + skin], [x + 0.06 * w, b, zf + skin], [x + 0.06 * w + lean, t, zf + skin], [x + lean, t, zf + skin], black, [0, 0, 1]);
  }
  // R-01 seen from the front: head, eyes, antenna, neck and tracks.
  body.face([0, y0 + 0.6 * h, zf], [0.22 * w, 0.18 * h, 0], 2, 1, white);
  for (const x of [-0.05, 0.05]) body.face([x * w, y0 + 0.61 * h, zf + skin], [0.04 * w, 0.05 * h, 0], 2, 1, ink);
  const line = Math.min(0.012 * w, 0.02 * h);
  stroke(body, [0, y0 + 0.69 * h], [0, y0 + 0.78 * h], line, zf, white);
  stroke(body, [0, y0 + 0.4 * h], [0, y0 + 0.51 * h], line, zf, white);
  body.face([0, y0 + 0.34 * h, zf], [0.32 * w, 0.1 * h, 0], 2, 1, white);
  body.face([0, y0 + 0.14 * h, zf], [0.22 * w, 0.05 * h, 0], 2, 1, black);
};

/**
 * Low ventilation grille: a frame, six slanted louvres and four screws. A `door` (or slider) that
 * opens once the screws are out.
 */
const ventCover: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.88, 1], [-0.5, 0.3], c.base);
  put(body, [-0.5, 0.5], [0, 0.12], [-0.5, 0.3], c.base);
  put(body, [-0.5, -0.42], [0.12, 0.88], [-0.5, 0.3], c.base);
  put(body, [0.42, 0.5], [0.12, 0.88], [-0.5, 0.3], c.base);
  const n = 6;
  const pitch = 0.76 * h / n;
  const tilt = 0.7;
  const [cs, sn] = [Math.cos(tilt), Math.sin(tilt)];
  const ht = Math.min(0.06 * d, 0.08 * pitch);
  const hv = Math.min(0.55 * pitch / cs, (0.35 * d - cs * ht) / sn);
  for (let k = 0; k < n; k++) {
    const yc = y0 + 0.12 * h + (k + 0.5) * pitch;
    body.orientedBox([0, yc, -0.1 * d], [[1, 0, 0], [0, cs, -sn], [0, sn, cs]], [0.42 * w, hv, ht], c.dark);
  }
  const rs = Math.min(0.035 * w, 0.05 * h);
  const zs = 0.5 * d - 1.5 * skin;
  for (const x of [-0.46, 0.46]) for (const y of [0.06, 0.94]) {
    body.prism([x * w, y0 + y * h, 0], 2, 0.3 * d, zs, rs, 6, steel);
    body.face([x * w, y0 + y * h, zs + skin], [1.4 * rs, 0.3 * rs, 0], 2, 1, black);
  }
};

/**
 * Locking screw: a yellow plate, a big cross-head screw and a small LED (the `light` part, lit
 * once the screwdriver is in). For a `socket` that takes a screwdriver.
 */
const screwSocket: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const s = Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0], c.base);
  body.face([0, -0.04 * h, skin], [0.76 * w, 0.68 * h, 0], 2, 1, darkSteel);
  const top = Math.min(0.45 * d, 0.5 * d - 1.5 * skin);
  body.prism([0, -0.04 * h, 0], 2, 0, top, 0.24 * s, 10, steel, 0.2 * s);
  body.face([0, -0.04 * h, top + skin], [0.28 * s, 0.05 * s, 0], 2, 1, black);
  body.face([0, -0.04 * h, top + skin], [0.05 * s, 0.28 * s, 0], 2, 1, black);
  lamp.prism([0, y0 + 0.88 * h, 0], 2, 0, 0.3 * d, 0.05 * s, 6, c.light);
};

export const decorLot22Builders = {
  'uv-lamp': uvLamp, 'wall-switch': wallSwitch, 'wall-button': wallButton,
  'padlock-body': padlockBody, 'padlock-dial': padlockDial, 'padlock-shackle': padlockShackle,
  digicode, 'safe-body': safeBody, 'safe-door': safeDoor, 'access-card': accessCard,
  'robot-flap': robotFlap, 'vent-cover': ventCover, 'screw-socket': screwSocket,
} satisfies Partial<Record<KitAssetId, Builder>>;
