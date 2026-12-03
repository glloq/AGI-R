import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, digit, fitted, glass, paper, rod, shades, skin, steel, stroke, tri, white,
  type Builder,
} from './parts';

/*
 * Lot 13 of the decor kit (docs/38): the robots before R-01. The pod R-01 woke up in, the diagnostic
 * cradle, the robot lockers, the test track and the researchers' traces (docs/01, docs/21 § 8).
 * Numbers painted on them (lockers 00–05, crate 01) are lore, never a required clue unless an author
 * makes them one. Same rules as the rest of the kit (ADR 0045): front is +z, the entity box is
 * centred on the origin, flat details sit `skin` proud of their support, nothing floats.
 */

const tread = rgb('#2b2f33');
const cream = rgb('#e8e2cf');
const lens = rgb('#1d3b55');
const foam = rgb('#8f979c');
const brass = rgb('#c9a24a');
const ink = rgb('#2a4f9e');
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

/** Two digits centred on (x, y) in the plane z. */
function number2(m: Mesher, text: string, x: number, y: number, cw: number, ch: number, z: number, color: RGB) {
  digit(m, text[0]!, x - 0.6 * cw, y, cw, ch, 0.18 * cw, z, color);
  digit(m, text[1]!, x + 0.6 * cw, y, cw, ch, 0.18 * cw, z, color);
}

// ——— The prototypes ———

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

export const decorLot13Builders = {
  'wake-pod': wakePod, 'diagnostic-station': diagnosticStation, 'robot-lockers': robotLockers, 'test-track': testTrack,
  'track-marks': trackMarks, 'researcher-notebook': researcherNotebook, 'robot-parts-bin': partsBin, 'spare-track': spareTrack,
  'eye-tray': eyeTray, 'robot-crate': robotCrate,
} satisfies Partial<Record<KitAssetId, Builder>>;
