import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, digit, fitted, glass, hazard, paper, rod, shades, skin, steel, stroke, tri, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 10 of the decor kit (docs/38): washrooms and building structure, beside the hand basin, the
 * safety shower, the pillar, the girder, the pipes and the ladder already in the kit. Same rules as
 * the rest of the kit (ADR 0045): front is +z, the entity box is centred on the origin, flat details
 * sit `skin` proud of their support, nothing floats. Glass is opaque and pale (or frames only).
 */

const ceramic = rgb('#f2f4f5');
const chrome = rgb('#b9c2c7');
const grout = rgb('#b4bec4');
const frosted = mix(glass, white, 0.55);
const sign = rgb('#2a5f9e');
const brass = rgb('#c98b12');

/** Bounds [a, b] mirrored to the left side when `side` is −1. */
const mirrored = (side: number, a: number, b: number) => (side > 0 ? [a, b] : [-b, -a]) as [number, number];

/** A white plate with two bars of "writing", facing +z, centred on (x, y). */
function plate(m: Mesher, x: number, y: number, z: number, lw: number, lh: number, ink: RGB = darkSteel) {
  m.face([x, y, z], [lw, lh, 0], 2, 1, white);
  for (const k of [-1, 1]) stroke(m, [x - 0.35 * lw, y + k * 0.2 * lh], [x + (k < 0 ? 0.35 : 0.1) * lw, y + k * 0.2 * lh], 0.12 * lh, z + skin, ink);
}

// ——— Washrooms ———

/** A horizontal oval ring: centre z, half width rx, reach rf to the front (+z) and rb to the back. */
interface Ring { y: number; z: number; rx: number; rf: number; rb: number }

/** Point `i` of `n` around a ring, scaled by `k` about its centre; angles from a0 to a1 (radians). */
function onRing(r: Ring, i: number, n: number, k = 1, a0 = 0, a1 = 2 * Math.PI): Vec3 {
  const a = a0 + (a1 - a0) * i / n;
  const s = Math.sin(a);
  return [k * r.rx * Math.cos(a), r.y, r.z + k * (s > 0 ? r.rf : r.rb) * s];
}

/** Side surface between two rings (scale k), facing out (or in when `inward`). */
function band(m: Mesher, lo: Ring, hi: Ring, n: number, color: RGB, k = 1, inward = false) {
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * 2 * Math.PI / n;
    const o: Vec3 = [Math.cos(a), 0, Math.sin(a)];
    m.quad(onRing(lo, i, n, k), onRing(lo, i + 1, n, k), onRing(hi, i + 1, n, k), onRing(hi, i, n, k), color, inward ? [-o[0], 0, -o[2]] : o);
  }
}

/** Flat annulus on a ring between scales k0 and k1, facing up (or down). */
function annulus(m: Mesher, r: Ring, n: number, k0: number, k1: number, color: RGB, up = true) {
  for (let i = 0; i < n; i++) m.quad(onRing(r, i, n, k0), onRing(r, i + 1, n, k0), onRing(r, i + 1, n, k1), onRing(r, i, n, k1), color, [0, up ? 1 : -1, 0]);
}

/** Close-coupled toilet: curved bowl on its pedestal, seat ring, lid raised against the cistern, dual flush, angle valve and hose. */
const toilet: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const n = 16;
  const ring = (fy: number, fz: number, sx: number, sf: number, sb: number): Ring => ({ y: y0 + fy * h, z: fz * d, rx: sx * w / 2, rf: sf * d, rb: sb * d });
  // Pedestal flaring at the floor, narrow neck, bowl bulging under the rim.
  const rings = [
    ring(0, 0, 0.62, 0.22, 0.2), ring(0.05, 0, 0.55, 0.19, 0.17), ring(0.2, 0.03, 0.58, 0.2, 0.2),
    ring(0.33, 0.08, 0.84, 0.3, 0.29), ring(0.44, 0.1, 0.95, 0.36, 0.32), ring(0.5, 0.1, 0.93, 0.35, 0.32),
  ];
  for (let j = 0; j + 1 < rings.length; j++) band(body, rings[j]!, rings[j + 1]!, n, c.base);
  const rim = rings[rings.length - 1]!;
  const ys = rim.y;
  // Inside of the bowl down to the water.
  const ki = 0.62;
  annulus(body, rim, n, ki, 1, c.base);
  const pool: Ring = { y: y0 + 0.38 * h, z: rim.z + 0.04 * d, rx: rim.rx, rf: rim.rf, rb: rim.rb };
  band(body, pool, rim, n, rgb('#e6ecee'), ki, true);
  const kw = 0.4;
  const water = rgb('#a9c9d6');
  for (let i = 0; i < n; i++) tri(body, [0, pool.y, pool.z], onRing(pool, i, n, kw), onRing(pool, i + 1, n, kw), water, [0, 1, 0]);
  // Rear deck from the pedestal to the cistern.
  body.hexahedron([
    [-0.22 * w, y0 + 0.2 * h, -0.42 * d], [0.22 * w, y0 + 0.2 * h, -0.42 * d], [-0.34 * w, ys, -0.48 * d], [0.34 * w, ys, -0.48 * d],
    [-0.22 * w, y0 + 0.2 * h, -0.05 * d], [0.22 * w, y0 + 0.2 * h, -0.05 * d], [-0.34 * w, ys, -0.12 * d], [0.34 * w, ys, -0.12 * d],
  ], c.base);
  // Seat ring, a little inside the rim.
  const seat = c.light;
  const st = Math.min(0.025 * h, 0.03);
  const yt = ys + st;
  const sr: Ring = { y: ys, z: rim.z, rx: 0.97 * rim.rx, rf: 0.97 * rim.rf, rb: 0.88 * rim.rb };
  const srTop: Ring = { ...sr, y: yt };
  band(body, sr, srTop, n, seat);
  band(body, sr, srTop, n, seat, 0.66, true);
  annulus(body, srTop, n, 0.66, 1, seat);
  // Cistern against the wall, its lid and the dual flush button.
  const tilt = 0.17;
  const lt = Math.min(0.02, 0.03 * d);
  const zh = sr.z - sr.rb;
  const room = h / 2 - 2 * skin - yt - lt * Math.sin(tilt);
  const L = Math.min(sr.rf + sr.rb, room / Math.cos(tilt));
  const zc = zh - L * Math.sin(tilt) - lt * Math.cos(tilt);
  const yTop = y0 + 0.95 * h;
  body.box([0, (ys + yTop) / 2, (zc - 0.5 * d) / 2], [0.9 * w, yTop - ys, zc + 0.5 * d], c.base);
  const lidTop = h / 2 - 2 * skin;
  body.box([0, (yTop + lidTop) / 2, (zc + 0.01 * d - 0.5 * d) / 2], [0.95 * w, lidTop - yTop, zc + 0.01 * d + 0.5 * d], c.light);
  for (const x of [-1, 1]) body.box([x * 0.035 * w, lidTop + skin / 2, (zc - 0.5 * d) / 2], [0.06 * w, skin, 0.12 * d], chrome);
  // Lid raised and leaning back against the cistern; its underside faces the room.
  const v: Vec3 = [0, Math.cos(tilt), -Math.sin(tilt)];
  const nrm: Vec3 = [0, Math.sin(tilt), Math.cos(tilt)];
  const base: Vec3 = [0, yt, zh];
  const lidAt = (p: number, q: number, t: number): Vec3 => [p, base[1] + v[1] * q + nrm[1] * t, base[2] + v[2] * q + nrm[2] * t];
  const lr = 0.95 * sr.rx;
  for (let i = 0; i < n; i++) {
    const a0 = 2 * Math.PI * i / n;
    const a1 = 2 * Math.PI * (i + 1) / n;
    const p = (a: number, t: number) => lidAt(lr * Math.cos(a), L / 2 + (L / 2) * Math.sin(a), t);
    tri(body, lidAt(0, L / 2, lt), p(a0, lt), p(a1, lt), seat, nrm);
    tri(body, lidAt(0, L / 2, 0), p(a1, 0), p(a0, 0), seat, [0, -nrm[1], -nrm[2]]);
    const am = (a0 + a1) / 2;
    body.quad(p(a0, 0), p(a1, 0), p(a1, lt), p(a0, lt), seat, [Math.cos(am), v[1] * Math.sin(am), v[2] * Math.sin(am)]);
  }
  for (const x of [-0.25, 0.25]) body.box([x * w, yt + 0.008, zh + 0.01], [0.06 * w, 0.016, 0.04 * d], chrome);
  // Bolt caps at the foot.
  for (const x of [-1, 1]) body.frustum([x * 0.38 * w, y0 + 0.01 * h, 0], [0.08 * w, 0.02 * h, 0.06 * d], [0.03 * w, 0.03 * d], c.light);
  // Angle valve out of the wall and the hose up to the cistern.
  const pr = Math.min(0.012, 0.03 * w, 0.03 * d);
  body.prism([-0.42 * w, y0 + 0.22 * h, 0], 2, -0.5 * d, -0.43 * d, 1.5 * pr, 8, chrome);
  rod(body, [-0.42 * w, y0 + 0.22 * h, -0.42 * d], [-0.42 * w, ys, -0.42 * d], 0.5 * pr, chrome);
};

/** Wall urinal: hooded ceramic bowl with a tall front opening, rounded belly and lip, drain, exposed chrome flush valve. */
const urinal: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const n = 12;
  const zw = -0.5 * d;
  const inner = rgb('#e3eaed');
  const t = Math.min(0.025, 0.1 * w, 0.1 * d);
  const ring = (fy: number, sx: number, sz: number): Ring => ({ y: y0 + fy * h, z: zw, rx: sx * w / 2, rf: sz * d, rb: 0 });
  const rings = [ring(0.06, 0.5, 0.42), ring(0.13, 0.84, 0.84), ring(0.27, 0.96, 0.98), ring(0.42, 1, 0.9), ring(0.56, 0.96, 0.78), ring(0.68, 0.9, 0.66), ring(0.75, 0.8, 0.5)];
  const lowJ = 2;
  const highJ = 5;
  const open = (i: number, j: number) => j >= lowJ && j < highJ && i >= 3 && i < 9;
  const at = (r: Ring, i: number, k = 0): Vec3 => {
    const a = Math.PI * i / n;
    return [(r.rx - k) * Math.cos(a), r.y, zw + (r.rf - k) * Math.sin(a)];
  };
  const out = (i: number): Vec3 => {
    const a = Math.PI * (i + 0.5) / n;
    return [Math.cos(a), 0, Math.sin(a)];
  };
  for (let j = 0; j + 1 < rings.length; j++) {
    const lo = rings[j]!;
    const hi = rings[j + 1]!;
    for (let i = 0; i < n; i++) {
      const o = out(i);
      if (!open(i, j)) body.quad(at(lo, i), at(lo, i + 1), at(hi, i + 1), at(hi, i), c.base, o);
      if (j >= lowJ && j < highJ && !open(i, j)) body.quad(at(lo, i, t), at(lo, i + 1, t), at(hi, i + 1, t), at(hi, i, t), inner, [-o[0], 0, -o[2]]);
    }
    // Back against the wall.
    body.quad([-lo.rx, lo.y, zw], [lo.rx, lo.y, zw], [hi.rx, hi.y, zw], [-hi.rx, hi.y, zw], c.dark, [0, 0, -1]);
  }
  // Cut edges of the opening: sides, lip and hood.
  for (let j = lowJ; j < highJ; j++) {
    const lo = rings[j]!;
    const hi = rings[j + 1]!;
    for (const [i, s] of [[3, -1], [9, 1]] as const) {
      const a = Math.PI * i / n;
      body.quad(at(lo, i), at(lo, i, t), at(hi, i, t), at(hi, i), c.light, [s * Math.sin(a), 0, -s * Math.cos(a)]);
    }
  }
  for (let i = 3; i < 9; i++) {
    const lip = rings[lowJ]!;
    const hood = rings[highJ]!;
    body.quad(at(lip, i), at(lip, i + 1), at(lip, i + 1, t), at(lip, i, t), c.light, [0, 1, 0]);
    body.quad(at(hood, i), at(hood, i + 1), at(hood, i + 1, t), at(hood, i, t), c.base, [0, -1, 0]);
  }
  // Inside: floor with its drain, ceiling of the hood, back face.
  const floor = rings[lowJ]!;
  const roof = rings[highJ]!;
  for (let i = 0; i < n; i++) {
    tri(body, [0, floor.y, zw], at(floor, i, t), at(floor, i + 1, t), inner, [0, 1, 0]);
    tri(body, [0, roof.y, zw], at(roof, i + 1, t), at(roof, i, t), inner, [0, -1, 0]);
  }
  body.disc([0, floor.y + skin, zw + 0.35 * floor.rf], 1, 0.12 * Math.min(floor.rx, floor.rf), 8, chrome, 1);
  for (let j = lowJ; j < highJ; j++) {
    const lo = rings[j]!;
    const hi = rings[j + 1]!;
    body.quad([-(lo.rx - t), lo.y, zw + skin], [lo.rx - t, lo.y, zw + skin], [hi.rx - t, hi.y, zw + skin], [-(hi.rx - t), hi.y, zw + skin], inner, [0, 0, 1]);
  }
  // Belly and top caps.
  const bottom = rings[0]!;
  const top = rings[rings.length - 1]!;
  for (let i = 0; i < n; i++) {
    tri(body, [0, bottom.y, zw], at(bottom, i + 1), at(bottom, i), c.base, [0, -1, 0]);
    tri(body, [0, top.y, zw], at(top, i), at(top, i + 1), c.base, [0, 1, 0]);
  }
  // Exposed flush valve: spud into the top, valve body, handle, supply back into the wall.
  const pr = Math.min(0.012, 0.04 * w, 0.04 * d);
  const zv = zw + 0.3 * d;
  const yv = y0 + 0.86 * h;
  body.prism([0, 0, zv], 1, top.y, yv - 0.03 * h, pr, 8, chrome);
  body.box([0, yv, zv], [0.14 * w, 0.06 * h, 0.12 * d], chrome);
  rod(body, [0.07 * w, yv, zv], [0.2 * w, yv - 0.02 * h, zv + 0.06 * d], 0.5 * pr, chrome);
  body.prism([0, 0, zv], 1, yv + 0.03 * h, y0 + 0.95 * h, pr, 8, chrome);
  body.prism([0, y0 + 0.95 * h, 0], 2, zw, zv + pr, pr, 8, chrome);
};

/** Double basin vanity: cabinet with four doors, stone top with two basins and taps, backsplash. */
const sinkCounter: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0, 0.04], [-0.46, 0.36], black);
  put(body, [-0.5, 0.5], [0.04, 0.82], [-0.5, 0.4], c.base);
  const zf = 0.4 * d + skin;
  for (let i = 0; i < 4; i++) {
    const x = (-0.375 + 0.25 * i) * w;
    body.face([x, y0 + 0.43 * h, zf], [0.24 * w, 0.74 * h, 0], 2, 1, c.light);
    body.face([x + (i % 2 ? -0.09 : 0.09) * w, y0 + 0.65 * h, zf + skin], [0.012 * w, 0.12 * h, 0], 2, 1, steel);
  }
  put(body, [-0.5, 0.5], [0.82, 0.86], [-0.5, 0.5], rgb('#e0e0dc'));
  put(body, [-0.5, 0.5], [0.86, 1], [-0.5, -0.46], rgb('#e0e0dc'));
  const top = y0 + 0.86 * h;
  const r = Math.min(0.15 * w, 0.28 * d);
  const t = Math.min(0.012, 0.15 * r);
  for (const x of [-0.25 * w, 0.25 * w]) {
    body.disc([x, top + skin, 0.06 * d], 1, r, 12, rgb('#c9d3d6'), 1);
    body.disc([x, top + 2 * skin, 0.06 * d], 1, 0.12 * r, 8, darkSteel, 1);
    body.prism([x, 0, -0.32 * d], 1, top, y0 + 0.95 * h, t, 8, chrome);
    rod(body, [x, y0 + 0.95 * h - t, -0.32 * d], [x, y0 + 0.95 * h - t, -0.14 * d], 0.7 * t, chrome);
    body.prism([x + 2.5 * t, 0, -0.32 * d], 1, top, y0 + 0.9 * h, 0.8 * t, 6, chrome);
  }
};

/** Toilet cubicle: two partitions on feet, front pilasters, closed door with its lock showing "occupied" in red when lit. */
const toiletCubicle: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const foot = Math.min(0.012, 0.01 * w, 0.02 * d);
  for (const side of [-1, 1]) {
    put(body, mirrored(side, 0.48, 0.5), [0.08, 0.95], [-0.5, 0.46], c.base);
    for (const z of [-0.4 * d, 0.38 * d]) body.prism([side * 0.49 * w, 0, z], 1, y0, y0 + 0.08 * h, foot, 6, chrome);
  }
  put(body, [-0.48, -0.4], [0.08, 0.95], [0.46, 0.5], c.base);
  put(body, [0.3, 0.48], [0.08, 0.95], [0.46, 0.5], c.base);
  const fd = Math.min(0.48, 0.5 - 4 * skin / d);
  put(body, [-0.4, 0.3], [0.1, 0.94], [fd - 0.02, fd], c.light);
  put(body, [-0.5, 0.5], [0.95, 0.97], [0.44, 0.5], steel);
  const zf = fd * d + skin;
  put(body, [0.2, 0.27], [0.47, 0.53], [fd, fd + skin / d], steel);
  lamp.face([0.235 * w, y0 + 0.51 * h, zf + skin], [0.05 * w, 0.015 * h, 0], 2, 1, alarm);
  body.face([0.235 * w, y0 + 0.485 * h, zf + skin], [0.02 * w, 0.01 * h, 0], 2, 1, darkSteel);
  put(body, [0.12, 0.19], [0.47, 0.49], [fd, fd + 2 * skin / d], steel);
  body.face([-0.05 * w, y0 + 0.8 * h, zf], [0.08 * w, 0.06 * h, 0], 2, 1, sign);
  body.disc([-0.05 * w, y0 + 0.815 * h, zf + skin], 2, 0.008 * Math.min(w, h), 8, white, 1);
  tri(body, [-0.065 * w, y0 + 0.78 * h, zf + skin], [-0.035 * w, y0 + 0.78 * h, zf + skin], [-0.05 * w, y0 + 0.805 * h, zf + skin], white, [0, 0, 1]);
};

/** Wall hand dryer: rounded housing, sensor window, outlet nozzle below, vents. */
const handDryer: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.2, 1], [-0.5, 0.2], c.base);
  put(body, [-0.46, 0.46], [0.24, 0.96], [0.2, 0.3], c.base);
  const zf = 0.3 * d + skin;
  body.face([0, y0 + 0.4 * h, zf], [0.3 * w, 0.08 * h, 0], 2, 1, black);
  for (let i = 0; i < 5; i++) {
    const y = y0 + (0.62 + 0.06 * i) * h;
    stroke(body, [-0.25 * w, y], [0.25 * w, y], 0.02 * h, zf, c.dark);
  }
  const r = Math.min(0.14 * w, 0.2 * d);
  body.prism([0, 0, 0], 1, y0 + 0.05 * h, y0 + 0.2 * h, r, 10, chrome, 0.8 * r);
};

/** Paper towel dispenser: housing with a level window, lock and a sheet hanging from the slot. */
const towelDispenser: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.1, 1], [-0.5, 0.4], c.base);
  const zf = 0.4 * d + skin;
  body.face([0, y0 + 0.65 * h, zf], [0.6 * w, 0.3 * h, 0], 2, 1, rgb('#6f8f9a'));
  body.face([0, y0 + 0.57 * h, zf + skin], [0.56 * w, 0.1 * h, 0], 2, 1, paper);
  body.disc([0, y0 + 0.9 * h, zf], 2, 0.03 * Math.min(w, h), 8, darkSteel, 1);
  body.face([0, y0 + 0.15 * h, zf], [0.7 * w, 0.03 * h, 0], 2, 1, black);
  put(body, [-0.3, 0.3], [0, 0.14], [0.1, 0.13], paper);
};

/** Wall soap dispenser: back plate, reservoir with its soap level, push button, spout. */
const soapDispenser: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.1, 1], [-0.5, -0.2], c.base);
  put(body, [-0.42, 0.42], [0.35, 0.95], [-0.2, 0.35], frosted);
  body.face([0, y0 + 0.5 * h, 0.35 * d + skin], [0.7 * w, 0.26 * h, 0], 2, 1, rgb('#e07a9a'));
  put(body, [-0.42, 0.42], [0.12, 0.35], [-0.2, 0.45], c.base);
  put(body, [-0.3, 0.3], [0.15, 0.3], [0.45, 0.5], c.dark);
  body.prism([0, 0, 0.2 * d], 1, y0, y0 + 0.12 * h, 0.08 * Math.min(w, d), 6, c.dark);
};

/** Shower: tray with its drain, tiled back and side walls, mixer and head, curtain on its rail half drawn. */
const showerStall: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.06], [-0.5, 0.5], ceramic);
  body.disc([0, y0 + 0.06 * h + skin, 0], 1, 0.05 * Math.min(w, d), 8, chrome, 1);
  const tile = rgb('#cfe3ea');
  put(body, [-0.5, 0.5], [0.06, 1], [-0.5, -0.47], tile);
  put(body, [-0.5, -0.47], [0.06, 1], [-0.47, 0.5], tile);
  const zb = -0.47 * d + skin;
  for (let i = 1; i < 5; i++) body.face([(-0.47 + 0.194 * i) * w, y0 + 0.53 * h, zb], [0.006 * w, 0.94 * h, 0], 2, 1, grout);
  for (let j = 1; j < 9; j++) body.face([0.015 * w, y0 + (0.06 + 0.104 * j) * h, zb + skin], [0.97 * w, 0.004 * h, 0], 2, 1, grout);
  const xs = -0.47 * w + skin;
  for (let j = 1; j < 9; j++) body.face([xs, y0 + (0.06 + 0.104 * j) * h, 0.015 * d], [0, 0.004 * h, 0.97 * d], 0, 1, grout);
  const m = Math.min(w, d);
  const pipe = Math.min(0.012, 0.03 * m);
  put(body, [0.12, 0.28], [0.45, 0.52], [-0.47, -0.4], chrome);
  body.prism([0.2 * w, y0 + 0.485 * h, 0], 2, -0.4 * d, -0.34 * d, 0.04 * m, 8, chrome);
  body.prism([0.2 * w, 0, -0.44 * d], 1, y0 + 0.52 * h, y0 + 0.86 * h, pipe, 8, chrome);
  rod(body, [0.2 * w, y0 + 0.86 * h, -0.44 * d], [0.2 * w, y0 + 0.86 * h, -0.3 * d], pipe, chrome);
  body.prism([0.2 * w, 0, -0.3 * d], 1, y0 + 0.83 * h, y0 + 0.86 * h - pipe, 0.07 * m, 10, chrome, 0.05 * m);
  // Curtain rail along the front and the side, the curtain gathered on the left in folds.
  const half = Math.min(0.008, 0.02 * m);
  const yr = y0 + 0.95 * h;
  rod(body, [-0.47 * w, yr, 0.45 * d], [0.5 * w - 1.5 * half, yr, 0.45 * d], half, chrome);
  rod(body, [0.5 * w - 1.5 * half, yr, 0.45 * d + half], [0.5 * w - 1.5 * half, yr, -0.47 * d], half, chrome);
  const folds = 6;
  const fw = 0.4 * w / folds;
  const amp = Math.min(0.5, Math.atan(0.035 * d / (fw / 2)));
  const cloth = Math.min(0.004, 0.01 * d);
  const top = yr - half;
  for (let i = 0; i < folds; i++) {
    const a = i % 2 ? amp : -amp;
    const cx = -0.47 * w + (i + 0.5) * fw;
    const len = fw / 2 / Math.cos(a);
    body.orientedBox([cx, (y0 + 0.1 * h + top) / 2, 0.45 * d], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]],
      [len, (top - y0 - 0.1 * h) / 2, cloth], c.base);
  }
};

/** Changing room bench: slatted seat on steel legs, shoe rack, back board with hooks, a towel, top shelf. */
const changingBench: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.48, -0.45], [0.45, 0.48]] as const) {
    for (const z of [[-0.44, -0.4], [0.4, 0.44]] as const) put(body, x, [0, 0.24], z, steel);
  }
  for (const z of [[-0.44, -0.16], [-0.14, 0.14], [0.16, 0.44]] as const) put(body, [-0.5, 0.5], [0.24, 0.26], z, wood);
  for (const z of [[-0.42, -0.1], [0.1, 0.42]] as const) put(body, [-0.45, 0.45], [0.06, 0.08], z, wood);
  for (const z of [[-0.44, -0.4], [0.4, 0.44]] as const) put(body, [-0.45, 0.45], [0.04, 0.06], z, steel);
  for (const x of [[-0.5, -0.45], [0.45, 0.5]] as const) put(body, x, [0, 0.94], [-0.5, -0.44], steel);
  put(body, [-0.45, 0.45], [0.26, 0.94], [-0.5, -0.44], c.base);
  put(body, [-0.5, 0.5], [0.94, 0.97], [-0.5, 0.1], wood);
  const half = Math.min(0.006, 0.02 * d);
  for (let i = 0; i < 6; i++) {
    const x = (-0.4 + 0.16 * i) * w;
    rod(body, [x, y0 + 0.78 * h, -0.44 * d], [x, y0 + 0.8 * h, -0.3 * d], half, steel);
  }
  put(body, [0.18, 0.3], [0.48, 0.79], [-0.32, -0.29], white);
};

/** Washroom sign: blue plate with the man and woman pictograms and a divider. */
const restroomSign: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.2], c.base);
  const z = 0.2 * d + skin;
  const s = Math.min(w, h);
  stroke(body, [0, y0 + 0.15 * h], [0, y0 + 0.85 * h], 0.02 * w, z, white);
  const man = -0.25 * w;
  body.disc([man, y0 + 0.75 * h, z], 2, 0.06 * s, 10, white, 1);
  body.face([man, y0 + 0.52 * h, z], [0.16 * w, 0.24 * h, 0], 2, 1, white);
  for (const k of [-1, 1]) stroke(body, [man + k * 0.04 * w, y0 + 0.4 * h], [man + k * 0.04 * w, y0 + 0.2 * h], 0.05 * w, z, white);
  const wo = 0.25 * w;
  body.disc([wo, y0 + 0.75 * h, z], 2, 0.06 * s, 10, white, 1);
  tri(body, [wo - 0.11 * w, y0 + 0.36 * h, z], [wo + 0.11 * w, y0 + 0.36 * h, z], [wo, y0 + 0.65 * h, z], white, [0, 0, 1]);
  for (const k of [-1, 1]) stroke(body, [wo + k * 0.035 * w, y0 + 0.36 * h], [wo + k * 0.035 * w, y0 + 0.2 * h], 0.04 * w, z, white);
};

// ——— Structure ———

/** H-section steel column: base plate with bolts, flanges and web, cap plate, hazard band, grid reference plate. */
const steelColumn: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.02], [-0.5, 0.5], c.dark);
  for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) body.prism([x * w, 0, z * d], 1, y0 + 0.02 * h, y0 + 0.03 * h, 0.05 * Math.min(w, d), 6, darkSteel);
  const ff = Math.min(0.48, 0.5 - 2.5 * skin / d);
  for (const z of [[-ff, -0.42], [0.42, ff]] as const) put(body, [-0.48, 0.48], [0.02, 0.98], z, c.base);
  put(body, [-0.03, 0.03], [0.02, 0.98], [-0.42, 0.42], c.base);
  put(body, [-0.5, 0.5], [0.98, 1], [-0.5, 0.5], c.dark);
  const zf = ff * d + skin;
  for (let i = 0; i < 4; i++) {
    const y = y0 + (0.05 + 0.025 * i) * h;
    body.face([0, y, zf], [0.96 * w, 0.025 * h, 0], 2, 1, i % 2 ? black : hazard);
  }
  body.face([0, y0 + 0.6 * h, zf], [0.7 * w, 0.06 * h, 0], 2, 1, white);
  digit(body, '1', -0.12 * w, y0 + 0.6 * h, 0.1 * w, 0.04 * h, 0.008 * h, zf + skin, black);
  digit(body, '2', 0.12 * w, y0 + 0.6 * h, 0.1 * w, 0.04 * h, 0.008 * h, zf + skin, black);
};

/** Lattice truss: top and bottom chords, end posts, zigzag diagonals. */
const trussBeam: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.9, 1], [-0.5, 0.5], c.base);
  put(body, [-0.5, 0.5], [0, 0.1], [-0.5, 0.5], c.base);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.47, 0.5), [0.1, 0.9], [-0.35, 0.35], c.dark);
  const half = Math.min(0.35 * d, 0.04 * h, 0.01 * w);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const xa = (-0.47 + 0.94 * i / n) * w;
    const xb = (-0.47 + 0.94 * (i + 1) / n) * w;
    const [ya, yb] = i % 2 ? [y0 + 0.95 * h, y0 + 0.05 * h] : [y0 + 0.05 * h, y0 + 0.95 * h];
    rod(body, [xa, ya, 0], [xb, yb, 0], half, c.dark);
  }
};

/** Straight rectangular duct: galvanised body, end flanges and a middle joint, access panel, airflow arrow and label. */
const ductStraight: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.46, 0.46], [0.05, 0.95], [-0.45, 0.45], c.base);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.46, 0.5), [0, 1], [-0.5, 0.5], c.dark);
  put(body, [-0.02, 0.02], [0.03, 0.97], [-0.47, 0.47], c.dark);
  const zf = 0.45 * d + skin;
  body.face([-0.25 * w, y0 + 0.5 * h, zf], [0.25 * w, 0.6 * h, 0], 2, 1, c.light);
  for (const x of [-0.36, -0.14]) for (const y of [0.24, 0.76]) body.disc([x * w, y0 + y * h, zf + skin], 2, 0.02 * Math.min(w, h), 6, darkSteel, 1);
  const ya = y0 + 0.5 * h;
  stroke(body, [0.12 * w, ya], [0.3 * w, ya], 0.08 * h, zf, black);
  tri(body, [0.3 * w, ya + 0.12 * h, zf], [0.3 * w, ya - 0.12 * h, zf], [0.38 * w, ya, zf], black, [0, 0, 1]);
  plate(body, 0.25 * w, y0 + 0.8 * h, zf, 0.2 * w, 0.12 * h);
};

/** Duct elbow: two square arms meeting at right angles, flanges at both ends, airflow arrows. */
const ductElbow: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.46, 0.45], [0.05, 0.95], [-0.45, -0.05], c.base);
  put(body, [0.05, 0.45], [0.05, 0.95], [-0.05, 0.46], c.base);
  put(body, [-0.5, -0.46], [0, 1], [-0.5, 0], c.dark);
  put(body, [0, 0.5], [0, 1], [0.46, 0.5], c.dark);
  const top = y0 + 0.95 * h + skin;
  const line = 0.05 * Math.min(w, d);
  body.face([-0.2 * w, top, -0.25 * d], [0.3 * w, 0, line], 1, 1, black);
  body.face([0.25 * w, top, 0.2 * d], [line, 0, 0.3 * d], 1, 1, black);
  plate(body, -0.2 * w, y0 + 0.5 * h, -0.05 * d + skin, 0.25 * w, 0.2 * h);
};

/** Sliding fire door leaf: red, vision panel, push bar, kick plates, fire door sign. Moves with door and slider signals. */
const fireDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.3, 0.3], c.base);
  for (const sz of [-1, 1] as const) {
    const z = sz * (0.3 * d + skin);
    body.face([0.2 * w, y0 + 0.7 * h, z], [0.24 * w, 0.32 * h, 0], 2, sz, darkSteel);
    body.face([0.2 * w, y0 + 0.7 * h, z + sz * skin], [0.2 * w, 0.28 * h, 0], 2, sz, frosted);
    body.face([0, y0 + 0.08 * h, z], [0.9 * w, 0.12 * h, 0], 2, sz, steel);
  }
  for (const x of [-0.35, 0.35]) put(body, [x - 0.03, x + 0.03], [0.43, 0.47], [0.3, 0.42], steel);
  body.prism([0, y0 + 0.45 * h, 0.44 * d], 0, -0.36 * w, 0.36 * w, Math.min(0.012, 0.06 * d, 0.01 * h), 8, chrome);
  plate(body, -0.2 * w, y0 + 0.75 * h, 0.3 * d + skin, 0.3 * w, 0.06 * h, alarm);
};

/** Guard rail section: three posts on base plates, top and middle rails, yellow toe board. */
const guardRail: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  for (const x of [[-0.5, -0.46], [-0.02, 0.02], [0.46, 0.5]] as const) {
    put(body, [Math.max(-0.5, x[0] - 0.02), Math.min(0.5, x[1] + 0.02)], [0, 0.02], [-0.5, 0.5], darkSteel);
    put(body, x, [0.02, 0.95], [-0.4, 0.4], c.base);
  }
  put(body, [-0.5, 0.5], [0.95, 1], [-0.5, 0.5], c.base);
  put(body, [-0.46, 0.46], [0.5, 0.54], [-0.3, 0.3], c.base);
  put(body, [-0.46, 0.46], [0.02, 0.12], [-0.1, 0.1], hazard);
};

/** Cage ladder against the wall: two stiles, rungs, wall brackets, hoops and vertical bars of the safety cage. */
const cageLadder: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const half = Math.min(0.015, 0.03 * w, 0.03 * d);
  const zl = -0.3 * d;
  for (const x of [-0.22 * w, 0.22 * w]) rod(body, [x, y0, zl], [x, h / 2, zl], half, c.base);
  const rungs = Math.max(4, Math.min(10, Math.round(h / 0.3)));
  for (let i = 1; i <= rungs; i++) {
    const y = y0 + (i - 0.5) * h / rungs;
    rod(body, [-0.22 * w + half, y, zl], [0.22 * w - half, y, zl], 0.6 * half, c.base);
  }
  for (const y of [0.15, 0.55, 0.95] as const) {
    for (const x of [[-0.25, -0.19], [0.19, 0.25]] as const) put(body, x, [y - 0.01, y + 0.01], [-0.5, -0.3 - half / d], c.dark);
  }
  // Safety cage: U hoops round the front from a third of the height, joined by five bars.
  const R = 0.45;
  const hoop: [number, number][] = [[-0.22, -0.3], [-R, -0.3], [-R, 0.15], [-0.22, R], [0.22, R], [R, 0.15], [R, -0.3], [0.22, -0.3]];
  const at = (k: number, y: number): Vec3 => [hoop[k]![0] * w, y, hoop[k]![1] * d];
  const ys = [0.35, 0.64, 0.93].map(f => y0 + f * h);
  for (const y of ys) for (let k = 0; k + 1 < hoop.length; k++) rod(body, at(k, y), at(k + 1, y), half, c.base);
  for (let k = 2; k < hoop.length - 2; k++) rod(body, at(k, ys[0]!), at(k, ys[ys.length - 1]!), 0.7 * half, c.base);
};

/** Floor grating panel: frame, bearing bars and cross bars. */
const floorGrating: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  for (const x of [[-0.5, -0.47], [0.47, 0.5]] as const) put(body, x, [0, 1], [-0.5, 0.5], c.dark);
  for (const z of [[-0.5, -0.47], [0.47, 0.5]] as const) put(body, [-0.47, 0.47], [0, 1], z, c.dark);
  for (let i = 1; i < 12; i++) {
    const x = -0.47 + 0.94 * i / 12;
    put(body, [x - 0.005, x + 0.005], [0, 1], [-0.47, 0.47], c.base);
  }
  for (let j = 1; j < 6; j++) {
    const z = -0.47 + 0.94 * j / 6;
    put(body, [-0.47, 0.47], [0.4, 0.9], [z - 0.006, z + 0.006], c.base);
  }
};

/** Dry riser inlet cabinet: red open box, vertical pipe, manifold, two capped inlets, sign. */
const dryRiser: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.42], c.base);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.46, 0.5), [0, 1], [-0.42, 0.5], c.base);
  put(body, [-0.46, 0.46], [0, 0.04], [-0.42, 0.5], c.base);
  put(body, [-0.46, 0.46], [0.82, 1], [-0.42, 0.44], c.base);
  plate(body, 0, y0 + 0.91 * h, 0.44 * d + skin, 0.7 * w, 0.12 * h);
  const m = Math.min(w, d);
  const r = 0.08 * m;
  body.prism([0, 0, -0.15 * d], 1, y0 + 0.04 * h, y0 + 0.5 * h, r, 10, darkSteel);
  body.prism([0, y0 + 0.5 * h, -0.15 * d], 0, -0.25 * w, 0.25 * w, r, 10, darkSteel);
  for (const x of [-0.2 * w, 0.2 * w]) {
    body.prism([x, y0 + 0.5 * h, 0], 2, -0.15 * d, 0.25 * d, 0.8 * r, 10, brass);
    body.prism([x, y0 + 0.5 * h, 0], 2, 0.25 * d, 0.38 * d, r, 10, black);
  }
};

/** Industrial window: steel frame and glazing bars, frosted panes, one pane tilted open, sill. */
const industrialWindow: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.06], [-0.5, 0.5], rgb('#9aa3a9'));
  for (const side of [-1, 1]) put(body, mirrored(side, 0.47, 0.5), [0.06, 1], [-0.3, 0.3], c.base);
  put(body, [-0.47, 0.47], [0.97, 1], [-0.3, 0.3], c.base);
  put(body, [-0.47, 0.47], [0.06, 0.09], [-0.3, 0.3], c.base);
  const cols = 4;
  const rows = 3;
  const xAt = (i: number) => -0.47 + 0.94 * i / cols;
  const yAt = (j: number) => 0.09 + 0.88 * j / rows;
  for (let i = 1; i < cols; i++) put(body, [xAt(i) - 0.008, xAt(i) + 0.008], [0.09, 0.97], [-0.25, 0.25], c.base);
  for (let j = 1; j < rows; j++) put(body, [-0.47, 0.47], [yAt(j) - 0.01, yAt(j) + 0.01], [-0.2, 0.2], c.base);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x: [number, number] = [xAt(i) + (i ? 0.008 : 0), xAt(i + 1) - (i + 1 < cols ? 0.008 : 0)];
      const y: [number, number] = [yAt(j) + (j ? 0.01 : 0), yAt(j + 1) - (j + 1 < rows ? 0.01 : 0)];
      if (i === 2 && j === 2) {
        // Tilted open about its bottom edge, leaning into the room.
        const len = (y[1] - y[0]) * h;
        const a = Math.min(0.35, Math.asin(Math.min(1, 0.35 * d / len)));
        const yb = y0 + y[0] * h;
        body.orientedBox([(x[0] + x[1]) / 2 * w, yb + Math.cos(a) * len / 2, Math.sin(a) * len / 2],
          [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]], [(x[1] - x[0]) / 2 * w, len / 2, 0.05 * d], frosted);
        continue;
      }
      put(body, x, y, [-0.05, 0.05], frosted);
    }
  }
};

export const decorLot10Builders = {
  toilet, urinal, 'sink-counter': sinkCounter, 'toilet-cubicle': toiletCubicle, 'hand-dryer': handDryer,
  'towel-dispenser': towelDispenser, 'soap-dispenser': soapDispenser, 'shower-stall': showerStall,
  'changing-bench': changingBench, 'restroom-sign': restroomSign, 'steel-column': steelColumn, 'truss-beam': trussBeam,
  'duct-straight': ductStraight, 'duct-elbow': ductElbow, 'fire-door': fireDoor, 'guard-rail': guardRail,
  'cage-ladder': cageLadder, 'floor-grating': floorGrating, 'dry-riser': dryRiser, 'industrial-window': industrialWindow,
} satisfies Partial<Record<KitAssetId, Builder>>;
