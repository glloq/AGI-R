import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Axis, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, copper, darkSteel, fitted, flatQuad, grass, hazard, paper, rod, rust, sand, shades, skin, steel, white, wood, type Builder,
} from './parts';

/*
 * Lot 29 of the kit (lot OP-7, docs/61): workshop, electrical boxes, tools, debris and small
 * props. Out of the kit always loaded, each loaded on demand (`decor-lots.ts`) by a room that
 * uses one of them: the campaign downloads none.
 */

/** Seven-segment digit drawn with flat faces in the plane z = `z`, facing +z. */
const digitSegments = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
function digit(m: Mesher, cx: number, cy: number, z: number, cw: number, ch: number, value: number, color: RGB) {
  const t = 0.18 * cw;
  const bars: Record<string, [number, number, number, number]> = {
    a: [cx, cy + ch / 2 - t / 2, cw, t], g: [cx, cy, cw, t], d: [cx, cy - ch / 2 + t / 2, cw, t],
    f: [cx - cw / 2 + t / 2, cy + ch / 4, t, ch / 2], b: [cx + cw / 2 - t / 2, cy + ch / 4, t, ch / 2],
    e: [cx - cw / 2 + t / 2, cy - ch / 4, t, ch / 2], c: [cx + cw / 2 - t / 2, cy - ch / 4, t, ch / 2],
  };
  for (const s of digitSegments[value]!) {
    const [x, y, sw, sh] = bars[s]!;
    m.face([x, y, z], [sw, sh, 0], 2, 1, color);
  }
}

/** Letter tray: three shelves between two side panels, papers in the bottom and top ones. */
const letterTray: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, -0.46], [0, 1], [-0.5, 0.5], c.base);
  put(body, [0.46, 0.5], [0, 1], [-0.5, 0.5], c.base);
  put(body, [-0.46, 0.46], [0, 1], [-0.5, -0.44], c.dark);
  for (let i = 0; i < 3; i++) {
    const b = i * 0.34;
    put(body, [-0.46, 0.46], [b, b + 0.04], [-0.44, 0.5], c.base);
    put(body, [-0.46, 0.46], [b + 0.04, b + 0.09], [0.44, 0.5], c.base);
    if (i !== 1) put(body, [-0.38, 0.38], [b + 0.04, b + 0.07], [-0.42, 0.36], white);
  }
  put(body, [-0.3, 0.3], [0.08, 0.1], [-0.4, 0.3], rgb('#e8d9a8'));
};

/** Architect lamp clamped to a desk edge: C clamp, two arms with their joints, conical shade. */
const architectLamp: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const k = Math.min(w, d);
  const t = Math.min(0.012, 0.05 * k, 0.03 * h);
  put(body, [-0.46, -0.34], [0, 0.3], [-0.5, -0.38], darkSteel);
  put(body, [-0.46, -0.34], [0.24, 0.3], [-0.38, -0.05], darkSteel);
  put(body, [-0.46, -0.34], [0, 0.05], [-0.38, -0.12], darkSteel);
  body.prism([-0.4 * w, 0, -0.2 * d], 1, y0 + 0.05 * h, y0 + 0.14 * h, 0.04 * k, 6, steel);
  const z = -0.2 * d;
  const r = Math.min(0.2 * w, 0.28 * d, 0.12 * h);
  const shade = Math.min(0.16 * h, 1.2 * r);
  const p0: Vec3 = [-0.4 * w, y0 + 0.3 * h, z];
  const p1: Vec3 = [-0.12 * w, y0 + 0.88 * h, z];
  const p2: Vec3 = [0.22 * w, y0 + 0.74 * h, z];
  rod(body, p0, p1, t, c.base);
  rod(body, p1, p2, t, c.base);
  for (const p of [p0, p1]) body.prism(p, 2, z - 2 * t, z + 2 * t, 1.5 * t, 6, steel);
  body.prism([p2[0], 0, z], 1, p2[1] - shade, p2[1], r, 10, c.base, 0.35 * r);
  light.disc([p2[0], p2[1] - shade - skin, z], 1, 0.8 * r, 10, rgb('#fff2b0'), -1);
};

/** Breaker panel, cover off: two rows of six breakers, one tripped (lever down), labels and a warning sticker. */
const breakerPanel: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const panel = 0.1 * d;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.1], c.base);
  body.face([0, 0, panel + skin], [0.9 * w, 0.92 * h, 0], 2, 1, c.dark);
  body.face([0.36 * w, y0 + 0.9 * h, panel + 2 * skin], [0.1 * w, 0.06 * h, 0], 2, 1, hazard);
  const tripped = 7;
  for (let row = 0; row < 2; row++) {
    const yc = row ? 0.3 : 0.68;
    put(body, [-0.42, 0.42], [yc - 0.12, yc + 0.12], [0.1, 0.3], white);
    body.face([0, y0 + (yc - 0.17) * h, panel + 2 * skin], [0.84 * w, 0.05 * h, 0], 2, 1, paper);
    for (let j = 0; j < 6; j++) {
      const x = -0.35 + j * 0.14;
      if (j) body.face([(x - 0.07) * w, y0 + yc * h, 0.3 * d + skin], [0.008 * w, 0.24 * h, 0], 2, 1, steel);
      const lever = yc + (row * 6 + j === tripped ? -0.05 : 0.05);
      put(body, [x - 0.025, x + 0.025], [lever - 0.04, lever + 0.04], [0.3, 0.46], black);
    }
  }
};

/** Electricity meter on its board: index on five number wheels (04172), rotating disc mark, terminal cover, cables. */
const electricMeter: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.3], wood);
  put(body, [-0.42, 0.42], [0.3, 0.96], [-0.3, 0.3], c.base);
  put(body, [-0.36, 0.36], [0.12, 0.3], [-0.3, 0.22], c.dark);
  const front = 0.3 * d;
  body.face([0, y0 + 0.65 * h, front + skin], [0.72 * w, 0.54 * h, 0], 2, 1, rgb('#d9dde0'));
  body.face([0, y0 + 0.78 * h, front + 2 * skin], [0.66 * w, 0.13 * h, 0], 2, 1, black);
  [0, 4, 1, 7, 2].forEach((value, i) => {
    const x = (-0.24 + i * 0.12) * w;
    body.face([x, y0 + 0.78 * h, front + 3 * skin], [0.1 * w, 0.1 * h, 0], 2, 1, white);
    digit(body, x, y0 + 0.78 * h, front + 4 * skin, 0.06 * w, 0.075 * h, value, black);
  });
  body.face([0, y0 + 0.52 * h, front + 2 * skin], [0.6 * w, 0.02 * h, 0], 2, 1, steel);
  body.face([0.12 * w, y0 + 0.52 * h, front + 3 * skin], [0.05 * w, 0.025 * h, 0], 2, 1, alarm);
  const cable = 0.04 * Math.min(w, d);
  for (const x of [-0.15, 0.15]) body.prism([x * w, 0, 0], 1, y0, y0 + 0.14 * h, cable, 6, black);
};

/** Junction box: lid with four screws and a warning sticker, three glands and their cables going down. */
const junctionBox: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.35, 1], [-0.5, 0.2], c.base);
  put(body, [-0.46, 0.46], [0.38, 0.97], [0.2, 0.4], c.light);
  const lid = 0.4 * d + skin;
  for (const x of [-0.38, 0.38]) for (const y of [0.44, 0.91]) body.disc([x * w, y0 + y * h, lid], 2, 0.04 * Math.min(w, h), 6, steel, 1);
  body.face([0, y0 + 0.68 * h, lid], [0.2 * w, 0.12 * h, 0], 2, 1, hazard);
  const gland = Math.min(0.07 * w, 0.3 * d);
  const sheaths = [black, rgb('#8b9399'), rgb('#2a6f97')];
  [-0.3, 0, 0.3].forEach((x, i) => {
    body.prism([x * w, 0, -0.15 * d], 1, y0 + 0.27 * h, y0 + 0.36 * h, gland, 6, darkSteel);
    body.prism([x * w, 0, -0.15 * d], 1, y0, y0 + 0.3 * h, 0.6 * gland, 6, sheaths[i]!);
  });
};

/**
 * Pedestal fan without its guard: round foot, pole with its height collar, motor pod, and a large
 * three-bladed propeller (pitched blades, wide and swept at the tip) on its hub.
 */
const pedestalFan: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const k = Math.min(w, d);
  const R = Math.min(0.45 * w, 0.32 * h);
  const cy = h / 2 - R;
  body.prism([0, 0, 0], 1, y0, y0 + 0.03 * h, 0.45 * k, 10, c.dark, 0.4 * k);
  const pz = -Math.max(0.1 * d, Math.min(0.25 * d, 0.3 * k));
  const motor = Math.min(0.24 * R, 0.2 * d);
  body.prism([0, 0, pz], 1, y0 + 0.03 * h, cy - 0.5 * motor, 0.03 * k, 6, steel);
  body.prism([0, 0, pz], 1, y0 + 0.45 * h, y0 + 0.5 * h, 0.05 * k, 6, c.dark);
  body.prism([0, cy, 0], 2, -0.45 * d, -0.3 * d, 0.6 * motor, 8, c.dark, motor);
  body.prism([0, cy, 0], 2, -0.3 * d, 0.02 * d, motor, 8, c.base);
  body.prism([0, cy, 0], 2, 0.02 * d, 0.2 * d, 0.6 * motor, 8, steel);
  body.prism([0, cy, 0], 2, 0.2 * d, 0.27 * d, 0.6 * motor, 8, c.base, 0.25 * motor);
  // Blades: flat pitched plates (z rises across the chord), so each one stays convex: a twisted
  // blade is not, and its faces would be turned inside out.
  const pitch = Math.min(0.6, 0.6 * d / R);
  const thick = 0.012 * d;
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + i * 2 * Math.PI / 3;
    // Corner index: tip (1), leading edge (2), front face (4).
    const corner = (index: number): Vec3 => {
      const tip = (index & 1) !== 0;
      const x = tip ? 0.97 * R : 0.4 * motor;
      const y = (index & 2 ? 0.5 : -0.5) * (tip ? 0.62 * R : 0.3 * R) - (tip ? 0.12 * R : 0);
      const z = 0.11 * d + pitch * y + (index & 4 ? thick : -thick);
      return [Math.cos(a) * x - Math.sin(a) * y, cy + Math.sin(a) * x + Math.cos(a) * y, z];
    };
    body.hexahedron(Array.from({ length: 8 }, (_, index) => corner(index)), c.dark);
  }
};

/** Round extractor in a square wall plate: housing, dark grille, five slats and a hub. */
const extractorFan: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const R = 0.44 * Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.3], c.base);
  body.prism([0, 0, 0], 2, -0.3 * d, 0.1 * d, R, 12, c.light);
  body.disc([0, 0, 0.1 * d + skin], 2, 0.9 * R, 12, darkSteel, 1);
  for (const f of [-0.56, -0.28, 0, 0.28, 0.56]) {
    const y = f * R;
    const half = 0.92 * Math.sqrt((0.85 * R) ** 2 - y * y);
    body.box([0, y, 0.2 * d], [2 * half, 0.1 * R, 0.2 * d], c.base);
  }
  body.prism([0, 0, 0], 2, 0.1 * d, 0.36 * d, 0.16 * R, 8, steel);
};

/** Manhole cover in its square frame: ribbed lid and two lifting holes, flush with the floor. */
const manholeCover: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const R = 0.46 * Math.min(w, d);
  body.box([0, y0 + 0.35 * h, 0], [w, 0.7 * h, d], c.dark);
  body.prism([0, 0, 0], 1, y0 + 0.2 * h, h / 2 - skin, R, 12, c.base);
  for (const z of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) {
    const half = 0.9 * Math.sqrt(R * R - (z * R) ** 2);
    body.face([0, h / 2 - skin, z * R], [2 * half, skin, 0.08 * R], 1, 1, c.light);
  }
  for (const x of [-0.6, 0.6]) body.disc([x * R, h / 2, 0], 1, 0.06 * R, 6, black, 1);
};

/** Gutter grate: dark slot under a steel frame and cross bars, flush with the floor. */
const drainGrate: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const long: Axis = size[0] >= size[2] ? 0 : 2;
  const across: Axis = long === 0 ? 2 : 0;
  const L = size[long];
  const t = size[across];
  const h = size[1];
  const base: Vec3 = [...size];
  base[1] = h - skin;
  body.box([0, -skin / 2, 0], base, black);
  const border = Math.min(0.12 * t, 0.15 * L);
  const plate = (a: number, b: number, sa: number, sb: number) => {
    const center: Vec3 = [0, h / 2 - skin, 0];
    center[long] = a;
    center[across] = b;
    const extent: Vec3 = [0, skin, 0];
    extent[long] = sa;
    extent[across] = sb;
    body.face(center, extent, 1, 1, c.base);
  };
  for (const side of [-1, 1]) {
    plate(0, side * (t - border) / 2, L, border);
    plate(side * (L - border) / 2, 0, border, t - 2 * border);
  }
  const bar = Math.min(0.25 * t, 0.03, 0.1 * L);
  const count = Math.max(1, Math.floor((L - 2 * border) / (2.5 * bar)));
  const pitch = (L - 2 * border) / count;
  for (let i = 0; i < count; i++) plate(-L / 2 + border + (i + 0.5) * pitch, 0, bar, t - 2 * border);
};

/** Bench vice: base plate with two bolts, fixed and moving jaws with steel faces, slide, screw and tommy bar. */
const benchVise: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const k = Math.min(w, h);
  put(body, [-0.42, 0.42], [0, 0.1], [-0.46, 0.2], c.dark);
  put(body, [-0.34, 0.34], [0.1, 0.78], [-0.46, -0.08], c.base);
  put(body, [-0.32, 0.32], [0.6, 1], [-0.12, -0.06], steel);
  put(body, [-0.32, 0.32], [0.6, 1], [0.02, 0.08], steel);
  put(body, [-0.3, 0.3], [0.12, 0.78], [0.06, 0.36], c.base);
  put(body, [-0.12, 0.12], [0.1, 0.34], [-0.3, 0.4], c.dark);
  for (const x of [-0.37, 0.37]) body.disc([x * w, y0 + 0.1 * h + skin, 0.12 * d], 1, 0.04 * Math.min(w, d), 6, steel, 1);
  const sy = y0 + 0.45 * h;
  body.prism([0, sy, 0], 2, 0.36 * d, 0.46 * d, 0.05 * k, 6, steel);
  const bar = Math.min(0.018 * k, 0.03 * d);
  body.prism([0, sy, 0.46 * d], 0, -0.42 * w, 0.42 * w, bar, 6, steel);
  for (const sx of [-1, 1]) body.prism([0, sy, 0.46 * d], 0, sx > 0 ? 0.42 * w : -0.48 * w, sx > 0 ? 0.48 * w : -0.42 * w, Math.min(0.04 * k, 0.035 * d), 6, darkSteel);
};

/**
 * Tool pegboard: a hammer, three pliers (standard, long-nose, cutting), a set of four combination
 * wrenches (open end up, ring end down, by size), three screwdrivers and an adjustable wrench.
 * Tools are placed in fractions of the board: x from −0.5 to 0.5, y from 0 (bottom) to 1 (top).
 */
const toolPegboard: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const front = -0.2;
  const z0 = front * d;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, front], c.base);
  const slab = (x0: number, x1: number, y0: number, y1: number, t: number, tint: RGB) => put(body, [x0, x1], [y0, y1], [front, front + t], tint);
  const at = (x: number, y: number, z: number): Vec3 => [x * w, (y - 0.5) * h, z];
  const half = Math.min(0.12 * d, 0.006 * w, 0.012 * h);
  const bar = (x0: number, y0: number, x1: number, y1: number, tint: RGB) => rod(body, at(x0, y0, z0 + half), at(x1, y1, z0 + half), half, tint);
  const blue = rgb('#2a6f97');
  // Hammer.
  slab(-0.43, -0.4, 0.12, 0.74, 0.2, wood);
  slab(-0.47, -0.35, 0.74, 0.86, 0.4, steel);
  // Pliers: two grips meeting at the pivot, then the jaws.
  const pliers = [[-0.29, 0.014, 0.74, alarm], [-0.21, 0.009, 0.84, blue], [-0.13, 0.018, 0.66, hazard]] as const;
  for (const [x, jaw, top, grip] of pliers) {
    for (const side of [-1, 1]) bar(x + side * 0.028, 0.12, x + side * 0.008, 0.5, grip);
    slab(x - jaw, x + jaw, 0.5, top, 0.3, steel);
  }
  // Combination wrenches hanging from the top row, smallest first.
  const ring = (x: number, y: number, radius: number) => {
    body.prism(at(x, y, 0), 2, z0, z0 + 0.2 * d, radius, 6, steel, radius, 0);
    body.disc(at(x, y, z0 + 0.2 * d + skin), 2, 0.5 * radius, 6, black, 1, 0);
  };
  [0.03, 0.034, 0.038, 0.042].forEach((s, i) => {
    const x = -0.04 + i * 0.06;
    const top = 0.86;
    const bottom = top - 0.5 - 0.06 * i;
    const hy = 1.2 * s * w / h;
    const radius = Math.min(0.5 * s * w, 0.5 * hy * h);
    slab(x - s / 2, x + s / 2, top - hy, top, 0.2, steel);
    body.face(at(x, top - 0.3 * hy, z0 + 0.2 * d + skin), [0.4 * s * w, 0.6 * hy * h, 0], 2, 1, black);
    slab(x - 0.22 * s, x + 0.22 * s, bottom + radius / h, top - hy, 0.16, steel);
    ring(x, bottom + radius / h, radius);
  });
  // Screwdrivers: handle up, shaft down.
  const drivers = [[0.21, 0.26, alarm], [0.26, 0.32, hazard], [0.31, 0.38, blue]] as const;
  for (const [x, tip, grip] of drivers) {
    slab(x - 0.014, x + 0.014, 0.6, 0.84, 0.4, grip);
    slab(x - 0.004, x + 0.004, tip, 0.6, 0.2, steel);
  }
  // Adjustable wrench: handle with its hole, head, fixed and moving jaws, worm.
  slab(0.405, 0.435, 0.16, 0.62, 0.2, steel);
  slab(0.385, 0.455, 0.62, 0.72, 0.24, steel);
  slab(0.385, 0.405, 0.72, 0.86, 0.24, steel);
  slab(0.435, 0.455, 0.72, 0.8, 0.24, steel);
  body.face(at(0.42, 0.67, z0 + 0.24 * d + skin), [0.012 * w, 0.06 * h, 0], 2, 1, darkSteel);
  body.disc(at(0.42, 0.22, z0 + 0.2 * d + skin), 2, Math.min(0.008 * w, 0.03 * h), 6, black, 1);
};

/** Hammer lying on its side: wooden handle, rubber grip, head with striking face and claw. */
const hammer: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.44, 0.32], [0.04, 0.6], [-0.14, 0.14], wood);
  put(body, [-0.5, -0.12], [0, 0.66], [-0.17, 0.17], c.base);
  put(body, [0.3, 0.48], [0, 1], [-0.1, 0.15], steel);
  body.prism([0.39 * w, y0 + 0.5 * h, 0], 2, 0.15 * d, 0.5 * d, Math.min(0.48 * h, 0.09 * w), 8, steel);
  // Claw: tapering towards −z. Corner index: +x (1), top (2), front (4).
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
    const front = (index & 4) !== 0;
    const x = front ? (index & 1 ? 0.48 : 0.3) : (index & 1 ? 0.45 : 0.33);
    const y = front ? (index & 2 ? 1 : 0) : (index & 2 ? 0.5 : 0.1);
    return [x * w, y0 + y * h, (front ? -0.1 : -0.5) * d];
  }), steel);
};

/** Adjustable wrench lying flat: tapered handle with its hole, head, fixed and moving jaws, worm. */
const adjustableWrench: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
    const head = (index & 1) !== 0;
    return [(head ? 0.2 : -0.5) * w, y0 + (index & 2 ? 0.8 : 0) * h, (index & 4 ? 1 : -1) * (head ? 0.26 : 0.18) * d];
  }), c.base);
  put(body, [0.18, 0.42], [0, 1 - skin / h], [-0.5, 0.5], c.base);
  put(body, [0.42, 0.5], [0, 1], [0.12, 0.5], c.base);
  put(body, [0.42, 0.5], [0.05, 0.95], [-0.5, -0.18], c.base);
  body.disc([-0.4 * w, y0 + 0.8 * h + skin, 0], 1, 0.1 * Math.min(w, d), 6, black, 1);
  body.face([0.3 * w, h / 2, -0.1 * d], [0.1 * w, 0, 0.4 * d], 1, 1, c.dark);
};

/** Screwdriver lying along its length: hexagonal handle, ferrule, shaft and flat tip. */
const screwdriver: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const r = 0.48 * Math.min(h, d);
  body.prism([0, 0, 0], 0, -0.5 * w, -0.08 * w, r, 6, c.base, 0.9 * r);
  body.prism([0, 0, 0], 0, -0.08 * w, -0.02 * w, 0.55 * r, 6, steel);
  body.prism([0, 0, 0], 0, -0.02 * w, 0.44 * w, 0.2 * r, 6, steel);
  body.box([0.47 * w, 0, 0], [0.06 * w, 0.6 * r, 0.14 * r], steel);
};

/** Hand truck: two rails, three cross bars, handle with its grip, toe plate, wheels on an axle. */
const handTruck: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [-1, 1]) put(body, x < 0 ? [-0.4, -0.33] : [0.33, 0.4], [0.03, 0.99], [-0.2, -0.1], c.base);
  for (const y of [0.3, 0.55, 0.8]) put(body, [-0.33, 0.33], [y - 0.015, y + 0.015], [-0.18, -0.12], c.base);
  put(body, [-0.4, 0.4], [0.95, 0.99], [-0.19, -0.11], c.base);
  put(body, [-0.25, 0.25], [0.945, 1], [-0.2, -0.1], black);
  put(body, [-0.45, 0.45], [0, 0.03], [-0.2, 0.5], steel);
  const R = Math.min(0.12 * h, 0.3 * d, 0.25 * w);
  const wheel: Vec3 = [0, y0 + R, -0.5 * d + R];
  for (const sx of [-1, 1]) {
    body.prism(wheel, 0, sx * 0.41 * w, sx * (0.5 * w - skin), R, 10, black);
    body.disc([sx * 0.5 * w, wheel[1], wheel[2]], 0, 0.45 * R, 8, steel, sx as 1 | -1);
  }
  body.prism(wheel, 0, -0.41 * w, 0.41 * w, 0.15 * R, 6, steel);
};

/**
 * Welding cart: oxygen and acetylene bottles strapped on a two-wheeled cart, their two hoses
 * gathered by a clamp into one hose that runs down, coils on the floor in front and ends at the
 * torch lying there. The cart keeps the back two thirds of the box, the coil and torch the front.
 */
const weldingCart: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.46, 0.46], [0.03, 0.08], [-0.47, 0.1], c.dark);
  put(body, [-0.1, 0.1], [0, 0.03], [0.03, 0.1], c.dark);
  for (const x of [-0.41, 0.41]) put(body, [x - 0.03, x + 0.03], [0.08, 0.99], [-0.47, -0.4], c.base);
  put(body, [-0.44, 0.44], [0.95, 0.99], [-0.47, -0.4], c.base);
  put(body, [-0.38, 0.38], [0.6, 0.64], [-0.4, -0.3], c.dark);
  const R = Math.min(0.08 * h, 0.13 * d, 0.12 * w);
  for (const sx of [-1, 1]) body.prism([0, y0 + R, -0.5 * d + R], 0, sx > 0 ? 0.4 * w : -0.5 * w, sx > 0 ? 0.5 * w : -0.4 * w, R, 8, black);
  const r = Math.min(0.2 * w, 0.23 * d);
  const zb = -0.17 * d;
  const bottles = [[-0.22, black, white], [0.22, rgb('#7a2a2a'), rgb('#5a1f1f')]] as const;
  for (const [x, bodyColor, shoulder] of bottles) {
    const at: Vec3 = [x * w, 0, zb];
    body.prism(at, 1, y0 + 0.08 * h, y0 + 0.78 * h, r, 8, bodyColor);
    body.prism(at, 1, y0 + 0.78 * h, y0 + 0.88 * h, r, 8, shoulder, 0.3 * r);
    body.box([x * w, y0 + 0.92 * h, zb], [0.5 * r, 0.08 * h, 0.5 * r], steel);
    body.prism([x * w, y0 + 0.93 * h, zb], 2, zb + 0.25 * r, zb + 0.6 * r, 0.15 * r, 6, steel);
  }
  // The two hoses meet at a clamp in front of the bottles and go on as one.
  const hose = Math.min(0.012, 0.02 * Math.min(w, d), 0.01 * h);
  const clamp: Vec3 = [0, y0 + 0.7 * h, zb + 0.95 * r];
  rod(body, [-0.22 * w, y0 + 0.93 * h, zb + 0.6 * r], clamp, hose, rgb('#2a6f97'));
  rod(body, [0.22 * w, y0 + 0.93 * h, zb + 0.6 * r], clamp, hose, alarm);
  body.box(clamp, [4 * hose, 5 * hose, 3 * hose], steel);
  // Coil on the floor: one turn and a half, the hose arriving at its back.
  const rc = Math.min(0.17 * w, 0.13 * d);
  const coil = (k: number): Vec3 => {
    const turn = k / 6;
    const radius = turn < 1 ? rc : 0.8 * rc;
    // Lifted by half a hose: the slanting segments of the second turn must not dip under the floor.
    const y = y0 + (turn < 1 ? 1.5 : 3.5) * hose;
    const a = k * Math.PI / 3;
    return [-0.2 * w + Math.sin(a) * radius, y, 0.3 * d - Math.cos(a) * radius];
  };
  rod(body, clamp, coil(0), hose, black);
  for (let k = 0; k < 9; k++) rod(body, coil(k), coil(k + 1), hose, black);
  // Torch lying on the floor: grip, valve ring, neck and nozzle.
  const rt = Math.min(0.022, 0.05 * w, 0.04 * d);
  const ty = y0 + rt;
  const tz = 0.38 * d;
  rod(body, coil(9), [0.1 * w, ty, tz], hose, black);
  body.prism([0, ty, tz], 0, 0.1 * w, 0.3 * w, rt, 6, darkSteel);
  body.prism([0, ty, tz], 0, 0.3 * w, 0.33 * w, 0.8 * rt, 6, copper);
  rod(body, [0.33 * w, ty, tz], [0.42 * w, ty, 0.43 * d], 0.35 * rt, steel);
  rod(body, [0.42 * w, ty, 0.43 * d], [0.46 * w, y0 + 0.6 * rt, 0.46 * d], 0.5 * rt, copper);
};

/** Cables hanging from a broken ceiling box: five sheaths, two of them bent, bare copper at three ends. */
const hangingCables: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const half = Math.min(0.008, 0.03 * Math.min(w, d));
  // Cables start inside the ceiling box, clear of its top whatever the height.
  const top = 1 - Math.max(0.03, 1.5 * half / h);
  const P = (x: number, y: number, z: number): Vec3 => [x * w, y0 + Math.min(y, top) * h, z * d];
  put(body, [-0.36, 0.36], [0.96, 1], [-0.36, 0.36], c.dark);
  const cables: readonly (readonly [readonly Vec3[], RGB, boolean])[] = [
    [[P(-0.3, 0.97, -0.1), P(-0.32, 0.15, -0.05)], c.base, true],
    [[P(-0.1, 0.97, 0.1), P(-0.05, 0.55, 0.15), P(0.1, 0.3, 0.25)], rgb('#8b9399'), false],
    [[P(0.05, 0.97, -0.15), P(0, 0.4, -0.2)], alarm, true],
    [[P(0.2, 0.97, 0.05), P(0.3, 0.6, 0), P(0.32, 0.1, 0.1)], rgb('#2a6f97'), true],
    [[P(0.3, 0.97, -0.25), P(0.15, 0.7, -0.3)], c.base, false],
  ];
  for (const [points, tint, bare] of cables) {
    for (let i = 0; i + 1 < points.length; i++) rod(body, points[i]!, points[i + 1]!, half, tint);
    if (!bare) continue;
    const a = points[points.length - 2]!;
    const b = points[points.length - 1]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const tip = 0.04 * h / len;
    rod(body, b, [b[0] + (b[0] - a[0]) * tip, b[1] + (b[1] - a[1]) * tip, b[2] + (b[2] - a[2]) * tip], 0.6 * half, copper);
  }
};

/** Fallen ceiling tile, broken in two on the floor, with a loose chip and its perforations. */
const fallenCeilingTile: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const top = 0.7;
  // Corner index: +x (1), top (2), front (4); the break runs from 0.25 (back) to 0.4 (front).
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => [
    (index & 1 ? (index & 4 ? 0.4 : 0.25) : -0.5) * w, y0 + (index & 2 ? top : 0) * h, (index & 4 ? 0.5 : -0.5) * d]), c.base);
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
    const far = (index & 1) !== 0;
    const lift = far ? 0 : 0.3;
    return [(far ? 0.48 : 0.3) * w, y0 + (lift + (index & 2 ? top : 0)) * h, (index & 4 ? 0.1 : -0.45) * d];
  }), c.base);
  body.box([0.42 * w, y0 + 0.3 * h, 0.3 * d], [0.08 * w, 0.6 * h, 0.1 * d], c.dark);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    body.face([(-0.38 + i * 0.22) * w, y0 + top * h + skin, (-0.3 + j * 0.3) * d], [0.04 * w, 0, 0.04 * d], 1, 1, c.dark);
  }
};

/**
 * Rubble pile: a heap in two skewed mounds, tumbled concrete and brick chunks lying on it (some
 * rolled to the foot), a broken slab leaning on the heap, two bent rebars.
 */
const rubblePile: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const s = Math.min(w, d);
  // Mound: a turned rectangle and a smaller copy of it higher up, so the sides stay flat. Turned in
  // fractions of the box, then stretched to it: a flat box gets a sheared heap, never an overflow.
  const mound = (cx: number, cz: number, bottom: number, top: number, hw: number, hd: number, angle: number, scale: number, shift: readonly [number, number], tint: RGB) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
      const up = (index & 2) !== 0;
      const k = up ? scale : 1;
      const x = (index & 1 ? 1 : -1) * hw * k;
      const z = (index & 4 ? 1 : -1) * hd * k;
      return [(cx + ca * x - sa * z + (up ? shift[0] : 0)) * w, y0 + (up ? top : bottom) * h, (cz + sa * x + ca * z + (up ? shift[1] : 0)) * d];
    }), tint);
  };
  mound(0, 0, 0, 0.55, 0.43, 0.39, 0.12, 0.35, [0.05, -0.04], c.base);
  mound(-0.1, 0.02, 0.3, 0.8, 0.2, 0.18, -0.5, 0.4, [0.04, 0], c.dark);
  const brick = rgb('#9c4a3a');
  const tumbled = (fx: number, bottom: number, fz: number, half: Vec3, yaw: number, pitch: number, tint: RGB) => {
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const rise = Math.abs(sp) * half[0] + cp * half[1];
    // A flat box keeps the top chunk under its lid.
    body.orientedBox([fx * w, Math.min(y0 + bottom * h + rise + skin, h / 2 - rise), fz * d],
      [[cy * cp, sp, sy * cp], [-cy * sp, cp, -sy * sp], [-sy, 0, cy]], half, tint);
  };
  const chunks = [
    [-0.33, 0, 0.24, 0.09, 0.06, 0.07, 0.4, 0.3, c.light], [0.32, 0, -0.16, 0.08, 0.05, 0.06, 1.1, -0.25, brick],
    [0.3, 0, 0.25, 0.06, 0.05, 0.05, 1.7, 0.5, c.dark], [-0.1, 0.38, 0.2, 0.08, 0.06, 0.07, 2, 0.35, c.light],
    [0.12, 0.45, -0.12, 0.09, 0.06, 0.07, 0.8, -0.3, brick], [-0.26, 0.26, -0.16, 0.08, 0.05, 0.06, 2.6, 0.2, c.dark],
    [-0.04, 0.74, 0, 0.07, 0.05, 0.06, 1.4, 0.4, brick],
  ] as const;
  for (const [fx, bottom, fz, a, b, t, yaw, pitch, tint] of chunks) tumbled(fx, bottom, fz, [a * s, b * s, t * s], yaw, pitch, tint);
  // Broken slab leaning on the heap, thin along its second axis.
  tumbled(0.18, 0, 0.18, [0.15 * s, 0.025 * s, 0.11 * s], 0.5, 0.6, c.light);
  const k = 0.012 * s;
  rod(body, [-0.05 * w, y0 + 0.45 * h, 0.02 * d], [0.12 * w, y0 + 0.95 * h, -0.05 * d], k, rust);
  rod(body, [0.12 * w, y0 + 0.95 * h, -0.05 * d], [0.26 * w, y0 + 0.86 * h, -0.02 * d], k, rust);
  rod(body, [0.2 * w, y0 + 0.15 * h, 0.22 * d], [0.34 * w, y0 + 0.45 * h, 0.34 * d], k, rust);
};

/** A flat hand in the plane z = `z`, facing +z: two triangles where a bar would cost twelve. */
function flatHand(m: Mesher, cx: number, cy: number, z: number, angle: number, length: number, width: number, color: RGB) {
  const u = [Math.sin(angle), Math.cos(angle)] as const;
  const v = [-u[1] * width / 2, u[0] * width / 2] as const;
  const at = (s: number, side: number): Vec3 => [cx + u[0] * s * length + side * v[0], cy + u[1] * s * length + side * v[1], z];
  m.quad(at(0, -1), at(1, -1), at(1, 1), at(0, 1), color, [0, 0, 1]);
}

/**
 * Mechanical alarm clock, hands stopped at ten to five: octagonal case standing on its flat bottom,
 * painted bezel and dial, two bells and their hammer, winding key. Flat dial details keep it light.
 */
const alarmClock: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.38 * Math.min(w, h);
  // The octagon has a flat side at the bottom: the case stands on it.
  const cy = y0 + r * Math.cos(Math.PI / 8);
  const face = Math.min(0.35 * d, 0.5 * d - 6 * skin);
  body.prism([0, cy, 0], 2, -0.4 * d, face, r, 8, c.base);
  body.disc([0, cy, face + skin], 2, 0.94 * r, 8, steel, 1);
  body.disc([0, cy, face + 2 * skin], 2, 0.8 * r, 8, white, 1);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    body.face([Math.sin(a) * 0.66 * r, cy + Math.cos(a) * 0.66 * r, face + 3 * skin], [0.08 * r, 0.08 * r, 0], 2, 1, black);
  }
  flatHand(body, 0, cy, face + 4 * skin, (4 + 50 / 60) / 12 * 2 * Math.PI, 0.42 * r, 0.09 * r, black);
  flatHand(body, 0, cy, face + 5 * skin, 50 / 60 * 2 * Math.PI, 0.62 * r, 0.06 * r, black);
  const bell = Math.min(0.32 * r, 0.4 * d);
  for (const sx of [-1, 1]) body.prism([sx * 0.55 * r, 0, -0.05 * d], 1, cy + 0.72 * r, cy + 1.12 * r, bell, 6, steel, 0.35 * bell);
  body.box([0, cy + 1.02 * r, -0.05 * d], [0.12 * r, 0.2 * r, Math.min(0.12 * r, 0.3 * d)], steel);
  body.box([0, cy, -0.45 * d], [0.3 * r, 0.3 * r, 0.1 * d], steel);
};

/** Thermos flask: steel foot, painted body with a band, shoulder and its cup-stopper. */
const thermos: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.06 * h, r, 10, steel);
  body.prism([0, 0, 0], 1, y0 + 0.06 * h, y0 + 0.76 * h, 0.94 * r, 10, c.base);
  body.prism([0, 0, 0], 1, y0 + 0.4 * h, y0 + 0.46 * h, 0.97 * r, 10, white);
  body.prism([0, 0, 0], 1, y0 + 0.76 * h, y0 + 0.84 * h, 0.94 * r, 10, c.base, 0.7 * r);
  body.prism([0, 0, 0], 1, y0 + 0.84 * h, h / 2, 0.8 * r, 10, steel, 0.76 * r);
};

/** Boombox: two speakers with their cones, central cassette deck, keys on top, carry handle, aerial. */
const boombox: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const front = 0.4 * d;
  put(body, [-0.5, 0.5], [0, 0.78], [-0.5, 0.4], c.base);
  const r = Math.min(0.17 * w, 0.3 * h);
  for (const sx of [-1, 1]) {
    const center: Vec3 = [sx * 0.31 * w, y0 + 0.4 * h, 0];
    const grill = 0.5 * d - 2 * skin;
    body.prism(center, 2, front, grill, r, 10, black);
    body.disc([center[0], center[1], grill + skin], 2, 0.72 * r, 10, rgb('#8b9399'), 1);
    body.disc([center[0], center[1], grill + 2 * skin], 2, 0.25 * r, 6, black, 1);
  }
  body.face([0, y0 + 0.43 * h, front + skin], [0.22 * w, 0.46 * h, 0], 2, 1, black);
  body.face([0, y0 + 0.51 * h, front + 2 * skin], [0.16 * w, 0.18 * h, 0], 2, 1, rgb('#4a5560'));
  for (const x of [-0.04, 0.04]) body.disc([x * w, y0 + 0.51 * h, front + 3 * skin], 2, 0.025 * Math.min(w, h), 6, white, 1);
  for (let i = 0; i < 5; i++) {
    const x = -0.2 + i * 0.09;
    put(body, [x, x + 0.06], [0.74, 0.84], [-0.05, 0.25], i === 0 ? alarm : steel);
  }
  for (const x of [-0.4, 0.35]) put(body, [x, x + 0.05], [0.78, 0.94], [-0.1, 0], c.dark);
  put(body, [-0.42, 0.42], [0.94, 1], [-0.12, 0.02], c.dark);
  body.prism([0, y0 + 0.83 * h, -0.35 * d], 0, -0.3 * w, 0.46 * w, 0.012 * Math.min(h, d), 6, steel);
};

/** Playing cards on a table: four cards face up, a little apart, and the deck face down. */
const playingCards: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const s = Math.min(w / 6, d / 1.7);
  body.box([0.5 * w - 0.55 * s, -skin / 2, 0], [s, h - skin, 1.4 * s], white);
  body.face([0.5 * w - 0.55 * s, h / 2 - skin, 0], [0.88 * s, skin, 1.28 * s], 1, 1, c.base);
  const angles = [-0.15, 0.08, -0.05, 0.12];
  angles.forEach((angle, i) => {
    const x = -0.5 * w + 0.62 * s + i * 1.22 * s;
    const tint = i % 2 ? black : alarm;
    flatQuad(body, x, 0, y0 + skin, 0.5 * s, 0.7 * s, angle, white);
    flatQuad(body, x, 0, y0 + 2 * skin, 0.18 * s, 0.26 * s, angle, tint, true);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const [ox, oz] = [-0.36 * s, -0.54 * s];
    flatQuad(body, x + ca * ox - sa * oz, sa * ox + ca * oz, y0 + 2 * skin, 0.05 * s, 0.07 * s, angle, tint);
  });
};

/** Desk globe map, one facet per letter, from the south pole band up: ocean, grass, sand, ice. */
const globeMap = ['iiiiiiiiii', 'oggooooogo', 'gsgoooogso', 'sooooggogg', 'goooogggog', 'iiiiiiiiii'];

/**
 * Desk globe: round wooden foot, stem, faceted globe on an axis leaning by 23.5°, continents painted
 * on its facets, ice caps at the poles; the half meridian runs from pin to pin, held under the globe.
 */
const deskGlobe: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const R = Math.min(0.4 * w, 0.36 * h, 0.45 * d);
  const t = 0.06 * R;
  const arc = R + 3 * t;
  const gy = h / 2 - arc - t - 0.01 * h;
  const tilt = 23.5 * Math.PI / 180;
  const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  body.prism([0, 0, 0], 1, y0, y0 + 0.05 * h, 0.42 * Math.min(w, d), 8, wood, 0.36 * Math.min(w, d));
  body.prism([0, 0, 0], 1, y0 + 0.05 * h, gy - arc + t, 0.08 * R, 6, steel);
  const tints: Record<string, RGB> = { o: c.base, g: grass, s: sand, i: white };
  body.sphere([0, gy, 0], R, 10, 6, (i, j) => tints[globeMap[j]![i]!]!, tilt);
  // Leaning frame: (x, y) in the globe's own frame, the axis along +y.
  const lean = (x: number, y: number): Vec3 => [x * ct + y * st, gy - x * st + y * ct, 0];
  // From the south pin down under the globe (where the stem holds it), then up the +x side to the north pin.
  const points = [0, tilt, tilt + (Math.PI - tilt) / 3, tilt + 2 * (Math.PI - tilt) / 3, Math.PI].map(a => lean(Math.sin(a) * arc, -Math.cos(a) * arc));
  for (let i = 0; i < points.length - 1; i++) rod(body, points[i]!, points[i + 1]!, t, steel);
  for (const sign of [1, -1]) rod(body, lean(0, sign * 0.9 * R), lean(0, sign * arc), 0.8 * t, steel);
};

export const decorLot29Builders: Partial<Record<KitAssetId, Builder>> = {
  'letter-tray': letterTray, 'architect-lamp': architectLamp, 'breaker-panel': breakerPanel, 'electric-meter': electricMeter, 'junction-box': junctionBox, 'pedestal-fan': pedestalFan, 'extractor-fan': extractorFan, 'manhole-cover': manholeCover, 'drain-grate': drainGrate, 'bench-vise': benchVise, 'tool-pegboard': toolPegboard, hammer, 'adjustable-wrench': adjustableWrench, screwdriver, 'hand-truck': handTruck, 'welding-cart': weldingCart, 'hanging-cables': hangingCables, 'fallen-ceiling-tile': fallenCeilingTile, 'rubble-pile': rubblePile, 'alarm-clock': alarmClock, thermos, boombox, 'playing-cards': playingCards, 'desk-globe': deskGlobe,
};
