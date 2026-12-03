import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, digit, fitted, glass, paper, rod, shades, skin, steel, stroke, tri, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 13 of the decor kit (docs/38): the robots before R-01. Prototypes, their test benches, the
 * researchers' traces and the pod R-01 woke up in (docs/01, docs/21 § 8). Numbers painted on them
 * (00, 02, 03) are lore, never a required clue unless an author makes them one. Beside the robot
 * carcass, the charging dock, the workshop arm and the robot head already in the kit. Same rules as
 * the rest of the kit (ADR 0045): front is +z, the entity box is centred on the origin, flat details
 * sit `skin` proud of their support, nothing floats.
 */

const tread = rgb('#2b2f33');
const cream = rgb('#e8e2cf');
const lens = rgb('#1d3b55');
const blueprint = rgb('#1f4e8c');
const foam = rgb('#8f979c');
const brass = rgb('#c9a24a');
const ink = rgb('#2a4f9e');
const eyeGlow = rgb('#ffd27a');
const green = rgb('#3fbf6a');
const cyan = rgb('#2bb5c9');

/** Bounds [a, b] mirrored to the left side when `side` is −1. */
const mirrored = (side: number, a: number, b: number) => (side > 0 ? [a, b] : [-b, -a]) as [number, number];

/** A tread running along z between z0 and z1, centred on x, rounded ends, hubs on the `side` face. */
function tracksZ(m: Mesher, x: number, tw: number, y0: number, height: number, z0: number, z1: number, color: RGB, side: 1 | -1) {
  const L = z1 - z0;
  const H = Math.min(height, 0.9 * L);
  const r = H / 2;
  m.box([x, y0 + r, (z0 + z1) / 2], [tw, H, L - H], color);
  for (const z of [z0 + r, z1 - r]) {
    m.prism([0, y0 + r, z], 0, x - tw / 2, x + tw / 2, r, 10, color);
    m.disc([x + side * (tw / 2 + skin), y0 + r, z], 0, 0.45 * r, 8, steel, side);
  }
}

/** A bar lying in the horizontal plane y, from (ax, az) to (bx, bz), facing up. */
function lineFlat(m: Mesher, ax: number, az: number, bx: number, bz: number, width: number, y: number, color: RGB) {
  const len = Math.hypot(bx - ax, bz - az) || 1;
  const nx = -(bz - az) / len * width / 2;
  const nz = (bx - ax) / len * width / 2;
  m.quad([ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz], color, [0, 1, 0]);
}

/** Outline of a rectangle in the plane z, facing +z. */
function frame2(m: Mesher, x0: number, y0: number, x1: number, y1: number, lw: number, z: number, color: RGB) {
  stroke(m, [x0, y0], [x1, y0], lw, z, color);
  stroke(m, [x1, y0], [x1, y1], lw, z, color);
  stroke(m, [x1, y1], [x0, y1], lw, z, color);
  stroke(m, [x0, y1], [x0, y0], lw, z, color);
}

/** Outline of a polygon circle in the plane z, facing +z. */
function circle2(m: Mesher, cx: number, cy: number, r: number, n: number, lw: number, z: number, color: RGB) {
  for (let i = 0; i < n; i++) {
    const a0 = i * 2 * Math.PI / n;
    const a1 = (i + 1) * 2 * Math.PI / n;
    stroke(m, [cx + r * Math.cos(a0), cy + r * Math.sin(a0)], [cx + r * Math.cos(a1), cy + r * Math.sin(a1)], lw, z, color);
  }
}

/** Two digits centred on (x, y) in the plane z. */
function number2(m: Mesher, text: string, x: number, y: number, cw: number, ch: number, z: number, color: RGB) {
  digit(m, text[0]!, x - 0.6 * cw, y, cw, ch, 0.18 * cw, z, color);
  digit(m, text[1]!, x + 0.6 * cw, y, cw, ch, 0.18 * cw, z, color);
}

// ——— The prototypes ———

/** Prototype R-00: boxy tracked ancestor, single round eye that lights, painted "00", a missing panel. */
const protoR00: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const tw = 0.22 * w;
  for (const side of [-1, 1] as const) tracksZ(body, side * (0.5 * w - tw / 2 - skin), tw, y0, 0.3 * h, -0.45 * d, 0.45 * d, tread, side);
  put(body, [-0.28, 0.28], [0.1, 0.48], [-0.42, 0.36], c.base);
  put(body, [-0.06, 0.06], [0.48, 0.56], [-0.1, 0.05], darkSteel);
  put(body, [-0.3, 0.3], [0.56, 0.94], [-0.3, 0.28], c.light);
  const ye = y0 + 0.75 * h;
  const re = Math.min(0.14 * w, 0.15 * h);
  body.prism([0, ye, 0], 2, 0.28 * d, 0.36 * d, re, 12, darkSteel);
  lamp.disc([0, ye, 0.36 * d + skin], 2, 0.75 * re, 12, eyeGlow, 1);
  number2(body, '00', 0, y0 + 0.3 * h, 0.07 * w, 0.14 * h, 0.36 * d + skin, black);
  body.face([0.28 * w + skin, y0 + 0.4 * h, -0.05 * d], [0, 0.12 * h, 0.3 * d], 0, 1, rgb('#1b1f24'));
  body.face([-0.1 * w, y0 + 0.94 * h + skin, -0.05 * d], [0.25 * w, 0, 0.3 * d], 1, 1, c.dark);
  body.prism([0.2 * w, 0, -0.15 * d], 1, y0 + 0.94 * h, h / 2, Math.min(0.006, 0.02 * w), 6, steel);
};

/** Prototype 02: wheeled drum with a glass dome and a dark visor, two wheels and a caster, badge "02". */
const wheeledProto: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  const R = 0.4 * m;
  body.prism([0, 0, 0], 1, y0 + 0.2 * h, y0 + 0.6 * h, R, 12, c.base);
  body.prism([0, 0, 0], 1, y0 + 0.5 * h, y0 + 0.58 * h, 1.04 * R, 12, lens);
  const rd = Math.min(0.9 * R, 0.4 * h);
  body.sphere([0, y0 + 0.6 * h, 0], rd, 10, 5, () => c.light);
  const rw = Math.min(0.15 * h, 0.3 * d);
  const xa = Math.min(R, 0.4 * w);
  for (const side of [-1, 1]) body.prism([0, y0 + rw, 0], 0, side > 0 ? xa : -0.49 * w, side > 0 ? 0.49 * w : -xa, rw, 10, tread);
  body.prism([0, y0 + rw, 0], 0, -xa, xa, 0.3 * rw, 6, darkSteel);
  const rc = 0.4 * rw;
  const zc = 0.6 * R;
  body.prism([0, y0 + rc, zc], 0, -0.03 * w, 0.03 * w, rc, 8, tread);
  body.prism([0, 0, zc], 1, y0 + 2 * rc, y0 + 0.2 * h, Math.min(0.012, 0.03 * m), 6, darkSteel);
  const zb = R + 0.02 * d;
  body.box([0, y0 + 0.36 * h, (0.9 * R + zb) / 2], [0.5 * R, 0.12 * h, zb - 0.9 * R], cream);
  number2(body, '02', 0, y0 + 0.36 * h, 0.08 * R, 0.08 * h, zb + skin, black);
};

/** Prototype 03: six-legged walker collapsed on the floor, one leg broken off beside it. */
const leggedProto: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  const Rb = 0.2 * m;
  body.prism([0, 0, 0], 1, y0 + 0.35 * h, y0 + 0.6 * h, Rb, 10, c.base);
  body.prism([0, 0, 0], 1, y0 + 0.6 * h, y0 + 0.7 * h, 0.8 * Rb, 10, c.light, 0.55 * Rb);
  put(body, [-0.08, 0.08], [0.38, 0.58], [Rb / d - 0.04, Rb / d + 0.1], darkSteel);
  for (const k of [-1, 1]) body.disc([k * 0.035 * w, y0 + 0.5 * h, (Rb / d + 0.1) * d + skin], 2, 0.012 * m, 8, eyeGlow, 1);
  const half = Math.min(0.012, 0.03 * h, 0.02 * m);
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) * Math.PI / 3;
    const hip: Vec3 = [Rb * Math.cos(a), y0 + 0.45 * h, Rb * Math.sin(a)];
    const knee: Vec3 = [0.32 * w * Math.cos(a), y0 + 0.85 * h, 0.32 * d * Math.sin(a)];
    rod(body, hip, knee, half, c.dark);
    if (i === 4) {
      // Broken: the lower leg lies on the floor next to the walker.
      rod(body, [0.1 * w, y0 + 1.5 * half, -0.42 * d], [0.4 * w, y0 + 1.5 * half, -0.36 * d], half, c.dark);
      continue;
    }
    const foot: Vec3 = [(0.5 * w - 2 * half) * Math.cos(a), y0 + 1.5 * half, (0.5 * d - 2 * half) * Math.sin(a)];
    rod(body, knee, foot, half, c.dark);
  }
};

/** Wake-up pod: the opened capsule R-01 woke in, a robot-shaped imprint in the cushion, status strip that lights. */
const wakePod: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.05], [-0.5, 0.5], c.dark);
  put(body, [-0.45, 0.45], [0.05, 0.09], [-0.45, 0.45], c.base);
  for (const side of [-1, 1]) {
    put(body, [-0.45, 0.45], [0.09, 0.3], mirrored(side, 0.41, 0.45), c.base);
    put(body, mirrored(side, 0.41, 0.45), [0.09, 0.3], [-0.41, 0.41], c.base);
  }
  put(body, [-0.41, 0.41], [0.09, 0.2], [-0.41, 0.41], rgb('#2a3f5f'));
  const top = y0 + 0.2 * h + skin;
  const imprint = rgb('#1b2a40');
  for (const [x0, x1, z0, z1] of [[-0.12, 0.12, -0.22, 0.2], [-0.24, -0.14, -0.3, 0.28], [0.14, 0.24, -0.3, 0.28], [-0.08, 0.08, 0.2, 0.32]] as const) {
    body.face([(x0 + x1) / 2 * w, top, (z0 + z1) / 2 * d], [(x1 - x0) * w, 0, (z1 - z0) * d], 1, 1, imprint);
  }
  // Lid hinged at the back, open as far as the box allows.
  const th = Math.min(0.03 * h, 0.05 * d);
  const Ll = 0.9 * d;
  const hinge: Vec3 = [0, y0 + 0.3 * h, -0.45 * d];
  const a = Math.min(0.9, Math.asin(Math.min(1, (h / 2 - hinge[1] - th) / Ll)));
  const B: Vec3 = [0, Math.sin(a), Math.cos(a)];
  const C: Vec3 = [0, -Math.cos(a), Math.sin(a)];
  const centre: Vec3 = [0, hinge[1] + B[1] * Ll / 2, hinge[2] + B[2] * Ll / 2];
  body.orientedBox(centre, [[1, 0, 0], B, C], [0.44 * w, Ll / 2, th / 2], c.light);
  body.orientedBox(centre, [[1, 0, 0], B, C], [0.32 * w, 0.35 * Ll, th / 2 + skin], mix(glass, white, 0.4));
  for (const x of [[-0.34, -0.26], [0.26, 0.34]] as const) put(body, x, [0.27, 0.33], [-0.5, -0.42], darkSteel);
  const half = Math.min(0.01, 0.02 * w, 0.03 * h, 0.02 * d);
  for (const x of [-0.2, 0.2]) rod(body, [x * w, y0 + 0.2 * h, -0.47 * d], [x * 1.2 * w, y0 + 0.05 * h + 1.5 * half, -0.47 * d], half, black);
  lamp.face([0, y0 + 0.2 * h, 0.45 * d + skin], [0.5 * w, 0.03 * h, 0], 2, 1, cyan);
};

// ——— Test and repair ———

/** Robot test bench: workbench with two rollers, a tread module on them, instrument box with dial and a lamp. */
const testBench: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(body, mirrored(x, 0.44, 0.48), [0, 0.72], mirrored(z, 0.4, 0.46), darkSteel);
  put(body, [-0.5, 0.5], [0.72, 0.78], [-0.5, 0.5], c.base);
  put(body, [-0.44, 0.44], [0.15, 0.18], [-0.4, 0.4], c.dark);
  const top = y0 + 0.78 * h;
  const r = Math.min(0.03 * h, 0.05 * d);
  for (const z of [-0.15 * d, 0.15 * d]) body.prism([0, top + r, z], 0, -0.4 * w, 0, r, 8, steel);
  const H = Math.min(0.12 * h, 0.2 * d);
  tracksZ(body, -0.2 * w, 0.12 * w, top + 2 * r, H, -0.3 * d, 0.3 * d, tread, 1);
  put(body, [0.15, 0.45], [0.78, 0.98], [-0.4, 0.05], c.dark);
  const zf = 0.05 * d + skin;
  const s = Math.min(w, h);
  body.disc([0.3 * w, y0 + 0.9 * h, zf], 2, 0.06 * s, 12, white, 1);
  stroke(body, [0.3 * w, y0 + 0.9 * h], [0.3 * w + 0.04 * s, y0 + 0.9 * h + 0.03 * s], 0.008 * s, zf + skin, alarm);
  lamp.disc([0.4 * w, y0 + 0.82 * h, zf], 2, 0.015 * s, 8, green, 1);
  const half = Math.min(0.006, 0.01 * h, 0.02 * d);
  rod(body, [0.15 * w, y0 + 0.85 * h, -0.2 * d], [-0.14 * w, top + 2 * r + H / 2, 0], half, black);
};

/** Diagnostic station: low docking cradle with track guides and a painted footprint, column, screen, cable and plug. */
const diagnosticStation: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.4, 0.4], [0, 0.04], [-0.3, 0.5], c.dark);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.25, 0.3), [0.04, 0.07], [-0.25, 0.45], steel);
  const yc = y0 + 0.04 * h + skin;
  const lw = 0.015 * Math.min(w, d);
  for (const side of [-1, 1]) {
    const [a, b] = mirrored(side, 0.08, 0.22);
    lineFlat(body, a * w, -0.2 * d, b * w, -0.2 * d, lw, yc, cream);
    lineFlat(body, b * w, -0.2 * d, b * w, 0.35 * d, lw, yc, cream);
    lineFlat(body, b * w, 0.35 * d, a * w, 0.35 * d, lw, yc, cream);
    lineFlat(body, a * w, 0.35 * d, a * w, -0.2 * d, lw, yc, cream);
  }
  put(body, [-0.3, 0.3], [0, 0.03], [-0.5, -0.3], c.dark);
  put(body, [-0.1, 0.1], [0.03, 1], [-0.5, -0.35], c.base);
  lamp.face([0, y0 + 0.9 * h, -0.35 * d + skin], [0.08 * w, 0.12 * h, 0], 2, 1, green);
  const half = Math.min(0.01, 0.02 * w, 0.03 * d);
  rod(body, [0, y0 + 0.8 * h, -0.36 * d], [0, y0 + 0.7 * h, -0.05 * d], 1.5 * half, darkSteel);
  put(body, [-0.3, 0.3], [0.55, 0.75], [-0.05, 0.1], c.base);
  const zf = 0.1 * d + skin;
  body.face([0, y0 + 0.65 * h, zf], [0.54 * w, 0.17 * h, 0], 2, 1, rgb('#14231a'));
  const wave: [number, number][] = [[-0.24, 0.65], [-0.14, 0.65], [-0.1, 0.72], [-0.05, 0.58], [0.0, 0.68], [0.06, 0.65], [0.24, 0.65]];
  for (let i = 0; i + 1 < wave.length; i++) {
    stroke(body, [wave[i]![0] * w, y0 + wave[i]![1] * h], [wave[i + 1]![0] * w, y0 + wave[i + 1]![1] * h], 0.008 * Math.min(w, h), zf + skin, green);
  }
  const cable: Vec3[] = [[0.1 * w, y0 + 0.3 * h, -0.36 * d], [0.2 * w, y0 + 0.12 * h, -0.1 * d], [0.2 * w, y0 + 0.04 * h + 1.5 * half, 0.2 * d]];
  for (let i = 0; i + 1 < cable.length; i++) rod(body, cable[i]!, cable[i + 1]!, half, black);
  body.prism([0.2 * w, y0 + 0.04 * h + 1.5 * half, 0], 2, 0.2 * d, 0.28 * d, 2 * half, 8, steel);
};

/** Robot lockers: six numbered bays 00–05; bay 01 stands open and empty. */
const robotLockers: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.45], c.dark);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.47, 0.5), [0, 1], [-0.45, 0.45], c.dark);
  for (const y of [[0, 0.04], [0.48, 0.52], [0.96, 1]] as const) put(body, [-0.47, 0.47], y, [-0.45, 0.45], c.dark);
  const col = 0.94 / 3;
  for (const k of [1, 2]) {
    const x = -0.47 + k * col;
    for (const y of [[0.04, 0.48], [0.52, 0.96]] as const) put(body, [x - 0.01, x + 0.01], y, [-0.45, 0.45], c.dark);
  }
  const zf = 0.44 * d + skin;
  const s = Math.min(w, h);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 3; i++) {
      const n = j * 3 + i;
      const xa = -0.47 + i * col + (i ? 0.01 : 0);
      const xb = -0.47 + (i + 1) * col - (i < 2 ? 0.01 : 0);
      const [ya, yb] = j === 0 ? [0.52, 0.96] : [0.04, 0.48];
      const cx = (xa + xb) / 2 * w;
      const label = `0${n}`;
      if (n === 1) {
        // R-01's bay: no door, empty, its number painted inside, two charging contacts.
        body.face([cx, y0 + (ya + yb) / 2 * h, -0.45 * d + skin], [(xb - xa) * w, (yb - ya) * h, 0], 2, 1, rgb('#15191c'));
        number2(body, label, cx, y0 + (yb - 0.1) * h, 0.04 * w, 0.08 * h, -0.45 * d + 2 * skin, white);
        for (const k of [-1, 1]) put(body, [(cx / w) + k * 0.05 - 0.02, (cx / w) + k * 0.05 + 0.02], [ya, ya + 0.015], [-0.3, -0.1], brass);
        continue;
      }
      put(body, [xa + 0.01, xb - 0.01], [ya + 0.01, yb - 0.01], [0.38, 0.44], c.base);
      number2(body, label, cx, y0 + (yb - 0.1) * h, 0.04 * w, 0.08 * h, zf, white);
      for (let v = 0; v < 3; v++) {
        const y = y0 + (ya + 0.08 + 0.04 * v) * h;
        stroke(body, [cx - 0.08 * w, y], [cx + 0.08 * w, y], 0.012 * s, zf, c.dark);
      }
      put(body, [xb - 0.05, xb - 0.03], [(ya + yb) / 2 - 0.04, (ya + yb) / 2 + 0.04], [0.44, 0.48], steel);
    }
  }
};

/** Test track mat: two lanes, start line, chequered finish, painted marker dots and arrows. */
const testTrack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.5], [-0.5, 0.5], c.base);
  const y = y0 + 0.5 * h + skin;
  const lw = 0.012 * Math.min(w, d);
  for (const z of [-0.3, 0, 0.3]) lineFlat(body, -0.45 * w, z * d, 0.37 * w, z * d, lw, y, white);
  lineFlat(body, -0.4 * w, -0.45 * d, -0.4 * w, 0.45 * d, 2 * lw, y, white);
  const rows = 8;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < rows; j++) {
      const x0 = (0.38 + 0.04 * i) * w;
      const z0 = (-0.45 + 0.9 * j / rows) * d;
      body.face([x0 + 0.02 * w, y, z0 + 0.45 * d / rows], [0.04 * w, 0, 0.9 * d / rows], 1, 1, (i + j) % 2 ? black : white);
    }
  }
  const r = 0.03 * Math.min(w, d);
  for (const [x, z] of [[-0.1, -0.15], [0.15, 0.15], [0.25, -0.15]] as const) body.disc([x * w, y, z * d], 1, r, 10, rgb('#f2c230'), 1);
  for (const z of [-0.15, 0.15]) {
    lineFlat(body, -0.34 * w, z * d, -0.26 * w, z * d, 2 * lw, y, rgb('#f2c230'));
    tri(body, [-0.26 * w, y, z * d - 3 * lw], [-0.26 * w, y, z * d + 3 * lw], [-0.22 * w, y, z * d], rgb('#f2c230'), [0, 1, 0]);
  }
};

/** Track marks: two treads of a small robot printed in grime, curving across the floor. */
const trackMarks: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y = -h / 2 + 0.3 * h;
  const o = Math.min(0.1, 0.2 * d, 0.2 * w);
  const bar = Math.min(0.03, 0.08 * d, 0.1 * w);
  const thick = Math.min(0.01, 0.01 * w, 0.05 * d);
  // Keep the outer ends of every crossbar inside the box, whatever the bend.
  const xr = Math.min(0.45, 0.5 - (o + bar + thick) / w);
  const n = 22;
  for (let i = 0; i < n; i++) {
    const x = xr * (-1 + 2 * (i + 0.5) / n) * w;
    const z = 0.15 * d * Math.sin(Math.PI * x / w);
    const dz = 0.15 * d * Math.PI / w * Math.cos(Math.PI * x / w);
    const len = Math.hypot(1, dz);
    const t: [number, number] = [1 / len, dz / len];
    const nrm: [number, number] = [-t[1], t[0]];
    for (const k of [-1, 1]) {
      const cx = x + k * o * nrm[0];
      const cz = z + k * o * nrm[1];
      lineFlat(body, cx - nrm[0] * bar, cz - nrm[1] * bar, cx + nrm[0] * bar, cz + nrm[1] * bar, 2 * thick, y, c.base);
    }
  }
};

/** Researcher's notebook, open: robot sketch on the left page, notes on the right, one underlined in red. */
const researcherNotebook: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.3], [-0.5, 0.5], c.base);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.01, 0.48), [0.3, 0.8], [-0.46, 0.46], paper);
  const y = y0 + 0.8 * h + skin;
  const lw = 0.012 * Math.min(w, d);
  const box = (x0: number, z0: number, x1: number, z1: number) => {
    lineFlat(body, x0 * w, z0 * d, x1 * w, z0 * d, lw, y, ink);
    lineFlat(body, x1 * w, z0 * d, x1 * w, z1 * d, lw, y, ink);
    lineFlat(body, x1 * w, z1 * d, x0 * w, z1 * d, lw, y, ink);
    lineFlat(body, x0 * w, z1 * d, x0 * w, z0 * d, lw, y, ink);
  };
  box(-0.34, -0.15, -0.16, 0.15);
  box(-0.4, -0.3, -0.1, -0.2);
  box(-0.4, 0.2, -0.1, 0.3);
  for (let i = 0; i < 6; i++) {
    const a0 = i * Math.PI / 3;
    const a1 = (i + 1) * Math.PI / 3;
    lineFlat(body, (-0.25 + 0.05 * Math.cos(a0)) * w, 0.05 * Math.sin(a0) * d * 1.4, (-0.25 + 0.05 * Math.cos(a1)) * w, 0.05 * Math.sin(a1) * d * 1.4, lw, y, ink);
  }
  for (let i = 0; i < 6; i++) {
    const z = (-0.35 + 0.12 * i) * d;
    lineFlat(body, 0.08 * w, z, (i === 5 ? 0.25 : 0.42) * w, z, lw, y, rgb('#5b6670'));
  }
  lineFlat(body, 0.08 * w, 0.29 * d, 0.3 * w, 0.29 * d, lw, y, alarm);
};

/** Parts bin: plastic tote full of robot parts, a wheel, a gear, a tread module, label. */
const partsBin: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const f = Math.min(0.48, 0.5 - 3 * skin / d);
  put(body, [-0.5, 0.5], [0, 0.05], [-f, f], c.base);
  for (const side of [-1, 1]) put(body, [-0.5, 0.5], [0.05, 1], mirrored(side, f - 0.04, f), c.base);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.46, 0.5), [0.05, 1], [-(f - 0.04), f - 0.04], c.base);
  put(body, [-0.46, 0.46], [0.05, 0.6], [-(f - 0.04), f - 0.04], c.dark);
  const top = y0 + 0.6 * h;
  const m = Math.min(w, d);
  body.prism([-0.22 * w, 0, -0.15 * d], 1, top, top + 0.1 * h, 0.14 * m, 12, tread);
  body.prism([-0.22 * w, 0, -0.15 * d], 1, top + 0.1 * h, top + 0.12 * h, 0.05 * m, 8, steel);
  body.prism([-0.2 * w, 0, 0.22 * d], 1, top, top + 0.06 * h, Math.min(0.1 * m, 0.18 * d), 8, steel);
  tracksZ(body, 0.2 * w, 0.12 * w, top, 0.12 * h, -0.35 * d, 0.35 * d, tread, 1);
  const zl = f * d + skin;
  body.face([0, y0 + 0.75 * h, zl], [0.4 * w, 0.2 * h, 0], 2, 1, white);
  stroke(body, [-0.15 * w, y0 + 0.75 * h], [0.15 * w, y0 + 0.75 * h], 0.05 * h, zl + skin, darkSteel);
};

/** Spare track: a loose tread loop with grousers, to pick up. */
const spareTrack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const H = Math.min(0.75 * h, 0.9 * d);
  tracksZ(body, 0, 0.8 * w, y0, H, -0.5 * d, 0.5 * d, c.base, 1);
  const top = (H / h);
  for (let k = 0; k < 6; k++) {
    const z = -0.5 + (H / 2) / d + (1 - H / d) * (k + 0.5) / 6;
    put(body, [-0.38, 0.38], [top, top + 0.15], [z - 0.02, z + 0.02], c.light);
  }
};

/** Tray of robot eyes: six camera modules, one slot empty, one lens cracked. */
const eyeTray: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.3], [-0.5, 0.5], c.base);
  const r = Math.min(0.1 * w, 0.18 * d);
  const top = y0 + 0.3 * h;
  const yt = y0 + 0.8 * h;
  let k = 0;
  for (const z of [-0.22, 0.22]) {
    for (const x of [-0.3, 0, 0.3]) {
      const p: Vec3 = [x * w, 0, z * d];
      k++;
      if (k === 5) {
        body.disc([p[0], top + skin, p[2]], 1, r, 10, rgb('#15191c'), 1);
        continue;
      }
      body.prism(p, 1, top, yt, r, 10, darkSteel);
      body.disc([p[0], yt + skin, p[2]], 1, 0.6 * r, 10, lens, 1);
      body.disc([p[0] + 0.25 * r, yt + 2 * skin, p[2] - 0.25 * r], 1, 0.12 * r, 6, white, 1);
      if (k === 2) {
        lineFlat(body, p[0] - 0.5 * r, p[2] - 0.2 * r, p[0] + 0.4 * r, p[2] + 0.35 * r, 0.06 * r, yt + 2 * skin, rgb('#cfd6da'));
        lineFlat(body, p[0], p[2] + 0.05 * r, p[0] - 0.1 * r, p[2] + 0.5 * r, 0.06 * r, yt + 2 * skin, rgb('#cfd6da'));
      }
    }
  }
};

/** Dismantled robot arm on two trestles: shoulder, upper arm, elbow, forearm, gripper, cables. */
const armOnTrestles: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const half = Math.min(0.012, 0.03 * d, 0.02 * w);
  for (const x of [-0.3, 0.3]) {
    put(body, [x - 0.05, x + 0.05], [0.5, 0.56], [-0.45, 0.45], wood);
    for (const z of [-0.4, 0.4]) for (const k of [-1, 1]) {
      rod(body, [x * w, y0 + 0.5 * h, z * d], [(x + k * 0.08) * w, y0 + 1.5 * half, (z * 1.05) * d], half, wood);
    }
  }
  put(body, [-0.45, -0.25], [0.56, 0.72], [-0.15, 0.15], darkSteel);
  put(body, [-0.25, 0.15], [0.56, 0.66], [-0.08, 0.08], c.base);
  const rj = Math.min(0.05 * h, 0.12 * d, 0.1 * w);
  body.prism([0.15 * w, y0 + 0.56 * h + rj, 0], 2, -0.12 * d, 0.12 * d, rj, 10, darkSteel);
  put(body, [0.15, 0.4], [0.56, 0.62], [-0.06, 0.06], c.base);
  put(body, [0.4, 0.43], [0.56, 0.64], [-0.08, 0.08], darkSteel);
  for (const side of [-1, 1]) put(body, [0.43, 0.5], [0.56, 0.61], mirrored(side, 0.03, 0.07), steel);
  for (const [z, x] of [[0.1, -0.48], [0.05, -0.44]] as const) rod(body, [-0.44 * w, y0 + 0.62 * h, z * d], [x * w, y0 + 1.5 * half, (z + 0.25) * d], 0.6 * half, z > 0.07 ? alarm : cyan);
};

/** Assembly jig: yellow frame holding a half-built chassis by two straps, loose wires, a tread on its base. */
const assemblyJig: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.04], [-0.5, 0.5], darkSteel);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(body, mirrored(x, 0.44, 0.5), [0.04, 1], mirrored(z, 0.44, 0.5), c.base);
  for (const side of [-1, 1]) put(body, [-0.44, 0.44], [0.95, 1], mirrored(side, 0.44, 0.5), c.base);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.44, 0.5), [0.95, 1], [-0.44, 0.44], c.base);
  put(body, [-0.44, 0.44], [0.95, 1], [-0.03, 0.03], c.base);
  const half = Math.min(0.008, 0.02 * w, 0.02 * d);
  for (const x of [-0.15, 0.15]) rod(body, [x * w, y0 + 0.95 * h, 0], [x * w, y0 + 0.6 * h, 0], half, black);
  put(body, [-0.25, 0.25], [0.35, 0.6], [-0.3, 0.3], cream);
  body.face([0, y0 + 0.6 * h + skin, 0], [0.4 * w, 0, 0.4 * d], 1, 1, rgb('#2c343a'));
  for (const [x, col] of [[-0.18, alarm], [-0.12, cyan], [-0.06, green]] as const) {
    rod(body, [x * w, y0 + 0.4 * h, 0.3 * d], [x * w, y0 + 0.2 * h, 0.34 * d], 0.6 * half, col);
  }
  tracksZ(body, 0.25 * w, 0.12 * w, y0 + 0.04 * h, 0.1 * h, -0.35 * d, 0.35 * d, tread, -1);
};

/** Shipping crate for a robot, open: foam insert with the empty robot-shaped cavity, lid leaning on its side, "01". */
const robotCrate: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.3], [0, 0.06], [-0.48, 0.48], c.dark);
  for (const side of [-1, 1]) put(body, [-0.5, 0.3], [0.06, 0.85], mirrored(side, 0.44, 0.48), c.base);
  put(body, [-0.5, -0.46], [0.06, 0.85], [-0.44, 0.44], c.base);
  put(body, [0.26, 0.3], [0.06, 0.85], [-0.44, 0.44], c.base);
  put(body, [-0.46, 0.26], [0.06, 0.6], [-0.44, 0.44], foam);
  const yt = y0 + 0.6 * h + skin;
  const hole = rgb('#3a4148');
  for (const [x0, x1, z0, z1] of [[-0.25, 0.05, -0.15, 0.15], [-0.3, 0.1, -0.32, -0.2], [-0.3, 0.1, 0.2, 0.32], [-0.18, -0.02, 0.15, 0.25]] as const) {
    body.face([(x0 + x1) / 2 * w, yt, (z0 + z1) / 2 * d], [(x1 - x0) * w, 0, (z1 - z0) * d], 1, 1, hole);
  }
  const zf = 0.48 * d + skin;
  number2(body, '01', -0.1 * w, y0 + 0.45 * h, 0.08 * w, 0.2 * h, zf, black);
  for (const x of [0.12, 0.2]) {
    stroke(body, [x * w, y0 + 0.3 * h], [x * w, y0 + 0.55 * h], 0.012 * Math.min(w, h), zf, black);
    tri(body, [(x - 0.025) * w, y0 + 0.55 * h, zf], [(x + 0.025) * w, y0 + 0.55 * h, zf], [x * w, y0 + 0.62 * h, zf], black, [0, 0, 1]);
  }
  // Lid leaning on the right wall, foot on the floor.
  const th = Math.min(0.025 * w, 0.04 * h);
  const P0: [number, number] = [0.47 * w, y0];
  const P1: [number, number] = [0.3 * w, y0 + 0.85 * h];
  const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
  const A: Vec3 = [(P1[0] - P0[0]) / L, (P1[1] - P0[1]) / L, 0];
  const C: Vec3 = [A[1], -A[0], 0];
  const centre: Vec3 = [(P0[0] + P1[0]) / 2 + C[0] * th / 2, (P0[1] + P1[1]) / 2 + C[1] * th / 2, 0];
  body.orientedBox(centre, [A, [0, 0, 1], C], [L / 2, 0.45 * d, th / 2], c.light);
};

/** Drafting table with a robot blueprint pinned on its tilted board, parallel ruler, pencil tray. */
const blueprintTable: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(body, mirrored(x, 0.42, 0.46), [0, 0.52], mirrored(z, 0.36, 0.42), c.dark);
  put(body, [-0.46, 0.46], [0.5, 0.56], [-0.42, 0.42], c.dark);
  const a = 0.35;
  const th = Math.min(0.02, 0.03 * h, 0.05 * d);
  const halfL = Math.min(0.4 * d / Math.cos(a), 0.18 * h / Math.sin(a));
  const C: Vec3 = [0, y0 + 0.75 * h, 0];
  const u: Vec3 = [1, 0, 0];
  const v: Vec3 = [0, Math.sin(a), -Math.cos(a)];
  const n: Vec3 = [0, Math.cos(a), Math.sin(a)];
  body.orientedBox(C, [u, v, n], [0.48 * w, halfL, th], wood);
  const at = (s: number, t: number, lift: number): Vec3 => [C[0] + s, C[1] + v[1] * t + n[1] * (th + lift), C[2] + v[2] * t + n[2] * (th + lift)];
  const quad = (s0: number, t0: number, s1: number, t1: number, lift: number, col: RGB) =>
    body.quad(at(s0, t0, lift), at(s1, t0, lift), at(s1, t1, lift), at(s0, t1, lift), col, n);
  quad(-0.4 * w, -0.85 * halfL, 0.4 * w, 0.85 * halfL, skin, blueprint);
  const lw = 0.006 * Math.min(w, h);
  const line = (s0: number, t0: number, s1: number, t1: number) => {
    const len = Math.hypot(s1 - s0, t1 - t0) || 1;
    const ps = -(t1 - t0) / len * lw;
    const pt = (s1 - s0) / len * lw;
    body.quad(at(s0 + ps, t0 + pt, 2 * skin), at(s1 + ps, t1 + pt, 2 * skin), at(s1 - ps, t1 - pt, 2 * skin), at(s0 - ps, t0 - pt, 2 * skin), white, n);
  };
  const rect = (s0: number, t0: number, s1: number, t1: number) => {
    line(s0, t0, s1, t0); line(s1, t0, s1, t1); line(s1, t1, s0, t1); line(s0, t1, s0, t0);
  };
  const S = 0.3 * w;
  const T = 0.6 * halfL;
  rect(-0.5 * S, -0.6 * T, 0.5 * S, 0.1 * T);
  rect(-0.3 * S, 0.1 * T, 0.3 * S, 0.7 * T);
  rect(-0.65 * S, -0.9 * T, 0.65 * S, -0.6 * T);
  line(0.8 * S, -0.9 * T, 0.8 * S, 0.7 * T);
  line(-0.9 * S, -1.0 * T, 0.65 * S, -1.0 * T);
  const rs = Math.min(0.012, 0.6 * th);
  body.orientedBox(at(0, -0.6 * halfL, rs), [u, v, n], [0.46 * w, 0.03 * halfL, rs], rgb('#d9c77a'));
  body.orientedBox(at(0, -0.95 * halfL, rs), [u, v, n], [0.3 * w, 0.03 * halfL, rs], c.dark);
};

/** Wall board of the robots' evolution: three sketches 00 → 01 → 02, the first one crossed out. */
const evolutionBoard: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.1], c.dark);
  put(body, [-0.47, 0.47], [0.05, 0.95], [-0.1, 0.1], white);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.47, 0.5), [0, 1], [-0.1, 0.2], c.base);
  for (const y of [[0, 0.05], [0.95, 1]] as const) put(body, [-0.47, 0.47], y, [-0.1, 0.2], c.base);
  const z = 0.1 * d + skin;
  const s = Math.min(w / 3, h) * 0.5;
  const lw = 0.025 * s;
  const yb = y0 + 0.4 * h;
  // 00: boxy body on tracks, round eye.
  const x0 = -0.32 * w;
  frame2(body, x0 - 0.35 * s, yb, x0 + 0.35 * s, yb + 0.35 * s, lw, z, ink);
  frame2(body, x0 - 0.2 * s, yb + 0.4 * s, x0 + 0.2 * s, yb + 0.7 * s, lw, z, ink);
  circle2(body, x0, yb + 0.55 * s, 0.08 * s, 6, lw, z, ink);
  for (const k of [-1, 1]) circle2(body, x0 + k * 0.25 * s, yb - 0.05 * s, 0.1 * s, 6, lw, z, ink);
  // 01: small, big head and eye.
  const x1 = 0;
  frame2(body, x1 - 0.25 * s, yb, x1 + 0.25 * s, yb + 0.25 * s, lw, z, ink);
  circle2(body, x1, yb + 0.5 * s, 0.22 * s, 8, lw, z, ink);
  circle2(body, x1, yb + 0.5 * s, 0.09 * s, 6, lw, z, ink);
  for (const k of [-1, 1]) circle2(body, x1 + k * 0.17 * s, yb - 0.05 * s, 0.08 * s, 6, lw, z, ink);
  // 02: drum on wheels with a dome.
  const x2 = 0.32 * w;
  frame2(body, x2 - 0.25 * s, yb, x2 + 0.25 * s, yb + 0.4 * s, lw, z, ink);
  circle2(body, x2, yb + 0.4 * s, 0.25 * s, 8, lw, z, ink);
  for (const k of [-1, 1]) circle2(body, x2 + k * 0.2 * s, yb - 0.05 * s, 0.1 * s, 6, lw, z, ink);
  // Arrows and numbers.
  for (const xa of [-0.2 * w, 0.12 * w]) {
    stroke(body, [xa, yb + 0.3 * s], [xa + 0.08 * w, yb + 0.3 * s], lw, z, darkSteel);
    tri(body, [xa + 0.08 * w, yb + 0.36 * s, z], [xa + 0.08 * w, yb + 0.24 * s, z], [xa + 0.11 * w, yb + 0.3 * s, z], darkSteel, [0, 0, 1]);
  }
  for (const [x, label] of [[x0, '00'], [x1, '01'], [x2, '02']] as const) number2(body, label, x, y0 + 0.17 * h, 0.03 * w, 0.1 * h, z, darkSteel);
  for (const k of [-1, 1]) stroke(body, [x0 - 0.45 * s, yb + (0.35 - k * 0.45) * s], [x0 + 0.45 * s, yb + (0.35 + k * 0.45) * s], 2 * lw, z + skin, alarm);
};

/** Brass plaque of the prototypes: four numbered rows, three struck through in red, 01 left whole. */
const prototypePlaque: Builder = ({ body }, { size }) => {
  const [w, h] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0], brass);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.46, 0.5), [0, 1], [0, 0.2], mix(brass, black, 0.3));
  for (const y of [[0, 0.06], [0.94, 1]] as const) put(body, [-0.46, 0.46], y, [0, 0.2], mix(brass, black, 0.3));
  const z = skin;
  const s = Math.min(w, h);
  stroke(body, [-0.3 * w, y0 + 0.86 * h], [0.3 * w, y0 + 0.86 * h], 0.05 * h, z, rgb('#3a2a14'));
  ['00', '01', '02', '03'].forEach((label, j) => {
    const y = y0 + (0.68 - 0.17 * j) * h;
    number2(body, label, -0.3 * w, y, 0.05 * w, 0.1 * h, z, rgb('#3a2a14'));
    stroke(body, [-0.15 * w, y], [0.38 * w, y], 0.035 * h, z, rgb('#3a2a14'));
    if (label !== '01') stroke(body, [-0.4 * w, y], [0.4 * w, y], 0.02 * s, z + skin, alarm);
  });
};

/** Glass display case of a prototype head on its plinth, frame only, label "00". */
const prototypeShowcase: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.5], [-0.5, 0.44], c.base);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(body, mirrored(x, 0.46, 0.5), [0.5, 0.97], z > 0 ? [0.4, 0.44] : [-0.5, -0.46], darkSteel);
  put(body, [-0.5, 0.5], [0.97, 1], [-0.5, 0.44], darkSteel);
  put(body, [-0.46, 0.46], [0.5, 0.52], [-0.5, -0.46], darkSteel);
  put(body, [-0.46, 0.46], [0.5, 0.52], [0.4, 0.44], darkSteel);
  const m = Math.min(w, d);
  body.prism([0, 0, 0], 1, y0 + 0.5 * h, y0 + 0.6 * h, 0.1 * m, 10, steel);
  put(body, [-0.15, 0.15], [0.6, 0.72], [-0.12, 0.15], cream);
  const re = Math.min(0.05 * w, 0.04 * h);
  body.prism([0, y0 + 0.66 * h, 0], 2, 0.15 * d, 0.2 * d, re, 10, darkSteel);
  body.disc([0, y0 + 0.66 * h, 0.2 * d + skin], 2, 0.7 * re, 10, lens, 1);
  const zf = 0.44 * d + skin;
  body.face([0, y0 + 0.3 * h, zf], [0.3 * w, 0.08 * h, 0], 2, 1, brass);
  number2(body, '00', 0, y0 + 0.3 * h, 0.04 * w, 0.05 * h, zf + skin, black);
};

export const decorLot13Builders = {
  'proto-r00': protoR00, 'wheeled-proto': wheeledProto, 'legged-proto': leggedProto, 'wake-pod': wakePod,
  'test-bench': testBench, 'diagnostic-station': diagnosticStation, 'robot-lockers': robotLockers, 'test-track': testTrack,
  'track-marks': trackMarks, 'researcher-notebook': researcherNotebook, 'robot-parts-bin': partsBin, 'spare-track': spareTrack,
  'eye-tray': eyeTray, 'arm-on-trestles': armOnTrestles, 'assembly-jig': assemblyJig, 'robot-crate': robotCrate,
  'blueprint-table': blueprintTable, 'evolution-board': evolutionBoard, 'prototype-plaque': prototypePlaque,
  'prototype-showcase': prototypeShowcase,
} satisfies Partial<Record<KitAssetId, Builder>>;
