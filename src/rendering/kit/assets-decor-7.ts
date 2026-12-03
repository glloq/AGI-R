import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, caster, darkSteel, fitted, glass, hazard, paper, rod, shades, skin, slab, starBase, steel, stroke, tri, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 7 of the decor kit (docs/38): the science lab, around the microscope and the beaker rack
 * already in the kit. Same rules as the rest of the kit (ADR 0045): front is +z, the entity box
 * is centred on the origin, flat details sit `skin` proud of their support, nothing floats. Glass
 * is drawn opaque (a pale tint) or as bare frames, so that what is behind stays readable in every
 * profile.
 */

const frameGray = rgb('#c9ced2');
const inner = rgb('#d9dde0');
const tint = mix(glass, white, 0.45);
const amber = rgb('#a0581e');
const blue = rgb('#2a5f9e');
const green = rgb('#2e9e5b');
const screen = rgb('#2d5a5a');
const smoked = rgb('#6f8f9a');

/** Diamond (square on its point) facing +z, half-diagonal `s`. */
function diamond(m: Mesher, cx: number, cy: number, s: number, z: number, color: RGB) {
  m.quad([cx, cy + s, z], [cx + s, cy, z], [cx, cy - s, z], [cx - s, cy, z], color, [0, 0, 1]);
}

/** Hazard pictogram: red diamond, white inside, and a symbol drawn by `symbol` one layer up. */
function pictogram(m: Mesher, cx: number, cy: number, s: number, z: number, symbol: (z: number) => void) {
  diamond(m, cx, cy, s, z, alarm);
  diamond(m, cx, cy, 0.8 * s, z + skin, white);
  symbol(z + 2 * skin);
}

/** Lab bench: cupboards and drawers, black worktop, reagent shelf with bottles, tap, open notebook. */
const labBench: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0, 0.04], [-0.46, 0.38], black);
  put(body, [-0.5, 0.5], [0.04, 0.57], [-0.5, 0.42], c.base);
  for (const y of [[0.06, 0.22], [0.23, 0.39], [0.4, 0.56]] as const) {
    put(body, [-0.49, -0.17], y, [0.42, 0.45], c.light);
    put(body, [-0.38, -0.28], [y[1] - 0.05, y[1] - 0.035], [0.45, 0.47], steel);
  }
  for (const [x, handle] of [[[-0.16, 0.16], [0.12, 0.135]], [[0.17, 0.49], [0.195, 0.21]]] as const) {
    put(body, x, [0.06, 0.56], [0.42, 0.45], c.light);
    put(body, handle, [0.38, 0.5], [0.45, 0.47], steel);
  }
  put(body, [-0.5, 0.5], [0.57, 0.6], [-0.5, 0.5], black);
  for (const x of [[-0.47, -0.45], [0.45, 0.47]] as const) put(body, x, [0.6, 0.98], [-0.46, -0.38], darkSteel);
  put(body, [-0.45, 0.45], [0.78, 0.8], [-0.48, -0.32], frameGray);
  put(body, [-0.45, 0.45], [0.96, 0.98], [-0.46, -0.38], darkSteel);
  const rb = Math.min(0.02 * w, 0.05 * d);
  const bottles: [number, number, number, RGB][] = [
    [0.6, -0.36, 0.12, amber], [0.6, -0.27, 0.1, tint], [0.6, -0.18, 0.13, blue],
    [0.8, 0.1, 0.12, amber], [0.8, 0.2, 0.1, white], [0.8, 0.3, 0.14, green], [0.8, 0.38, 0.09, amber],
  ];
  for (const [shelf, x, tall, tint] of bottles) body.prism([x * w, 0, -0.4 * d], 1, y0 + shelf * h, y0 + (shelf + tall) * h, rb, 6, tint);
  const tap = Math.min(0.012, 0.02 * d, 0.01 * w);
  body.prism([0.3 * w, 0, -0.3 * d], 1, y0 + 0.6 * h, y0 + 0.66 * h, tap, 8, steel);
  rod(body, [0.3 * w, y0 + 0.66 * h, -0.3 * d], [0.3 * w, y0 + 0.66 * h, -0.18 * d], 0.6 * tap, steel);
  rod(body, [0.3 * w, y0 + 0.66 * h, -0.18 * d], [0.3 * w, y0 + 0.63 * h, -0.18 * d], 0.6 * tap, steel);
  body.prism([0.4 * w, 0, -0.3 * d], 1, y0 + 0.6 * h, y0 + 0.63 * h, tap, 8, hazard);
  const top = y0 + 0.6 * h;
  slab(body, [-0.3 * w, -0.1 * w], [top, top + 0.004 * h], [0, 0.3 * d], paper);
  for (let i = 0; i < 4; i++) body.face([-0.2 * w, top + 0.004 * h + skin, (0.06 + 0.06 * i) * d], [0.16 * w, 0, 0.006 * d], 1, 1, frameGray);
  rod(body, [-0.06 * w, top + 0.006 * h, 0.05 * d], [-0.06 * w, top + 0.006 * h, 0.25 * d], Math.min(0.004, 0.004 * h), blue);
};

/** Fume hood: base cupboard, lit enclosure, sash raised halfway, airflow indicator, duct on top. */
const fumeHood: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.4], [-0.5, 0.44], c.base);
  for (const x of [[-0.48, -0.01], [0.01, 0.48]] as const) put(body, x, [0.02, 0.38], [0.44, 0.47], c.light);
  for (const x of [[-0.06, -0.04], [0.04, 0.06]] as const) put(body, x, [0.26, 0.34], [0.47, 0.49], steel);
  put(body, [-0.5, 0.5], [0.4, 0.42], [-0.5, 0.5], black);
  for (const x of [[-0.5, -0.44], [0.44, 0.5]] as const) put(body, x, [0.42, 0.92], [-0.5, 0.5], c.base);
  put(body, [-0.44, 0.44], [0.42, 0.92], [-0.5, -0.46], inner);
  put(body, [-0.5, 0.5], [0.92, 0.96], [-0.5, 0.5], c.base);
  put(body, [-0.44, 0.44], [0.8, 0.92], [0.42, 0.48], c.base);
  put(lamp, [-0.4, 0.4], [0.9, 0.92], [-0.4, 0.3], white);
  const zf = 0.48 * d + skin;
  body.face([0.3 * w, y0 + 0.86 * h, zf], [0.08 * w, 0.03 * h, 0], 2, 1, green);
  body.face([0.18 * w, y0 + 0.86 * h, zf], [0.04 * w, 0.03 * h, 0], 2, 1, alarm);
  body.face([-0.25 * w, y0 + 0.86 * h, zf], [0.3 * w, 0.04 * h, 0], 2, 1, screen);
  put(body, [-0.44, 0.44], [0.6, 0.62], [0.42, 0.46], c.dark);
  for (const x of [[-0.44, -0.42], [0.42, 0.44]] as const) put(body, x, [0.62, 0.8], [0.42, 0.46], c.dark);
  put(body, [-0.3, 0.3], [0.585, 0.6], [0.44, 0.48], steel);
  const r = Math.min(0.04 * w, 0.06 * d);
  const floor = y0 + 0.42 * h;
  body.prism([-0.2 * w, 0, -0.1 * d], 1, floor, floor + 0.06 * h, r, 8, tint);
  body.prism([0.1 * w, 0, 0], 1, floor, floor + 0.07 * h, 1.2 * r, 8, tint, 0.35 * r);
  body.prism([0.25 * w, 0, -0.3 * d], 1, floor, floor + 0.08 * h, 0.8 * r, 6, amber);
  slab(body, [-0.12 * w, 0.02 * w], [floor, floor + 0.005 * h], [-0.42 * d, -0.26 * d], darkSteel);
  body.prism([-0.05 * w, 0, -0.35 * d], 1, floor + 0.005 * h, floor + 0.2 * h, Math.min(0.008, 0.2 * r), 6, steel);
  body.prism([0, 0, -0.1 * d], 1, y0 + 0.96 * h, h / 2, Math.min(0.15 * w, 0.2 * d), 10, frameGray);
};

/** Benchtop centrifuge: round lid with a window, front panel, display, two keys and a knob. */
const centrifuge: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.04, 0.7], [-0.5, 0.3], c.base);
  put(body, [-0.5, 0.5], [0.04, 0.5], [0.3, 0.48], frameGray);
  for (const x of [[-0.45, -0.35], [0.35, 0.45]] as const) for (const z of [[-0.45, -0.35], [0.35, 0.45]] as const) put(body, x, [0, 0.04], z, black);
  const zf = 0.48 * d + skin;
  body.face([-0.15 * w, y0 + 0.3 * h, zf], [0.4 * w, 0.14 * h, 0], 2, 1, screen);
  body.face([0.17 * w, y0 + 0.36 * h, zf], [0.1 * w, 0.06 * h, 0], 2, 1, green);
  body.face([0.17 * w, y0 + 0.24 * h, zf], [0.1 * w, 0.06 * h, 0], 2, 1, alarm);
  body.prism([0.36 * w, y0 + 0.3 * h, 0], 2, 0.48 * d, 0.5 * d, Math.min(0.06 * w, 0.08 * h), 8, darkSteel);
  const rl = Math.min(0.42 * w, 0.38 * d);
  body.prism([0, 0, -0.1 * d], 1, y0 + 0.7 * h, y0 + 0.78 * h, rl, 12, c.light);
  body.disc([0, y0 + 0.78 * h + skin, -0.1 * d], 1, 0.6 * rl, 12, smoked, 1);
  slab(body, [-0.06 * w, 0.06 * w], [y0 + 0.7 * h, y0 + 0.76 * h], [-0.1 * d + 0.9 * rl, -0.1 * d + rl + 0.03 * d], darkSteel);
};

/** Incubator: door around a window showing two levels of Petri stacks, lit inside, display above. */
const incubator: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.45, -0.37], [0.37, 0.45]] as const) for (const z of [[-0.45, -0.37], [0.3, 0.38]] as const) put(body, x, [0, 0.06], z, black);
  put(body, [-0.5, 0.5], [0.06, 1], [-0.5, -0.4], c.base);
  for (const x of [[-0.5, -0.3], [0.3, 0.5]] as const) put(body, x, [0.06, 1], [-0.4, 0.42], c.base);
  put(body, [-0.3, 0.3], [0.72, 1], [-0.4, 0.42], c.base);
  put(body, [-0.3, 0.3], [0.06, 0.2], [-0.4, 0.42], c.base);
  put(lamp, [-0.3, 0.3], [0.2, 0.72], [-0.4, -0.38], rgb('#ffe9b8'));
  put(body, [-0.3, 0.3], [0.44, 0.45], [-0.38, 0.42], steel);
  for (const x of [[-0.47, -0.3], [0.3, 0.47]] as const) put(body, x, [0.09, 0.88], [0.42, 0.47], c.light);
  put(body, [-0.3, 0.3], [0.72, 0.88], [0.42, 0.47], c.light);
  put(body, [-0.3, 0.3], [0.09, 0.2], [0.42, 0.47], c.light);
  put(body, [0.38, 0.43], [0.4, 0.6], [0.47, 0.5], steel);
  const zf = 0.42 * d + skin;
  body.face([-0.1 * w, y0 + 0.94 * h, zf], [0.3 * w, 0.06 * h, 0], 2, 1, screen);
  body.face([0.2 * w, y0 + 0.94 * h, zf], [0.06 * w, 0.04 * h, 0], 2, 1, green);
  const r = Math.min(0.06 * w, 0.08 * d);
  for (const [level, stacks] of [[0.2, [[-0.15, 0.08], [0.12, 0.06]]], [0.45, [[-0.12, 0.05], [0.15, 0.09]]]] as const) {
    for (const [x, tall] of stacks) body.prism([x * w, 0, 0], 1, y0 + level * h, y0 + (level + tall) * h, r, 10, tint);
  }
};

/** Three specimen jars, square glass, lids and labels: a frog, a brain, a coiled snake. */
const specimenJars: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const z = 0.4 * d + skin;
  const jars: [number, number][] = [[-0.33, 0.9], [0, 1], [0.33, 0.75]];
  for (const [x, tall] of jars) {
    put(body, [x - 0.14, x + 0.14], [0, 0.88 * tall], [-0.4, 0.4], tint);
    put(body, [x - 0.15, x + 0.15], [0.88 * tall, tall], [-0.42, 0.42], darkSteel);
    body.face([x * w, y0 + 0.4 * tall * h, z], [0.26 * w, 0.76 * tall * h, 0], 2, 1, rgb('#d9c77a'));
    body.face([x * w, y0 + 0.1 * tall * h, z + 2 * skin], [0.2 * w, 0.1 * tall * h, 0], 2, 1, paper);
  }
  const s = 0.05 * Math.min(w, h);
  const zs = z + skin;
  const frog = rgb('#6b7a3a');
  body.disc([-0.33 * w, y0 + 0.45 * h, zs], 2, s, 8, frog, 1);
  for (const [dx, dy] of [[-1, 1], [1, 1], [-1.2, -1.1], [1.2, -1.1]] as const) {
    stroke(body, [-0.33 * w + 0.6 * dx * s, y0 + 0.45 * h + 0.6 * dy * s], [-0.33 * w + 1.6 * dx * s, y0 + 0.45 * h + 1.4 * dy * s], 0.4 * s, zs, frog);
  }
  body.disc([0, y0 + 0.48 * h, zs], 2, 1.3 * s, 10, rgb('#d99a9a'), 1);
  for (const dy of [-0.4, 0.4]) stroke(body, [-0.9 * s, y0 + 0.48 * h + dy * s], [0.9 * s, y0 + 0.48 * h + dy * s], 0.2 * s, zs + skin, rgb('#a86a6a'));
  const snake = rgb('#5a4a2a');
  const coil: [number, number][] = [[-1.2, -1], [1.2, -0.6], [-1.2, -0.1], [1.2, 0.3], [-1, 0.8]];
  for (let i = 0; i < coil.length - 1; i++) {
    stroke(body, [0.33 * w + coil[i]![0] * s, y0 + 0.38 * h + coil[i]![1] * s], [0.33 * w + coil[i + 1]![0] * s, y0 + 0.38 * h + coil[i + 1]![1] * s], 0.35 * s, zs, snake);
  }
};

/** Liquid nitrogen dewar on a castered dolly: shoulder, neck and cap, side handles, label and warning. */
const nitrogenDewar: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.03, 0.06 * Math.min(w, d), 0.04 * h);
  for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) caster(body, x * w, z * d, y0, r);
  const b = 2 * r / h;
  put(body, [-0.46, 0.46], [b, b + 0.04], [-0.46, 0.46], darkSteel);
  const R = 0.4 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0 + (b + 0.04) * h, y0 + 0.78 * h, R, 12, c.base);
  body.prism([0, 0, 0], 1, y0 + 0.78 * h, y0 + 0.86 * h, R, 12, c.base, 0.45 * R);
  body.prism([0, 0, 0], 1, y0 + 0.86 * h, y0 + 0.93 * h, 0.3 * R, 8, steel);
  body.prism([0, 0, 0], 1, y0 + 0.93 * h, h / 2, 0.38 * R, 8, black);
  const grip = Math.min(0.008, 0.02 * w, 0.02 * h);
  const out = Math.min(R + 0.06 * w, 0.5 * w - 2 * grip);
  for (const s of [-1, 1]) {
    rod(body, [s * 0.95 * R, y0 + 0.7 * h, 0], [s * out, y0 + 0.72 * h, 0], grip, steel);
    rod(body, [s * out, y0 + 0.72 * h, 0], [s * out, y0 + 0.8 * h, 0], grip, steel);
    rod(body, [s * out, y0 + 0.8 * h, 0], [s * 0.8 * R, y0 + 0.82 * h, 0], grip, steel);
  }
  const front = R * Math.cos(Math.PI / 12) + skin;
  body.face([0, y0 + 0.45 * h, front], [0.45 * R, 0.14 * h, 0], 2, 1, blue);
  stroke(body, [-0.15 * R, y0 + 0.45 * h], [0.15 * R, y0 + 0.45 * h], 0.02 * h, front + skin, white);
  const t = 0.18 * R;
  const cy = y0 + 0.64 * h;
  tri(body, [-1.15 * t, cy - 0.75 * t, front], [1.15 * t, cy - 0.75 * t, front], [0, cy + 1.25 * t, front], black, [0, 0, 1]);
  tri(body, [-0.85 * t, cy - 0.55 * t, front + skin], [0.85 * t, cy - 0.55 * t, front + skin], [0, cy + 0.9 * t, front + skin], hazard, [0, 0, 1]);
};

/** Glove box on its stand: window frame, two glove ports, side airlock with a hand wheel, gauge. */
const glovebox: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.48, -0.44], [0.24, 0.28]] as const) for (const z of [[-0.42, -0.38], [0.2, 0.24]] as const) put(body, x, [0, 0.4], z, darkSteel);
  put(body, [-0.5, 0.3], [0.4, 0.45], [-0.45, 0.3], darkSteel);
  put(body, [-0.5, 0.3], [0.45, 0.95], [-0.45, 0.26], c.base);
  put(body, [-0.5, 0.3], [0.45, 0.52], [0.26, 0.32], c.dark);
  put(body, [-0.5, 0.3], [0.88, 0.95], [0.26, 0.32], c.dark);
  for (const x of [[-0.5, -0.44], [0.24, 0.3]] as const) put(body, x, [0.52, 0.88], [0.26, 0.32], c.dark);
  body.face([-0.1 * w, y0 + 0.7 * h, 0.26 * d + skin], [0.68 * w, 0.36 * h, 0], 2, 1, smoked);
  const rp = Math.min(0.08 * w, 0.1 * h);
  for (const x of [-0.25, 0.05]) {
    body.prism([x * w, y0 + 0.66 * h, 0], 2, 0.26 * d, 0.34 * d, rp, 12, black);
    body.disc([x * w, y0 + 0.66 * h, 0.34 * d + skin], 2, 0.75 * rp, 12, rgb('#3a3f44'), 1);
  }
  const ra = Math.min(0.16 * h, 0.3 * d);
  const ay = y0 + 0.7 * h;
  body.prism([0, ay, -0.08 * d], 0, 0.3 * w, 0.44 * w, ra, 12, steel);
  body.prism([0, ay, -0.08 * d], 0, 0.44 * w, 0.47 * w, 1.05 * ra, 12, frameGray);
  body.prism([0, ay, -0.08 * d], 0, 0.47 * w, 0.49 * w, 0.15 * ra, 6, darkSteel);
  const spoke = Math.min(0.006, 0.01 * w);
  for (const a of [0, Math.PI / 3, 2 * Math.PI / 3]) {
    const [dy, dz] = [0.6 * ra * Math.sin(a), 0.6 * ra * Math.cos(a)];
    rod(body, [0.48 * w, ay - dy, -0.08 * d - dz], [0.48 * w, ay + dy, -0.08 * d + dz], spoke, darkSteel);
  }
  const g = Math.min(0.05 * w, 0.06 * h);
  body.prism([0.12 * w, y0 + 0.92 * h, 0], 2, 0.32 * d, 0.36 * d, g, 10, steel);
  body.disc([0.12 * w, y0 + 0.92 * h, 0.36 * d + skin], 2, 0.8 * g, 10, white, 1);
  stroke(body, [0.12 * w, y0 + 0.92 * h], [0.12 * w + 0.5 * g, y0 + 0.92 * h + 0.4 * g], 0.15 * g, 0.36 * d + 2 * skin, alarm);
};

/** Safety shower: column, shower head and pull handle, eyewash bowl with its flag, green sign. */
const safetyShower: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const zp = -0.3 * d;
  const rp = Math.min(0.025, 0.06 * w, 0.06 * d);
  body.prism([0, 0, zp], 1, y0, y0 + 0.01 * h, 3 * rp, 10, darkSteel);
  body.prism([0, 0, zp], 1, y0 + 0.01 * h, y0 + 0.92 * h, rp, 8, c.base);
  body.tube([0, y0 + 0.9 * h, zp], [0, y0 + 0.9 * h, 0.2 * d], rp, 8, c.base);
  const rh = Math.min(0.22 * w, 0.28 * d);
  body.prism([0, 0, 0.2 * d], 1, y0 + 0.84 * h, y0 + 0.9 * h, rh, 12, c.base, 0.3 * rh);
  body.disc([0, y0 + 0.84 * h - skin, 0.2 * d], 1, 0.8 * rh, 12, steel, -1);
  const pull = Math.min(0.005, 0.3 * rp);
  rod(body, [0, y0 + 0.9 * h, -0.12 * d], [0, y0 + 0.66 * h, -0.12 * d], pull, steel);
  const tri3: Vec3[] = [[-0.08 * w, y0 + 0.6 * h, -0.12 * d], [0.08 * w, y0 + 0.6 * h, -0.12 * d], [0, y0 + 0.66 * h, -0.12 * d]];
  for (let i = 0; i < 3; i++) rod(body, tri3[i]!, tri3[(i + 1) % 3]!, 2 * pull, green);
  body.tube([0, y0 + 0.42 * h, zp], [0, y0 + 0.42 * h, 0.1 * d], rp, 8, c.base);
  const rb = Math.min(0.25 * w, 0.28 * d);
  body.prism([0, 0, 0.18 * d], 1, y0 + 0.4 * h, y0 + 0.44 * h, 0.5 * rb, 12, c.base, rb);
  body.disc([0, y0 + 0.44 * h + skin, 0.18 * d], 1, 0.8 * rb, 12, c.dark, 1);
  for (const x of [-0.06, 0.06]) body.prism([x * w, 0, 0.18 * d], 1, y0 + 0.44 * h, y0 + 0.455 * h, 0.08 * rb, 6, hazard);
  slab(body, [-0.08 * w, 0.08 * w], [y0 + 0.43 * h, y0 + 0.47 * h], [0.18 * d + rb, 0.18 * d + rb + 0.02 * d], green);
  const zs = zp + rp;
  slab(body, [-0.16 * w, 0.16 * w], [y0 + 0.7 * h, y0 + 0.8 * h], [zs, zs + 0.03 * d], green);
  const at = (x: number, y: number): [number, number] => [x * w, y0 + y * h];
  const zg = zs + 0.03 * d + skin;
  const line = 0.01 * h;
  stroke(body, at(-0.1, 0.785), at(0.1, 0.785), line, zg, white);
  for (const x of [-0.06, 0, 0.06]) stroke(body, at(x, 0.77), at(x, 0.745), 0.5 * line, zg, white);
  body.disc([0.09 * w, y0 + 0.74 * h, zg], 2, 0.012 * h, 8, white, 1);
  stroke(body, at(0.09, 0.73), at(0.09, 0.71), line, zg, white);
};

/** Safety cabinet for flammables: two yellow doors, flame and exclamation pictograms, red band, vents. */
const chemicalCabinet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0, 0.04], [-0.46, 0.4], black);
  // Door front kept far enough inside the box for the three printed layers of the pictograms.
  const door = Math.min(0.47 * d, d / 2 - 4 * skin);
  const front = Math.min(0.44 * d, door - 0.02 * d);
  slab(body, [-0.5 * w + 2 * skin, 0.5 * w - 2 * skin], [y0 + 0.04 * h, h / 2], [-0.5 * d, front], c.base);
  for (const x of [[-0.48, -0.01], [0.01, 0.48]] as const) slab(body, [x[0] * w, x[1] * w], [y0 + 0.06 * h, y0 + 0.98 * h], [front, door], c.base);
  for (const x of [[-0.05, -0.03], [0.03, 0.05]] as const) slab(body, [x[0] * w, x[1] * w], [y0 + 0.45 * h, y0 + 0.6 * h], [door, d / 2], steel);
  const z = door + skin;
  body.face([0, y0 + 0.9 * h, z], [0.9 * w, 0.05 * h, 0], 2, 1, alarm);
  const s = 0.14 * Math.min(w, h);
  pictogram(body, -0.25 * w, y0 + 0.68 * h, s, z, zz => {
    const [cx, cy] = [-0.25 * w, y0 + 0.68 * h];
    tri(body, [cx - 0.25 * s, cy - 0.3 * s, zz], [cx + 0.25 * s, cy - 0.3 * s, zz], [cx, cy + 0.45 * s, zz], black, [0, 0, 1]);
    stroke(body, [cx - 0.35 * s, cy - 0.42 * s], [cx + 0.35 * s, cy - 0.42 * s], 0.1 * s, zz, black);
  });
  pictogram(body, 0.25 * w, y0 + 0.68 * h, s, z, zz => {
    const [cx, cy] = [0.25 * w, y0 + 0.68 * h];
    stroke(body, [cx, cy + 0.42 * s], [cx, cy - 0.12 * s], 0.14 * s, zz, black);
    body.disc([cx, cy - 0.32 * s, zz], 2, 0.09 * s, 8, black, 1);
  });
  for (const s2 of [-1, 1] as const) body.disc([s2 * (0.5 * w - skin), y0 + 0.85 * h, 0], 0, 0.08 * Math.min(d, h), 8, darkSteel, s2);
};

/** Stack of Petri dishes, the top one open on its agar with coloured colonies. */
const petriDishes: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.42 * Math.min(w, d);
  const offsets: [number, number][] = [[-0.03, 0.02], [0.03, -0.02], [0, 0]];
  offsets.forEach(([ox, oz], i) => body.prism([ox * w, 0, oz * d], 1, y0 + 0.3 * i * h, y0 + 0.3 * (i + 1) * h, r, 10, tint));
  const top = y0 + 0.9 * h + skin;
  body.disc([0, top, 0], 1, 0.9 * r, 10, rgb('#e9d27a'), 1);
  const colonies: [number, number, RGB][] = [[-0.4, -0.2, white], [0.3, -0.35, alarm], [0.1, 0.35, white], [-0.25, 0.4, blue], [0.45, 0.15, white]];
  for (const [x, z, color] of colonies) body.disc([x * r, top + skin, z * r], 1, 0.14 * r, 6, color, 1);
};

/** Test tube rack: six tubes with liquids at different levels and colours, two stoppered. */
const testTubeRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.06], [-0.5, 0.5], c.base);
  for (const x of [[-0.5, -0.44], [0.44, 0.5]] as const) put(body, x, [0.06, 0.7], [-0.5, 0.5], c.base);
  put(body, [-0.44, 0.44], [0.6, 0.68], [-0.45, 0.45], c.base);
  const r = Math.min(0.05 * w, 0.3 * d);
  const tubes: [number, RGB, boolean][] = [
    [0.3, alarm, false], [0.5, blue, true], [0.7, green, false], [0.4, hazard, false], [0.85, rgb('#7b4fa0'), true], [0.2, tint, false],
  ];
  tubes.forEach(([level, liquid, stopper], i) => {
    const x = (-0.35 + 0.14 * i) * w;
    const top = stopper ? 0.9 : 0.97;
    body.prism([x, 0, 0], 1, y0 + 0.06 * h, y0 + level * h, r, 6, liquid);
    body.prism([x, 0, 0], 1, y0 + level * h, y0 + top * h, r, 6, tint);
    if (stopper) body.prism([x, 0, 0], 1, y0 + top * h, y0 + h, 1.1 * r, 6, rgb('#8a3a2a'), 0.95 * r);
  });
};

/** Pipette stand: base, post and arm holding three micropipettes with coloured plungers. */
const pipetteStand: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.06], [-0.5, 0.5], c.base);
  put(body, [-0.04, 0.04], [0.06, 0.95], [-0.45, -0.3], c.base);
  put(body, [-0.46, 0.46], [0.8, 0.88], [-0.45, -0.05], c.base);
  const rp = Math.min(0.06 * w, 0.2 * d);
  for (const [x, button] of [[-0.3, blue], [0, hazard], [0.3, alarm]] as const) {
    const at: Vec3 = [x * w, 0, -0.22 * d];
    body.prism(at, 1, y0 + 0.45 * h, y0 + 0.9 * h, rp, 8, white);
    body.prism(at, 1, y0 + 0.9 * h, y0 + 0.97 * h, 0.6 * rp, 8, button);
    body.prism(at, 1, y0 + 0.25 * h, y0 + 0.45 * h, 0.45 * rp, 6, frameGray);
    body.prism(at, 1, y0 + 0.12 * h, y0 + 0.25 * h, 0.08 * rp, 6, tint, 0.4 * rp);
    slab(body, [x * w - 0.3 * rp, x * w + 0.3 * rp], [y0 + 0.45 * h, y0 + 0.5 * h], [-0.22 * d + rp, -0.22 * d + 1.6 * rp], darkSteel);
  }
};

/**
 * Bunsen burner: round base, barrel with its air collar, the gas inlet and an orange hose down to
 * a tap at the back. The flame is the light part: drawn only while lit (asset-kit `lightWhenOn`).
 */
const bunsenBurner: Builder = ({ body, light: lamp }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const Rb = 0.48 * Math.min(w, 0.5 * d);
  const zc = d / 2 - Rb;
  const top = y0 + 0.62 * h;
  const rb = 0.2 * Rb;
  body.prism([0, 0, zc], 1, y0, y0 + 0.07 * h, Rb, 12, darkSteel, 0.8 * Rb);
  body.prism([0, 0, zc], 1, y0 + 0.07 * h, top, rb, 8, steel);
  body.prism([0, 0, zc], 1, y0 + 0.17 * h, y0 + 0.25 * h, 1.5 * rb, 8, steel);
  // Gas inlet, then the hose: sleeve over the nozzle, down behind the base, along the table.
  const yn = y0 + 0.13 * h;
  const rh = Math.min(0.14 * Rb, 0.04 * h);
  const zn = zc - 1.05 * Rb;
  body.prism([0, yn, 0], 2, zn, zc, 0.5 * rh, 6, steel);
  const hose = rgb('#d9622b');
  const bend: Vec3 = [0, yn, zn - 1.5 * rh];
  const foot: Vec3 = [0.15 * w, y0 + rh, zn - 4 * rh];
  const tap = -0.42 * d;
  const end: Vec3 = [0.32 * w, y0 + rh, tap];
  body.tube([0, yn, zn + 0.4 * Rb], bend, rh, 6, hose);
  body.tube(bend, foot, rh, 6, hose);
  body.tube(foot, end, rh, 6, hose);
  for (const joint of [bend, foot]) body.sphere(joint, rh, 6, 4, () => hose);
  // Gas tap at the back edge, its lever on top.
  const put = fitted(size);
  put(body, [0.2, 0.45], [0, 0.2], [-0.5, -0.42], steel);
  put(body, [0.24, 0.41], [0.2, 0.24], [-0.48, -0.45], rgb('#e0b030'));
  lamp.prism([0, 0, zc], 1, top, h / 2, 0.9 * rb, 8, rgb('#4f8ff0'), 0);
};

/** Precision balance, kept simple: low body, display and two keys at the front, round pan on a stem, level bubble. */
const precisionBalance: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.55], [-0.5, 0.47], c.base);
  const zf = 0.47 * d + skin;
  body.face([-0.15 * w, y0 + 0.28 * h, zf], [0.45 * w, 0.3 * h, 0], 2, 1, rgb('#9fb59a'));
  for (const x of [0.2, 0.36]) body.face([x * w, y0 + 0.28 * h, zf], [0.1 * w, 0.18 * h, 0], 2, 1, darkSteel);
  const R = Math.min(0.42 * w, 0.32 * d);
  const zp = -0.08 * d;
  body.prism([0, 0, zp], 1, y0 + 0.55 * h, y0 + 0.85 * h, 0.3 * R, 8, darkSteel);
  body.prism([0, 0, zp], 1, y0 + 0.85 * h, h / 2, 0.9 * R, 16, steel, R);
  body.disc([0.38 * w, y0 + 0.55 * h + skin, 0.4 * d], 1, 0.05 * Math.min(w, d), 8, tint, 1);
};

/** Lab stool: five-legged base on casters, gas lift, foot ring, round seat. */
const labStool: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const hub = starBase(body, size, darkSteel);
  const lift = Math.min(0.02, 0.05 * Math.min(w, d));
  body.prism([0, 0, 0], 1, hub, y0 + 0.86 * h, lift, 8, black);
  body.prism([0, 0, 0], 1, y0 + 0.4 * h, y0 + 0.86 * h, 1.4 * lift, 8, steel);
  const ring = 0.32 * Math.min(w, d);
  const half = Math.min(0.006, 0.3 * lift);
  const yr = y0 + 0.4 * h;
  const at = (k: number): Vec3 => [ring * Math.cos(k * Math.PI / 4), yr, ring * Math.sin(k * Math.PI / 4)];
  for (let k = 0; k < 8; k++) rod(body, at(k), at(k + 1), half, steel);
  for (const k of [0, 4]) rod(body, at(k), [0, yr, 0], half, steel);
  body.prism([0, 0, 0], 1, y0 + 0.86 * h, h / 2, 0.45 * Math.min(w, d), 12, c.base);
};

/**
 * Hotplate stirrer: body with a sloped control panel (two knobs, heating and stirring lights), the
 * plate glows; a tall beaker of blue liquid with graduations, rim and spout.
 */
const stirrerHotplate: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const x = w / 2;
  const yl = y0 + 0.08 * h;
  const yt = y0 + 0.3 * h;
  const zt = 0.15 * d;
  put(body, [-0.5, 0.5], [0, 0.08], [-0.5, 0.5], c.dark);
  body.hexahedron([
    [-x, yl, -d / 2], [x, yl, -d / 2], [-x, yt, -d / 2], [x, yt, -d / 2],
    [-x, yl, d / 2], [x, yl, d / 2], [-x, yt, zt], [x, yt, zt],
  ], c.base);
  // Sloped panel frame: s runs from the front edge (0) to the top deck (1), `off` along its normal.
  const L = Math.hypot(yt - yl, d / 2 - zt);
  const ny = (d / 2 - zt) / L;
  const nz = (yt - yl) / L;
  const at = (px: number, sv: number, off: number): Vec3 => [px, yl + sv * (yt - yl) + off * ny, d / 2 + sv * (zt - d / 2) + off * nz];
  const kr = Math.min(0.08 * w, 0.18 * L, 0.1 * d);
  for (const px of [-0.28 * w, 0.28 * w]) body.tube(at(px, 0.5, 0), at(px, 0.5, 0.6 * kr), kr, 8, darkSteel);
  const e = 0.25 * kr;
  const lightAt = (sv: number, colour: RGB) => {
    const se = e / L;
    body.quad(at(-e, sv - se, skin), at(e, sv - se, skin), at(e, sv + se, skin), at(-e, sv + se, skin), colour, [0, ny, nz]);
  };
  lightAt(0.3, green);
  lightAt(0.7, alarm);
  put(lamp, [-0.42, 0.42], [0.3, 0.33], [-0.45, 0.12], rgb('#e8743b'));
  // Beaker: liquid below, clear glass above, a rim and a spout.
  const rb = Math.min(0.3 * w, 0.26 * d);
  const zb = -0.165 * d;
  const yp = y0 + 0.33 * h;
  const yl2 = y0 + 0.72 * h;
  const yr = y0 + 0.95 * h;
  body.prism([0, 0, zb], 1, yp, yl2, rb, 10, rgb('#3f86d6'));
  body.prism([0, 0, zb], 1, yl2, yr, rb, 10, tint);
  body.prism([0, 0, zb], 1, yr, h / 2, 1.08 * rb, 10, white);
  const spout = (r: number, y: number): Vec3 => [-r * Math.SQRT1_2, y, zb + r * Math.SQRT1_2];
  const sp = Math.min(0.12 * rb, 0.015 * h);
  body.tube(spout(0.9 * rb, h / 2 - 0.035 * h), spout(1.3 * rb, h / 2 - 1.5 * sp), sp, 4, white, 0.5 * sp);
  const front = zb + rb * Math.cos(Math.PI / 10) + skin;
  for (const y of [0.42, 0.52, 0.62]) stroke(body, [-0.28 * rb, y0 + y * h], [0, y0 + y * h], 0.012 * h, front, white);
  for (const y of [0.8, 0.88]) stroke(body, [-0.28 * rb, y0 + y * h], [0, y0 + y * h], 0.012 * h, front, darkSteel);
};

/** Periodic table poster: s, d, p blocks and noble gases in their colours, the f block below, one cell in red. */
const periodicTable: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.5 - skin / d], c.base);
  const z = d / 2;
  const cs = Math.min(0.95 * w / 18.5, 0.85 * h / 10.5);
  const left = -9 * cs;
  const top = y0 + 0.88 * h;
  const colour = (col: number) => col === 1 ? rgb('#e07b6a') : col === 2 ? rgb('#f0b26a') : col <= 12 ? rgb('#8fb3d9') : col <= 17 ? rgb('#bcd98f') : rgb('#c3a3d9');
  const cell = (row: number, col: number, tint: RGB) => body.face([left + (col - 0.5) * cs, top - (row - 0.5) * cs, z], [0.86 * cs, 0.86 * cs, 0], 2, 1, tint);
  for (let row = 1; row <= 7; row++) {
    for (let col = 1; col <= 18; col++) {
      const present = row === 1 ? col === 1 || col === 18 : row <= 3 ? col <= 2 || col >= 13 : true;
      if (present) cell(row, col, row === 4 && col === 8 ? alarm : colour(col));
    }
  }
  for (const row of [8.5, 9.5]) for (let col = 3; col <= 17; col++) cell(row, col, rgb('#e8b3c9'));
  stroke(body, [-0.25 * w, y0 + 0.95 * h], [0.25 * w, y0 + 0.95 * h], 0.025 * h, z, darkSteel);
};

/** Lab coat on a wall hook: hanger, sleeves, lapels, pockets with pens, a researcher badge. */
const labCoat: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.08, 0.08], [0.86, 1], [-0.5, -0.42], wood);
  const hook = Math.min(0.006, 0.03 * d, 0.03 * h);
  rod(body, [0, y0 + 0.93 * h, -0.42 * d], [0, y0 + 0.93 * h, -0.05 * d], hook, steel);
  rod(body, [0, y0 + 0.93 * h, -0.05 * d], [0, y0 + 0.86 * h, -0.05 * d], hook, steel);
  const zf = 0.3 * d;
  const [yt, yb] = [y0 + 0.86 * h, y0 + 0.04 * h];
  body.loft(
    [[-0.3 * w, yt, -0.3 * d], [0.3 * w, yt, -0.3 * d], [0.3 * w, yt, zf], [-0.3 * w, yt, zf]],
    [[-0.4 * w, yb, -0.35 * d], [0.4 * w, yb, -0.35 * d], [0.4 * w, yb, zf], [-0.4 * w, yb, zf]],
    c.base,
  );
  const sleeve = Math.min(0.07 * w, 0.22 * d, 0.1 * h);
  for (const s of [-1, 1]) body.tube([s * 0.3 * w, y0 + 0.82 * h, 0], [s * 0.38 * w, y0 + 0.3 * h, 0.05 * d], sleeve, 8, c.base);
  const z = zf + skin;
  const lapel = frameGray;
  for (const s of [-1, 1]) tri(body, [s * 0.02 * w, yt, z], [s * 0.16 * w, yt, z], [s * 0.04 * w, y0 + 0.68 * h, z], lapel, [0, 0, 1]);
  const at = (x: number, y: number): [number, number] => [x * w, y0 + y * h];
  stroke(body, at(0, 0.68), at(0, 0.06), 0.006 * h, z, lapel);
  for (const y of [0.6, 0.45, 0.3, 0.15]) body.disc([0.025 * w, y0 + y * h, z], 2, 0.012 * h, 6, frameGray, 1);
  for (const x of [[-0.3, -0.1], [0.1, 0.3]] as const) stroke(body, at(x[0], 0.32), at(x[1], 0.32), 0.008 * h, z, lapel);
  stroke(body, at(-0.26, 0.64), at(-0.08, 0.64), 0.008 * h, z, lapel);
  const pen = Math.min(0.004, 0.2 * d * 0.1);
  for (const [x, tint] of [[-0.22, blue], [-0.19, alarm]] as const) rod(body, [x * w, y0 + 0.62 * h, z + pen], [x * w, y0 + 0.68 * h, z + pen], pen, tint);
  body.face([-0.15 * w, y0 + 0.57 * h, z + skin], [0.12 * w, 0.08 * h, 0], 2, 1, white);
  body.face([-0.15 * w, y0 + 0.6 * h, z + 2 * skin], [0.12 * w, 0.015 * h, 0], 2, 1, blue);
  body.face([-0.18 * w, y0 + 0.56 * h, z + 2 * skin], [0.035 * w, 0.04 * h, 0], 2, 1, rgb('#8a949a'));
};

/** Distillation: stand and clamps, heating mantle, round flask half full, condenser, receiving flask, hoses. */
const distillationSetup: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const liquid = rgb('#e07b24');
  slab(body, [-0.5 * w, -0.05 * w], [y0, y0 + 0.03 * h], [-0.4 * d, 0.4 * d], darkSteel);
  slab(body, [0, 0.2 * w], [y0, y0 + 0.03 * h], [-0.42 * d, -0.18 * d], darkSteel);
  const post = Math.min(0.008, 0.02 * w, 0.04 * d);
  body.prism([-0.42 * w, 0, -0.25 * d], 1, y0 + 0.03 * h, y0 + 0.98 * h, post, 6, steel);
  body.prism([0.12 * w, 0, -0.3 * d], 1, y0 + 0.03 * h, y0 + 0.55 * h, post, 6, steel);
  const rf = Math.min(0.12 * w, 0.35 * d, 0.15 * h);
  body.prism([-0.22 * w, 0, 0], 1, y0 + 0.03 * h, y0 + 0.03 * h + 0.9 * rf, 1.15 * rf, 10, rgb('#5a6670'));
  const fy = y0 + 0.03 * h + 1.6 * rf;
  body.sphere([-0.22 * w, fy, 0], rf, 10, 5, (_, ring) => ring < 3 ? liquid : tint);
  body.prism([-0.22 * w, 0, 0], 1, fy + 0.9 * rf, y0 + 0.72 * h, 0.25 * rf, 8, tint);
  const neck = Math.min(0.003, 0.1 * rf);
  rod(body, [-0.22 * w, y0 + 0.72 * h, 0], [-0.22 * w, y0 + 0.95 * h, 0], neck, white);
  const a: Vec3 = [-0.1 * w, y0 + 0.62 * h, 0];
  const b: Vec3 = [0.28 * w, y0 + 0.32 * h, 0];
  body.tube([-0.22 * w, y0 + 0.66 * h, 0], a, 0.15 * rf, 6, tint);
  body.tube(a, b, 0.35 * rf, 8, tint);
  const re = Math.min(0.12 * w, 0.35 * d);
  const ex = 0.34 * w;
  body.prism([ex, 0, 0], 1, y0, y0 + 0.06 * h, re, 10, liquid, re * (1 - 0.7 * 0.06 / 0.22));
  body.prism([ex, 0, 0], 1, y0 + 0.06 * h, y0 + 0.22 * h, re * (1 - 0.7 * 0.06 / 0.22), 10, tint, 0.3 * re);
  body.prism([ex, 0, 0], 1, y0 + 0.22 * h, y0 + 0.28 * h, 0.25 * re, 8, tint);
  body.tube(b, [ex, y0 + 0.26 * h, 0], 0.15 * rf, 6, tint);
  for (const [from, to] of [[[-0.42, 0.55, -0.25], [-0.22, 0.55, 0]], [[0.12, 0.47, -0.3], [0.09, 0.47, 0]]] as const) {
    rod(body, [from[0] * w, y0 + from[1] * h, from[2] * d], [to[0] * w, y0 + to[1] * h, to[2] * d], post, steel);
  }
  const hose = Math.min(0.004, 0.3 * rf);
  const rubber = rgb('#c98b4a');
  rod(body, [0.24 * w, y0 + 0.35 * h, 0], [0.22 * w, y0 + 0.2 * h, 0.3 * d], hose, rubber);
  rod(body, [0.22 * w, y0 + 0.2 * h, 0.3 * d], [0.18 * w, y0 + 1.5 * hose, 0.4 * d], hose, rubber);
  rod(body, [-0.04 * w, y0 + 0.58 * h, 0], [-0.02 * w, y0 + 0.3 * h, 0.3 * d], hose, rubber);
  rod(body, [-0.02 * w, y0 + 0.3 * h, 0.3 * d], [0.02 * w, y0 + 1.5 * hose, 0.4 * d], hose, rubber);
};

/** Benchtop autoclave: round door with a hand wheel, control panel with display and gauge, steam valve. */
const autoclave: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.45, -0.37], [0.37, 0.45]] as const) for (const z of [[-0.45, -0.37], [0.3, 0.38]] as const) put(body, x, [0, 0.04], z, black);
  put(body, [-0.5, 0.5], [0.04, 0.94], [-0.5, 0.4], c.base);
  const rd = Math.min(0.34 * w, 0.4 * h);
  const [dx, dy] = [-0.12 * w, y0 + 0.52 * h];
  body.prism([dx, dy, 0], 2, 0.4 * d, 0.43 * d, 1.08 * rd, 12, darkSteel);
  body.prism([dx, dy, 0], 2, 0.43 * d, 0.46 * d, rd, 12, c.light);
  body.prism([dx, dy, 0], 2, 0.46 * d, 0.5 * d, 0.15 * rd, 8, darkSteel);
  const spoke = Math.min(0.008, 0.02 * rd, 0.01 * d);
  for (const a of [Math.PI / 2, Math.PI / 2 + 2 * Math.PI / 3, Math.PI / 2 + 4 * Math.PI / 3]) {
    rod(body, [dx, dy, 0.48 * d], [dx + 0.6 * rd * Math.cos(a), dy + 0.6 * rd * Math.sin(a), 0.48 * d], spoke, darkSteel);
  }
  const zf = 0.4 * d + skin;
  body.face([0.36 * w, y0 + 0.78 * h, zf], [0.18 * w, 0.1 * h, 0], 2, 1, screen);
  for (const [y, tint] of [[0.62, green], [0.52, alarm]] as const) body.face([0.36 * w, y0 + y * h, zf], [0.1 * w, 0.06 * h, 0], 2, 1, tint);
  const g = Math.min(0.06 * w, 0.08 * h);
  body.prism([0.36 * w, y0 + 0.3 * h, 0], 2, 0.4 * d, 0.45 * d, g, 10, steel);
  body.disc([0.36 * w, y0 + 0.3 * h, 0.45 * d + skin], 2, 0.8 * g, 10, white, 1);
  stroke(body, [0.36 * w, y0 + 0.3 * h], [0.36 * w + 0.5 * g, y0 + 0.3 * h + 0.4 * g], 0.15 * g, 0.45 * d + 2 * skin, alarm);
  body.prism([0.3 * w, 0, -0.3 * d], 1, y0 + 0.94 * h, y0 + 0.98 * h, Math.min(0.04 * w, 0.05 * d), 6, steel);
  body.prism([0.3 * w, 0, -0.3 * d], 1, y0 + 0.98 * h, h / 2, Math.min(0.06 * w, 0.07 * d), 6, alarm);
};

export const decorLot7Builders = {
  'lab-bench': labBench, 'fume-hood': fumeHood, centrifuge, incubator, 'specimen-jars': specimenJars,
  'nitrogen-dewar': nitrogenDewar, glovebox, 'safety-shower': safetyShower, 'chemical-cabinet': chemicalCabinet,
  'petri-dishes': petriDishes, 'test-tube-rack': testTubeRack, 'pipette-stand': pipetteStand, 'bunsen-burner': bunsenBurner,
  'precision-balance': precisionBalance, 'lab-stool': labStool, 'stirrer-hotplate': stirrerHotplate,
  'periodic-table': periodicTable, 'lab-coat': labCoat, 'distillation-setup': distillationSetup, autoclave,
} satisfies Partial<Record<KitAssetId, Builder>>;
