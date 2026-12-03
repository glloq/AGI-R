import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, copper, darkSteel, digit, fitted, flatQuad, glass, hazard, paper, rod, shades, skin, slab, steel, stroke, tri, white,
  type Builder,
} from './parts';

/*
 * Lot 5 of the decor kit (docs/38): electrical and technical rooms. Power distribution, electronics
 * benches, machines. Same rules as the rest of the kit (ADR 0045): front is +z, the entity box is
 * centred on the origin, flat details sit `skin` proud of their support, displays sit in a recess
 * so that their printed layers never show a gap from the side, and anything lying flat is a thin
 * slab resting on what is under it.
 */

const blue = rgb('#2a5f9e');
const green = rgb('#2e7d4f');
const gray = rgb('#9aa3a9');
const light = rgb('#d9dde0');
const pcb = rgb('#2f6b3a');
const gold = rgb('#c9a227');
const lcd = rgb('#9fb59a');

/**
 * Seven-segment digit lying face up in the plane y = `y`, read from the front: its top is towards
 * −z. Same segments as `digit`, which draws in the wall plane.
 */
const flatSegments: Record<string, string> = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
};
function flatDigit(m: Mesher, value: string, x: number, z: number, width: number, depth: number, line: number, y: number, color: RGB) {
  const half = line / 2;
  const [l, r, t, mid, b] = [x - width / 2, x + width / 2, z - depth / 2, z, z + depth / 2];
  const bars: Record<string, [number, number, number, number]> = {
    a: [(l + r) / 2, t, width / 2 - half, half], d: [(l + r) / 2, b, width / 2 - half, half], g: [(l + r) / 2, mid, width / 2 - half, half],
    b: [r, (t + mid) / 2, half, depth / 4 - half], c: [r, (mid + b) / 2, half, depth / 4 - half],
    f: [l, (t + mid) / 2, half, depth / 4 - half], e: [l, (mid + b) / 2, half, depth / 4 - half],
  };
  for (const segment of flatSegments[value] ?? '') {
    const [cx, cz, hw, hd] = bars[segment]!;
    flatQuad(m, cx, cz, y, hw, hd, 0, color);
  }
}

/* ---------- Distribution électrique ---------- */

/** Electrical cabinet with both doors swung open: mounting plate, three rows of breakers (one tripped), ducts, wires, main switch. */
const electricalCabinet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  // The cabinet fills the back half of the box; the open doors fill the front half.
  put(body, [-0.5, 0.5], [0, 0.04], [-0.5, 0], c.dark);
  put(body, [-0.5, 0.5], [0.04, 0.07], [-0.5, 0], c.base);
  put(body, [-0.5, 0.5], [0.97, 1], [-0.5, 0], c.base);
  put(body, [-0.5, -0.47], [0.07, 0.97], [-0.5, 0], c.base);
  put(body, [0.47, 0.5], [0.07, 0.97], [-0.5, 0], c.base);
  put(body, [-0.47, 0.47], [0.07, 0.97], [-0.5, -0.46], c.base);
  put(body, [-0.43, 0.43], [0.1, 0.94], [-0.46, -0.44], rgb('#d98c2b'));
  for (const row of [0.72, 0.52, 0.32]) {
    put(body, [-0.4, 0.4], [row - 0.01, row + 0.01], [-0.44, -0.42], steel);
    put(body, [-0.38, 0.38], [row - 0.06, row + 0.06], [-0.42, -0.3], white);
    const z = -0.3 * d + skin;
    for (let m = 0; m < 10; m++) {
      const x = (-0.342 + 0.076 * m) * w;
      const tripped = row === 0.52 && m === 6;
      body.face([x, y0 + (row + (tripped ? -0.025 : 0.015)) * h, z], [0.03 * w, 0.03 * h, 0], 2, 1, tripped ? alarm : black);
      if (m > 0) stroke(body, [x - 0.038 * w, y0 + (row - 0.055) * h], [x - 0.038 * w, y0 + (row + 0.055) * h], 0.004 * w, z, gray);
    }
  }
  for (const y of [0.62, 0.42, 0.22]) put(body, [-0.37, 0.43], [y - 0.025, y + 0.025], [-0.44, -0.34], gray);
  put(body, [-0.43, -0.39], [0.12, 0.9], [-0.44, -0.34], gray);
  put(body, [-0.3, 0.3], [0.12, 0.17], [-0.44, -0.36], green);
  put(body, [0.22, 0.38], [0.82, 0.92], [-0.44, -0.36], hazard);
  put(body, [0.27, 0.33], [0.85, 0.89], [-0.36, -0.3], alarm);
  const wire = Math.min(0.005, 0.01 * w, 0.02 * d);
  for (const [i, tint] of [black, blue, copper, rgb('#4a8a3a')].entries()) {
    const x = (-0.3 + 0.06 * i) * w;
    rod(body, [x, y0 + 0.96 * h, -0.4 * d], [x + 0.02 * w, y0 + 0.79 * h, -0.36 * d], wire, tint);
  }
  // Doors swung open at right angles, a schematic in the pocket of each.
  const door = Math.min(0.5 * w, 0.5 * d);
  const t = 0.025 * w;
  for (const s of [-1, 1]) {
    const x0 = s * 0.5 * w;
    slab(body, s < 0 ? [x0, x0 + t] : [x0 - t, x0], [y0 + 0.04 * h, h / 2], [0, door], c.base);
    body.face([x0 - s * (t + skin), y0 + 0.6 * h, door / 2], [0, 0.3 * h, 0.6 * door], 0, s < 0 ? 1 : -1, paper);
  }
};

/** Oil-filled transformer: tank on skids, cooling fins on both sides, three high-voltage bushings, low-voltage terminals, plates. */
const transformer: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const z of [[-0.42, -0.3], [0.3, 0.42]] as const) put(body, [-0.4, 0.4], [0, 0.06], z, darkSteel);
  put(body, [-0.3, 0.3], [0.06, 0.76], [-0.42, 0.42], c.base);
  put(body, [-0.32, 0.32], [0.76, 0.8], [-0.44, 0.44], c.dark);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const z = -0.35 + 0.14 * k;
      put(body, s < 0 ? [-0.47, -0.3] : [0.3, 0.47], [0.12, 0.7], [z - 0.012, z + 0.012], c.base);
    }
  }
  const rb = Math.min(0.03 * w, 0.06 * d, 0.03 * h);
  for (const x of [-0.18, 0, 0.18]) {
    const at: Vec3 = [x * w, 0, -0.12 * d];
    body.prism(at, 1, y0 + 0.8 * h, y0 + 0.96 * h, rb, 6, rgb('#8a4b2a'));
    for (const y of [0.85, 0.91]) body.prism(at, 1, y0 + y * h, y0 + (y + 0.02) * h, 1.7 * rb, 6, rgb('#8a4b2a'));
    body.prism(at, 1, y0 + 0.96 * h, h / 2, 0.6 * rb, 6, steel);
  }
  for (const x of [-0.14, 0, 0.14]) body.prism([x * w, 0, 0.22 * d], 1, y0 + 0.8 * h, y0 + 0.87 * h, 0.7 * rb, 6, gray);
  const z = 0.42 * d + skin;
  body.face([-0.12 * w, y0 + 0.5 * h, z], [0.24 * w, 0.14 * h, 0], 2, 1, light);
  for (const [i, length] of [0.18, 0.12, 0.16].entries()) {
    const y = y0 + (0.54 - 0.04 * i) * h;
    stroke(body, [-0.21 * w, y], [(-0.21 + length) * w, y], 0.012 * h, z + skin, darkSteel);
  }
  tri(body, [0.14 * w, y0 + 0.6 * h, z], [0.06 * w, y0 + 0.46 * h, z], [0.22 * w, y0 + 0.46 * h, z], hazard, [0, 0, 1]);
  stroke(body, [0.15 * w, y0 + 0.57 * h], [0.13 * w, y0 + 0.52 * h], 0.012 * w, z + skin, black);
  stroke(body, [0.13 * w, y0 + 0.52 * h], [0.15 * w, y0 + 0.49 * h], 0.012 * w, z + skin, black);
};

/** Patch panel on two rack rails: two rows of ports, eight patch cords running down through the cable manager. */
const patchPanel: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const put = fitted([w, h, d]);
  const y0 = -h / 2;
  for (const x of [[-0.5, -0.44], [0.44, 0.5]] as const) put(body, x, [0, 1], [-0.5, -0.3], steel);
  put(body, [-0.46, 0.46], [0.5, 0.95], [-0.3, -0.2], c.base);
  put(body, [-0.46, 0.46], [0.18, 0.28], [-0.3, -0.1], c.base);
  const z = -0.2 * d + skin;
  const port = rgb('#5a6066');
  const ports: [number, number][] = [];
  for (const y of [0.82, 0.63]) {
    for (let k = 0; k < 12; k++) {
      const x = (-0.385 + 0.07 * k) * w;
      body.face([x, y0 + y * h, z], [0.05 * w, 0.12 * h, 0], 2, 1, port);
      ports.push([x, y0 + y * h]);
    }
  }
  const cords = [[0, alarm], [2, blue], [3, hazard], [5, alarm], [8, green], [13, blue], [16, hazard], [21, white]] as const;
  const half = Math.min(0.004, 0.02 * h, 0.04 * d, 0.01 * w);
  for (const [i, [index, tint]] of cords.entries()) {
    const [x, y] = ports[index]!;
    body.box([x, y, -0.1 * d], [0.05 * w, 0.1 * h, 0.2 * d], tint);
    const down: Vec3 = [x + (i % 2 ? 0.02 : -0.02) * w, y0 + 0.3 * h, 0.05 * d];
    rod(body, [x, y, 0], down, half, tint);
    rod(body, down, [x * 0.8, y0 + 2 * half, 0.3 * d], half, tint);
  }
};

/** Industrial socket box: two round sockets (single phase blue, three phase red) with their caps flipped up, a breaker window. */
const industrialSocket: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const put = fitted([w, h, d]);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.4], c.dark);
  put(body, [-0.45, 0.45], [0.05, 0.95], [-0.4, 0.1], c.base);
  const z = 0.1 * d + skin;
  body.face([0, y0 + 0.84 * h, z], [0.6 * w, 0.12 * h, 0], 2, 1, darkSteel);
  for (const x of [-0.12, 0.12]) body.face([x * w, y0 + 0.85 * h, z + skin], [0.08 * w, 0.05 * h, 0], 2, 1, white);
  const rs = Math.min(0.17 * w, 0.12 * h, 0.4 * d);
  for (const [x, tint] of [[-0.22, blue], [0.22, alarm]] as const) {
    const at: Vec3 = [x * w, y0 + 0.36 * h, 0];
    body.prism(at, 2, 0.1 * d, 0.38 * d, rs, 8, tint);
    body.disc([at[0], at[1], 0.38 * d + skin], 2, 0.75 * rs, 8, darkSteel, 1);
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + k * 2 * Math.PI / 5;
      body.face([at[0] + Math.cos(a) * 0.45 * rs, at[1] + Math.sin(a) * 0.45 * rs, 0.38 * d + 2 * skin], [0.14 * rs, 0.14 * rs, 0], 2, 1, black);
    }
    body.prism([at[0], at[1] + 1.15 * rs + 0.04 * h, 0], 2, 0.1 * d, 0.16 * d, rs, 8, tint);
  }
};

/** Rotary main disconnect: grey box, yellow plate marked 0 and I, red handle turned to 0, padlocked, two cable glands. */
const disconnectSwitch: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const put = fitted([w, h, d]);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.12, 1], [-0.5, 0.2], c.base);
  for (const x of [-0.2, 0.2]) body.prism([x * w, 0, -0.1 * d], 1, y0, y0 + 0.12 * h, Math.min(0.08 * w, 0.1 * d), 6, black);
  const z = 0.2 * d + skin;
  const cy = y0 + 0.66 * h;
  body.face([0, cy, z], [0.8 * w, 0.44 * h, 0], 2, 1, hazard);
  const line = Math.min(0.025 * w, 0.015 * h);
  stroke(body, [0.3 * w, cy + 0.08 * h], [0.3 * w, cy - 0.08 * h], line, z + skin, black);
  for (const [p, q] of [[[-0.36, 0.08], [-0.24, 0.08]], [[-0.24, 0.08], [-0.24, -0.08]], [[-0.24, -0.08], [-0.36, -0.08]], [[-0.36, -0.08], [-0.36, 0.08]]] as const) {
    stroke(body, [p[0] * w, cy + p[1] * h], [q[0] * w, cy + q[1] * h], line, z + skin, black);
  }
  const hub = Math.min(0.12 * w, 0.08 * h);
  body.prism([0, cy, 0], 2, 0.2 * d, 0.3 * d, hub, 8, alarm);
  body.box([0, cy, 0.35 * d], [0.7 * w, Math.min(0.08 * h, 0.2 * w), 0.1 * d], alarm);
  // Padlock through the handle's hasp.
  body.box([0.3 * w, cy - 0.12 * h, 0.4 * d], [0.12 * w, 0.09 * h, 0.12 * d], rgb('#c0392b'));
  const shackle = Math.min(0.006, 0.02 * w, 0.03 * d);
  rod(body, [0.26 * w, cy - 0.075 * h, 0.4 * d], [0.26 * w, cy - 0.035 * h, 0.4 * d], shackle, steel);
  rod(body, [0.34 * w, cy - 0.075 * h, 0.4 * d], [0.34 * w, cy - 0.035 * h, 0.4 * d], shackle, steel);
};

/** Danger sign: black-edged yellow triangle with a lightning bolt. */
const dangerSign: Builder = ({ body }, { size: [w, h, d] }) => {
  const zp = d / 2 - 2 * skin;
  const triangle = (k: number, z: number): Vec3[] => {
    const cy = -h / 6;
    return [[0, cy + k * (h / 2 - cy), z], [-k * w / 2, cy + k * (-h / 2 - cy), z], [k * w / 2, cy + k * (-h / 2 - cy), z]];
  };
  body.loft(triangle(1, -d / 2), triangle(1, zp), black);
  body.loft(triangle(0.8, zp), triangle(0.8, zp + skin), hazard);
  const bolt = Math.min(0.05 * w, 0.06 * h);
  const at = (x: number, y: number): [number, number] => [x * w, y * h];
  stroke(body, at(0.05, 0.16), at(-0.05, -0.08), bolt, d / 2, black);
  stroke(body, at(-0.05, -0.08), at(0.05, -0.08), bolt, d / 2, black);
  stroke(body, at(0.05, -0.08), at(-0.06, -0.33), bolt, d / 2, black);
};

/** Battery rack: two shelves of four batteries linked in series, terminals and labels. */
const batteryRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.5, -0.46], [0.46, 0.5]] as const) for (const z of [[-0.5, -0.42], [0.42, 0.5]] as const) put(body, x, [0, 0.96], z, darkSteel);
  for (const y of [[0.06, 0.1], [0.52, 0.56]] as const) put(body, [-0.46, 0.46], y, [-0.48, 0.48], c.base);
  put(body, [-0.5, 0.5], [0.96, 1], [-0.5, 0.5], c.base);
  const link = Math.min(0.006, 0.02 * h, 0.02 * w);
  for (const shelf of [0.1, 0.56]) {
    const top = shelf + 0.32;
    for (let i = 0; i < 4; i++) {
      const x = -0.33 + 0.22 * i;
      put(body, [x - 0.095, x + 0.095], [shelf, top], [-0.35, 0.35], rgb('#2b2f33'));
      put(body, [x - 0.06, x + 0.06], [shelf + 0.12, shelf + 0.24], [0.35, 0.35 + skin / d], white);
      for (const [dx, tint] of [[-0.05, black], [0.05, alarm]] as const) put(body, [x + dx - 0.015, x + dx + 0.015], [top, top + 0.04], [0.15, 0.25], tint);
      if (i < 3) rod(body, [(x + 0.05) * w, y0 + (top + 0.05) * h, 0.2 * d], [(x + 0.17) * w, y0 + (top + 0.05) * h, 0.2 * d], link, alarm);
    }
  }
};

/** Coiled extension cable lying on the floor, three loops and a plug. */
const cableCoil: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.008, 0.2 * h, 0.02 * w, 0.02 * d);
  const n = 8;
  for (let k = 0; k < 3; k++) {
    const rx = (0.44 - 0.06 * k) * w - half;
    const rz = (0.44 - 0.06 * k) * d - half;
    const y = y0 + half + (k % 2) * 1.6 * half;
    const point = (i: number): Vec3 => [Math.cos(i * 2 * Math.PI / n + k) * rx, y, Math.sin(i * 2 * Math.PI / n + k) * rz];
    for (let i = 0; i < n; i++) rod(body, point(i), point(i + 1), half, c.base);
  }
  const end: Vec3 = [0.3 * w, y0 + half, 0.42 * d - half];
  rod(body, [Math.cos(2) * 0.44 * w * 0.86, y0 + half, Math.sin(2) * 0.44 * d * 0.86], end, half, c.base);
  body.box([0.3 * w + 2.5 * half, y0 + 1.5 * half + skin, 0.42 * d - half], [5 * half, 3 * half, 3 * half], black);
};

/* ---------- Électronique ---------- */

/** Subrack of plug-in cards: chassis, eight cards with LEDs, handles and labels, one empty slot. */
const cardRack: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const put = fitted([w, h, d]);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.06], [-0.5, 0.5], c.base);
  put(body, [-0.5, 0.5], [0.94, 1], [-0.5, 0.5], c.base);
  put(body, [-0.5, -0.46], [0.06, 0.94], [-0.5, 0.5], c.base);
  put(body, [0.46, 0.5], [0.06, 0.94], [-0.5, 0.5], c.base);
  put(body, [-0.46, 0.46], [0.06, 0.94], [-0.5, -0.44], darkSteel);
  const slot = 0.92 / 9;
  for (let i = 0; i < 9; i++) {
    const x0 = -0.46 + slot * i;
    const xc = (x0 + slot / 2) * w;
    if (i === 6) {
      body.face([xc, y0 + 0.5 * h, -0.44 * d + skin], [0.3 * slot * w, 0.5 * h, 0], 2, 1, gold);
      continue;
    }
    put(body, [x0 + 0.004, x0 + slot - 0.004], [0.07, 0.93], [0.36, 0.46], i % 3 ? steel : gray);
    const z = 0.46 * d + skin;
    body.face([xc, y0 + 0.86 * h, z], [0.6 * slot * w, 0.06 * h, 0], 2, 1, white);
    body.face([xc, y0 + 0.74 * h, z], [0.25 * slot * w, 0.03 * h, 0], 2, 1, green);
    body.face([xc, y0 + 0.68 * h, z], [0.25 * slot * w, 0.03 * h, 0], 2, 1, i === 2 ? alarm : darkSteel);
    put(body, [x0 + 0.25 * slot, x0 + 0.75 * slot], [0.1, 0.16], [0.46, 0.5], black);
  }
};

/** Bare circuit card lying flat: green board, gold edge fingers, chips, capacitors, copper traces. */
const circuitCard: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const top = y0 + 0.25 * h;
  slab(body, [-w / 2, w / 2], [y0, top], [-d / 2, d / 2], pcb);
  slab(body, [0.42 * w, w / 2], [top, top + skin], [-0.4 * d, 0.4 * d], gold);
  for (const [x, z, sx, sz] of [[-0.2, -0.1, 0.22, 0.3], [0.12, -0.15, 0.14, 0.2], [0.12, 0.22, 0.14, 0.14]] as const) {
    slab(body, [(x - sx / 2) * w, (x + sx / 2) * w], [top, top + 0.25 * h], [(z - sz / 2) * d, (z + sz / 2) * d], black);
  }
  for (const [x, z, tint] of [[-0.36, 0.3, blue], [-0.26, 0.3, blue], [-0.36, -0.35, black]] as const) {
    body.prism([x * w, 0, z * d], 1, top, h / 2, Math.min(0.04 * w, 0.08 * d), 6, tint);
  }
  for (const [x1, x2, z] of [[-0.08, 0.42, 0.1], [-0.08, 0.42, 0.02], [-0.2, 0.42, -0.36], [-0.3, 0.05, 0.42]] as const) {
    slab(body, [x1 * w, x2 * w], [top, top + skin], [z * d - 0.01 * d, z * d + 0.01 * d], copper);
  }
};

/** Soldering station: unit with its temperature display and knob, spiral holder with the iron, yellow sponge, cord. */
const solderingStation: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0], [0, 0.7], [-0.5, 0.3], c.base);
  const z = 0.3 * d + skin;
  body.face([-0.25 * w, y0 + 0.5 * h, z], [0.36 * w, 0.24 * h, 0], 2, 1, black);
  for (const [i, value] of [...'350'].entries()) digit(body, value, (-0.36 + 0.11 * i) * w, y0 + 0.5 * h, 0.07 * w, 0.16 * h, Math.min(0.02 * h, 0.012 * w), z + skin, alarm);
  body.prism([-0.12 * w, y0 + 0.2 * h, 0], 2, 0.3 * d, 0.42 * d, Math.min(0.06 * w, 0.12 * h), 8, darkSteel);
  body.face([-0.4 * w, y0 + 0.2 * h, z], [0.06 * w, 0.1 * h, 0], 2, 1, alarm);
  put(body, [0.08, 0.5], [0, 0.1], [-0.4, 0.4], darkSteel);
  put(body, [0.12, 0.46], [0.1, 0.16], [0.1, 0.36], hazard);
  const base: Vec3 = [0.3 * w, y0 + 0.1 * h, 0.0];
  const top: Vec3 = [0.3 * w, y0 + 0.6 * h, -0.25 * d];
  const r = Math.min(0.08 * w, 0.12 * d, 0.2 * h);
  body.tube(base, top, r, 8, steel, 0.6 * r);
  const grip = Math.min(0.03 * w, 0.05 * h, 0.06 * d);
  const end: Vec3 = [0.3 * w, h / 2 - grip, -0.5 * d + 1.5 * grip];
  body.tube([0.3 * w, y0 + 0.5 * h, -0.19 * d], end, grip, 6, c.dark);
  rod(body, end, [0, y0 + 0.45 * h, -0.4 * d], Math.min(0.003, 0.3 * grip), black);
};

/** Magnifier lamp: weighted base, spring-balanced arms, round head with its lens and light ring (the lamp). */
const magnifierLamp: Builder = ({ body, light: lamp }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const rb = Math.min(0.16 * w, 0.18 * d);
  const bx = -0.5 * w + rb;
  const bz = -0.5 * d + rb;
  body.prism([bx, 0, bz], 1, y0, y0 + 0.04 * h, rb, 10, darkSteel);
  const arm = Math.min(0.008, 0.02 * w, 0.02 * d);
  const j1: Vec3 = [bx, y0 + 0.1 * h, bz];
  body.tube([bx, y0 + 0.04 * h, bz], j1, 1.5 * arm, 6, darkSteel);
  const j2: Vec3 = [-0.25 * w, y0 + 0.88 * h, -0.2 * d];
  const R = Math.min(0.28 * w, 0.38 * d, 0.2 * h);
  const hc: Vec3 = [0.2 * w, y0 + 0.6 * h, 0.1 * d];
  const attach: Vec3 = [hc[0] - R, hc[1] + 0.03 * h, hc[2]];
  for (const dz of [-1.5, 1.5]) {
    rod(body, [j1[0], j1[1], j1[2] + dz * arm], [j2[0], j2[1], j2[2] + dz * arm], arm, c.base);
    rod(body, [j2[0], j2[1], j2[2] + dz * arm], [attach[0], attach[1], attach[2] + dz * arm], arm, c.base);
  }
  rod(body, [j1[0] + 0.03 * w, j1[1] + 0.1 * h, j1[2]], [j2[0] + 0.02 * w, j2[1] - 0.12 * h, j2[2]], 0.4 * arm, steel);
  body.prism([j2[0], j2[1], 0], 2, j2[2] - 3 * arm, j2[2] + 3 * arm, 2.5 * arm, 6, darkSteel);
  body.prism([hc[0], 0, hc[2]], 1, hc[1] + 0.01 * h, hc[1] + 0.05 * h, R, 12, c.base);
  lamp.prism([hc[0], 0, hc[2]], 1, hc[1] - 0.02 * h, hc[1] + 0.01 * h, 0.96 * R, 12, white);
  body.disc([hc[0], hc[1] + 0.05 * h + skin, hc[2]], 1, 0.75 * R, 12, glass, 1);
  body.disc([hc[0], hc[1] - 0.02 * h - skin, hc[2]], 1, 0.75 * R, 12, glass, -1);
  rod(body, [hc[0] + 0.8 * R, hc[1] + 0.03 * h, hc[2] + 0.4 * R], [hc[0] + 0.95 * R, hc[1] + 0.03 * h, hc[2] + 0.2 * R], arm, darkSteel);
};

/** Digital multimeter lying face up in its yellow holster: recessed display, rotary dial, jacks, two probes. */
const multimeter: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const put = fitted([w, h, d]);
  const y0 = -h / 2;
  put(body, [-0.5, 0.19], [0, 0.6], [-0.5, 0.5], c.base);
  put(body, [-0.46, 0.15], [0.6, 0.74], [-0.47, 0.47], darkSteel);
  // Bezel around the display window (z 0.12–0.42 of the depth, front half of the meter).
  for (const [x, z] of [[[-0.46, 0.15], [-0.47, 0.12]], [[-0.46, 0.15], [0.42, 0.47]], [[-0.46, -0.4], [0.12, 0.42]], [[0.09, 0.15], [0.12, 0.42]]] as const) {
    put(body, x, [0.74, 0.85], z, darkSteel);
  }
  const screen = y0 + 0.74 * h;
  flatQuad(body, -0.155 * w, 0.27 * d, screen + skin, 0.245 * w, 0.15 * d, 0, lcd);
  for (const [i, value] of [...'230'].entries()) {
    flatDigit(body, value, (-0.3 + 0.13 * i) * w, 0.27 * d, 0.08 * w, 0.2 * d, Math.min(0.012 * w, 0.02 * d), screen + 2 * skin, black);
  }
  const dial = Math.min(0.18 * w, 0.18 * d);
  body.prism([-0.155 * w, 0, -0.12 * d], 1, y0 + 0.85 * h - skin, y0 + 0.97 * h, dial, 10, black);
  body.box([-0.155 * w, y0 + 0.985 * h, -0.12 * d - 0.5 * dial], [0.2 * dial, 0.03 * h, dial], white);
  for (const [x, tint] of [[-0.38, black], [-0.16, black], [0.06, alarm]] as const) {
    body.disc([x * w, y0 + 0.85 * h + skin, -0.4 * d], 1, Math.min(0.03 * w, 0.03 * d), 6, tint, 1);
  }
  const r = Math.min(0.006, 0.12 * h, 0.04 * w);
  for (const [x, tint] of [[0.3, alarm], [0.42, black]] as const) {
    body.tube([x * w, y0 + r, -0.35 * d], [x * w, y0 + r, 0.3 * d], r, 6, tint);
    body.tube([x * w, y0 + r, 0.3 * d], [x * w, y0 + r, 0.48 * d], 0.5 * r, 6, steel, 0.1 * r);
    rod(body, [x * w, y0 + r, -0.35 * d], [(x - 0.06) * w, y0 + r, -0.48 * d + r], 0.5 * r, tint);
  }
};

/** Bench oscilloscope: case, recessed screen (the lamp) with graticule and a trace, knobs, connectors, feet. */
const oscilloscope: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.04, 1], [-0.5, 0.4], c.base);
  put(body, [-0.5, 0.5], [0.04, 0.2], [0.4, 0.46], c.dark);
  put(body, [-0.5, 0.5], [0.92, 1], [0.4, 0.46], c.dark);
  put(body, [-0.5, -0.44], [0.2, 0.92], [0.4, 0.46], c.dark);
  put(body, [0.06, 0.5], [0.2, 0.92], [0.4, 0.46], c.dark);
  put(lamp, [-0.44, 0.06], [0.2, 0.92], [0.38, 0.42], rgb('#5fd38a'));
  const zg = 0.42 * d + skin;
  const line = Math.min(0.004, 0.01 * h);
  for (const x of [-0.315, -0.19, -0.065]) stroke(body, [x * w, y0 + 0.2 * h], [x * w, y0 + 0.92 * h], line, zg, rgb('#2f6b4a'));
  for (const y of [0.38, 0.56, 0.74]) stroke(body, [-0.44 * w, y0 + y * h], [0.06 * w, y0 + y * h], line, zg, rgb('#2f6b4a'));
  const trace: [number, number][] = Array.from({ length: 9 }, (_, i) => [(-0.42 + 0.06 * i) * w, y0 + (0.56 + 0.2 * Math.sin(i * Math.PI / 2.5)) * h]);
  for (let i = 0; i < trace.length - 1; i++) stroke(body, trace[i]!, trace[i + 1]!, 2 * line, zg + skin, white);
  const knob = Math.min(0.035 * w, 0.06 * h);
  for (const [x, y] of [[0.18, 0.8], [0.34, 0.8], [0.18, 0.6], [0.34, 0.6], [0.18, 0.4], [0.34, 0.4]] as const) {
    body.prism([x * w, y0 + y * h, 0], 2, 0.46 * d, 0.5 * d, knob, 8, darkSteel);
  }
  for (const x of [-0.3, -0.1]) body.prism([x * w, y0 + 0.12 * h, 0], 2, 0.46 * d, 0.5 * d, 0.6 * knob, 6, steel);
  body.face([0.35 * w, y0 + 0.12 * h, 0.46 * d + skin], [0.06 * w, 0.06 * h, 0], 2, 1, green);
  for (const x of [[-0.45, -0.35], [0.35, 0.45]] as const) for (const z of [[-0.45, -0.35], [0.25, 0.35]] as const) put(body, x, [0, 0.04], z, black);
};

/** Breadboard prototype lying flat: board with its power rails, a chip across the channel, two LEDs, a resistor, jumpers. */
const breadboard: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const top = y0 + 0.3 * h;
  slab(body, [-w / 2, w / 2], [y0, top], [-d / 2, d / 2], rgb('#eceae2'));
  for (const [z, tint] of [[-0.42, alarm], [-0.36, blue], [0.36, alarm], [0.42, blue]] as const) {
    slab(body, [-0.46 * w, 0.46 * w], [top, top + skin], [(z - 0.01) * d, (z + 0.01) * d], tint);
  }
  slab(body, [-0.46 * w, 0.46 * w], [top, top + skin], [-0.02 * d, 0.02 * d], gray);
  slab(body, [-0.1 * w, 0.1 * w], [top, y0 + 0.5 * h], [-0.12 * d, 0.12 * d], black);
  for (const [x, tint] of [[0.24, alarm], [0.3, rgb('#4caf50')]] as const) {
    body.prism([x * w, 0, -0.2 * d], 1, top, y0 + 0.85 * h, Math.min(0.02 * w, 0.06 * d), 6, tint, Math.min(0.014 * w, 0.04 * d));
  }
  const wire = Math.min(0.001, 0.03 * h, 0.01 * d);
  body.tube([0.18 * w, y0 + 0.55 * h, 0.2 * d], [0.32 * w, y0 + 0.55 * h, 0.2 * d], Math.min(0.12 * h, 0.06 * d), 6, rgb('#c9a27a'));
  for (const x of [0.16, 0.34]) rod(body, [x * w, top, 0.2 * d], [x * w, y0 + 0.55 * h, 0.2 * d], wire, steel);
  for (const [[x1, z1], [x2, z2], tint] of [[[-0.4, -0.36], [-0.14, -0.08], alarm], [[-0.36, 0.42], [-0.06, 0.1], blue], [[0.4, -0.08], [0.12, 0.08], hazard]] as const) {
    const mid: Vec3 = [(x1 + x2) / 2 * w, y0 + 0.75 * h, (z1 + z2) / 2 * d];
    rod(body, [x1 * w, top + wire, z1 * d], mid, wire, tint);
    rod(body, mid, [x2 * w, top + wire, z2 * d], wire, tint);
  }
};

/** Power strip lying on the floor: four sockets, lit switch, two plugs in with their cords, the mains cord. */
const powerStrip: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const put = fitted([w, h, d]);
  const y0 = -h / 2;
  put(body, [-0.5, 0.4], [0, 0.7], [-0.45, 0.45], c.base);
  put(body, [-0.46, -0.36], [0.7, 0.85], [-0.25, 0.25], alarm);
  for (const [i, x] of [-0.24, -0.05, 0.14, 0.33].entries()) {
    body.disc([x * w, y0 + 0.7 * h + skin, 0], 1, Math.min(0.07 * w, 0.35 * d), 8, darkSteel, 1);
    if (i % 2) continue;
    put(body, [x - 0.06, x + 0.06], [0.7, 1], [-0.3, 0.3], i ? white : black);
    const cord = Math.min(0.003, 0.08 * h, 0.04 * d);
    rod(body, [x * w, y0 + 0.85 * h, 0.3 * d], [(x + 0.04) * w, y0 + cord, 0.5 * d - cord], cord, i ? white : black);
  }
  body.prism([0, y0 + 0.35 * h, 0], 0, 0.4 * w, 0.5 * w, Math.min(0.004, 0.3 * h, 0.1 * d), 6, c.dark);
};

/** Reel-to-reel tape unit: cabinet, deck with two reels, head block and tape path, buttons and lamps, vent grille. */
const tapeDrive: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.03], [-0.5, 0.4], darkSteel);
  put(body, [-0.5, 0.5], [0.03, 1], [-0.5, 0.4], c.base);
  put(body, [-0.46, 0.46], [0.55, 0.96], [0.4, 0.42], darkSteel);
  const R = Math.min(0.2 * w, 0.11 * h, 0.4 * d);
  const reelY = y0 + 0.8 * h;
  for (const [x, pack] of [[-0.22, 0.78], [0.22, 0.45]] as const) {
    const at: Vec3 = [x * w, reelY, 0];
    body.prism(at, 2, 0.42 * d, 0.44 * d, R, 12, steel);
    body.prism(at, 2, 0.44 * d, 0.47 * d, pack * R, 12, rgb('#5a3a22'));
    body.prism(at, 2, 0.44 * d, 0.5 * d, 0.18 * R, 6, light);
  }
  put(body, [-0.08, 0.08], [0.6, 0.7], [0.42, 0.48], steel);
  const tape = Math.min(0.006, 0.01 * h);
  const headY = y0 + 0.65 * h;
  stroke(body, [-0.22 * w - 0.78 * R, reelY], [-0.08 * w, headY], tape, 0.455 * d, rgb('#5a3a22'));
  stroke(body, [0.08 * w, headY], [0.22 * w + 0.45 * R, reelY], tape, 0.455 * d, rgb('#5a3a22'));
  const z = 0.4 * d + skin;
  body.face([0, y0 + 0.46 * h, z], [0.9 * w, 0.12 * h, 0], 2, 1, darkSteel);
  for (const [i, tint] of [white, white, rgb('#4caf50'), alarm, white, white].entries()) {
    put(body, [-0.36 + 0.12 * i - 0.04, -0.36 + 0.12 * i + 0.04], [0.43, 0.47], [0.4, 0.44], tint);
  }
  for (const [x, tint] of [[-0.3, rgb('#4caf50')], [-0.2, hazard], [-0.1, alarm]] as const) body.face([x * w, y0 + 0.5 * h, z + skin], [0.03 * w, 0.015 * h, 0], 2, 1, tint);
  for (let i = 0; i < 6; i++) stroke(body, [-0.3 * w, y0 + (0.1 + 0.035 * i) * h], [0.3 * w, y0 + (0.1 + 0.035 * i) * h], 0.012 * h, z, c.dark);
};

/* ---------- Machines ---------- */

/** Air compressor: horizontal tank, motor and finned pump on top, gauge, wheels and handle at one end, foot at the other. */
const compressor: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const rt = Math.min(0.24 * h, 0.42 * d);
  const ty = y0 + 0.32 * h;
  body.prism([0, ty, 0], 0, -0.38 * w, 0.38 * w, rt, 12, c.base);
  body.prism([0, ty, 0], 0, 0.38 * w, 0.44 * w, rt, 12, c.base, 0.6 * rt);
  body.prism([0, ty, 0], 0, -0.44 * w, -0.38 * w, 0.6 * rt, 12, c.base, rt);
  slab(body, [0.2 * w, 0.3 * w], [y0, ty - 0.8 * rt], [-0.3 * d, 0.3 * d], black);
  const rw = Math.min(0.1 * h, 0.08 * w, 0.2 * d);
  for (const s of [-1, 1]) body.prism([-0.3 * w, y0 + rw, 0], 2, s < 0 ? -0.5 * d : 0.36 * d, s < 0 ? -0.36 * d : 0.5 * d, rw, 8, black);
  body.prism([-0.3 * w, y0 + rw, 0], 2, -0.36 * d, 0.36 * d, 0.3 * rw, 6, steel);
  const top = ty + rt;
  const rm = Math.min(0.12 * h, 0.2 * d);
  body.prism([0, top + rm, 0], 0, -0.3 * w, 0, rm, 10, c.dark);
  body.prism([0.1 * w, 0, 0], 1, top, top + 0.22 * h, Math.min(0.06 * w, 0.15 * d), 8, steel);
  for (const k of [0.06, 0.11, 0.16]) body.prism([0.1 * w, 0, 0], 1, top + k * h, top + (k + 0.02) * h, Math.min(0.09 * w, 0.22 * d), 8, steel);
  const handle = Math.min(0.008, 0.02 * w, 0.03 * d);
  for (const z of [-0.3, 0.3]) rod(body, [0.36 * w, ty + 0.5 * rt, z * d], [0.46 * w, y0 + 0.9 * h, z * d], handle, darkSteel);
  body.prism([0.46 * w, y0 + 0.9 * h, 0], 2, -0.3 * d, 0.3 * d, 1.6 * handle, 6, black);
  const gauge = Math.min(0.05 * h, 0.06 * w, 0.2 * d);
  body.prism([0.26 * w, top + gauge, 0], 2, -0.05 * d, 0.12 * d, gauge, 8, steel);
  body.disc([0.26 * w, top + gauge, 0.12 * d + skin], 2, 0.8 * gauge, 8, white, 1);
};

/** Centrifugal pump set on its base: motor with fins and fan cowl, coupling guard, volute, suction and discharge flanges. */
const pump: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.08], [-0.45, 0.45], darkSteel);
  const rm = Math.min(0.3 * h, 0.4 * d);
  const yc = y0 + 0.12 * h + rm;
  body.prism([0, yc, 0], 0, -0.45 * w, 0.05 * w, rm, 10, blue);
  for (const x of [-0.35, -0.25, -0.15]) body.prism([0, yc, 0], 0, x * w, (x + 0.02) * w, 1.08 * rm, 10, blue);
  body.prism([0, yc, 0], 0, -0.5 * w, -0.45 * w, 0.95 * rm, 10, darkSteel);
  body.box([-0.2 * w, yc + rm, 0], [0.14 * w, 0.12 * rm, 0.5 * rm], blue);
  for (const x of [[-0.4, -0.3], [-0.1, 0]] as const) put(body, x, [0.08, (yc - rm - y0) / h + 0.02], [-0.3, 0.3], blue);
  body.prism([0, yc, 0], 0, 0.05 * w, 0.15 * w, 0.5 * rm, 8, hazard);
  body.prism([0, yc, 0], 0, 0.15 * w, 0.35 * w, rm, 10, c.base);
  body.prism([0, yc, 0], 0, 0.35 * w, 0.46 * w, 0.45 * rm, 8, c.base);
  body.prism([0, yc, 0], 0, 0.46 * w, 0.5 * w, 0.65 * rm, 8, c.dark);
  body.prism([0.25 * w, 0, 0], 1, yc, h / 2 - 0.06 * h, Math.min(0.35 * rm, 0.15 * w), 8, c.base);
  body.prism([0.25 * w, 0, 0], 1, h / 2 - 0.06 * h, h / 2, Math.min(0.55 * rm, 0.22 * w), 8, c.dark);
  put(body, [0.18, 0.32], [0.08, (yc - rm - y0) / h + 0.02], [-0.3, 0.3], c.dark);
};

/** Wall-hung gas boiler: white cabinet, control strip with gauge and knob, flame window (the lamp), flue, flow and return pipes. */
const boiler: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.85], [-0.5, 0.4], white);
  put(body, [-0.5, 0.5], [0.75, 0.85], [0.4, 0.46], darkSteel);
  const z = 0.46 * d + skin;
  const gauge = Math.min(0.04 * h, 0.08 * w);
  body.disc([-0.3 * w, y0 + 0.8 * h, z], 2, gauge, 8, white, 1);
  stroke(body, [-0.3 * w, y0 + 0.8 * h], [-0.3 * w + 0.7 * gauge, y0 + 0.8 * h + 0.4 * gauge], 0.15 * gauge, z + skin, alarm);
  body.prism([0.3 * w, y0 + 0.8 * h, 0], 2, 0.46 * d, 0.5 * d, Math.min(0.03 * h, 0.06 * w), 8, black);
  for (const x of [0, 0.1]) body.face([x * w, y0 + 0.8 * h, z], [0.05 * w, 0.02 * h, 0], 2, 1, x ? rgb('#4caf50') : hazard);
  put(body, [-0.14, 0.14], [0.26, 0.3], [0.4, 0.46], darkSteel);
  put(body, [-0.14, 0.14], [0.4, 0.44], [0.4, 0.46], darkSteel);
  put(body, [-0.14, -0.1], [0.3, 0.4], [0.4, 0.46], darkSteel);
  put(body, [0.1, 0.14], [0.3, 0.4], [0.4, 0.46], darkSteel);
  put(lamp, [-0.1, 0.1], [0.3, 0.4], [0.4, 0.43], c.base);
  const zd = 0.4 * d + skin;
  const edge = 0.008 * w;
  for (const [p, q] of [[[-0.44, 0.08], [0.44, 0.08]], [[0.44, 0.08], [0.44, 0.7]], [[0.44, 0.7], [-0.44, 0.7]], [[-0.44, 0.7], [-0.44, 0.08]]] as const) {
    stroke(body, [p[0] * w, y0 + p[1] * h], [q[0] * w, y0 + q[1] * h], edge, zd, gray);
  }
  put(body, [0.36, 0.4], [0.4, 0.5], [0.4, 0.44], gray);
  body.prism([0, 0, -0.2 * d], 1, y0 + 0.85 * h, h / 2, Math.min(0.1 * w, 0.15 * d), 8, steel);
  const rp = Math.min(0.025 * w, 0.05 * d, 0.02 * h);
  for (const [x, tint] of [[-0.3, alarm], [0.3, blue]] as const) {
    body.prism([x * w, 0, 0.1 * d], 1, y0 + 0.85 * h, y0 + 0.95 * h + rp, rp, 6, copper);
    body.prism([x * w, y0 + 0.95 * h, 0], 2, -0.5 * d, 0.1 * d + rp, rp, 6, copper);
    body.box([x * w, y0 + 0.9 * h, 0.1 * d + 2 * rp], [3 * rp, 1.6 * rp, 2 * rp], tint);
  }
};

export const decorLot5Builders = {
  'electrical-cabinet': electricalCabinet, transformer, 'patch-panel': patchPanel, 'industrial-socket': industrialSocket,
  'disconnect-switch': disconnectSwitch, 'danger-sign': dangerSign, 'battery-rack': batteryRack, 'cable-coil': cableCoil,
  'card-rack': cardRack, 'circuit-card': circuitCard, 'soldering-station': solderingStation, 'magnifier-lamp': magnifierLamp,
  multimeter, oscilloscope, breadboard, 'power-strip': powerStrip, 'tape-drive': tapeDrive, compressor, pump, boiler,
} satisfies Partial<Record<KitAssetId, Builder>>;
