import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, fitted, flatQuad, grass, hazard, paper, rod, shades, skin, steel, tri, white, wood, type Builder,
} from './parts';

/*
 * Lot 3 of the decor kit (docs/38): pipe fittings, safety and site gear, small readable objects,
 * leisure, things left behind, cleaning. Same rules as the rest of the kit (ADR 0045): front is +z,
 * the entity box is centred on the origin, details sit `skin` proud of their support.
 */

const sky = rgb('#9fd3ea');
const blue = rgb('#2a6f97');
const green = rgb('#3f8f4a');
const gold = rgb('#c98b12');

/** A flat bar in the plane z = `z`, from `p` to `q` (x, y), facing +z: pictograms, handwriting. */
function stroke(m: Mesher, p: readonly [number, number], q: readonly [number, number], width: number, z: number, color: RGB) {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const length = Math.hypot(dx, dy);
  const nx = -dy / length * width / 2;
  const ny = dx / length * width / 2;
  m.quad([p[0] + nx, p[1] + ny, z], [q[0] + nx, q[1] + ny, z], [q[0] - nx, q[1] - ny, z], [p[0] - nx, p[1] - ny, z], color, [0, 0, 1]);
}

/** A face on the facet of a vertical n-gon prism that looks towards +z (labels on bottles). */
function facetLabel(m: Mesher, x: number, y: number, radius: number, segments: number, height: number, color: RGB) {
  const half = Math.PI / segments;
  m.face([x, y, radius * Math.cos(half) + skin], [1.8 * radius * Math.sin(half), height, 0], 2, 1, color);
}

/* ---------- Conduites ---------- */

/** Pipe elbow: an upright arm and a level one joined by a mitred bend, collars at both open ends. */
const pipeElbow: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(d, w / 2, h / 2) / 2;
  const pipe = 0.66 * r;
  const x = -w / 2 + r;
  const y = h / 2 - r;
  const k = 0.9 * r;
  body.tube([x, y0 + skin, 0], [x, y - k, 0], pipe, 8, c.base);
  body.tube([x, y - k - 0.25 * r, 0], [x + k + 0.25 * r, y, 0], pipe, 8, c.base);
  body.tube([x + k, y, 0], [w / 2 - skin, y, 0], pipe, 8, c.base);
  body.prism([x, 0, 0], 1, y0, y0 + 0.4 * r, r, 8, c.dark);
  body.prism([0, y, 0], 0, w / 2 - 0.4 * r, w / 2, r, 8, c.dark);
};

/** Pipe tee: a level run with a branch going down from its middle, collars at the three ends. */
const pipeTee: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(d, w / 3, h / 2) / 2;
  const pipe = 0.66 * r;
  const y = h / 2 - r;
  body.prism([0, y, 0], 0, -w / 2 + skin, w / 2 - skin, pipe, 8, c.base);
  body.prism([0, 0, 0], 1, y0 + skin, y, pipe, 8, c.base);
  body.prism([0, y, 0], 0, -0.8 * r, 0.8 * r, 0.8 * r, 8, c.base);
  for (const sign of [-1, 1]) body.prism([0, y, 0], 0, sign > 0 ? w / 2 - 0.4 * r : -w / 2, sign > 0 ? w / 2 : -w / 2 + 0.4 * r, r, 8, c.dark);
  body.prism([0, 0, 0], 1, y0, y0 + 0.4 * r, r, 8, c.dark);
};

/** Flanged joint on a level pipe: two flanges, a dark gasket between them, six bolts through. */
const pipeFlange: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const R = 0.5 * Math.min(h, d);
  for (const sign of [-1, 1]) {
    body.prism([0, 0, 0], 0, sign > 0 ? 0.12 * w : -w / 2, sign > 0 ? w / 2 : -0.12 * w, 0.5 * R, 8, c.base);
    body.prism([0, 0, 0], 0, sign > 0 ? 0.02 * w : -0.12 * w, sign > 0 ? 0.12 * w : -0.02 * w, 0.96 * R, 10, c.dark);
  }
  body.prism([0, 0, 0], 0, -0.02 * w, 0.02 * w, 0.86 * R, 10, black);
  const bolt = Math.min(0.14 * R, 0.06 * w);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    body.box([0, Math.sin(a) * 0.76 * R, Math.cos(a) * 0.76 * R], [0.34 * w, bolt, bolt], steel);
  }
};

/* ---------- Sécurité et chantier ---------- */

/** Fire extinguisher: red bottle with its label, valve head and gauge, lever, hose to a horn. */
const fireExtinguisher: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(0.38 * w, 0.42 * d);
  const x = -w / 2 + r;
  body.prism([x, 0, 0], 1, y0, y0 + 0.03 * h, r, 10, black);
  body.prism([x, 0, 0], 1, y0 + 0.03 * h, y0 + 0.74 * h, 0.95 * r, 10, c.base);
  body.prism([x, 0, 0], 1, y0 + 0.74 * h, y0 + 0.8 * h, 0.95 * r, 10, c.base, 0.55 * r);
  facetLabel(body, x, y0 + 0.45 * h, 0.95 * r, 10, 0.22 * h, white);
  body.prism([x, 0, 0], 1, y0 + 0.8 * h, y0 + 0.84 * h, 0.28 * r, 6, steel);
  body.box([x, y0 + 0.88 * h, 0], [0.5 * r, 0.08 * h, 0.5 * r], steel);
  body.disc([x, y0 + 0.885 * h, 0.25 * r + skin], 2, Math.min(0.2 * r, 0.035 * h), 6, white, 1);
  const bar = Math.min(0.08 * r, 0.01 * h);
  rod(body, [x, y0 + 0.95 * h, 0], [x + 1.1 * r, y0 + 0.98 * h - bar, 0], bar, black);
  rod(body, [x, y0 + 0.86 * h, 0], [x + 1.1 * r, y0 + 0.89 * h, 0], bar, black);
  body.box([x - 0.3 * r, y0 + 0.9 * h, 0], [0.2 * r, 0.02 * h, 0.2 * r], hazard);
  const hose = Math.min(0.012, 0.06 * r);
  const xh = w / 2 - 2.2 * hose;
  const zh = Math.min(0.5 * r, 0.5 * d - 2.4 * hose);
  rod(body, [x + 0.25 * r, y0 + 0.88 * h, 0], [xh, y0 + 0.76 * h, zh], hose, black);
  rod(body, [xh, y0 + 0.76 * h, zh], [xh, y0 + 0.3 * h, zh], hose, black);
  body.tube([xh, y0 + 0.3 * h, zh], [xh, y0 + 0.16 * h, zh], hose, 6, black, 2.2 * hose);
};

/** Jerrycan: pressed body with the embossed cross on both sides, three-bar handle, spout cap. */
const jerrycan: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.84], [-0.46, 0.46], c.base);
  const t = Math.min(0.02 * d, 0.03 * w);
  for (const side of [-1, 1]) {
    const z = side * (0.46 * d + t - 0.02 * d);
    rod(body, [-0.38 * w, y0 + 0.1 * h, z], [0.38 * w, y0 + 0.74 * h, z], t, c.light);
    rod(body, [-0.38 * w, y0 + 0.74 * h, z], [0.38 * w, y0 + 0.1 * h, z], t, c.light);
  }
  put(body, [-0.42, 0.12], [0.93, 1], [-0.15, 0.15], c.dark);
  for (const x of [-0.4, -0.16, 0.08]) put(body, [x - 0.02, x + 0.02], [0.84, 0.93], [-0.1, 0.1], c.dark);
  const cap = Math.min(0.08 * w, 0.3 * d);
  body.prism([0.32 * w, 0, 0], 1, y0 + 0.84 * h, y0 + 0.94 * h, cap, 6, c.dark);
  put(body, [0.22, 0.42], [0.94, 0.97], [-0.06, 0.06], steel);
};

/** Gas bottle: foot ring, welded body with its band and label, shoulder, valve in its guard collar. */
const gasBottle: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.06 * h, 0.92 * r, 10, c.dark);
  body.prism([0, 0, 0], 1, y0 + 0.06 * h, y0 + 0.7 * h, 0.97 * r, 10, c.base);
  body.prism([0, 0, 0], 1, y0 + 0.38 * h, y0 + 0.42 * h, r, 10, c.dark);
  facetLabel(body, 0, y0 + 0.22 * h, 0.97 * r, 10, 0.2 * h, white);
  body.prism([0, 0, 0], 1, y0 + 0.7 * h, y0 + 0.82 * h, 0.97 * r, 10, c.base, 0.45 * r);
  body.prism([0, 0, 0], 1, y0 + 0.82 * h, y0 + 0.88 * h, 0.15 * r, 6, steel);
  body.prism([0, 0, 0], 1, y0 + 0.88 * h, y0 + 0.92 * h, 0.22 * r, 8, black);
  // Guard collar: four walls around the valve, a hand hole in the front and back ones.
  const g = 0.36 * r;
  const t = 0.07 * r;
  for (const side of [-1, 1]) {
    body.box([side * g, y0 + 0.9 * h, 0], [t, 0.2 * h, 2 * g + t], c.base);
    body.box([0, y0 + 0.9 * h, side * g], [2 * g - t, 0.2 * h, t], c.base);
    body.face([0, y0 + 0.93 * h, side * (g + t / 2 + skin)], [0.9 * g, 0.06 * h, 0], 2, side as 1 | -1, black);
  }
};

/** Plastic drum: ribbed body on a foot ring, lid with two bungs. */
const plasticDrum: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.04 * h, r, 10, c.dark);
  body.prism([0, 0, 0], 1, y0 + 0.04 * h, y0 + 0.92 * h, 0.95 * r, 10, c.base);
  for (const y of [0.3, 0.62]) body.prism([0, 0, 0], 1, y0 + y * h, y0 + (y + 0.04) * h, r, 10, c.dark);
  body.prism([0, 0, 0], 1, y0 + 0.92 * h, y0 + 0.95 * h, 0.95 * r, 10, c.base, 0.88 * r);
  body.prism([-0.45 * r, 0, 0], 1, y0 + 0.95 * h, h / 2, 0.14 * r, 6, white);
  body.prism([0.45 * r, 0, 0.1 * r], 1, y0 + 0.95 * h, y0 + 0.98 * h, 0.1 * r, 6, c.dark);
};

/** Two posts on round feet with a red and white plastic chain sagging between them. */
const chainPosts: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const k = Math.min(d, 0.25 * w);
  const px = w / 2 - k / 2;
  for (const side of [-1, 1]) {
    const x = side * px;
    body.prism([x, 0, 0], 1, y0, y0 + 0.04 * h, 0.48 * k, 8, black, 0.42 * k);
    body.prism([x, 0, 0], 1, y0 + 0.04 * h, y0 + 0.92 * h, 0.12 * k, 6, c.base);
    body.prism([x, 0, 0], 1, y0 + 0.7 * h, y0 + 0.76 * h, 0.13 * k, 6, white);
    body.prism([x, 0, 0], 1, y0 + 0.92 * h, h / 2, 0.16 * k, 6, c.base, 0.05 * k);
  }
  const half = Math.min(0.012, 0.04 * k);
  const top = y0 + 0.8 * h;
  const sag = 0.35 * h;
  const links = 8;
  const from = -px + 0.12 * k;
  const span = 2 * (px - 0.12 * k);
  const point = (i: number): Vec3 => {
    const t = i / links;
    return [from + t * span, top - sag * 4 * t * (1 - t), 0];
  };
  // White links are a little thinner: two colours never share a face where the links meet.
  for (let i = 0; i < links; i++) rod(body, point(i), point(i + 1), i % 2 ? 0.8 * half : half, i % 2 ? white : alarm);
};

/** Site barrier: two feet, two uprights and two planks striped red and white on both faces. */
const siteBarrier: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  for (const x of [-0.42, 0.42]) {
    put(body, [x - 0.05, x + 0.05], [0, 0.06], [-0.5, 0.5], darkSteel);
    put(body, [x - 0.02, x + 0.02], [0.06, 0.95], [-0.06, 0.06], steel);
  }
  const zFront = 0.12 * d;
  const zBack = 0.06 * d;
  for (const [y0, y1] of [[0.5, 0.62], [0.78, 0.9]] as const) {
    put(body, [-0.48, 0.48], [y0, y1], [0.06, 0.12], white);
    const yb = (y0 - 0.5) * h;
    const yt = (y1 - 0.5) * h;
    const slant = Math.min(yt - yb, 0.06 * w);
    const stripe = 0.06 * w;
    for (let i = 0; i < 6; i++) {
      const x = -0.46 * w + i * 0.16 * w;
      for (const [z, out] of [[zFront + skin, 1], [zBack - skin, -1]] as const) {
        body.quad([x, yb, z], [x + stripe, yb, z], [x + stripe + slant, yt, z], [x + slant, yt, z], c.base, [0, 0, out]);
      }
    }
  }
};

/** Emergency exit sign: white housing, green diffuser (the lamp), running man, door and arrow. */
const exitSign: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, -0.2 * d], [w, h, 0.6 * d], white);
  light.box([0, 0, 0.3 * d - skin], [0.94 * w, 0.86 * h, 0.4 * d - 2 * skin], c.base);
  const z = 0.5 * d - skin;
  const at = (x: number, y: number): [number, number] => [x * w, y * h];
  const line = 0.03 * w;
  // Door on the right, three bars.
  stroke(body, at(0.22, -0.34), at(0.22, 0.32), line, z, white);
  stroke(body, at(0.36, -0.34), at(0.36, 0.32), line, z, white);
  stroke(body, at(0.22, 0.32), at(0.36, 0.32), line, z, white);
  // Running man going in.
  body.face([0.02 * w, 0.24 * h, z], [0.05 * w, 0.13 * h, 0], 2, 1, white);
  const shoulder = at(0, 0.12);
  const hip = at(-0.06, -0.1);
  stroke(body, shoulder, hip, 0.05 * w, z, white);
  stroke(body, hip, at(0.02, -0.34), line, z, white);
  stroke(body, hip, at(-0.14, -0.3), line, z, white);
  stroke(body, shoulder, at(0.08, 0.02), line, z, white);
  stroke(body, shoulder, at(-0.1, 0.04), line, z, white);
  // Arrow on the left.
  tri(body, [-0.42 * w, 0, z], [-0.32 * w, 0.14 * h, z], [-0.32 * w, -0.14 * h, z], white, [0, 0, 1]);
  stroke(body, at(-0.33, 0), at(-0.2, 0), 0.08 * h, z, white);
};

/** Rotating beacon: dark base and flange, coloured dome (the lamp) under its cap. */
const rotatingBeacon: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.06 * h, r, 8, black);
  body.prism([0, 0, 0], 1, y0 + 0.06 * h, y0 + 0.3 * h, 0.9 * r, 8, darkSteel, 0.84 * r);
  light.prism([0, 0, 0], 1, y0 + 0.3 * h, y0 + 0.85 * h, 0.8 * r, 8, c.base, 0.7 * r);
  light.prism([0, 0, 0], 1, y0 + 0.85 * h, h / 2, 0.7 * r, 8, c.base, 0.25 * r);
};

/** Floor guide light set flush in the floor: steel frame, four screws, recessed lens (the lamp). */
const floorNightlight: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  // The frame stops `skin` under the top of the box, where its screw heads lie.
  const rim = 1 - skin / h;
  put(body, [-0.5, 0.5], [0, rim], [-0.5, -0.38], steel);
  put(body, [-0.5, 0.5], [0, rim], [0.38, 0.5], steel);
  put(body, [-0.5, -0.38], [0, rim], [-0.38, 0.38], steel);
  put(body, [0.38, 0.5], [0, rim], [-0.38, 0.38], steel);
  light.box([0, y0 + 0.35 * h, 0], [0.76 * w, 0.7 * h, 0.76 * d], c.base);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    body.disc([sx * 0.44 * w, h / 2, sz * 0.44 * d], 1, 0.035 * Math.min(w, d), 6, darkSteel, 1);
  }
};

/* ---------- Petits objets lisibles ---------- */

/** Instant photo lying face up: white frame, a picture (sky, ground, a door), a caption line. */
const instantPhoto: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  // Card, then two printed layers: the last one lies on the top of the box.
  const top = h / 2 - 2 * skin;
  const print = h / 2 - skin;
  body.box([0, (y0 + top) / 2, 0], [w, top - y0, d], c.base);
  flatQuad(body, 0, -0.17 * d, print, 0.42 * w, 0.17 * d, 0, sky);
  flatQuad(body, 0, 0.1 * d, print, 0.42 * w, 0.1 * d, 0, mix(grass, black, 0.2));
  flatQuad(body, 0.1 * w, 0.05 * d, h / 2, 0.08 * w, 0.14 * d, 0, darkSteel);
  flatQuad(body, -0.22 * w, -0.24 * d, h / 2, 0.06 * w, 0.05 * d, 0, rgb('#f4e285'), true);
  flatQuad(body, -0.05 * w, 0.37 * d, print, 0.3 * w, 0.012 * d, 0, blue);
};

/** Sticky note lying flat: yellow square, three handwritten lines, a curled corner. */
const stickyNote: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const top = h / 2 - skin;
  body.box([0, (y0 + top) / 2, 0], [w, top - y0, d], c.base);
  for (const [z, length] of [[-0.22, 0.34], [-0.02, 0.38], [0.18, 0.24]] as const) {
    flatQuad(body, (length - 0.4) * w, z * d, h / 2, length * w, 0.025 * d, 0, blue);
  }
  body.quad([0.5 * w, h / 2, 0.24 * d], [0.5 * w, h / 2, 0.5 * d], [0.24 * w, h / 2, 0.5 * d], [0.24 * w, h / 2, 0.5 * d], c.light, [0, 1, 0]);
};

/** Access badge lying flat: coloured band, photo, name lines, chip, clip slot. */
const accessBadge: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const top = h / 2 - 2 * skin;
  const print = h / 2 - skin;
  body.box([0, (y0 + top) / 2, 0], [w, top - y0, d], white);
  flatQuad(body, 0, -0.36 * d, print, 0.5 * w, 0.14 * d, 0, c.base);
  flatQuad(body, 0, -0.42 * d, h / 2, 0.14 * w, 0.03 * d, 0, black);
  flatQuad(body, -0.2 * w, -0.04 * d, print, 0.2 * w, 0.14 * d, 0, rgb('#9aa3a9'));
  flatQuad(body, -0.2 * w, -0.02 * d, h / 2, 0.08 * w, 0.07 * d, 0, rgb('#c9a27a'));
  for (const [z, length] of [[0.18, 0.36], [0.26, 0.26]] as const) flatQuad(body, (length - 0.42) * w, z * d, print, length * w, 0.02 * d, 0, darkSteel);
  flatQuad(body, 0.24 * w, 0.0 * d, print, 0.1 * w, 0.06 * d, 0, gold);
};

/* ---------- Loisirs ---------- */

/** Chess pieces of the game in progress: [file a–h, rank 1–8, kind, side]. White plays from the front (+z). */
const chessGame = [
  ['g', 1, 'king', 'w'], ['h', 5, 'queen', 'w'], ['e', 1, 'rook', 'w'], ['f', 2, 'pawn', 'w'], ['g', 2, 'pawn', 'w'],
  ['g', 8, 'king', 'b'], ['f', 8, 'rook', 'b'], ['e', 7, 'bishop', 'b'], ['c', 6, 'knight', 'b'], ['g', 7, 'pawn', 'b'], ['h', 7, 'pawn', 'b'],
] as const;

/**
 * Chessboard with a game in progress: wooden frame, 64 squares, eleven pieces. Each piece is a
 * five-sided tapered body and a head that tells its kind (cube, crenel, horse head, mitre, crown, cross).
 */
const chessboard: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const bt = 0.25 * h;
  const top = y0 + bt;
  body.box([0, y0 + bt / 2, 0], [w, bt, d], c.base);
  const side = 0.84 * Math.min(w, d);
  const s = side / 8;
  const cream = rgb('#e8d9b5');
  const brown = rgb('#5a3a22');
  body.face([0, top + skin, 0], [side, 0, side], 1, 1, cream);
  for (let row = 0; row < 8; row++) for (let file = 0; file < 8; file++) {
    if ((row + file) % 2 === 0) body.face([(file - 3.5) * s, top + 2 * skin, (3.5 - row) * s], [s, 0, s], 1, 1, brown);
  }
  const H = h / 2 - top;
  for (const [file, rank, kind, sideColor] of chessGame) {
    const x = ('abcdefgh'.indexOf(file) - 3.5) * s;
    const z = (3.5 - (rank - 1)) * s;
    const tint = sideColor === 'w' ? white : black;
    const facing = sideColor === 'w' ? -1 : 1;
    const height = { pawn: 0.38, rook: 0.5, knight: 0.55, bishop: 0.6, queen: 0.72, king: 0.72 }[kind] * H;
    body.prism([x, 0, z], 1, top, top + height, 0.32 * s, 5, tint, 0.14 * s);
    const head = top + height;
    if (kind === 'pawn') body.box([x, head + 0.1 * H, z], [0.24 * s, 0.2 * H, 0.24 * s], tint);
    else if (kind === 'rook') body.box([x, head + 0.08 * H, z], [0.34 * s, 0.16 * H, 0.34 * s], tint);
    else if (kind === 'knight') body.box([x, head + 0.15 * H, z + facing * 0.08 * s], [0.18 * s, 0.3 * H, 0.38 * s], tint);
    else if (kind === 'bishop') body.prism([x, 0, z], 1, head, head + 0.3 * H, 0.18 * s, 5, tint, 0);
    else if (kind === 'queen') body.prism([x, 0, z], 1, head, head + 0.2 * H, 0.14 * s, 5, tint, 0.26 * s);
    else {
      body.box([x, head + 0.14 * H, z], [0.08 * s, 0.28 * H, 0.08 * s], tint);
      body.box([x, head + 0.2 * H, z], [0.24 * s, 0.07 * H, 0.08 * s], tint);
    }
  }
};

/* ---------- Mur : calendrier, planning, cible ---------- */

/** Wall calendar: picture on top, month bar, a 6 × 7 day grid with one day circled in red. */
const wallCalendar: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const z0 = 0.5 * d - 4 * skin;
  body.box([0, -0.03 * h, (z0 - 0.5 * d) / 2], [w, 0.94 * h, z0 + 0.5 * d], paper);
  body.box([0, 0.47 * h, (z0 - 0.5 * d) / 2], [0.04 * w, 0.06 * h, z0 + 0.5 * d], darkSteel);
  const z = z0 + skin;
  body.face([0, 0.22 * h, z], [0.9 * w, 0.38 * h, 0], 2, 1, sky);
  tri(body, [-0.45 * w, 0.03 * h, z + skin], [0.45 * w, 0.03 * h, z + skin], [-0.05 * w, 0.32 * h, z + skin], rgb('#7a8a96'), [0, 0, 1]);
  tri(body, [-0.13 * w, 0.21 * h, z + 2 * skin], [0.03 * w, 0.21 * h, z + 2 * skin], [-0.05 * w, 0.32 * h, z + 2 * skin], white, [0, 0, 1]);
  body.face([0, -0.01 * h, z], [0.9 * w, 0.05 * h, 0], 2, 1, c.base);
  const left = -0.44 * w;
  const right = 0.44 * w;
  const gridTop = -0.06 * h;
  const gridBottom = -0.47 * h;
  const t = 0.008 * Math.min(w, h);
  for (let i = 0; i <= 6; i++) {
    const y = gridTop + (gridBottom - gridTop) * i / 6;
    body.face([0, y, z], [right - left, t, 0], 2, 1, darkSteel);
  }
  for (let j = 0; j <= 7; j++) {
    const x = left + (right - left) * j / 7;
    body.face([x, (gridTop + gridBottom) / 2, z], [t, gridTop - gridBottom, 0], 2, 1, darkSteel);
  }
  // The circled day: row 3, column 5.
  const cw = (right - left) / 7;
  const ch = (gridTop - gridBottom) / 6;
  const cx = left + 4.5 * cw;
  const cy = gridTop - 2.5 * ch;
  const ring = 2 * t;
  for (const side of [-1, 1]) {
    body.face([cx, cy + side * 0.38 * ch, z + skin], [0.8 * cw, ring, 0], 2, 1, alarm);
    body.face([cx + side * 0.38 * cw, cy, z + skin], [ring, 0.8 * ch, 0], 2, 1, alarm);
  }
};

/** Card planning board: header, ten rails, coloured cards in some of the eight columns. */
const planningRows = ['RY.GB.WR', 'Y.G.BRW.', '.RRG.Y.B', 'GB..WRY.', 'W.YB.G.R', '.G.R.BY.', 'BY.W..RG', '..G.Y.B.', 'R..B.W..', '.W..G..Y'];
const cardColors: Record<string, RGB> = { R: alarm, Y: hazard, G: green, B: blue, W: white };
const planningBoard: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const z0 = 0.5 * d - 3 * skin;
  body.box([0, 0, (z0 - 0.5 * d) / 2], [w, h, z0 + 0.5 * d], c.base);
  const z = z0 + skin;
  body.face([0, 0.44 * h, z], [0.96 * w, 0.08 * h, 0], 2, 1, darkSteel);
  const left = -0.46 * w;
  const col = 0.92 * w / 8;
  const top = 0.38 * h;
  const row = 0.82 * h / 10;
  planningRows.forEach((cards, i) => {
    const y = top - i * row;
    body.face([0, y, z], [0.92 * w, 0.006 * h, 0], 2, 1, rgb('#9aa3a9'));
    [...cards].forEach((card, j) => {
      const tint = cardColors[card];
      if (tint) body.face([left + (j + 0.5) * col, y - 0.5 * row, z + skin], [0.8 * col, 0.8 * row, 0], 2, 1, tint);
    });
  });
};

/**
 * Dartboard: twenty sectors in cream and black, treble and double rings in red and green, bull,
 * three darts stuck in it. The board hangs at the back of the box, the darts stick out in front.
 */
const dartboard: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const R = 0.5 * Math.min(w, h);
  const n = 20;
  const phase = Math.PI / 2 + Math.PI / n;
  const zb = -0.5 * d + Math.min(0.04, 0.35 * d);
  body.prism([0, 0, 0], 2, -0.5 * d, zb, R, n, c.base, R, phase);
  const at = (i: number, radius: number, z: number): Vec3 => {
    const a = phase + i * 2 * Math.PI / n;
    return [Math.cos(a) * radius, Math.sin(a) * radius, z];
  };
  const S = 0.78 * R;
  const cream = rgb('#efe1bf');
  const out: Vec3 = [0, 0, 1];
  for (let i = 0; i < n; i++) tri(body, [0, 0, zb + skin], at(i, S, zb + skin), at(i + 1, S, zb + skin), i % 2 ? black : cream, out);
  for (const [inner, outer] of [[0.47, 0.53], [0.94, 1]] as const) {
    for (let i = 0; i < n; i++) {
      const z = zb + 2 * skin;
      body.quad(at(i, inner * S, z), at(i + 1, inner * S, z), at(i + 1, outer * S, z), at(i, outer * S, z), i % 2 ? green : alarm, out);
    }
  }
  body.disc([0, 0, zb + 3 * skin], 2, 0.08 * S, 8, green, 1);
  body.disc([0, 0, zb + 4 * skin], 2, 0.035 * S, 6, alarm, 1);
  // Darts: tip in the board, barrel, then two crossed flights.
  const darts = [[0.18, 0.22], [-0.3, -0.1], [0.05, -0.4]] as const;
  const length = 0.5 * d - zb;
  const k = Math.min(0.008, 0.04 * R);
  for (const [fx, fy] of darts) {
    const x = fx * S;
    const y = fy * S;
    body.tube([x, y, zb], [x, y, zb + 0.55 * length], k, 6, steel, 1.4 * k);
    const fz = zb + 0.78 * length;
    body.box([x, y, fz], [5 * k, 0.6 * k, 0.4 * length - skin], alarm);
    body.box([x, y, fz], [0.6 * k, 5 * k, 0.4 * length - skin], alarm);
  }
};

/* ---------- Effets oubliés ---------- */

/** Closed umbrella standing on its tip: ferrule, folded canopy and its strap, shaft, crook handle. */
const umbrella: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const R = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.06 * h, 0.04 * R, 6, steel, 0.12 * R);
  body.prism([0, 0, 0], 1, y0 + 0.06 * h, y0 + 0.5 * h, 0.15 * R, 8, c.base, 0.8 * R);
  body.prism([0, 0, 0], 1, y0 + 0.5 * h, y0 + 0.72 * h, 0.8 * R, 8, c.base, 0.3 * R);
  body.prism([0, 0, 0], 1, y0 + 0.42 * h, y0 + 0.46 * h, 0.66 * R, 8, c.dark, 0.72 * R);
  body.prism([0, 0, 0], 1, y0 + 0.72 * h, y0 + 0.86 * h, 0.08 * R, 6, steel);
  const t = 0.12 * R;
  // Crook: up from the shaft, over and down, kept inside the box by its own thickness.
  const hook: Vec3[] = [[0, 0.86], [0, 0.95], [0.18, 1], [0.34, 0.95], [0.36, 0.88]]
    .map(([x, y]): Vec3 => [x! * w, Math.min(y0 + y! * h, h / 2 - 1.2 * t), 0]);
  for (let i = 0; i < hook.length - 1; i++) body.tube(hook[i]!, hook[i + 1]!, t, 4, wood);
};

/** Pair of rubber boots standing side by side: sole, foot with a lower toe, shaft and rim. */
const rubberBoots: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const bw = 0.2 * w;
  const shaft = Math.min(0.19 * w, 0.22 * d);
  for (const x of [-0.25 * w, 0.25 * w]) {
    body.box([x, y0 + 0.03 * h, 0], [2 * bw, 0.06 * h, 0.9 * d], black);
    // Corner index: +x (1), top (2), front (4); the toe is lower than the heel.
    body.hexahedron(Array.from({ length: 8 }, (_, i): Vec3 => {
      const front = (i & 4) !== 0;
      const up = (i & 2) !== 0;
      return [x + (i & 1 ? 1 : -1) * 0.95 * bw, y0 + (up ? (front ? 0.2 : 0.32) : 0.06) * h, (front ? 0.43 : -0.43) * d];
    }), c.base);
    body.prism([x, 0, -0.22 * d], 1, y0 + 0.06 * h, y0 + 0.92 * h, 0.95 * shaft, 8, c.base, 0.9 * shaft);
    body.prism([x, 0, -0.22 * d], 1, y0 + 0.92 * h, h / 2, shaft, 8, c.dark);
  }
};

/** Backpack: tapered main bag, top flap with two buckles, front pocket, shoulder straps, grab loop. */
const backpack: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.hexahedron(Array.from({ length: 8 }, (_, i): Vec3 => {
    const up = (i & 2) !== 0;
    const hw = up ? 0.38 : 0.45;
    const hd = up ? 0.27 : 0.35;
    return [(i & 1 ? 1 : -1) * hw * w, y0 + (up ? 0.86 : 0) * h, -0.1 * d + (i & 4 ? 1 : -1) * hd * d];
  }), c.base);
  body.box([0, y0 + 0.87 * h, -0.08 * d], [0.8 * w, 0.1 * h, 0.62 * d], c.dark);
  for (const x of [-0.18, 0.18]) body.box([x * w, y0 + 0.74 * h, 0.2 * d], [0.06 * w, 0.12 * h, 0.04 * d], black);
  body.box([0, y0 + 0.3 * h, 0.27 * d], [0.6 * w, 0.4 * h, 0.26 * d], c.dark);
  body.face([0, y0 + 0.5 * h - skin, 0.27 * d], [0.5 * w, 0, 0.02 * d], 1, 1, black);
  const strap = Math.min(0.015, 0.05 * w, 0.04 * d);
  for (const x of [-0.2, 0.2]) {
    const top: Vec3 = [x * w, y0 + 0.8 * h, -0.37 * d];
    const mid: Vec3 = [x * 1.1 * w, y0 + 0.45 * h, -0.5 * d + 2 * strap];
    const low: Vec3 = [x * 1.2 * w, y0 + 0.12 * h, -0.42 * d];
    rod(body, top, mid, strap, black);
    rod(body, mid, low, strap, black);
  }
  const loop = Math.min(0.008, 0.03 * w, 0.02 * h);
  rod(body, [-0.06 * w, y0 + 0.92 * h, -0.2 * d], [0, h / 2 - 2 * loop, -0.2 * d], loop, black);
  rod(body, [0, h / 2 - 2 * loop, -0.2 * d], [0.06 * w, y0 + 0.92 * h, -0.2 * d], loop, black);
};

/** Camp bed along x: canvas between two rails on three folding X legs, a pillow and a folded blanket. */
const campBed: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  for (const z of [-0.44, 0.44]) put(body, [-0.48, 0.48], [0.8, 0.9], [z - 0.04, z + 0.04], darkSteel);
  put(body, [-0.47, 0.47], [0.78, 0.86], [-0.4, 0.4], c.base);
  const half = Math.min(0.012, 0.03 * h, 0.02 * d, 0.06 * w);
  for (const x of [-0.4, 0, 0.4]) {
    for (const s of [-1, 1]) rod(body, [x * w, y0 + 1.5 * half, s * 0.42 * d], [x * w, y0 + 0.8 * h, -s * 0.42 * d], half, steel);
  }
  put(body, [0.32, 0.46], [0.86, 1], [-0.3, 0.3], white);
  put(body, [-0.4, -0.18], [0.86, 0.96], [-0.38, 0.38], rgb('#7a6a5a'));
};

/** Sleeping bag lying flat along x: quilted body, hood, the top corner turned back on its lining. */
const sleepingBag: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const top = y0 + 0.8 * h;
  body.frustum([-0.06 * w, y0 + 0.4 * h, 0], [0.88 * w, 0.8 * h, 0.8 * d], [0.84 * w, 0.66 * d], c.base);
  body.frustum([0.44 * w, y0 + 0.3 * h, 0], [0.12 * w, 0.6 * h, 0.7 * d], [0.08 * w, 0.5 * d], c.dark);
  for (const x of [-0.38, -0.24, -0.1, 0.04]) body.face([x * w, top + skin, 0], [0.006 * w, 0, 0.66 * d], 1, 1, c.dark);
  tri(body, [0.36 * w, top + 2 * skin, -0.33 * d], [0.36 * w, top + 2 * skin, 0.1 * d], [0.12 * w, top + 2 * skin, -0.33 * d], c.light, [0, 1, 0]);
};

/* ---------- Ménage ---------- */

/** Mop bucket: tapered bucket with its rim, dirty water and bail, the mop leaning out of it. */
const mopBucket: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.28 * h, 0.82 * r, 10, c.base, 0.97 * r);
  body.prism([0, 0, 0], 1, y0 + 0.28 * h, y0 + 0.3 * h, r, 10, c.dark);
  body.disc([0, y0 + 0.3 * h + skin, 0], 1, 0.85 * r, 10, rgb('#6f7a6a'), 1);
  const bail = Math.min(0.006, 0.03 * r);
  const bailPoints: Vec3[] = [[-r + 2 * bail, y0 + 0.26 * h, 0], [-0.5 * r, y0 + 0.4 * h, 0], [0.5 * r, y0 + 0.4 * h, 0], [r - 2 * bail, y0 + 0.26 * h, 0]];
  for (let i = 0; i < 3; i++) rod(body, bailPoints[i]!, bailPoints[i + 1]!, bail, steel);
  const stick = Math.min(0.015, 0.08 * r);
  const foot: Vec3 = [0.15 * r, y0 + 0.24 * h, 0.1 * r];
  body.frustum([foot[0], y0 + 0.27 * h, foot[2]], [0.7 * r, 0.1 * h, 0.7 * r], [0.3 * r, 0.3 * r], rgb('#d8d2c2'));
  body.tube(foot, [-w / 2 + 2 * stick, h / 2 - stick, -0.5 * d + 2 * stick], stick, 6, blue);
};

/** Cleaning cart: two shelves on posts and casters, push handle, a yellow bag on its hoop, sprays and a bucket. */
const cleaningCart: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  for (const [a, b] of [[0.11, 0.15], [0.62, 0.66]] as const) put(body, [-0.1, 0.48], [a, b], [-0.45, 0.45], c.base);
  for (const x of [-0.1, 0.46]) for (const z of [-0.42, 0.42]) put(body, [x - 0.015, x + 0.015], [0.1, 0.95], [z - 0.025, z + 0.025], darkSteel);
  put(body, [0.45, 0.5], [0.88, 0.94], [-0.4, 0.4], black);
  for (const x of [-0.08, 0.44]) for (const z of [-0.4, 0.4]) put(body, [x - 0.03, x + 0.03], [0, 0.1], [z - 0.05, z + 0.05], black);
  // Bag hoop on two arms, the bag hanging from it.
  const bag = Math.min(0.18 * w, 0.4 * d);
  const half = Math.min(0.008, 0.02 * d);
  const hx = -0.5 * w + bag + 2 * half;
  const y = y0 + 0.9 * h;
  const ring: Vec3[] = [[hx - bag, y, -bag], [hx + bag, y, -bag], [hx + bag, y, bag], [hx - bag, y, bag]];
  for (let i = 0; i < 4; i++) rod(body, ring[i]!, ring[(i + 1) % 4]!, half, darkSteel);
  for (const z of [-0.42, 0.42]) rod(body, [-0.1 * w, y, z * d], [hx + bag, y, Math.sign(z) * Math.min(bag, 0.42 * d)], half, darkSteel);
  body.prism([hx, 0, 0], 1, y0 + 0.2 * h, y - half, 0.75 * bag, 8, hazard, 0.95 * bag);
  // Two spray bottles on the top shelf, a bucket on the bottom one.
  for (const [x, tint] of [[0.08, blue], [0.22, green]] as const) {
    const s = Math.min(0.03 * w, 0.1 * d);
    body.prism([x * w, 0, 0.1 * d], 1, y0 + 0.66 * h, y0 + 0.8 * h, s, 6, tint);
    body.box([x * w + 0.4 * s, y0 + 0.83 * h, 0.1 * d], [1.6 * s, 0.06 * h, s], white);
  }
  const pail = Math.min(0.12 * w, 0.35 * d);
  body.prism([0.2 * w, 0, 0], 1, y0 + 0.14 * h, y0 + 0.32 * h, 0.85 * pail, 8, alarm, pail);
};

/** Stepladder: A frame with three treads at the front, rear legs, top cap and two spreaders. */
const stepladder: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.025, 0.05 * w, 0.04 * d);
  const top = y0 + 0.95 * h;
  const frontTop = 0.08 * d;
  const frontFoot = 0.5 * d - 1.5 * half;
  const zAt = (y: number) => frontTop + (frontFoot - frontTop) * (top - y) / (top - y0);
  for (const side of [-1, 1]) {
    rod(body, [side * 0.44 * w, top, frontTop], [side * 0.44 * w, y0 + 1.5 * half, frontFoot], half, c.base);
    rod(body, [side * 0.4 * w, top, -0.1 * d], [side * 0.4 * w, y0 + 1.5 * half, -frontFoot], half, c.base);
    const y = y0 + 0.45 * h;
    rod(body, [side * 0.4 * w, y, zAt(y) - half], [side * 0.38 * w, y, -0.1 * d - (frontFoot - 0.1 * d) * (top - y) / (top - y0) + half], 0.4 * half, steel);
  }
  for (const f of [0.25, 0.5, 0.75]) {
    const y = y0 + f * h;
    body.box([0, y, zAt(y) - 0.04 * d], [0.84 * w, 0.03 * h, 0.12 * d], c.light);
  }
  body.box([0, y0 + 0.975 * h, -0.01 * d], [0.96 * w, 0.05 * h, 0.24 * d], c.dark);
};

export const decorLot3Builders = {
  'pipe-elbow': pipeElbow, 'pipe-tee': pipeTee, 'pipe-flange': pipeFlange, 'fire-extinguisher': fireExtinguisher, jerrycan,
  'gas-bottle': gasBottle, 'plastic-drum': plasticDrum, 'chain-posts': chainPosts, 'site-barrier': siteBarrier, 'exit-sign': exitSign,
  'rotating-beacon': rotatingBeacon, 'floor-nightlight': floorNightlight, 'instant-photo': instantPhoto, 'sticky-note': stickyNote,
  'access-badge': accessBadge, 'wall-calendar': wallCalendar, 'planning-board': planningBoard, chessboard,
  dartboard, umbrella, 'rubber-boots': rubberBoots, backpack, 'camp-bed': campBed, 'sleeping-bag': sleepingBag,
  'mop-bucket': mopBucket, 'cleaning-cart': cleaningCart, stepladder,
} satisfies Partial<Record<KitAssetId, Builder>>;
