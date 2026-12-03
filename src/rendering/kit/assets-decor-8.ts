import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, caster, copper, darkSteel, digit, fitted, paper, rod, shades, skin, steel, stroke, tri, white,
  type Builder,
} from './parts';

/*
 * Lot 8 of the decor kit (docs/38): offices and archives, beside the desk, the filing cabinet, the
 * printer and the file stacks already in the kit. Same rules as the rest of the kit (ADR 0045):
 * front is +z, the entity box is centred on the origin, flat details sit `skin` proud of their
 * support, nothing floats. Printed labels carry no readable text: bars stand for the writing.
 */

const kraft = rgb('#c8a46e');
const kraftDark = rgb('#a8844e');
const slate = rgb('#5b6e82');
const lcd = rgb('#9fb59a');
const green = rgb('#2e9e5b');
const amber = rgb('#e0a030');
const binders: readonly RGB[] = [rgb('#2a5f9e'), rgb('#c0392b'), rgb('#2e7d4f'), rgb('#1b1f23'), rgb('#d9a520'), rgb('#6a4a8c')];

/** A paper label with two bars of "writing", facing +z, centred on (x, y). */
function label(m: Mesher, x: number, y: number, z: number, lw: number, lh: number) {
  m.face([x, y, z], [lw, lh, 0], 2, 1, white);
  for (const k of [-1, 1]) stroke(m, [x - 0.35 * lw, y + k * 0.2 * lh], [x + (k < 0 ? 0.35 : 0.1) * lw, y + k * 0.2 * lh], 0.12 * lh, z + skin, darkSteel);
}

/** Compact archive shelving: three units on floor rails, end panels with hand wheels, one aisle open on the shelves. */
const mobileShelving: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const z of [[-0.32, -0.28], [0.26, 0.3]] as const) put(body, [-0.5, 0.5], [0, 0.03], z, darkSteel);
  const units = [[-0.5, -0.215], [-0.205, 0.08], [0.215, 0.5]] as const;
  const r = Math.min(0.1 * w, 0.08 * h);
  for (const x of units) {
    put(body, x, [0.03, 1], [-0.5, 0.42], c.base);
    put(body, [x[0] + 0.005, x[1] - 0.005], [0.04, 0.99], [0.42, 0.44], c.light);
    const cx = (x[0] + x[1]) / 2 * w;
    const yc = y0 + 0.55 * h;
    body.prism([cx, yc, 0], 2, 0.44 * d, 0.46 * d, r, 12, darkSteel);
    body.prism([cx, yc, 0], 2, 0.46 * d, 0.47 * d, 0.25 * r, 6, steel);
    body.prism([cx + 0.75 * r, yc, 0], 2, 0.46 * d, 0.49 * d, 0.12 * r, 6, black);
    label(body, cx, y0 + 0.85 * h, 0.44 * d + skin, 0.14 * w, 0.06 * h);
  }
  // The open aisle: shelves and box spines on the left side of the right-hand unit.
  const xs = 0.215 * w - skin;
  for (const y of [0.05, 0.29, 0.53, 0.77]) body.face([xs, y0 + y * h, -0.04 * d], [0, 0.015 * h, 0.9 * d], 0, -1, darkSteel);
  for (const [k, y] of [0.06, 0.3, 0.54, 0.78].entries()) {
    for (let i = 0; i < 4; i++) {
      const z = (-0.36 + 0.22 * i) * d;
      body.face([xs, y0 + (y + 0.1) * h, z], [0, 0.18 * h, 0.2 * d], 0, -1, (i + k) % 3 === 0 ? kraftDark : kraft);
      body.face([xs - skin, y0 + (y + 0.14) * h, z], [0, 0.04 * h, 0.1 * d], 0, -1, white);
    }
  }
};

/** Paper shredder: bin with a window on the strips, black cutting head, a sheet in the slot, a ready light. */
const shredder: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.46, 0.46], [0, 0.03], [-0.44, 0.4], black);
  put(body, [-0.46, 0.46], [0.03, 0.75], [-0.44, 0.42], c.base);
  const zw = 0.42 * d + skin;
  body.face([0, y0 + 0.38 * h, zw], [0.6 * w, 0.5 * h, 0], 2, 1, darkSteel);
  for (let i = 0; i < 7; i++) {
    const x = (-0.25 + i * 0.083) * w;
    stroke(body, [x, y0 + 0.15 * h], [x + (i % 2 ? 0.03 : -0.02) * w, y0 + (0.3 + 0.05 * (i % 3)) * h], 0.02 * w, zw + skin, paper);
  }
  body.face([0, y0 + 0.7 * h, zw], [0.3 * w, 0.03 * h, 0], 2, 1, c.dark);
  put(body, [-0.5, 0.5], [0.75, 0.97], [-0.5, 0.46], black);
  body.face([0, y0 + 0.97 * h + skin, -0.05 * d], [0.7 * w, 0, 0.05 * d], 1, 1, darkSteel);
  put(body, [-0.3, 0.3], [0.9, 1], [-0.06, -0.04], paper);
  put(body, [0.24, 0.34], [0.82, 0.9], [0.46, 0.48], darkSteel);
  lamp.face([-0.3 * w, y0 + 0.86 * h, 0.46 * d + skin], [0.05 * w, 0.03 * h, 0], 2, 1, green);
};

/** Floor photocopier: paper drawers, output tray on the side, lid, control panel with keys and a lit screen. */
const photocopier: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.36, 0.48], [0, 0.04], [-0.46, 0.36], black);
  put(body, [-0.38, 0.5], [0.04, 0.92], [-0.5, 0.4], c.base);
  for (const y of [[0.08, 0.3], [0.32, 0.54]] as const) {
    put(body, [-0.36, 0.48], y, [0.4, 0.42], c.light);
    put(body, [0, 0.2], [y[1] - 0.05, y[1] - 0.03], [0.42, 0.44], darkSteel);
  }
  body.face([0.06 * w, y0 + 0.72 * h, 0.4 * d + skin], [0.8 * w, 0.01 * h, 0], 2, 1, c.dark);
  put(body, [-0.38, 0.5], [0.92, 1], [-0.5, 0.28], c.dark);
  put(body, [0.08, 0.5], [0.92, 0.96], [0.3, 0.5], c.light);
  const top = y0 + 0.96 * h + skin;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) body.face([(0.3 + 0.06 * i) * w, top, (0.36 + 0.08 * j) * d], [0.04 * w, 0, 0.05 * d], 1, 1, darkSteel);
  body.face([0.46 * w, top, 0.4 * d], [0.04 * w, 0, 0.1 * d], 1, 1, green);
  lamp.face([0.16 * w, top, 0.4 * d], [0.12 * w, 0, 0.14 * d], 1, 1, rgb('#6fc3d9'));
  put(body, [-0.5, -0.38], [0.5, 0.52], [-0.3, 0.2], c.dark);
  put(body, [-0.48, -0.39], [0.52, 0.53], [-0.24, 0.14], paper);
};

/** Office safe: thick door with hinges, combination dial with its index, three-spoke handle, brass plate. */
const officeSafe: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.46, -0.36], [0.36, 0.46]] as const) for (const z of [[-0.44, -0.34], [0.26, 0.36]] as const) put(body, x, [0, 0.04], z, black);
  put(body, [-0.5, 0.5], [0.04, 1], [-0.5, 0.38], c.base);
  put(body, [-0.44, 0.44], [0.1, 0.94], [0.38, 0.42], c.light);
  const rh = Math.min(0.025 * w, 0.06 * d);
  for (const y of [[0.2, 0.32], [0.72, 0.84]] as const) body.prism([-0.46 * w, 0, 0.4 * d], 1, y0 + y[0] * h, y0 + y[1] * h, rh, 8, darkSteel);
  const zf = 0.42 * d;
  body.face([0, y0 + 0.86 * h, zf + skin], [0.3 * w, 0.05 * h, 0], 2, 1, copper);
  const R = 0.13 * Math.min(w, h);
  const yd = y0 + 0.62 * h;
  body.prism([0, yd, 0], 2, zf, zf + 0.03 * d, R, 16, steel);
  body.disc([0, yd, zf + 0.03 * d + skin], 2, 0.75 * R, 16, darkSteel, 1);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    stroke(body, [0.5 * R * Math.cos(a), yd + 0.5 * R * Math.sin(a)], [0.7 * R * Math.cos(a), yd + 0.7 * R * Math.sin(a)], 0.05 * R, zf + 0.03 * d + 2 * skin, white);
  }
  tri(body, [-0.08 * R, yd + 1.1 * R, zf + skin], [0.08 * R, yd + 1.1 * R, zf + skin], [0, yd + 1.02 * R, zf + skin], alarm, [0, 0, 1]);
  const yh = y0 + 0.35 * h;
  const hub = Math.min(0.03 * w, 0.06 * d);
  body.prism([0, yh, 0], 2, zf, zf + 0.05 * d, hub, 8, steel);
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + k * 2 * Math.PI / 3;
    rod(body, [0, yh, zf + 0.04 * d], [1.4 * R * Math.cos(a), yh + 1.4 * R * Math.sin(a), zf + 0.04 * d], 0.3 * hub, steel);
  }
  body.face([0.28 * w, yh, zf + skin], [0.02 * w, 0.04 * h, 0], 2, 1, black);
};

/** Cord switchboard: cabinet, keyshelf with plugs, jack field with a lamp above each jack, two patched cords. */
const switchboard: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.55], [-0.5, 0.3], c.base);
  put(body, [-0.5, 0.5], [0.55, 0.6], [-0.5, 0.5], c.dark);
  put(body, [-0.5, 0.5], [0.6, 1], [-0.5, -0.15], c.base);
  const zp = -0.15 * d + skin;
  body.face([0, y0 + 0.79 * h, zp], [0.9 * w, 0.34 * h, 0], 2, 1, darkSteel);
  const cols = 5;
  const jack = (i: number, row: number): Vec3 => [(-0.36 + 0.18 * i) * w, y0 + (0.67 + 0.1 * row) * h, zp + skin];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < cols; i++) {
      const [x, y, z] = jack(i, row);
      body.face([x, y, z], [0.035 * w, 0.03 * h, 0], 2, 1, black);
      lamp.face([x, y + 0.045 * h, z], [0.03 * w, 0.02 * h, 0], 2, 1, amber);
    }
  }
  const yt = y0 + 0.6 * h;
  const ps = Math.min(0.015 * w, 0.03 * d);
  for (let i = 0; i < cols; i++) body.box([(-0.36 + 0.18 * i) * w, yt + 0.02 * h, 0.1 * d], [2 * ps, 0.04 * h, 2 * ps], black);
  const half = Math.min(0.004, 0.3 * ps);
  for (const [from, to] of [[1, jack(3, 1)], [4, jack(0, 2)]] as const) {
    const p: Vec3 = [(-0.36 + 0.18 * from) * w, yt + 0.04 * h, 0.1 * d];
    const sag: Vec3 = [(p[0] + to[0]) / 2, yt + 0.06 * h, 0];
    rod(body, p, sag, half, alarm);
    rod(body, sag, [to[0], to[1], to[2] - 0.02 * d], half, alarm);
  }
  for (const x of [0.25, 0.4]) put(body, [x - 0.04, x + 0.04], [0.6, 0.605], [0.3, 0.45], white);
};

/** Queue ticket dispenser: weighted base, post, red head with the slot, a ticket hanging out, an arrow. */
const ticketDispenser: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const R = 0.48 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.03 * h, R, 12, darkSteel, 0.9 * R);
  body.prism([0, 0, 0], 1, y0 + 0.03 * h, y0 + 0.78 * h, 0.08 * Math.min(w, d), 8, steel);
  put(body, [-0.4, 0.4], [0.78, 1], [-0.3, 0.3], c.base);
  const zf = 0.3 * d + skin;
  body.face([0, y0 + 0.94 * h, zf], [0.6 * w, 0.06 * h, 0], 2, 1, white);
  body.face([0, y0 + 0.84 * h, zf], [0.4 * w, 0.015 * h, 0], 2, 1, black);
  tri(body, [-0.08 * w, y0 + 0.905 * h, zf + skin], [0.08 * w, y0 + 0.905 * h, zf + skin], [0, y0 + 0.87 * h, zf + skin], black, [0, 0, 1]);
  put(body, [-0.12, 0.12], [0.76, 0.84], [0.3, 0.31], paper);
  digit(body, '5', -0.03 * w, y0 + 0.79 * h, 0.04 * w, 0.025 * h, 0.006 * h, 0.31 * d + skin, black);
  digit(body, '7', 0.03 * w, y0 + 0.79 * h, 0.04 * w, 0.025 * h, 0.006 * h, 0.31 * d + skin, black);
};

/** Wall "now serving" display: black housing, three glowing digits, a white band of writing below. */
const queueDisplay: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.3], black);
  put(body, [-0.47, 0.47], [0.3, 0.94], [0.3, 0.4], darkSteel);
  const z = 0.4 * d + skin;
  const cw = 0.2 * w;
  ['0', '4', '2'].forEach((value, i) => digit(lamp, value, (i - 1) * 0.28 * w, y0 + 0.62 * h, cw, 0.46 * h, Math.min(0.07 * h, 0.03 * w), z, c.base));
  put(body, [-0.4, 0.4], [0.06, 0.24], [0.3, 0.34], white);
  for (const x of [[-0.3, 0.05], [0.12, 0.3]] as const) body.face([(x[0] + x[1]) / 2 * w, y0 + 0.15 * h, 0.34 * d + skin], [(x[1] - x[0]) * w, 0.05 * h, 0], 2, 1, darkSteel);
};

/** Archive boxes: three standing with spine labels and finger holes, one pulled out, a fourth lying on top. */
const archiveBoxes: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const boxes: [number, number, number, RGB][] = [[-0.5, -0.17, 0.38, kraft], [-0.16, 0.17, 0.46, kraftDark], [0.18, 0.5, 0.38, slate]];
  for (const [x0, x1, front, tint] of boxes) {
    put(body, [x0, x1], [0, 0.72], [-0.5, front], tint);
    const cx = (x0 + x1) / 2 * w;
    label(body, cx, y0 + 0.4 * h, front * d + skin, 0.22 * w, 0.18 * h);
    body.face([cx, y0 + 0.62 * h, front * d + skin], [0.12 * w, 0.05 * h, 0], 2, 1, black);
  }
  put(body, [-0.45, 0.15], [0.72, 0.97], [-0.42, 0.3], kraft);
  label(body, -0.15 * w, y0 + 0.845 * h, 0.3 * d + skin, 0.3 * w, 0.14 * h);
};

/** Library card catalogue on legs: a grid of drawers with brass label holders, one drawer pulled out on its cards. */
const cardCatalog: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.47, -0.41], [0.41, 0.47]] as const) for (const z of [[-0.44, -0.38], [0.18, 0.24]] as const) put(body, x, [0, 0.25], z, c.dark);
  put(body, [-0.5, 0.5], [0.25, 1], [-0.46, 0.3], c.base);
  const zf = 0.3 * d;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 6; j++) {
      const cx = (-0.36 + 0.24 * i) * w;
      const cy = y0 + (0.31 + 0.118 * j) * h;
      if (i === 2 && j === 2) {
        // Pulled out: the tray and its cards stand proud of the front, the face plate in front.
        const x = [cx / w - 0.11, cx / w + 0.11] as const;
        const y = [0.26 + 0.118 * j, 0.36 + 0.118 * j] as const;
        put(body, x, [y[0], y[0] + 0.05], [0, 0.42], c.light);
        put(body, x, y, [0.42, 0.45], c.light);
        put(body, [x[0] + 0.02, x[1] - 0.02], [y[0] + 0.05, y[1] - 0.01], [0.04, 0.4], paper);
        body.face([cx, cy + 0.02 * h, 0.45 * d + skin], [0.08 * w, 0.03 * h, 0], 2, 1, copper);
        body.face([cx, cy + 0.02 * h, 0.45 * d + 2 * skin], [0.06 * w, 0.02 * h, 0], 2, 1, paper);
        continue;
      }
      body.face([cx, cy, zf + skin], [0.22 * w, 0.1 * h, 0], 2, 1, c.light);
      body.face([cx, cy + 0.02 * h, zf + 2 * skin], [0.08 * w, 0.03 * h, 0], 2, 1, copper);
      body.face([cx, cy + 0.02 * h, zf + 3 * skin], [0.06 * w, 0.02 * h, 0], 2, 1, paper);
      body.face([cx, cy - 0.025 * h, zf + 2 * skin], [0.04 * w, 0.015 * h, 0], 2, 1, darkSteel);
    }
  }
};

/** Mail sorting rack: open pigeonholes (four by three), letters in some of them, name strips. */
const pigeonholeRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const t = 0.03;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.45], c.dark);
  for (const x of [[-0.5, -0.5 + t], [0.5 - t, 0.5]] as const) put(body, x, [0, 1], [-0.45, 0.5], c.base);
  const shelves = [0, 0.33, 0.66, 1 - 0.04];
  for (const y of shelves) put(body, [-0.5 + t, 0.5 - t], [y, y + 0.04], [-0.45, 0.48], c.base);
  const cell = (1 - 2 * t) / 4;
  for (let row = 0; row < 3; row++) {
    const y = [shelves[row]! + 0.04, shelves[row + 1]!] as const;
    for (let i = 1; i < 4; i++) {
      const x = -0.5 + t + i * cell;
      put(body, [x - 0.01, x + 0.01], y, [-0.45, 0.46], c.base);
    }
    for (let i = 0; i < 4; i++) {
      const cx = (-0.5 + t + (i + 0.5) * cell) * w;
      body.face([cx, y0 + (shelves[row]! + 0.02) * h, 0.48 * d + skin], [0.5 * cell * w, 0.025 * h, 0], 2, 1, white);
      if ((i + row) % 3 !== 1) {
        const x0 = cx / w - 0.35 * cell;
        put(body, [x0, x0 + 0.7 * cell], [y[0], y[0] + 0.18 + 0.03 * i], [-0.3 + 0.05 * row, -0.28 + 0.05 * row], (i + row) % 2 ? paper : white);
      }
    }
  }
};

/** Rotary dial telephone: body, dial with ten finger holes, handset on its cradle, coiled cord. */
const rotaryPhone: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.42, 0.42], [0, 0.45], [-0.4, 0.3], c.base);
  body.frustum([0, y0 + 0.525 * h, -0.07 * d], [0.84 * w, 0.15 * h, 0.66 * d], [0.6 * w, 0.4 * d], c.base);
  const R = Math.min(0.28 * w, 0.4 * h);
  const yd = y0 + 0.24 * h;
  const zf = 0.3 * d;
  body.prism([0, yd, 0], 2, zf, zf + 0.04 * d, Math.min(R, 0.22 * h), 12, white);
  const r = Math.min(R, 0.22 * h);
  for (let k = 0; k < 10; k++) {
    const a = Math.PI * (0.25 + 1.5 * k / 9);
    body.disc([0.68 * r * Math.cos(a), yd + 0.68 * r * Math.sin(a), zf + 0.04 * d + skin], 2, 0.13 * r, 6, darkSteel, 1);
  }
  body.disc([0, yd, zf + 0.04 * d + skin], 2, 0.3 * r, 8, paper, 1);
  for (const x of [[-0.3, -0.2], [0.2, 0.3]] as const) put(body, x, [0.6, 0.68], [-0.12, -0.02], c.dark);
  put(body, [-0.48, -0.26], [0.68, 0.9], [-0.18, 0.04], c.base);
  put(body, [0.26, 0.48], [0.68, 0.9], [-0.18, 0.04], c.base);
  put(body, [-0.26, 0.26], [0.84, 0.94], [-0.1, -0.04], c.base);
  const cord = Math.min(0.006, 0.03 * h, 0.02 * w);
  const points: Vec3[] = [[-0.4 * w, y0 + 0.7 * h, -0.2 * d], [-0.44 * w, y0 + 0.4 * h, -0.3 * d], [-0.42 * w, y0 + 0.2 * h, -0.4 * d], [-0.3 * w, y0 + 0.15 * h, -0.42 * d]];
  for (let i = 0; i + 1 < points.length; i++) rod(body, points[i]!, points[i + 1]!, cord, c.dark);
};

/** Fax machine: low body, paper feeder at the back, a sheet coming out at the front, keypad and screen, handset on the side. */
const faxMachine: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.3, 0.5], [0, 0.55], [-0.4, 0.4], c.base);
  put(body, [-0.3, 0.5], [0.55, 0.62], [-0.4, 0.05], c.dark);
  const tilt = Math.atan2(0.35 * h, 0.12 * d);
  const u: Vec3 = [0, Math.sin(tilt), -Math.cos(tilt)];
  const n: Vec3 = [0, Math.cos(tilt), Math.sin(tilt)];
  const len = Math.hypot(0.35 * h, 0.12 * d);
  const tray: Vec3 = [0.1 * w, y0 + 0.77 * h, -0.42 * d];
  const axes = [[1, 0, 0], u, n] as [Vec3, Vec3, Vec3];
  body.orientedBox(tray, axes, [0.3 * w, len / 2, 0.01 * d], c.dark);
  const lift = 0.012 * d;
  body.orientedBox([tray[0], tray[1] + lift * n[1] - 0.04 * len * u[1], tray[2] + lift * n[2] - 0.04 * len * u[2]], axes, [0.25 * w, 0.45 * len, 0.002 * d], paper);
  body.face([0.1 * w, y0 + 0.22 * h, 0.4 * d + skin], [0.44 * w, 0.06 * h, 0], 2, 1, black);
  put(body, [-0.1, 0.3], [0.2, 0.24], [0.4, 0.5], paper);
  const top = y0 + 0.55 * h + skin;
  body.face([0.3 * w, top, 0.12 * d], [0.25 * w, 0, 0.1 * d], 1, 1, lcd);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) body.face([(0.22 + 0.08 * i) * w, top, (0.24 + 0.05 * j) * d], [0.05 * w, 0, 0.035 * d], 1, 1, darkSteel);
  put(body, [-0.5, -0.32], [0, 0.4], [-0.36, 0.36], c.dark);
  put(body, [-0.48, -0.34], [0.4, 0.7], [-0.42, -0.2], black);
  put(body, [-0.48, -0.34], [0.4, 0.7], [0.2, 0.42], black);
  put(body, [-0.46, -0.36], [0.58, 0.66], [-0.2, 0.2], black);
};

/** Guillotine paper cutter: gridded board, back fence, raised blade arm with its handle, a sheet on the board. */
const paperCutter: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.08], [-0.5, 0.5], rgb('#e8e4da'));
  const top = y0 + 0.08 * h;
  for (let i = 1; i < 5; i++) body.face([(-0.3 + 0.16 * i) * w, top + skin, 0.02 * d], [0.004 * w + 0.002, 0, 0.84 * d], 1, 1, slate);
  for (let j = 1; j < 4; j++) body.face([0.08 * w, top + 2 * skin, (-0.4 + 0.2 * j) * d], [0.8 * w, 0, 0.004 * d + 0.002], 1, 1, slate);
  put(body, [-0.38, 0.5], [0.08, 0.16], [-0.5, -0.44], c.base);
  body.face([0.1 * w, top + 3 * skin, 0.05 * d], [0.4 * w, 0, 0.5 * d], 1, 1, white);
  put(body, [-0.5, -0.4], [0.08, 0.11], [-0.46, 0.46], steel);
  const p: Vec3 = [-0.45 * w, y0 + 0.15 * h, -0.4 * d];
  const q: Vec3 = [-0.45 * w, y0 + 0.88 * h, 0.36 * d];
  rod(body, p, q, Math.min(0.03 * w, 0.06 * h, 0.05 * d), c.base);
  body.prism([0, p[1], p[2]], 0, -0.49 * w, -0.38 * w, Math.min(0.06 * h, 0.04 * d), 8, darkSteel);
  body.tube([-0.42 * w, q[1], q[2]], [-0.2 * w, q[1], q[2]], Math.min(0.06 * h, 0.03 * d), 8, black);
};

/** Shelf of lever-arch binders: metal frame, three levels of coloured binders with labels and finger holes, one leaning. */
const binderShelf: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.5, -0.47], [0.47, 0.5]] as const) put(body, x, [0, 1], [-0.5, 0.5], c.base);
  put(body, [-0.47, 0.47], [0, 1], [-0.5, -0.46], c.dark);
  const levels = [0.02, 0.34, 0.66, 0.97];
  for (const y of levels) put(body, [-0.47, 0.47], [y - 0.02, y + 0.01], [-0.46, 0.5], c.base);
  for (let row = 0; row < 3; row++) {
    const yb = levels[row]! + 0.01;
    const count = row === 2 ? 5 : 6;
    for (let i = 0; i < count; i++) {
      const x0 = -0.46 + i * 0.13;
      const tint = binders[(i + 2 * row) % binders.length]!;
      put(body, [x0, x0 + 0.12], [yb, yb + 0.28], [-0.42, 0.4], tint);
      const cx = (x0 + 0.06) * w;
      body.face([cx, y0 + (yb + 0.19) * h, 0.4 * d + skin], [0.08 * w, 0.06 * h, 0], 2, 1, white);
      body.disc([cx, y0 + (yb + 0.07) * h, 0.4 * d + skin], 2, 0.022 * Math.min(w, h), 6, black, 1);
    }
  }
  // The leaning binder on the top level, resting against the last upright one.
  const yb = y0 + (levels[2]! + 0.01) * h;
  const lw = 0.12 * w;
  const lh = 0.24 * h;
  // Leaning just enough to stay clear of the upright binders and under the top board, whatever the box.
  const a = Math.min(0.32, Math.asin(Math.min(1, 0.14 * w / lh)), Math.asin(Math.min(1, 0.035 * h / lw)));
  const x1 = 0.46 * w - Math.sin(a) * lh - Math.cos(a) * lw / 2;
  const cx = x1 + Math.sin(a) * lh / 2;
  const cy = yb + Math.cos(a) * lh / 2 + Math.sin(a) * lw / 2;
  body.orientedBox([cx, cy, -0.01 * d], [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [lw / 2, lh / 2, 0.41 * d], binders[4]!);
};

/** Stapler and hole punch side by side on the desk. */
const staplerPunch: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  // Stapler (left), its length along z: base, hinge block at the back, arm slightly open.
  put(body, [-0.46, -0.22], [0, 0.14], [-0.48, 0.44], darkSteel);
  put(body, [-0.42, -0.26], [0.14, 0.42], [-0.48, -0.32], darkSteel);
  const len = 0.9 * d;
  const thick = Math.min(0.24 * h, 0.3 * d);
  const a = Math.min(0.08, Math.asin(Math.min(1, 0.15 * h / len)));
  const u: Vec3 = [0, Math.sin(a), Math.cos(a)];
  const v: Vec3 = [0, Math.cos(a), -Math.sin(a)];
  const pivot: Vec3 = [-0.34 * w, y0 + 0.42 * h, -0.42 * d];
  const center: Vec3 = [pivot[0], pivot[1] + u[1] * len / 2 + v[1] * thick / 2, pivot[2] + u[2] * len / 2 + v[2] * thick / 2];
  body.orientedBox(center, [[1, 0, 0], v, u], [0.1 * w, thick / 2, len / 2], c.base);
  // Hole punch (right): base, plate, two posts, lever arm and its grip.
  put(body, [0, 0.48], [0, 0.2], [-0.4, 0.4], black);
  put(body, [0.04, 0.44], [0.2, 0.24], [-0.36, 0.36], rgb('#7d8790'));
  for (const x of [[0.1, 0.16], [0.32, 0.38]] as const) put(body, x, [0.24, 0.6], [-0.08, 0.06], steel);
  put(body, [0.04, 0.44], [0.6, 0.8], [-0.36, 0.3], c.base);
  put(body, [0.12, 0.36], [0.8, 0.86], [-0.3, 0.2], c.dark);
};

/** Microfiche reader: hood with a large lit screen showing lines of a document, glass carrier with a fiche, focus knobs. */
const microficheReader: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.44, 0.44], [0, 0.25], [-0.4, 0.5], c.base);
  put(body, [-0.44, 0.44], [0.25, 1], [-0.5, 0.15], c.base);
  const zs = 0.15 * d + skin;
  body.face([0, y0 + 0.62 * h, zs], [0.8 * w, 0.66 * h, 0], 2, 1, c.dark);
  lamp.face([0, y0 + 0.62 * h, zs + skin], [0.72 * w, 0.58 * h, 0], 2, 1, rgb('#f0ead0'));
  for (let i = 0; i < 5; i++) {
    const y = y0 + (0.82 - 0.09 * i) * h;
    stroke(body, [-0.3 * w, y], [(i === 4 ? 0 : 0.28) * w, y], 0.02 * h, zs + 2 * skin, darkSteel);
  }
  put(body, [-0.4, 0.4], [0.25, 0.28], [0.17, 0.48], c.dark);
  body.face([0, y0 + 0.28 * h + skin, 0.32 * d], [0.7 * w, 0, 0.28 * d], 1, 1, rgb('#cfe6ec'));
  body.face([0.05 * w, y0 + 0.28 * h + 2 * skin, 0.32 * d], [0.3 * w, 0, 0.2 * d], 1, 1, slate);
  const rk = Math.min(0.06 * h, 0.08 * d);
  for (const s2 of [-1, 1]) body.prism([0, y0 + 0.5 * h, -0.15 * d], 0, s2 * 0.44 * w, s2 * 0.5 * w, rk, 10, darkSteel);
};

/** Pneumatic tube station on the wall: arrival tube from above, door with a window, buttons, a carrier in the basket. */
const pneumaticStation: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.42], c.dark);
  const rt = Math.min(0.14 * w, 0.2 * d);
  body.prism([0, 0, -0.1 * d], 1, y0 + 0.7 * h, h / 2, rt, 12, steel);
  put(body, [-0.4, 0.4], [0.35, 0.7], [-0.42, 0.3], c.base);
  const zf = 0.3 * d + skin;
  body.face([-0.08 * w, y0 + 0.53 * h, zf], [0.5 * w, 0.24 * h, 0], 2, 1, rgb('#6f8f9a'));
  for (const [y, tint] of [[0.58, green], [0.48, alarm]] as const) body.face([0.3 * w, y0 + y * h, zf], [0.08 * w, 0.05 * h, 0], 2, 1, tint);
  body.prism([0, 0, -0.1 * d], 1, y0 + 0.28 * h, y0 + 0.35 * h, rt, 12, steel);
  put(body, [-0.42, 0.42], [0.06, 0.08], [-0.42, 0.42], darkSteel);
  for (const x of [[-0.42, -0.4], [0.4, 0.42]] as const) put(body, x, [0.08, 0.2], [-0.42, 0.42], darkSteel);
  put(body, [-0.4, 0.4], [0.08, 0.12], [0.4, 0.42], darkSteel);
  const rc = Math.min(0.06 * h, 0.12 * d, 0.1 * w);
  const yc = y0 + 0.08 * h + rc;
  body.prism([0, yc, 0.05 * d], 0, -0.25 * w, 0.25 * w, rc, 8, rgb('#cfd6da'));
  for (const s of [-1, 1]) {
    body.prism([0, yc, 0.05 * d], 0, s * 0.25 * w, s * 0.32 * w, 1.05 * rc, 8, alarm);
    body.prism([0, yc, 0.05 * d], 0, s * 0.32 * w, s * 0.36 * w, rc, 8, rgb('#cfd6da'), 0.5 * rc);
  }
};

/** Reception counter: raised front ledge with a desk bell and a sign, lower work top behind with a register, front band. */
const receptionCounter: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.03], [0.12, 0.42], black);
  put(body, [-0.5, 0.5], [0.03, 0.86], [0.12, 0.44], c.base);
  put(body, [-0.5, 0.5], [0.86, 0.9], [0.06, 0.5], c.light);
  body.face([0, y0 + 0.62 * h, 0.44 * d + skin], [w, 0.06 * h, 0], 2, 1, c.dark);
  for (const x of [[-0.5, -0.46], [0.46, 0.5]] as const) put(body, x, [0, 0.66], [-0.5, 0.12], c.base);
  put(body, [-0.5, 0.5], [0.66, 0.7], [-0.5, 0.12], c.light);
  put(body, [-0.46, 0.46], [0.03, 0.6], [-0.48, -0.44], c.dark);
  // Desk bell on the ledge: black base, steel dome, button.
  const R = Math.min(0.03 * w, 0.12 * d, 0.06 * h);
  const ledge = y0 + 0.9 * h;
  body.prism([0.3 * w, 0, 0.28 * d], 1, ledge, ledge + 0.02 * h, R, 10, black);
  body.prism([0.3 * w, 0, 0.28 * d], 1, ledge + 0.02 * h, ledge + 0.08 * h, 0.9 * R, 10, steel, 0.35 * R);
  body.prism([0.3 * w, 0, 0.28 * d], 1, ledge + 0.08 * h, h / 2, 0.15 * R, 6, steel);
  put(body, [-0.3, -0.06], [0.9, 0.98], [0.3, 0.32], darkSteel);
  label(body, -0.18 * w, y0 + 0.94 * h, 0.32 * d + skin, 0.2 * w, 0.06 * h);
  put(body, [-0.3, -0.1], [0.7, 0.72], [-0.3, -0.05], paper);
  put(body, [-0.08, 0.02], [0.7, 0.75], [-0.2, -0.1], darkSteel);
};

/** Archive trolley on casters: corner posts, three shelves of boxes and folders, push handle at one end. */
const archiveCart: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.04, 0.05 * h, 0.08 * d);
  for (const x of [-0.38 * w, 0.32 * w]) for (const z of [-0.36 * d, 0.36 * d]) caster(body, x, z, y0, r);
  const yb = (2 * r) / h;
  const shelves = [yb, 0.42, 0.74];
  // Posts stand on the bottom shelf, their outer faces just proud of the shelf edges.
  for (const x of [[-0.44, -0.41], [0.38, 0.41]] as const) for (const z of [[-0.46, -0.4], [0.4, 0.46]] as const) put(body, x, [yb + 0.03, 0.92], z, c.base);
  for (const y of shelves) put(body, [-0.435, 0.405], [y, y + 0.03], [-0.455, 0.455], c.dark);
  const half = Math.min(0.012, 0.3 * r);
  const hy = y0 + 0.88 * h;
  for (const z of [-0.43 * d, 0.43 * d]) rod(body, [0.41 * w, hy, z], [0.49 * w - 2 * half, hy, z], half, darkSteel);
  rod(body, [0.49 * w - half, hy, -0.43 * d - half], [0.49 * w - half, hy, 0.43 * d + half], half, black);
  const contents: [number, number, number, RGB][] = [
    [0, -0.4, -0.12, kraft], [0, -0.1, 0.18, kraftDark], [0, 0.2, 0.36, slate],
    [1, -0.4, -0.1, kraftDark], [1, -0.08, 0.1, binders[0]!], [1, 0.12, 0.36, kraft],
    [2, -0.4, -0.2, binders[1]!], [2, -0.18, 0.1, kraft],
  ];
  for (const [level, x0, x1, tint] of contents) {
    const y = shelves[level]! + 0.03;
    const tall = tint === kraft || tint === kraftDark || tint === slate ? 0.22 : 0.18;
    put(body, [x0, x1], [y, y + tall], [-0.36, 0.36], tint);
    if (tall > 0.2) label(body, (x0 + x1) / 2 * w, y0 + (y + 0.11) * h, 0.36 * d + skin, 0.5 * (x1 - x0) * w, 0.08 * h);
  }
};

/** Tambour door cabinet: two roller shutters, the left one drawn aside on the binders inside, handle and lock. */
const tambourCabinet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0, 0.04], [-0.46, 0.4], black);
  put(body, [-0.5, 0.5], [0.04, 1], [-0.5, 0.44], c.base);
  const zf = 0.44 * d + skin;
  const yc = y0 + 0.52 * h;
  const oh = 0.86 * h;
  body.face([-0.3 * w, yc, zf], [0.36 * w, oh, 0], 2, 1, darkSteel);
  for (const y of [0.31, 0.61]) body.face([-0.3 * w, y0 + y * h, zf + skin], [0.36 * w, 0.015 * h, 0], 2, 1, c.dark);
  for (const [row, y] of [0.1, 0.33, 0.63].entries()) {
    for (let i = 0; i < 4; i++) {
      body.face([(-0.4 + 0.08 * i) * w, y0 + (y + 0.095) * h, zf + skin], [0.07 * w, 0.19 * h, 0], 2, 1, binders[(i + row) % binders.length]!);
    }
  }
  body.face([0.24 * w, yc, zf], [0.48 * w, oh, 0], 2, 1, c.light);
  for (let i = 0; i < 11; i++) body.face([(0.02 + 0.042 * i) * w, yc, zf + skin], [0.006 * w, oh, 0], 2, 1, c.dark);
  put(body, [0.01, 0.03], [0.3, 0.75], [0.44, 0.47], steel);
  body.disc([0.42 * w, y0 + 0.86 * h, zf + 2 * skin], 2, 0.02 * Math.min(w, h), 8, steel, 1);
};

export const decorLot8Builders = {
  'mobile-shelving': mobileShelving, shredder, photocopier, 'office-safe': officeSafe, switchboard,
  'ticket-dispenser': ticketDispenser, 'queue-display': queueDisplay, 'archive-boxes': archiveBoxes, 'card-catalog': cardCatalog,
  'pigeonhole-rack': pigeonholeRack, 'rotary-phone': rotaryPhone, 'fax-machine': faxMachine, 'paper-cutter': paperCutter,
  'binder-shelf': binderShelf, 'stapler-punch': staplerPunch, 'microfiche-reader': microficheReader,
  'pneumatic-station': pneumaticStation, 'reception-counter': receptionCounter, 'archive-cart': archiveCart,
  'tambour-cabinet': tambourCabinet,
} satisfies Partial<Record<KitAssetId, Builder>>;
