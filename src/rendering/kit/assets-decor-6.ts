import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, fitted, glass, hazard, paper, rod, shades, skin, slab, steel, stroke, tri, white,
  type Builder,
} from './parts';

/*
 * Lot 6 of the decor kit (docs/38): the infirmary. Beds and trolleys, care equipment, hygiene,
 * small objects. Same rules as the rest of the kit (ADR 0045): front is +z, the entity box is
 * centred on the origin, flat details sit `skin` proud of their support, anything lying flat is a
 * thin slab resting on what is under it, and nothing floats.
 */

const green = rgb('#2e9e5b');
const sheet = rgb('#eef3f5');
const frameGray = rgb('#c9ced2');
const amber = rgb('#a0581e');
const blue = rgb('#2a5f9e');
const bone = rgb('#d9dde0');

/** Caster wheel turning about x, resting on the floor at (x, z). */
function caster(m: Mesher, x: number, z: number, y0: number, r: number) {
  m.prism([0, y0 + r, z], 0, x - 0.4 * r, x + 0.4 * r, r, 8, black);
}

/** Five-legged base on casters (drip stand, examination lamp); returns the height of its hub top. */
function starBase(m: Mesher, [w, h, d]: Vec3, color: RGB) {
  const y0 = -h / 2;
  const r = Math.min(0.03, 0.06 * Math.min(w, d), 0.03 * h);
  const half = Math.min(0.012, 0.4 * r);
  const reach = 0.5 * Math.min(w, d) - 1.2 * r;
  const y = y0 + 2 * r + half;
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + 2 * Math.PI * k / 5;
    const [x, z] = [reach * Math.cos(a), reach * Math.sin(a)];
    rod(m, [0, y, 0], [x, y, z], half, color);
    caster(m, x, z, y0, r);
  }
  m.prism([0, 0, 0], 1, y - half, y + 3 * half, 2.5 * half, 8, color);
  return y + 3 * half;
}

/** Greek cross facing +z, arms of half-length `a`: vertical bar and two side arms, no overlap. */
function cross(m: Mesher, cx: number, cy: number, a: number, z: number, color: RGB) {
  const t = 0.66 * a;
  m.face([cx, cy, z], [t, 2 * a, 0], 2, 1, color);
  for (const s of [-1, 1]) m.face([cx + s * (t / 2 + (a - t / 2) / 2), cy, z], [a - t / 2, t, 0], 2, 1, color);
}

/**
 * Tumbling E of an acuity chart, height `s`, facing +z; `turn` quarter turns from the letter
 * opening to the right (0) through up (1), left (2) and down (3).
 */
function tumblingE(m: Mesher, cx: number, cy: number, s: number, turn: number, z: number, color: RGB) {
  const [c, n] = [Math.round(Math.cos(turn * Math.PI / 2)), Math.round(Math.sin(turn * Math.PI / 2))];
  const at = (x: number, y: number): Vec3 => [cx + (c * x - n * y) * s, cy + (n * x + c * y) * s, z];
  const bar = (x0: number, x1: number, y0: number, y1: number) => m.quad(at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1), color, [0, 0, 1]);
  bar(-0.5, -0.3, -0.5, 0.5);
  for (const y of [-0.5, -0.1, 0.3]) bar(-0.3, 0.5, y, y + 0.2);
}

/** Heart facing +z: two lobes and a point, one colour. */
function heart(m: Mesher, cx: number, cy: number, s: number, z: number, color: RGB) {
  for (const x of [-0.25, 0.25]) m.disc([cx + x * s, cy + 0.17 * s, z], 2, 0.29 * s, 10, color, 1);
  tri(m, [cx - 0.53 * s, cy + 0.12 * s, z], [cx + 0.53 * s, cy + 0.12 * s, z], [cx, cy - 0.6 * s, z], color, [0, 0, 1]);
}

/** Hospital bed: backrest raised, side rails, casters, folded blanket, chart on the footboard. */
const hospitalBed: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.05 * h, 0.03 * d, 0.06 * w);
  for (const x of [-0.4, 0.4]) for (const z of [-0.44, 0.44]) {
    put(body, [x - 0.025, x + 0.025], [2 * r / h, 0.3], [z - 0.012, z + 0.012], darkSteel);
    caster(body, x * w, z * d, y0, r);
  }
  put(body, [-0.46, 0.46], [0.3, 0.36], [-0.46, 0.46], frameGray);
  put(body, [-0.48, 0.48], [0.3, 0.86], [-0.5, -0.46], c.base);
  const foot = Math.min(0.48 * d, d / 2 - 3 * skin);
  slab(body, [-0.48 * w, 0.48 * w], [y0 + 0.26 * h, y0 + 0.62 * h], [0.42 * d, foot], c.base);
  put(body, [-0.44, 0.44], [0.36, 0.48], [-0.2, 0.44], sheet);
  // Backrest raised by 35°, hinged at the end of the flat mattress, held by two struts.
  const a = 35 * Math.PI / 180;
  const [L, T] = [0.24 * d, 0.12 * h];
  const pivot: Vec3 = [0, y0 + 0.36 * h, -0.2 * d];
  const u: Vec3 = [0, Math.sin(a), -Math.cos(a)];
  const v: Vec3 = [0, Math.cos(a), Math.sin(a)];
  const along = (k: number, j: number): Vec3 => [0, pivot[1] + u[1] * k + v[1] * j, pivot[2] + u[2] * k + v[2] * j];
  body.orientedBox(along(L / 2, T / 2), [[1, 0, 0], u, v], [0.44 * w, L / 2, T / 2], sheet);
  const strut = Math.min(0.012, 0.02 * w, 0.03 * h);
  for (const x of [-0.3, 0.3]) {
    const top = along(0.7 * L, 0);
    rod(body, [x * w, pivot[1], top[2]], [x * w, top[1], top[2]], strut, darkSteel);
  }
  put(body, [-0.445, 0.445], [0.48, 0.5], [0.05, 0.44], c.light);
  for (const s of [-1, 1]) {
    const x = (s < 0 ? [-0.48, -0.46] : [0.46, 0.48]) as [number, number];
    put(body, x, [0.56, 0.59], [-0.32, 0.05], frameGray);
    for (const z of [[-0.3, -0.28], [0.02, 0.04]] as const) put(body, x, [0.36, 0.56], z, frameGray);
  }
  const chart = foot + skin;
  body.face([0, y0 + 0.46 * h, chart], [0.22 * w, 0.16 * h, 0], 2, 1, paper);
  for (const y of [0.5, 0.46, 0.42]) stroke(body, [-0.08 * w, y0 + y * h], [0.08 * w, y0 + y * h], 0.008 * h, chart + skin, darkSteel);
  slab(body, [-0.04 * w, 0.04 * w], [y0 + 0.53 * h, y0 + 0.56 * h], [foot, d / 2], steel);
};

/** Drip stand on five casters: two hooks, a bag with its drip chamber and line, an infusion pump. */
const ivStand: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const hub = starBase(body, size, darkSteel);
  const pole = Math.min(0.012, 0.04 * w, 0.04 * d);
  body.prism([0, 0, 0], 1, hub, y0 + 0.95 * h, pole, 8, steel);
  const hookY = y0 + 0.95 * h;
  const thin = 0.6 * pole;
  rod(body, [-0.22 * w, hookY, 0], [0.22 * w, hookY, 0], thin, steel);
  for (const x of [-0.22, 0.22]) rod(body, [x * w, hookY, 0], [x * w, y0 + 0.975 * h, 0], thin, steel);
  rod(body, [0.22 * w, hookY, 0], [0.22 * w, y0 + 0.93 * h, 0], 0.5 * thin, steel);
  const bag = mix(glass, white, 0.5);
  put(body, [0.14, 0.3], [0.76, 0.93], [-0.05, 0.05], bag);
  body.face([0.22 * w, y0 + 0.8 * h, 0.05 * d + skin], [0.12 * w, 0.06 * h, 0], 2, 1, rgb('#e9d27a'));
  const chamber = Math.min(0.02 * w, 0.03 * d);
  body.prism([0.22 * w, 0, 0], 1, y0 + 0.7 * h, y0 + 0.76 * h, chamber, 6, bag);
  const line = Math.min(0.003, 0.01 * w);
  const tube = (points: Vec3[]) => { for (let i = 0; i < points.length - 1; i++) rod(body, points[i]!, points[i + 1]!, line, bag); };
  tube([[0.22 * w, y0 + 0.7 * h, 0], [0.14 * w, y0 + 0.6 * h, 0.16 * d], [0.08 * w, y0 + 0.52 * h, 0.16 * d]]);
  tube([[-0.08 * w, y0 + 0.42 * h, 0.16 * d], [-0.16 * w, y0 + 0.32 * h, 0.22 * d], [-0.08 * w, y0 + 0.22 * h, 0.3 * d]]);
  put(body, [-0.14, 0.14], [0.42, 0.52], [0.02, 0.3], c.base);
  body.face([-0.03 * w, y0 + 0.48 * h, 0.3 * d + skin], [0.14 * w, 0.04 * h, 0], 2, 1, rgb('#2d5a5a'));
  body.face([0.09 * w, y0 + 0.45 * h, 0.3 * d + skin], [0.04 * w, 0.02 * h, 0], 2, 1, green);
  put(body, [-0.05, 0.05], [0.45, 0.49], [-0.06, 0.02], darkSteel);
};

/** Wheeled stretcher: column base, platform, mattress and pillow, side rails, push bar at the head. */
const stretcher: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.06 * h, 0.04 * d, 0.08 * w);
  for (const x of [-0.38, 0.38]) for (const z of [-0.42, 0.42]) caster(body, x * w, z * d, y0, r);
  const b = 2 * r / h;
  put(body, [-0.42, 0.42], [b, b + 0.06], [-0.46, 0.46], darkSteel);
  for (const z of [[-0.3, -0.2], [0.2, 0.3]] as const) put(body, [-0.08, 0.08], [b + 0.06, 0.6], z, c.dark);
  put(body, [-0.46, 0.46], [0.6, 0.66], [-0.5, 0.5], c.base);
  put(body, [-0.44, 0.44], [0.66, 0.74], [-0.46, 0.48], sheet);
  put(body, [-0.3, 0.3], [0.74, 0.8], [-0.44, -0.32], white);
  put(body, [-0.44, 0.44], [0.74, 0.76], [0.2, 0.46], c.light);
  for (const x of [[-0.49, -0.46], [0.46, 0.49]] as const) {
    put(body, x, [0.82, 0.85], [-0.3, 0.3], frameGray);
    for (const z of [[-0.28, -0.25], [0.25, 0.28]] as const) put(body, x, [0.66, 0.82], z, frameGray);
  }
  for (const x of [[-0.42, -0.38], [0.38, 0.42]] as const) put(body, x, [0.66, 0.94], [-0.5, -0.47], frameGray);
  put(body, [-0.42, 0.42], [0.94, 0.98], [-0.5, -0.47], black);
};

/** Wall first-aid box: white door with a green cross, handle and hinges. */
const firstAidCabinet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.4], frameGray);
  put(body, [-0.47, 0.47], [0.03, 0.97], [0.4, 0.46], c.base);
  cross(body, 0, y0 + 0.52 * h, 0.17 * Math.min(w, h), 0.46 * d + skin, green);
  put(body, [0.36, 0.42], [0.42, 0.58], [0.46, 0.5], steel);
  for (const y of [[0.15, 0.22], [0.78, 0.85]] as const) put(body, [-0.5, -0.47], y, [0.4, 0.46], steel);
};

/** Medicine cabinet: glazed upper doors (frames only) over shelves of bottles and boxes, closed base. */
const medicineCabinet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const inside = rgb('#d9dde0');
  put(body, [-0.46, 0.46], [0.04, 0.97], [-0.5, -0.46], inside);
  for (const x of [[-0.5, -0.46], [0.46, 0.5]] as const) put(body, x, [0, 1], [-0.5, 0.46], c.base);
  put(body, [-0.46, 0.46], [0.97, 1], [-0.5, 0.46], c.base);
  put(body, [-0.46, 0.46], [0, 0.04], [-0.46, 0.4], c.dark);
  put(body, [-0.46, 0.46], [0.04, 0.44], [-0.46, 0.4], inside);
  for (const [x, hx] of [[[-0.46, -0.005], [-0.04, -0.02]], [[0.005, 0.46], [0.02, 0.04]]] as const) {
    put(body, x, [0.05, 0.43], [0.4, 0.46], c.base);
    put(body, hx, [0.32, 0.4], [0.46, 0.49], steel);
  }
  cross(body, 0.23 * w, y0 + 0.2 * h, 0.07 * Math.min(w, h), 0.46 * d + skin, green);
  put(body, [-0.46, 0.46], [0.44, 0.46], [-0.46, 0.46], c.base);
  for (const y of [0.63, 0.8]) put(body, [-0.46, 0.46], [y - 0.01, y], [-0.46, 0.3], frameGray);
  for (const x of [[-0.46, -0.005], [0.005, 0.46]] as const) {
    put(body, [x[0], x[0] + 0.04], [0.46, 0.97], [0.44, 0.48], c.base);
    put(body, [x[1] - 0.04, x[1]], [0.46, 0.97], [0.44, 0.48], c.base);
    for (const y of [[0.46, 0.48], [0.95, 0.97]] as const) put(body, [x[0] + 0.04, x[1] - 0.04], y, [0.44, 0.48], c.base);
  }
  const rb = Math.min(0.04 * w, 0.06 * d);
  const shelves: [number, [number, number, RGB][], [number, number, RGB][]][] = [
    [0.46, [[-0.34, 0.09, amber], [0.06, 0.07, blue]], [[-0.18, 0.05, white], [0.26, 0.06, white]]],
    [0.63, [[-0.3, 0.07, white], [0.3, 0.1, amber]], [[-0.08, 0.06, rgb('#e9d27a')], [0.12, 0.05, white]]],
    [0.8, [[-0.1, 0.08, green], [0.14, 0.06, amber]], [[-0.34, 0.07, white], [0.34, 0.05, rgb('#8fc1e0')]]],
  ];
  for (const [shelf, bottles, boxes] of shelves) {
    for (const [x, tall, tint] of bottles) body.prism([x * w, 0, -0.15 * d], 1, y0 + shelf * h, y0 + (shelf + tall) * h, rb, 6, tint);
    for (const [x, tall, tint] of boxes) put(body, [x - 0.07, x + 0.07], [shelf, shelf + tall], [-0.3, 0.05], tint);
  }
};

/** Three-panel folding screen standing in a zigzag: tube frame and fabric panels. */
const foldingScreen: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(0.015, 0.04 * d, 0.03 * w);
  const posts: Vec3[] = Array.from({ length: 4 }, (_, i) => [
    -0.5 * w + 1.5 * r + i * (w - 3 * r) / 3, 0, (i % 2 ? -1 : 1) * (0.5 * d - 1.5 * r),
  ]);
  for (const p of posts) {
    body.prism(p, 1, y0 + 0.03 * h, y0 + 0.97 * h, r, 8, frameGray);
    body.prism(p, 1, y0, y0 + 0.03 * h, 1.5 * r, 8, black);
  }
  for (let i = 0; i < 3; i++) {
    const [p, q] = [posts[i]!, posts[i + 1]!];
    const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const u: Vec3 = [(q[0] - p[0]) / length, 0, (q[2] - p[2]) / length];
    const mid: Vec3 = [(p[0] + q[0]) / 2, y0 + 0.52 * h, (p[2] + q[2]) / 2];
    body.orientedBox(mid, [u, [0, 1, 0], [-u[2], 0, u[0]]], [length / 2 - r, 0.42 * h, 0.3 * r], c.base);
    for (const y of [0.08, 0.96]) rod(body, [p[0], y0 + y * h, p[2]], [q[0], y0 + y * h, q[2]], 0.6 * r, frameGray);
  }
};

/** Wheelchair: large rear wheels, front casters, seat and back, armrests, footrests, push handles. */
const wheelchair: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const R = Math.min(0.3 * h, 0.3 * d);
  const tube = Math.min(0.012, 0.015 * h, 0.02 * w, 0.015 * d);
  for (const s of [-1, 1] as const) {
    const [inner, outer] = [s * 0.42 * w, s * Math.min(0.48 * w, 0.5 * w - 2 * skin)];
    body.prism([0, y0 + R, -0.08 * d], 0, Math.min(inner, outer), Math.max(inner, outer), R, 12, black);
    body.disc([outer + s * skin, y0 + R, -0.08 * d], 0, 0.8 * R, 12, rgb('#8a949a'), s);
    body.prism([0, y0 + R, -0.08 * d], 0, s < 0 ? -0.5 * w : 0.36 * w, s < 0 ? -0.36 * w : 0.5 * w, 0.12 * R, 6, steel);
    const x = s * 0.4 * w;
    rod(body, [x, y0 + 0.46 * h, -0.27 * d], [x, y0 + 0.95 * h, -0.27 * d], tube, steel);
    rod(body, [x, y0 + 0.95 * h, -0.27 * d], [x, y0 + 0.95 * h, -0.42 * d], 1.3 * tube, black);
    rod(body, [x, y0 + 0.46 * h, 0.3 * d], [s * 0.3 * w, y0 + 0.14 * h, 0.42 * d], tube, steel);
    const r = Math.min(0.06 * h, 0.05 * d);
    caster(body, s * 0.3 * w, 0.3 * d, y0, r);
    rod(body, [s * 0.3 * w, y0 + 2 * r, 0.3 * d], [s * 0.38 * w, y0 + 0.46 * h, 0.3 * d], tube, steel);
    put(body, s < 0 ? [-0.34, -0.04] : [0.04, 0.34], [0.12, 0.15], [0.36, 0.5], darkSteel);
    put(body, s < 0 ? [-0.42, -0.34] : [0.34, 0.42], [0.7, 0.74], [-0.2, 0.18], black);
    put(body, s < 0 ? [-0.39, -0.37] : [0.37, 0.39], [0.51, 0.7], [0.12, 0.15], steel);
  }
  put(body, [-0.38, 0.38], [0.46, 0.51], [-0.22, 0.3], c.base);
  put(body, [-0.38, 0.38], [0.51, 0.92], [-0.3, -0.25], c.base);
};

/** Column scale with sliding weights on two beams and a height rod. */
const medicalScale: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.03], [-0.5, 0.5], darkSteel);
  put(body, [-0.45, 0.45], [0.03, 0.04], [-0.05, 0.45], black);
  put(body, [-0.07, 0.07], [0.03, 0.7], [-0.42, -0.26], c.base);
  put(body, [-0.46, 0.46], [0.7, 0.78], [-0.38, -0.3], c.base);
  for (const [y, slider] of [[[0.715, 0.73], 0.14], [[0.745, 0.76], -0.2]] as const) {
    put(body, [-0.44, 0.44], y, [-0.3, -0.27], steel);
    for (let i = 0; i < 9; i++) body.face([(-0.4 + 0.1 * i) * w, y0 + y[1] * h - 0.004 * h, -0.27 * d + skin], [0.006 * w, 0.006 * h, 0], 2, 1, black);
    put(body, [slider - 0.03, slider + 0.03], [y[0] - 0.007, y[1] + 0.007], [-0.27, -0.22], black);
  }
  put(body, [0.44, 0.47], [0.715, 0.76], [-0.3, -0.27], alarm);
  put(body, [-0.02, 0.02], [0.78, 0.99], [-0.38, -0.34], steel);
  for (let i = 0; i < 6; i++) body.face([0, y0 + (0.8 + 0.03 * i) * h, -0.34 * d + skin], [0.03 * w, 0.003 * h, 0], 2, 1, black);
  put(body, [-0.02, 0.02], [0.9, 0.91], [-0.34, -0.05], steel);
};

/** Visual acuity chart: five rows of tumbling E, smaller and more numerous downwards, a red line. */
const eyeChart: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.5 - skin / d], c.base);
  const z = d / 2;
  const unit = Math.min(w, h);
  const rows: [number, number, number[]][] = [
    [0.82, 0.16, [0]], [0.63, 0.1, [1, 3]], [0.47, 0.075, [2, 0, 1]], [0.33, 0.055, [3, 1, 2, 0]], [0.2, 0.04, [0, 2, 3, 1, 2]],
  ];
  for (const [y, scale, turns] of rows) {
    const s = scale * unit;
    turns.forEach((turn, i) => tumblingE(body, (i - (turns.length - 1) / 2) * 1.6 * s, y0 + y * h, s, turn, z, black));
  }
  stroke(body, [-0.4 * w, y0 + 0.265 * h], [0.4 * w, y0 + 0.265 * h], 0.006 * h, z, alarm);
  stroke(body, [-0.2 * w, y0 + 0.08 * h], [0.2 * w, y0 + 0.08 * h], 0.012 * h, z, bone);
};

/** Stethoscope lying flat: chest piece, tubing loop, Y junction, binaurals and ear tips. */
const stethoscope: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const half = Math.min(0.004, 0.15 * h, 0.02 * w, 0.02 * d);
  const y = y0 + half;
  const rc = Math.min(0.09 * w, 0.11 * d, 2 * h);
  body.prism([0.22 * w, 0, 0.28 * d], 1, y0, y0 + 0.7 * h, rc, 10, steel);
  body.disc([0.22 * w, y0 + 0.7 * h + skin, 0.28 * d], 1, 0.8 * rc, 10, white, 1);
  const path = (points: [number, number][], tint: RGB, r = half) => {
    for (let i = 0; i < points.length - 1; i++) rod(body, [points[i]![0] * w, y, points[i]![1] * d], [points[i + 1]![0] * w, y, points[i + 1]![1] * d], r, tint);
  };
  // The tubing leaves the side of the chest piece at mid-height and drops to the floor.
  rod(body, [0.22 * w - rc, y0 + 0.4 * h, 0.28 * d], [-0.05 * w, y, 0.38 * d], half, c.base);
  path([[-0.05, 0.38], [-0.3, 0.22], [-0.34, -0.05], [-0.15, -0.15]], c.base);
  const ends: [number, number][] = [[0.28, -0.2], [0.3, -0.42]];
  path([[-0.15, -0.15], [0.05, -0.28], ends[0]!], steel, 0.7 * half);
  path([[-0.15, -0.15], [0.0, -0.4], ends[1]!], steel, 0.7 * half);
  for (const [x, z] of ends) body.prism([x * w, 0, z * d], 1, y0, y0 + 3 * half, 1.8 * half, 6, black);
};

/** Three medicine bottles side by side, caps and labels; one colour stripe per label. */
const pillBottles: Builder = ({ body }, { size, color }) => {
  const [w, h] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const rb = Math.min(0.13 * w, 0.28 * size[2]);
  const bottles: [number, number, RGB, RGB, RGB][] = [
    [-0.32, 0.78, c.base, white, alarm], [0, 1, white, alarm, blue], [0.32, 0.62, blue, white, green],
  ];
  for (const [x, tall, tint, cap, mark] of bottles) {
    const top = y0 + tall * h;
    body.prism([x * w, 0, 0], 1, y0, top - 0.18 * h, rb, 8, tint);
    body.prism([x * w, 0, 0], 1, top - 0.18 * h, top, 1.04 * rb, 8, cap);
    const z = rb * Math.cos(Math.PI / 8) + skin;
    body.face([x * w, top - 0.45 * h * tall, z], [0.7 * rb, 0.32 * h * tall, 0], 2, 1, tint === white ? rgb('#d6e6f2') : paper);
    body.face([x * w, top - 0.38 * h * tall, z + skin], [0.7 * rb, 0.06 * h, 0], 2, 1, mark);
  }
};

/** Bedside patient monitor: screen with three traces (ECG, pulse, breathing), keys, carrying handle. */
const patientMonitor: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.06, 0.88], [-0.5, 0.38], c.base);
  put(body, [-0.5, 0.5], [0.06, 0.24], [0.38, 0.44], c.dark);
  put(body, [-0.5, 0.5], [0.82, 0.88], [0.38, 0.44], c.dark);
  put(body, [-0.5, -0.44], [0.24, 0.82], [0.38, 0.44], c.dark);
  put(body, [0.2, 0.5], [0.24, 0.82], [0.38, 0.44], c.dark);
  put(lamp, [-0.44, 0.2], [0.24, 0.82], [0.36, 0.4], rgb('#3f7f8a'));
  const zg = 0.4 * d + skin;
  const line = Math.min(0.006, 0.015 * h);
  const ecg: [number, number][] = [[-0.42, 0], [-0.36, 0], [-0.33, 0.03], [-0.3, 0], [-0.28, -0.03], [-0.26, 0.12], [-0.24, -0.05], [-0.22, 0],
    [-0.16, 0.03], [-0.12, 0], [-0.02, 0], [0.01, 0.03], [0.04, 0], [0.06, -0.03], [0.08, 0.12], [0.1, -0.05], [0.12, 0], [0.18, 0]];
  const trace = (points: [number, number][], base: number, tint: RGB) => {
    for (let i = 0; i < points.length - 1; i++) {
      stroke(body, [points[i]![0] * w, y0 + (base + points[i]![1]) * h], [points[i + 1]![0] * w, y0 + (base + points[i + 1]![1]) * h], line, zg, tint);
    }
  };
  trace(ecg, 0.66, rgb('#6fe08a'));
  trace(Array.from({ length: 9 }, (_, i) => [-0.42 + 0.075 * i, 0.04 * Math.sin(i * Math.PI / 2)]), 0.46, rgb('#7fd8f0'));
  trace(Array.from({ length: 5 }, (_, i) => [-0.42 + 0.15 * i, 0.03 * Math.cos(i * Math.PI / 2)]), 0.32, hazard);
  const knob = Math.min(0.04 * w, 0.06 * h);
  body.prism([0.35 * w, y0 + 0.36 * h, 0], 2, 0.44 * d, 0.5 * d, knob, 8, darkSteel);
  for (const [y, tint] of [[0.72, alarm], [0.58, frameGray]] as const) body.face([0.35 * w, y0 + y * h, 0.44 * d + skin], [0.14 * w, 0.08 * h, 0], 2, 1, tint);
  for (const x of [[-0.4, -0.34], [0.34, 0.4]] as const) put(body, x, [0.88, 1], [-0.1, 0.1], darkSteel);
  put(body, [-0.4, 0.4], [0.95, 1], [-0.1, 0.1], darkSteel);
  for (const x of [[-0.45, -0.35], [0.35, 0.45]] as const) for (const z of [[-0.45, -0.35], [0.25, 0.35]] as const) put(body, x, [0, 0.06], z, black);
};

/** Wall defibrillator cabinet: lit sign on top, open frame showing the device with its heart sign. */
const defibrillator: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.3], c.base);
  put(body, [-0.5, 0.5], [0, 0.12], [0.3, 0.4], c.base);
  put(body, [-0.5, 0.5], [0.78, 0.82], [0.3, 0.4], c.base);
  for (const x of [[-0.5, -0.38], [0.38, 0.5]] as const) put(body, x, [0.12, 0.78], [0.3, 0.4], c.base);
  put(body, [0.4, 0.46], [0.4, 0.5], [0.4, 0.46], steel);
  put(lamp, [-0.46, 0.46], [0.84, 0.98], [0.3, 0.36], white);
  heart(body, 0, y0 + 0.91 * h, 0.1 * Math.min(w, h), 0.36 * d + skin, green);
  const device = rgb('#f2efe6');
  put(body, [-0.3, 0.3], [0.16, 0.7], [0.3, 0.37], device);
  put(body, [-0.12, 0.12], [0.7, 0.74], [0.32, 0.35], black);
  const zf = 0.37 * d + skin;
  heart(body, 0, y0 + 0.47 * h, 0.22 * Math.min(w, h), zf, alarm);
  const bolt = 0.025 * Math.min(w, h);
  stroke(body, [0.04 * w, y0 + 0.53 * h], [-0.03 * w, y0 + 0.46 * h], bolt, zf + skin, white);
  stroke(body, [-0.03 * w, y0 + 0.46 * h], [0.03 * w, y0 + 0.46 * h], bolt, zf + skin, white);
  stroke(body, [0.03 * w, y0 + 0.46 * h], [-0.04 * w, y0 + 0.38 * h], bolt, zf + skin, white);
  body.disc([0, y0 + 0.25 * h, zf], 2, 0.06 * Math.min(w, h), 8, green, 1);
};

/** Pedal bin for clinical waste: yellow body and lid, hinge, pedal, biohazard label. */
const medicalWasteBin: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0, 0.04], [-0.48, 0.46], c.dark);
  put(body, [-0.46, 0.46], [0.04, 0.88], [-0.46, 0.44], c.base);
  put(body, [-0.5, 0.5], [0.88, 0.96], [-0.48, 0.46], c.base);
  put(body, [-0.3, 0.3], [0.86, 0.92], [-0.5, -0.46], black);
  put(body, [-0.2, 0.2], [0, 0.05], [0.46, 0.5], steel);
  const z = 0.44 * d + skin;
  const cy = y0 + 0.58 * h;
  body.face([0, cy, z], [0.5 * w, 0.36 * h, 0], 2, 1, white);
  const s = 0.05 * Math.min(w, h);
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + 2 * Math.PI * k / 3;
    body.disc([1.1 * s * Math.cos(a), cy + 0.02 * h + 1.1 * s * Math.sin(a), z + skin], 2, s, 8, black, 1);
    body.disc([1.5 * s * Math.cos(a), cy + 0.02 * h + 1.5 * s * Math.sin(a), z + 2 * skin], 2, 0.55 * s, 8, white, 1);
  }
  body.disc([0, cy + 0.02 * h, z + 2 * skin], 2, 0.45 * s, 8, white, 1);
  stroke(body, [-0.15 * w, y0 + 0.44 * h], [0.15 * w, y0 + 0.44 * h], 0.02 * h, z + skin, black);
};

/** Examination lamp on a wheeled stand: arm over the top, dome head, light ring underneath. */
const examLamp: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const hub = starBase(body, size, darkSteel);
  const pole = Math.min(0.012, 0.04 * w, 0.04 * d);
  body.prism([0, 0, 0], 1, hub, y0 + 0.74 * h, pole, 8, steel);
  const rh = 0.2 * Math.min(w, d);
  const zh = 0.28 * d;
  const yh = y0 + 0.86 * h;
  const arm = Math.min(0.01, 0.8 * pole);
  rod(body, [0, y0 + 0.74 * h, 0], [0, y0 + 0.95 * h, 0.1 * d], arm, c.base);
  rod(body, [0, y0 + 0.95 * h, 0.1 * d], [0, yh + 0.06 * h, zh], arm, c.base);
  body.prism([0, 0, zh], 1, yh, yh + 0.06 * h, rh, 12, c.base, 0.4 * rh);
  body.prism([0, 0, zh], 1, yh - 0.015 * h, yh, rh, 12, c.dark);
  lamp.prism([0, 0, zh], 1, yh - 0.022 * h, yh - 0.015 * h, 0.85 * rh, 12, rgb('#fff4d6'));
};

/** Hand-wash basin on a pedestal: tiled splashback, elbow-lever tap, soap and towel dispensers. */
const handBasin: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  body.prism([0, 0, -0.15 * d], 1, y0, y0 + 0.64 * h, Math.min(0.14 * w, 0.2 * d), 8, white, Math.min(0.1 * w, 0.14 * d));
  put(body, [-0.5, 0.5], [0.64, 1], [-0.5, -0.42], c.base);
  put(body, [-0.48, 0.48], [0.64, 0.68], [-0.42, 0.42], white);
  put(body, [-0.48, 0.48], [0.68, 0.76], [0.34, 0.42], white);
  put(body, [-0.48, 0.48], [0.68, 0.76], [-0.42, -0.3], white);
  for (const x of [[-0.48, -0.4], [0.4, 0.48]] as const) put(body, x, [0.68, 0.76], [-0.3, 0.34], white);
  body.disc([0, y0 + 0.68 * h + skin, 0.02 * d], 1, Math.min(0.04 * w, 0.05 * d), 8, darkSteel, 1);
  const tap = Math.min(0.02 * w, 0.03 * d);
  body.prism([0, 0, -0.36 * d], 1, y0 + 0.76 * h, y0 + 0.84 * h, tap, 8, steel);
  rod(body, [0, y0 + 0.83 * h, -0.36 * d], [0, y0 + 0.83 * h, -0.1 * d], 0.6 * tap, steel);
  rod(body, [0, y0 + 0.83 * h, -0.1 * d], [0, y0 + 0.8 * h, -0.1 * d], 0.6 * tap, steel);
  rod(body, [0, y0 + 0.84 * h, -0.36 * d], [0.22 * w, y0 + 0.86 * h, -0.36 * d], 0.5 * tap, steel);
  put(body, [0.24, 0.4], [0.84, 0.96], [-0.42, -0.3], white);
  put(body, [0.3, 0.34], [0.82, 0.84], [-0.34, -0.3], black);
  body.face([0.32 * w, y0 + 0.91 * h, -0.3 * d + skin], [0.08 * w, 0.06 * h, 0], 2, 1, rgb('#e48fb0'));
  put(body, [-0.42, -0.18], [0.84, 0.98], [-0.42, -0.28], steel);
  put(body, [-0.36, -0.24], [0.79, 0.84], [-0.3, -0.29], paper);
  for (let i = 1; i < 4; i++) {
    body.face([0, y0 + (0.64 + 0.09 * i) * h, -0.42 * d + skin], [w, 0.004 * h, 0], 2, 1, c.dark);
  }
};

/** Treatment trolley: five drawers with coloured handles, rimmed top, glove box and kidney dish. */
const treatmentCart: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.04 * h, 0.05 * d, 0.05 * w);
  for (const x of [-0.4, 0.4]) for (const z of [-0.38, 0.38]) caster(body, x * w, z * d, y0, r);
  const b = 2 * r / h;
  put(body, [-0.46, 0.46], [b, 0.88], [-0.46, 0.42], c.base);
  put(body, [-0.48, 0.48], [0.88, 0.91], [-0.48, 0.46], white);
  put(body, [-0.48, 0.48], [0.91, 0.96], [-0.48, -0.44], white);
  for (const x of [[-0.48, -0.44], [0.44, 0.48]] as const) put(body, x, [0.91, 0.96], [-0.44, 0.46], white);
  const drawers: [[number, number], RGB][] = [
    [[0.08, 0.27], alarm], [[0.29, 0.45], hazard], [[0.47, 0.6], green], [[0.62, 0.74], blue], [[0.76, 0.86], frameGray],
  ];
  for (const [y, tint] of drawers) {
    put(body, [-0.44, 0.44], y, [0.42, 0.46], white);
    put(body, [-0.25, 0.25], [y[1] - 0.05, y[1] - 0.03], [0.46, 0.5], tint);
  }
  for (const z of [[-0.32, -0.28], [0.28, 0.32]] as const) put(body, [0.46, 0.48], [0.78, 0.82], z, darkSteel);
  put(body, [0.48, 0.5], [0.78, 0.82], [-0.32, 0.32], black);
  put(body, [-0.4, -0.1], [0.91, 0.97], [-0.3, -0.05], rgb('#7fb0d8'));
  body.face([-0.25 * w, y0 + 0.97 * h + skin, -0.175 * d], [0.16 * w, 0, 0.06 * d], 1, 1, white);
  put(body, [0.05, 0.35], [0.91, 0.93], [-0.1, 0.2], steel);
};

/** Wall X-ray viewer: two lit panes, a chest film with a swallowed key, a hand film. */
const xrayViewer: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.1], c.base);
  put(body, [-0.5, 0.5], [0, 0.14], [0.1, 0.48], c.base);
  put(body, [-0.5, 0.5], [0.92, 1], [0.1, 0.48], c.base);
  for (const x of [[-0.5, -0.46], [-0.02, 0.02], [0.46, 0.5]] as const) put(body, x, [0.14, 0.92], [0.1, 0.48], c.base);
  for (const x of [[-0.46, -0.02], [0.02, 0.46]] as const) put(lamp, x, [0.14, 0.92], [0.1, 0.2], rgb('#e8f4ff'));
  put(body, [0.36, 0.42], [0.05, 0.09], [0.48, 0.5], black);
  const film = rgb('#20262b');
  const zf = 0.2 * d + skin;
  const zb = zf + skin;
  for (const x of [-0.24, 0.24]) {
    body.face([x * w, y0 + 0.54 * h, zf], [0.36 * w, 0.68 * h, 0], 2, 1, film);
    put(body, [x - 0.02, x + 0.02], [0.86, 0.9], [0.2 + 2 * skin / d, 0.26], steel);
  }
  const at = (x: number, y: number): [number, number] => [x * w, y0 + y * h];
  const bw = 0.012 * Math.min(w, h);
  stroke(body, at(-0.24, 0.26), at(-0.24, 0.82), 2 * bw, zb, bone);
  for (const s of [-1, 1]) {
    stroke(body, at(-0.24 + 0.01 * s, 0.82), at(-0.24 + 0.13 * s, 0.84), bw, zb, bone);
    for (const y of [0.74, 0.64, 0.54, 0.44]) {
      stroke(body, at(-0.24 + 0.015 * s, y), at(-0.24 + 0.12 * s, y - 0.03), bw, zb, bone);
      stroke(body, at(-0.24 + 0.12 * s, y - 0.03), at(-0.24 + 0.15 * s, y - 0.1), bw, zb, bone);
    }
  }
  const key = 0.03 * Math.min(w, h);
  body.disc([-0.17 * w, y0 + 0.36 * h, zb + skin], 2, key, 8, white, 1);
  stroke(body, at(-0.17, 0.36), at(-0.11, 0.36), 0.6 * key, zb + skin, white);
  for (const x of [-0.13, -0.115]) stroke(body, at(x, 0.36), at(x, 0.33), 0.5 * key, zb + skin, white);
  body.face([0.24 * w, y0 + 0.38 * h, zb], [0.12 * w, 0.14 * h, 0], 2, 1, bone);
  for (const [x, top] of [[0.19, 0.74], [0.226, 0.8], [0.262, 0.78], [0.296, 0.7]] as const) stroke(body, at(x, 0.45), at(x, top), bw, zb, bone);
  stroke(body, at(0.18, 0.36), at(0.1, 0.52), bw, zb, bone);
  stroke(body, at(0.22, 0.31), at(0.22, 0.22), 2 * bw, zb, bone);
  stroke(body, at(0.26, 0.31), at(0.26, 0.22), 2 * bw, zb, bone);
};

/** Pair of forearm crutches leaning against the wall: tubes, grips, cuffs, rubber tips. */
const crutches: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(0.012, 0.06 * w, 0.04 * d);
  for (const x of [-0.25, 0.25]) {
    const foot: Vec3 = [x * w, y0 + 0.05 * h + 1.4 * r, 0.34 * d];
    const top: Vec3 = [x * w, y0 + 0.86 * h, -0.36 * d];
    const dir: Vec3 = [0, top[1] - foot[1], top[2] - foot[2]];
    // Rubber tip along the tube; its tilted bottom cap must not dip under the floor.
    const lowest = y0 + 1.4 * r * Math.abs(dir[2]) / Math.hypot(dir[1], dir[2]);
    const back = (foot[1] - lowest) / dir[1];
    body.tube([x * w, lowest, foot[2] - dir[2] * back], foot, 1.4 * r, 6, black);
    body.tube(foot, top, r, 6, c.base);
    const grip: Vec3 = [x * w, foot[1] + 0.6 * dir[1], foot[2] + 0.6 * dir[2]];
    body.tube(grip, [x * w, grip[1], grip[2] + 0.3 * d], 1.5 * r, 6, black);
    // Forearm cuff near the top: a U open towards the front, across the tube.
    const length = Math.hypot(dir[1], dir[2]);
    const a: Vec3 = [0, dir[1] / length, dir[2] / length];
    const f: Vec3 = [0, -a[2], a[1]];
    const at = (k: number, j: number, i = 0): Vec3 => [x * w + i, foot[1] + k * dir[1] + j * f[1], foot[2] + k * dir[2] + j * f[2]];
    const [band, cr, thick] = [Math.min(0.05, 0.05 * h), Math.min(0.035, 0.1 * d, 0.1 * w, 0.1 * h), 0.5 * r];
    body.orientedBox(at(0.93, 0), [[1, 0, 0], a, f], [cr + thick, band / 2, thick], darkSteel);
    for (const s of [-1, 1]) body.orientedBox(at(0.93, cr, s * cr), [[1, 0, 0], a, f], [thick, band / 2, cr], darkSteel);
  }
};

/** Medical oxygen cylinder on its trolley: green body, white shoulder, regulator with gauge and flowmeter. */
const oxygenCylinder: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const rw = Math.min(0.06 * h, 0.12 * d, 0.12 * w);
  for (const x of [[-0.48, -0.38], [0.38, 0.48]] as const) body.prism([0, y0 + rw, -0.5 * d + rw], 0, x[0] * w, x[1] * w, rw, 8, black);
  body.prism([0, y0 + rw, -0.5 * d + rw], 0, -0.38 * w, 0.38 * w, 0.25 * rw, 6, steel);
  put(body, [-0.3, 0.3], [0, 0.02], [0.2, 0.3], black);
  put(body, [-0.38, 0.38], [0.02, 0.05], [-0.4, 0.3], darkSteel);
  for (const x of [[-0.32, -0.28], [0.28, 0.32]] as const) put(body, x, [0.05, 0.9], [-0.42, -0.38], darkSteel);
  put(body, [-0.36, 0.36], [0.9, 0.94], [-0.44, -0.38], black);
  const rc = Math.min(0.3 * w, 0.3 * d);
  const zc = -0.05 * d;
  put(body, [-0.3, 0.3], [0.6, 0.64], [-0.38, (zc - 0.9 * rc) / d], black);
  body.prism([0, 0, zc], 1, y0 + 0.05 * h, y0 + 0.74 * h, rc, 12, c.base);
  body.prism([0, 0, zc], 1, y0 + 0.74 * h, y0 + 0.8 * h, rc, 12, white, 0.45 * rc);
  body.prism([0, 0, zc], 1, y0 + 0.8 * h, y0 + 0.83 * h, 0.3 * rc, 8, steel);
  slab(body, [-0.3 * rc, 0.3 * rc], [y0 + 0.83 * h, y0 + 0.89 * h], [zc - 0.3 * rc, zc + 0.3 * rc], steel);
  const gauge = 0.35 * rc;
  body.prism([0, y0 + 0.87 * h, 0], 2, zc + 0.3 * rc, zc + 0.6 * rc, gauge, 8, steel);
  body.disc([0, y0 + 0.87 * h, zc + 0.6 * rc + skin], 2, 0.8 * gauge, 8, white, 1);
  stroke(body, [0, y0 + 0.87 * h], [0.5 * gauge, y0 + 0.87 * h + 0.4 * gauge], 0.15 * gauge, zc + 0.6 * rc + 2 * skin, alarm);
  body.prism([0.45 * rc, 0, zc], 1, y0 + 0.89 * h, y0 + 0.96 * h, 0.15 * rc, 6, glass);
  body.prism([0.45 * rc, 0, zc], 1, y0 + 0.96 * h, y0 + 0.99 * h, 0.2 * rc, 6, green);
  slab(body, [0.3 * rc, 0.6 * rc], [y0 + 0.86 * h, y0 + 0.89 * h], [zc - 0.1 * rc, zc + 0.1 * rc], steel);
  const front = zc + rc * Math.cos(Math.PI / 12) + skin;
  body.face([0, y0 + 0.5 * h, front], [0.45 * rc, 0.14 * h, 0], 2, 1, white);
  stroke(body, [-0.15 * rc, y0 + 0.52 * h], [0.15 * rc, y0 + 0.52 * h], 0.015 * h, front + skin, darkSteel);
  const hose = Math.min(0.004, 0.02 * w);
  const tube = rgb('#8fd0b0');
  rod(body, [0.6 * rc, y0 + 0.875 * h, zc], [0.3 * w, y0 + 0.6 * h, 0.3 * d], hose, tube);
  rod(body, [0.3 * w, y0 + 0.6 * h, 0.3 * d], [0.12 * w, y0 + 0.45 * h, zc + rc + 2 * hose], hose, tube);
};

export const decorLot6Builders = {
  'hospital-bed': hospitalBed, 'iv-stand': ivStand, stretcher, 'first-aid-cabinet': firstAidCabinet,
  'medicine-cabinet': medicineCabinet, 'folding-screen': foldingScreen, wheelchair, 'medical-scale': medicalScale,
  'eye-chart': eyeChart, stethoscope, 'pill-bottles': pillBottles, 'patient-monitor': patientMonitor, defibrillator,
  'medical-waste-bin': medicalWasteBin, 'exam-lamp': examLamp, 'hand-basin': handBasin, 'treatment-cart': treatmentCart,
  'xray-viewer': xrayViewer, crutches, 'oxygen-cylinder': oxygenCylinder,
} satisfies Partial<Record<KitAssetId, Builder>>;
