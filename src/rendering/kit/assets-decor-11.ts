import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, darkSteel, digit, fitted, glass, hazard, rod, shades, skin, steel, stroke, tri, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 10 bis of the decor kit, numbered lot 11 in docs/38: doors, airlocks and hatches. Two families:
 *
 * - Leaves (`door`, `slider`): the whole entity moves by the door's travel when its signal is on, so a
 *   leaf carries nothing that should stay put (no frame, no wall). They are drawn on both faces.
 * - Frames and openings (decor, `lamp`): they stay put around the leaf; their colliders
 *   (content/asset-kit `kitColliders`) leave the opening free for the robot.
 *
 * Same rules as the rest of the kit (ADR 0045): front is +z, the entity box is centred on the origin,
 * flat details sit `skin` proud of their support, nothing floats. Glass is opaque and frosted.
 */

const frosted = mix(glass, white, 0.55);
const chrome = rgb('#c3cbd0');
const brick = rgb('#a5533a');
const green = rgb('#3fbf6a');
const amber = rgb('#ffb020');
const sign = rgb('#2a5f9e');

/** Bounds [a, b] mirrored to the left side when `side` is −1. */
const mirrored = (side: number, a: number, b: number) => (side > 0 ? [a, b] : [-b, -a]) as [number, number];

/** Diagonal hazard stripes over the band x ∈ [x0, x1], y ∈ [y0, y1] in the plane z, facing `sz`. */
function chevrons(m: Mesher, x0: number, x1: number, y0: number, y1: number, z: number, sz: 1 | -1) {
  m.face([(x0 + x1) / 2, (y0 + y1) / 2, z], [x1 - x0, y1 - y0, 0], 2, sz, hazard);
  const slant = Math.min(y1 - y0, (x1 - x0) / 5);
  const band = Math.max(slant * 0.5, (x1 - x0) / 16);
  const zz = z + sz * skin;
  for (let s = x0 + band / 2; s + band + slant <= x1; s += 2 * band) {
    m.quad([s, y0, zz], [s + band, y0, zz], [s + band + slant, y1, zz], [s + slant, y1, zz], black, [0, 0, sz]);
  }
}

/** A white plate with two bars of "writing", facing +z, centred on (x, y). */
function plate(m: Mesher, x: number, y: number, z: number, lw: number, lh: number, ink: RGB = darkSteel) {
  m.face([x, y, z], [lw, lh, 0], 2, 1, white);
  for (const k of [-1, 1]) stroke(m, [x - 0.35 * lw, y + k * 0.2 * lh], [x + (k < 0 ? 0.35 : 0.1) * lw, y + k * 0.2 * lh], 0.12 * lh, z + skin, ink);
}

/** Triangular prism along z between z0 and z1 over the triangle (a, b, c) of the xy plane. */
function wedgeZ(m: Mesher, a: [number, number], b: [number, number], c: [number, number], z0: number, z1: number, color: RGB) {
  const pts = [a, b, c];
  tri(m, [a[0], a[1], z1], [b[0], b[1], z1], [c[0], c[1], z1], color, [0, 0, 1]);
  tri(m, [a[0], a[1], z0], [b[0], b[1], z0], [c[0], c[1], z0], color, [0, 0, -1]);
  for (let i = 0; i < 3; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % 3]!;
    const r = pts[(i + 2) % 3]!;
    let n: Vec3 = [q[1] - p[1], -(q[0] - p[0]), 0];
    if (n[0] * (r[0] - p[0]) + n[1] * (r[1] - p[1]) > 0) n = [-n[0], -n[1], 0];
    m.quad([p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], color, n);
  }
}

// ——— Leaves: they move with the door signal ———

/** Wooden door leaf: four raised panels on each face, lever handles and key rose. */
const woodenDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.3, 0.3], c.base);
  const half = Math.min(0.008, 0.06 * d, 0.05 * w);
  for (const sz of [-1, 1] as const) {
    const z: [number, number] = sz > 0 ? [0.3, 0.42] : [-0.42, -0.3];
    for (const x of [[-0.4, -0.04], [0.04, 0.4]] as const) for (const y of [[0.08, 0.42], [0.5, 0.92]] as const) put(body, x, y, z, c.light);
    put(body, [0.36, 0.44], [0.435, 0.5], sz > 0 ? [0.3, 0.38] : [-0.38, -0.3], steel);
    rod(body, [0.4 * w, y0 + 0.48 * h, sz * 0.43 * d], [0.25 * w, y0 + 0.48 * h, sz * 0.43 * d], half, steel);
    body.face([0.4 * w, y0 + 0.45 * h, sz * (0.38 * d + skin)], [0.012 * w, 0.01 * h, 0], 2, sz, black);
  }
};

/** Sliding glass door leaf: aluminium frame, frosted glass with a safety band, pull bars on stand-offs. */
const glassDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const side of [-1, 1]) put(body, mirrored(side, 0.44, 0.5), [0, 1], [-0.5, 0.5], c.base);
  for (const y of [[0, 0.08], [0.92, 1]] as const) put(body, [-0.44, 0.44], y, [-0.5, 0.5], c.base);
  put(body, [-0.44, 0.44], [0.08, 0.92], [-0.15, 0.15], frosted);
  const r = Math.min(0.012, 0.07 * d, 0.02 * w);
  for (const sz of [-1, 1] as const) {
    body.face([0, y0 + 0.55 * h, sz * (0.15 * d + skin)], [0.88 * w, 0.03 * h, 0], 2, sz, white);
    for (const y of [[0.4, 0.42], [0.62, 0.64]] as const) put(body, [-0.4, -0.36], y, sz > 0 ? [0.15, 0.35] : [-0.35, -0.15], c.dark);
    body.prism([-0.38 * w, 0, sz * 0.42 * d], 1, y0 + 0.36 * h, y0 + 0.68 * h, r, 8, chrome);
  }
};

/** Round vault door: thick disc, stepped face with bolt heads, hub, three-spoke wheel, combination dial, back plate. */
const vaultDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const R = 0.5 * Math.min(w, h);
  body.prism([0, 0, 0], 2, -0.3 * d, 0.2 * d, R, 20, c.base);
  body.prism([0, 0, 0], 2, 0.2 * d, 0.3 * d, 0.85 * R, 20, c.light);
  body.prism([0, 0, 0], 2, -0.5 * d, -0.3 * d, 0.7 * R, 16, darkSteel);
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4;
    body.disc([0.925 * R * Math.cos(a), 0.925 * R * Math.sin(a), 0.2 * d + skin], 2, 0.04 * R, 6, steel, 1);
  }
  body.prism([0, 0, 0], 2, 0.3 * d, 0.38 * d, 0.15 * R, 12, steel);
  const half = Math.min(0.02, 0.03 * R, 0.05 * d);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 3;
    const p: Vec3 = [0.5 * R * Math.cos(a), 0.5 * R * Math.sin(a), 0.4 * d];
    rod(body, p, [-p[0], -p[1], p[2]], half, chrome);
  }
  body.prism([0, 0.5 * R, 0], 2, 0.3 * d, 0.36 * d, 0.1 * R, 12, black);
  body.face([0, 0.565 * R, 0.36 * d + skin], [0.012 * R, 0.035 * R, 0], 2, 1, white);
};

/** Watertight bulkhead door leaf: rounded corners, six dogs, handwheel and porthole on each face. */
const bulkheadDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(0.12 * w, 0.12 * h);
  const t = 0.25 * d;
  body.box([0, 0, 0], [w, h - 2 * r, 2 * t], c.base);
  body.box([0, 0, 0], [w - 2 * r, h, 2 * t], c.base);
  for (const x of [-1, 1]) for (const y of [-1, 1]) body.prism([x * (w / 2 - r), y * (h / 2 - r), 0], 2, -t, t, r, 6, c.base);
  const half = Math.min(0.012, 0.04 * w, 0.06 * d);
  const R = Math.min(0.2 * w, 0.25 * h);
  const port = Math.min(0.13 * w, 0.15 * h);
  const yw = y0 + 0.5 * h;
  for (const sz of [-1, 1] as const) {
    const z = sz * t;
    // Dogs: short levers along both edges.
    for (const side of [-1, 1]) {
      for (const f of [0.3, 0.7]) {
        const y = y0 + f * h;
        body.box([side * 0.42 * w, y, z + sz * 0.06 * d], [0.08 * w, 0.03 * h, 0.12 * d], c.dark);
      }
    }
    // Porthole.
    body.prism([0, y0 + 0.8 * h, 0], 2, sz > 0 ? t : -0.32 * d, sz > 0 ? 0.32 * d : -t, port, 10, darkSteel);
    body.disc([0, y0 + 0.8 * h, sz * (0.32 * d + skin)], 2, 0.75 * port, 10, frosted, sz);
    // Handwheel: hub, rim of six bars, three spokes.
    body.prism([0, yw, 0], 2, sz > 0 ? t : -0.4 * d, sz > 0 ? 0.4 * d : -t, 0.25 * R, 8, c.dark);
    const zw = sz * 0.4 * d;
    const at = (k: number): Vec3 => [R * Math.cos(k * Math.PI / 3), yw + R * Math.sin(k * Math.PI / 3), zw];
    for (let k = 0; k < 6; k++) rod(body, at(k), at(k + 1), half, alarm);
    for (let k = 0; k < 3; k += 2) rod(body, at(k), at(k + 3), 0.8 * half, alarm);
  }
};

/** Airlock pressure door leaf: hazard chevrons, vision slot, two stiffeners, stencilled number. */
const airlockDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.3, 0.3], c.base);
  for (const sz of [-1, 1] as const) {
    const z = sz * (0.3 * d + skin);
    chevrons(body, -0.47 * w, 0.47 * w, y0 + 0.03 * h, y0 + 0.16 * h, z, sz);
    body.face([0, y0 + 0.72 * h, z], [0.5 * w, 0.12 * h, 0], 2, sz, darkSteel);
    body.face([0, y0 + 0.72 * h, z + sz * skin], [0.44 * w, 0.08 * h, 0], 2, sz, frosted);
    for (const x of [[-0.42, -0.36], [0.36, 0.42]] as const) put(body, x, [0.22, 0.95], sz > 0 ? [0.3, 0.45] : [-0.45, -0.3], c.dark);
  }
  const zf = 0.3 * d + skin;
  digit(body, '0', -0.07 * w, y0 + 0.4 * h, 0.1 * w, 0.12 * h, 0.025 * w, zf, darkSteel);
  digit(body, '2', 0.07 * w, y0 + 0.4 * h, 0.1 * w, 0.12 * h, 0.025 * w, zf, darkSteel);
};

/** Roller shutter curtain: horizontal slats, bottom bar with lock and pull handle on each face. */
const rollupDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.49, 0.49], [0.04, 0.99], [-0.25, 0.25], c.dark);
  const n = 14;
  for (let k = 0; k < n; k++) {
    const a = 0.04 + 0.96 * k / n + 0.006;
    const b = 0.04 + 0.96 * (k + 1) / n;
    put(body, [-0.5, 0.5], [a, b], [-0.35, 0.35], k % 2 ? c.light : c.base);
  }
  put(body, [-0.5, 0.5], [0, 0.04], [-0.45, 0.45], darkSteel);
  for (const sz of [-1, 1] as const) {
    put(body, [-0.06, 0.06], [0.05, 0.09], sz > 0 ? [0.35, 0.45] : [-0.45, -0.35], steel);
  }
  body.disc([0.3 * w, y0 + 0.02 * h, 0.45 * d + skin], 2, Math.min(0.012 * w, 0.015 * h), 8, black, 1);
};

/** Cell door of bars: frame, middle cross bar, seven round bars, lock box with keyhole. */
const cellBars: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const side of [-1, 1]) put(body, mirrored(side, 0.45, 0.5), [0, 1], [-0.5, 0.5], c.base);
  for (const y of [[0, 0.05], [0.95, 1]] as const) put(body, [-0.45, 0.45], y, [-0.5, 0.5], c.base);
  put(body, [-0.45, 0.45], [0.45, 0.5], [-0.4, 0.4], c.base);
  const r = Math.min(0.012, 0.3 * d, 0.015 * w);
  for (let i = 0; i < 7; i++) {
    const x = (-0.45 + 0.9 * (i + 1) / 8) * w;
    body.prism([x, 0, 0], 1, y0 + 0.05 * h, y0 + 0.95 * h, r, 8, c.light);
  }
  put(body, [0.25, 0.43], [0.42, 0.54], [-0.44, 0.44], darkSteel);
  for (const sz of [-1, 1] as const) body.face([0.34 * w, y0 + 0.47 * h, sz * (0.44 * d + skin)], [0.015 * w, 0.025 * h, 0], 2, sz, black);
};

/** Floor hatch lid: tread plate with diamond studs, recessed pull bar, two hinges on the back edge. */
const floorHatch: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.8], [-0.5, 0.5], c.base);
  for (const x of [[-0.35, -0.2], [0.2, 0.35]] as const) put(body, x, [0.8, 1], [-0.5, -0.4], darkSteel);
  const top = y0 + 0.8 * h + skin;
  // Pull bar pocket on the front right corner.
  const pocket = { x: [0.2, 0.42], z: [0.25, 0.42] };
  body.face([0.31 * w, top, 0.335 * d], [0.22 * w, 0, 0.17 * d], 1, 1, black);
  const half = Math.min(0.006, 0.08 * h, 0.01 * w);
  rod(body, [0.24 * w, top + half, 0.335 * d], [0.38 * w, top + half, 0.335 * d], half, steel);
  const n = 6;
  const s = 0.035;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const fx = -0.4 + 0.8 * (i + 0.5) / n;
      const fz = -0.35 + 0.75 * (j + 0.5) / n;
      if (fx + s > pocket.x[0]! && fz + s > pocket.z[0]!) continue;
      const cx = fx * w;
      const cz = fz * d;
      const sx = s * w;
      const sd = s * d;
      body.quad([cx, top, cz + sd], [cx + sx, top, cz], [cx, top, cz - sd], [cx - sx, top, cz], c.light, [0, 1, 0]);
    }
  }
};

/** Lift landing doors: two brushed steel leaves meeting at a seam, inset panels and a warning sticker each. */
const elevatorDoors: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.01, 0.01], [0.001, 0.999], [-0.3, 0.3], darkSteel);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.006, 0.5), [0, 1], [-0.4, 0.4], c.base);
  for (const sz of [-1, 1] as const) {
    for (const side of [-1, 1]) {
      const x = side * 0.253 * w;
      body.face([x, y0 + 0.5 * h, sz * (0.4 * d + skin)], [0.42 * w, 0.92 * h, 0], 2, sz, c.light);
      if (sz > 0) body.face([x, y0 + 0.42 * h, 0.4 * d + 2 * skin], [0.12 * w, 0.04 * h, 0], 2, 1, amber);
    }
  }
};

// ——— Frames and openings: they stay put ———

/** Door frame: jambs, head, architraves on both faces, three hinges, strike plate, threshold, number plate. */
const doorFrame: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const side of [-1, 1]) {
    put(body, mirrored(side, 0.42, 0.5), [0, 0.95], [-0.35, 0.35], c.base);
    for (const z of [[0.35, 0.45], [-0.45, -0.35]] as const) put(body, mirrored(side, 0.4, 0.5), [0, 0.93], z, c.light);
  }
  put(body, [-0.42, 0.42], [0.95, 1], [-0.35, 0.35], c.base);
  for (const z of [[0.35, 0.45], [-0.45, -0.35]] as const) put(body, [-0.5, 0.5], [0.93, 1], z, c.light);
  for (const f of [0.1, 0.5, 0.85]) put(body, [-0.42, -0.41], [f, f + 0.05], [0.2, 0.32], steel);
  put(body, [0.41, 0.42], [0.45, 0.5], [-0.05, 0.05], steel);
  put(body, [-0.42, 0.42], [0, 0.005], [-0.35, 0.35], steel);
  plate(body, 0, y0 + 0.965 * h, 0.45 * d + skin, 0.16 * w, 0.045 * h);
};

/** Airlock frame: thick jambs and head, chamfered corners, hazard bands, two beacons and a control box. */
const airlockFrame: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const side of [-1, 1]) put(body, mirrored(side, 0.35, 0.5), [0, 0.86], [-0.5, 0.4], c.base);
  put(body, [-0.5, 0.5], [0.86, 1], [-0.5, 0.4], c.base);
  const yh = y0 + 0.86 * h;
  const ch = Math.min(0.1 * w, 0.12 * h);
  for (const side of [-1, 1]) {
    const x = side * 0.35 * w;
    wedgeZ(body, [x, yh], [x, yh - ch], [x + side * -ch, yh], -0.5 * d, 0.4 * d, c.dark);
  }
  const zf = 0.4 * d + skin;
  for (const side of [-1, 1]) {
    const [a, b] = mirrored(side, 0.37, 0.48);
    chevrons(body, a * w, b * w, y0 + 0.03 * h, y0 + 0.13 * h, zf, 1);
    chevrons(body, a * w, b * w, y0 + 0.7 * h, y0 + 0.8 * h, zf, 1);
  }
  // Beacons on the head front.
  const r = Math.min(0.05 * w, 0.05 * h, 0.25 * d);
  for (const x of [-0.42 * w, 0.42 * w]) {
    body.prism([x, y0 + 0.93 * h, 0], 2, 0.4 * d, 0.44 * d, 1.2 * r, 10, darkSteel);
    lamp.prism([x, y0 + 0.93 * h, 0], 2, 0.44 * d, 0.5 * d, r, 10, amber, 0.8 * r);
  }
  plate(body, 0, y0 + 0.93 * h, zf, 0.3 * w, 0.05 * h, alarm);
  // Control box on the right jamb.
  put(body, [0.38, 0.47], [0.38, 0.52], [0.4, 0.46], c.dark);
  const zc = 0.46 * d + skin;
  body.face([0.425 * w, y0 + 0.48 * h, zc], [0.07 * w, 0.04 * h, 0], 2, 1, black);
  lamp.disc([0.425 * w, y0 + 0.415 * h, zc], 2, 0.018 * Math.min(w, h), 8, green, 1);
};

/** Airlock cycle panel: housing, pressure dial, cycle button, status bar that lights. */
const airlockPanel: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.2], c.base);
  const zf = 0.2 * d + skin;
  chevrons(body, -0.45 * w, 0.45 * w, y0 + 0.03 * h, y0 + 0.1 * h, zf, 1);
  const s = Math.min(w, h);
  body.disc([0, y0 + 0.6 * h, zf], 2, 0.28 * s, 16, white, 1);
  stroke(body, [0, y0 + 0.6 * h], [0.18 * s, y0 + 0.6 * h + 0.12 * s], 0.025 * s, zf + skin, alarm);
  body.disc([0, y0 + 0.6 * h, zf + 2 * skin], 2, 0.04 * s, 8, black, 1);
  body.prism([0, y0 + 0.24 * h, 0], 2, 0.2 * d, 0.45 * d, 0.1 * s, 12, darkSteel);
  body.prism([0, y0 + 0.24 * h, 0], 2, 0.45 * d, 0.5 * d, 0.08 * s, 12, green);
  lamp.face([0, y0 + 0.92 * h, zf], [0.7 * w, 0.06 * h, 0], 2, 1, amber);
};

/** Badge reader: slim housing, black reading pad with the contactless arcs, LED bar that lights. */
const badgeReader: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.3], c.base);
  const zf = 0.3 * d + skin;
  body.face([0, y0 + 0.45 * h, zf], [0.8 * w, 0.6 * h, 0], 2, 1, black);
  const s = Math.min(w, h);
  for (let k = 0; k < 3; k++) {
    const rr = (0.12 + 0.1 * k) * s;
    const yc = y0 + 0.35 * h;
    stroke(body, [-0.15 * s, yc + rr], [0, yc + rr * 1.15], 0.04 * s, zf + skin, white);
    stroke(body, [0, yc + rr * 1.15], [0.15 * s, yc + rr], 0.04 * s, zf + skin, white);
  }
  lamp.face([0, y0 + 0.88 * h, zf], [0.6 * w, 0.05 * h, 0], 2, 1, green);
};

/** Door intercom: speaker grille, camera lens, call button, name label. */
const intercom: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.3], c.base);
  const zf = 0.3 * d + skin;
  const s = Math.min(w, h);
  const cam = Math.min(0.16 * s, 0.1 * h);
  body.disc([0, y0 + 0.82 * h, zf], 2, cam, 12, black, 1);
  body.disc([0, y0 + 0.82 * h, zf + skin], 2, 0.45 * cam, 8, rgb('#2a4f7a'), 1);
  for (let i = 0; i < 5; i++) {
    const y = y0 + (0.5 + 0.035 * i) * h;
    stroke(body, [-0.3 * w, y], [0.3 * w, y], 0.02 * h, zf, c.dark);
  }
  plate(body, 0, y0 + 0.34 * h, zf, 0.7 * w, 0.08 * h);
  body.prism([0, y0 + 0.16 * h, 0], 2, 0.3 * d, 0.48 * d, 0.14 * s, 12, steel);
};

/** Strip curtain: header rail and overlapping PVC strips, the robot passes through. */
const stripCurtain: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0.95, 1], [-0.5, 0.5], darkSteel);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = -0.5 + i / n - (i ? 0.01 : 0);
    const b = -0.5 + (i + 1) / n + (i + 1 < n ? 0.01 : 0);
    put(body, [a, b], [0.02, 0.95], i % 2 ? [0, 0.2] : [-0.2, 0], i % 2 ? c.base : c.light);
  }
};

/** Door threshold ramp: sloped aluminium strip with anti-slip grooves. */
const doorThreshold: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const yt = h / 2 - skin;
  const corners: Vec3[] = [];
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? w / 2 : -w / 2;
    const up = (i & 2) !== 0;
    const front = (i & 4) !== 0;
    corners.push([x, up ? yt : y0, (front ? 1 : -1) * (up ? 0.2 : 0.5) * d]);
  }
  body.hexahedron(corners, c.base);
  for (const f of [-0.12, 0, 0.12]) body.face([0, yt + skin, f * d], [0.96 * w, 0, 0.03 * d], 1, 1, c.dark);
};

/** Rubber door wedge: sloped top with three ribs. */
const doorWedge: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const low = 0.15 * h;
  const corners: Vec3[] = [];
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? w / 2 : -w / 2;
    const front = (i & 4) !== 0;
    const y = i & 2 ? y0 + (front ? low : h) : y0;
    corners.push([x, y, front ? d / 2 : -d / 2]);
  }
  body.hexahedron(corners, c.base);
  // Ribs across the slope, lifted `skin` along its normal.
  const slope = (h - low) / d;
  const len = Math.hypot(1, slope);
  const n: Vec3 = [0, 1 / len, slope / len];
  for (const f of [-0.25, 0, 0.25]) {
    const z0 = (f - 0.04) * d;
    const z1 = (f + 0.04) * d;
    const y = (z: number) => y0 + low + (h - low) * (0.5 - z / d);
    const lift = (p: Vec3): Vec3 => [p[0] + n[0] * skin, p[1] + n[1] * skin, p[2] + n[2] * skin];
    body.quad(lift([-0.45 * w, y(z1), z1]), lift([0.45 * w, y(z1), z1]), lift([0.45 * w, y(z0), z0]), lift([-0.45 * w, y(z0), z0]), c.dark, n);
  }
};

/** Bricked-up doorway: old frame, brick infill with staggered courses, red cross sprayed on it. */
const brickedDoorway: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const side of [-1, 1]) put(body, mirrored(side, 0.42, 0.5), [0, 0.94], [-0.5, 0.5], wood);
  put(body, [-0.5, 0.5], [0.94, 1], [-0.5, 0.5], wood);
  put(body, [-0.42, 0.42], [0, 0.94], [-0.3, 0.3], c.light);
  const zf = 0.3 * d + skin;
  const rows = 12;
  const per = 4;
  const gx = 0.006;
  const gy = 0.006;
  for (let j = 0; j < rows; j++) {
    const ya = 0.94 * j / rows + gy;
    const yb = 0.94 * (j + 1) / rows - gy;
    const shift = j % 2 ? 0.5 : 0;
    for (let i = -1; i <= per; i++) {
      const a = Math.max(-0.42 + gx, -0.42 + 0.84 * (i + shift) / per + gx);
      const b = Math.min(0.42 - gx, -0.42 + 0.84 * (i + 1 + shift) / per - gx);
      if (b - a < 0.02) continue;
      body.face([(a + b) / 2 * w, y0 + (ya + yb) / 2 * h, zf], [(b - a) * w, (yb - ya) * h, 0], 2, 1, j % 3 === 1 && i === 1 ? c.dark : brick);
    }
  }
  for (const k of [-1, 1]) stroke(body, [-0.3 * w, y0 + (0.47 - k * 0.3) * h], [0.3 * w, y0 + (0.47 + k * 0.3) * h], 0.04 * w, zf + skin, alarm);
};

/** Pass-through hatch: wall frame, counter shelf on two brackets, frosted shutter half raised, bell, sign. */
const passThroughHatch: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const side of [-1, 1]) put(body, mirrored(side, 0.42, 0.5), [0.16, 1], [-0.5, 0.2], c.base);
  put(body, [-0.42, 0.42], [0.86, 1], [-0.5, 0.2], c.base);
  put(body, [-0.42, 0.42], [0.16, 0.86], [-0.5, -0.45], darkSteel);
  put(body, [-0.5, 0.5], [0.1, 0.16], [-0.5, 0.5], wood);
  const half = Math.min(0.008, 0.02 * w, 0.02 * h);
  for (const x of [-0.3, 0.3]) {
    put(body, [x - 0.02, x + 0.02], [0, 0.1], [-0.5, -0.42], steel);
    rod(body, [x * w, y0 + 2 * half, -0.42 * d], [x * w, y0 + 0.1 * h - half, 0.3 * d], half, steel);
  }
  put(body, [-0.42, 0.42], [0.5, 0.86], [-0.12, -0.06], frosted);
  put(body, [-0.42, 0.42], [0.49, 0.53], [-0.13, -0.05], c.dark);
  const top = y0 + 0.16 * h;
  const r = Math.min(0.05 * w, 0.1 * h, 0.08 * d);
  body.prism([0.25 * w, 0, 0.3 * d], 1, top, top + 0.15 * r, 1.1 * r, 10, black);
  body.prism([0.25 * w, 0, 0.3 * d], 1, top + 0.15 * r, top + 0.8 * r, r, 10, chrome, 0.4 * r);
  plate(body, 0, y0 + 0.93 * h, 0.2 * d + skin, 0.5 * w, 0.1 * h, sign);
};

/** Lift landing surround: steel jambs and head, floor indicator with lit arrow, call buttons that light. */
const elevatorLanding: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const side of [-1, 1]) put(body, mirrored(side, 0.3125, 0.5), [0, 0.84], [-0.5, 0.4], c.base);
  put(body, [-0.5, 0.5], [0.84, 1], [-0.5, 0.4], c.base);
  put(body, [-0.3125, 0.3125], [0, 0.004], [-0.4, 0.4], darkSteel);
  const zf = 0.4 * d + skin;
  // Floor indicator on the head.
  body.face([0, y0 + 0.92 * h, zf], [0.2 * w, 0.08 * h, 0], 2, 1, black);
  digit(body, '3', -0.03 * w, y0 + 0.92 * h, 0.04 * w, 0.05 * h, 0.008 * w, zf + skin, amber);
  const ya = y0 + 0.92 * h;
  lamp.quad([0.03 * w, ya - 0.02 * h, zf + skin], [0.07 * w, ya - 0.02 * h, zf + skin], [0.05 * w, ya + 0.025 * h, zf + skin], [0.05 * w, ya + 0.025 * h, zf + skin], amber, [0, 0, 1]);
  // Call panel on the right jamb.
  put(body, [0.36, 0.45], [0.36, 0.5], [0.4, 0.45], steel);
  const zc = 0.45 * d + skin;
  for (const [f, up] of [[0.455, 1], [0.405, -1]] as const) {
    const y = y0 + f * h;
    const x = 0.405 * w;
    const s = Math.min(0.025 * w, 0.02 * h);
    lamp.disc([x, y, zc], 2, s, 10, amber, 1);
    tri(body, [x - 0.5 * s, y - up * 0.35 * s, zc + skin], [x + 0.5 * s, y - up * 0.35 * s, zc + skin], [x, y + up * 0.45 * s, zc + skin], black, [0, 0, 1]);
  }
};

export const decorLot11Builders = {
  'wooden-door': woodenDoor, 'glass-door': glassDoor, 'vault-door': vaultDoor, 'bulkhead-door': bulkheadDoor,
  'airlock-door': airlockDoor, 'rollup-door': rollupDoor, 'cell-bars': cellBars, 'floor-hatch': floorHatch,
  'elevator-doors': elevatorDoors, 'door-frame': doorFrame, 'airlock-frame': airlockFrame, 'airlock-panel': airlockPanel,
  'badge-reader': badgeReader, intercom, 'strip-curtain': stripCurtain, 'door-threshold': doorThreshold,
  'door-wedge': doorWedge, 'bricked-doorway': brickedDoorway, 'pass-through-hatch': passThroughHatch,
  'elevator-landing': elevatorLanding,
} satisfies Partial<Record<KitAssetId, Builder>>;
