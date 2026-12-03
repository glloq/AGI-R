import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, copper, darkSteel, fitted, hazard, rod, shades, skin, steel, stroke, tri, white,
  type Builder,
} from './parts';

/*
 * Lot 9 of the decor kit (docs/38): robotics and AI, beside the robot arm, the old robot, the
 * charging dock and the AGI-R console already in the kit. Same rules as the rest of the kit
 * (ADR 0045): front is +z, the entity box is centred on the origin, flat details sit `skin` proud
 * of their support, nothing floats. Screens carry bars, not readable text.
 */

const cyan = rgb('#4fd1e0');
const green = rgb('#2e9e5b');
const amber = rgb('#e0a030');
const blue = rgb('#2a5f9e');
const orange = rgb('#e8742b');
const screen = rgb('#1f3d4a');

/** A white sticker with two bars of "writing", facing +z, centred on (x, y). */
function sticker(m: Mesher, x: number, y: number, z: number, lw: number, lh: number) {
  m.face([x, y, z], [lw, lh, 0], 2, 1, white);
  for (const k of [-1, 1]) stroke(m, [x - 0.35 * lw, y + k * 0.2 * lh], [x + (k < 0 ? 0.35 : 0.1) * lw, y + k * 0.2 * lh], 0.12 * lh, z + skin, darkSteel);
}

/** Warning triangle (black, yellow inside, black bar) facing +z, side `s`, centred on (x, y). */
function warning(m: Mesher, x: number, y: number, z: number, s: number) {
  const corner = (k: number, r: number): Vec3 => [x + r * Math.cos(Math.PI / 2 + k * 2 * Math.PI / 3), y + r * Math.sin(Math.PI / 2 + k * 2 * Math.PI / 3), z];
  tri(m, corner(0, s), corner(1, s), corner(2, s), black, [0, 0, 1]);
  const inner = (k: number): Vec3 => { const p = corner(k, 0.7 * s); p[2] = z + skin; return p; };
  tri(m, inner(0), inner(1), inner(2), hazard, [0, 0, 1]);
  stroke(m, [x, y + 0.25 * s], [x, y - 0.1 * s], 0.1 * s, z + 2 * skin, black);
}

/** Bounds [a, b] mirrored to the left side when `side` is −1. */
const mirrored = (side: number, a: number, b: number) => (side > 0 ? [a, b] : [-b, -a]) as [number, number];

/** Robot cell fence panel: yellow posts on foot plates, wire mesh in a frame, a warning plate. */
const safetyFence: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const side of [-1, 1]) {
    put(body, mirrored(side, 0.42, 0.5), [0, 0.01], [-0.5, 0.5], darkSteel);
    put(body, mirrored(side, 0.46, 0.5), [0.01, 1], [-0.5, 0.5], hazard);
  }
  for (const y of [[0.08, 0.11], [0.94, 0.97]] as const) put(body, [-0.46, 0.46], y, [-0.3, 0.3], c.base);
  for (let i = 1; i < 10; i++) {
    const x = -0.46 + 0.092 * i;
    put(body, [x - 0.003, x + 0.003], [0.11, 0.94], [-0.1, 0.1], c.dark);
  }
  for (let j = 1; j < 8; j++) {
    const y = 0.11 + 0.104 * j;
    put(body, [-0.46, 0.46], [y - 0.002, y + 0.002], [-0.2, 0.2], c.dark);
  }
  put(body, [-0.15, 0.15], [0.55, 0.75], [0.2, 0.3], hazard);
  warning(body, 0, y0 + 0.65 * h, 0.3 * d + skin, 0.08 * Math.min(w, h));
};

/** Autonomous mobile robot: low body on wheels, bumpers, rubber deck, lidar, emergency stop, status strip. */
const agv: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.16 * h, 0.12 * d, 0.12 * w);
  for (const side of [-1, 1]) for (const z of [-0.25 * d, 0.25 * d]) body.prism([0, y0 + r, z], 0, side * 0.44 * w, side * 0.5 * w, r, 10, black);
  put(body, [-0.44, 0.44], [0.12, 0.75], [-0.46, 0.46], c.base);
  for (const z of [[0.46, 0.5], [-0.5, -0.46]] as const) put(body, [-0.44, 0.44], [0.12, 0.3], z, black);
  put(body, [-0.42, 0.42], [0.75, 0.78], [-0.44, 0.44], darkSteel);
  const zf = 0.46 * d + skin;
  body.face([0, y0 + 0.5 * h, zf], [0.6 * w, 0.05 * h, 0], 2, 1, green);
  for (const x of [-0.3, 0.3]) body.face([x * w, y0 + 0.4 * h, zf], [0.12 * w, 0.06 * h, 0], 2, 1, hazard);
  const rl = 0.08 * Math.min(w, d);
  body.prism([0.28 * w, 0, 0.3 * d], 1, y0 + 0.78 * h, y0 + 0.9 * h, rl, 10, darkSteel);
  body.prism([0.28 * w, 0, 0.3 * d], 1, y0 + 0.9 * h, y0 + 0.96 * h, 0.8 * rl, 10, black);
  const re = 0.05 * Math.min(w, d);
  body.prism([-0.34 * w, 0, -0.34 * d], 1, y0 + 0.78 * h, y0 + 0.84 * h, 1.3 * re, 8, hazard);
  body.prism([-0.34 * w, 0, -0.34 * d], 1, y0 + 0.84 * h, y0 + 0.92 * h, re, 8, alarm);
};

/** Humanoid robot bust on a stand: chest with an open panel, shoulders and hanging arms, head with a visor and two eyes that light. */
const humanoidTorso: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.04 * h, 0.45 * m, 12, darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.04 * h, y0 + 0.45 * h, 0.04 * m, 8, steel);
  put(body, [-0.15, 0.15], [0.45, 0.52], [-0.2, 0.2], darkSteel);
  put(body, [-0.3, 0.3], [0.52, 0.8], [-0.35, 0.35], c.base);
  const zc = 0.35 * d + skin;
  body.face([0, y0 + 0.66 * h, zc], [0.3 * w, 0.14 * h, 0], 2, 1, rgb('#2f6b3a'));
  for (const y of [0.62, 0.66, 0.7]) stroke(body, [-0.12 * w, y0 + y * h], [0.08 * w, y0 + y * h], 0.008 * h, zc + skin, copper);
  const rs = Math.min(0.07 * w, 0.05 * h, 0.2 * d);
  for (const side of [-1, 1]) {
    body.sphere([side * 0.37 * w, y0 + 0.76 * h, 0], rs, 8, 6, () => c.dark);
    put(body, mirrored(side, 0.33, 0.43), [0.48, 0.72], [-0.12, 0.12], c.base);
    put(body, mirrored(side, 0.34, 0.42), [0.3, 0.48], [-0.1, 0.1], c.dark);
    put(body, mirrored(side, 0.35, 0.41), [0.24, 0.3], [-0.08, 0.08], black);
    body.prism([0, y0 + 0.92 * h, 0], 0, side * 0.13 * w, side * 0.16 * w, 0.03 * Math.min(w, h), 8, darkSteel);
  }
  body.prism([0, 0, 0], 1, y0 + 0.8 * h, y0 + 0.84 * h, 0.05 * m, 8, darkSteel);
  put(body, [-0.13, 0.13], [0.84, 1], [-0.25, 0.25], c.light);
  const zv = 0.25 * d + skin;
  body.face([0, y0 + 0.925 * h, zv], [0.22 * w, 0.09 * h, 0], 2, 1, black);
  for (const x of [-0.05, 0.05]) lamp.face([x * w, y0 + 0.925 * h, zv + skin], [0.04 * w, 0.03 * h, 0], 2, 1, cyan);
};

/** Detached robot head: visor with two eyes, mouth grille, ears, antenna, cables out of the neck. */
const robotHead: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.12 * h, 0.15 * m, 8, darkSteel);
  put(body, [-0.4, 0.4], [0.12, 0.8], [-0.42, 0.4], c.base);
  const zf = 0.4 * d + skin;
  body.face([0, y0 + 0.585 * h, zf], [0.64 * w, 0.27 * h, 0], 2, 1, black);
  for (const x of [-0.15, 0.15]) body.face([x * w, y0 + 0.6 * h, zf + skin], [0.1 * w, 0.08 * h, 0], 2, 1, cyan);
  for (const y of [0.24, 0.3, 0.36]) stroke(body, [-0.15 * w, y0 + y * h], [0.15 * w, y0 + y * h], 0.025 * h, zf, darkSteel);
  const re = Math.min(0.12 * h, 0.1 * d);
  for (const side of [-1, 1]) body.prism([0, y0 + 0.55 * h, 0], 0, side * 0.4 * w, side * 0.48 * w, re, 10, c.dark);
  const ra = Math.min(0.01, 0.03 * m);
  body.prism([0.15 * w, 0, -0.1 * d], 1, y0 + 0.8 * h, y0 + 0.88 * h, ra, 6, steel);
  const rb = Math.min(0.035 * m, 0.05 * h);
  body.sphere([0.15 * w, y0 + 0.88 * h + rb, -0.1 * d], rb, 8, 5, () => alarm);
  const half = Math.min(0.004, 0.02 * h, 0.02 * m);
  for (const [x, z, tint] of [[-0.3, 0.3, alarm], [0, 0.42, hazard], [0.3, 0.3, blue]] as const) {
    rod(body, [0, y0 + 0.06 * h, 0], [x * w, y0 + 1.5 * half, z * d], half, tint);
  }
};

/** Hobby servo motor: case with mounting tabs, output horn, three-wire lead. */
const servoMotor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.34, 0.34], [0, 0.7], [-0.46, 0.46], c.base);
  for (const side of [-1, 1]) {
    put(body, mirrored(side, 0.34, 0.5), [0.5, 0.56], [-0.4, 0.4], c.base);
    body.disc([side * 0.42 * w, y0 + 0.56 * h + skin, 0], 1, 0.03 * Math.min(w, d), 6, black, 1);
  }
  sticker(body, -0.05 * w, y0 + 0.32 * h, 0.46 * d + skin, 0.4 * w, 0.3 * h);
  const m = Math.min(w, d);
  body.prism([0.16 * w, 0, 0], 1, y0 + 0.7 * h, y0 + 0.78 * h, 0.18 * m, 10, white);
  put(body, [0.12, 0.2], [0.78, 0.86], [-0.45, 0.45], white);
  put(body, [-0.08, 0.4], [0.78, 0.86], [-0.06, 0.06], white);
  body.disc([0.16 * w, y0 + 0.86 * h + skin, 0], 1, 0.05 * m, 6, darkSteel, 1);
  const half = Math.min(0.002, 0.02 * h, 0.02 * d);
  for (const [k, tint] of [[-1, rgb('#6b3e1e')], [0, alarm], [1, orange]] as const) {
    const z = k * 3 * half;
    rod(body, [-0.3 * w, y0 + 0.15 * h, z], [-0.48 * w + 1.5 * half, y0 + 1.5 * half, z + 0.3 * d], half, tint);
  }
};

/** Quadcopter drone: body, four arms with motors and two-blade propellers, skids, camera gimbal, navigation lights. */
const drone: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  put(body, [-0.14, 0.14], [0.3, 0.62], [-0.2, 0.2], c.base);
  put(body, [-0.1, 0.1], [0.62, 0.7], [-0.14, 0.14], c.dark);
  const half = Math.min(0.012, 0.05 * h, 0.02 * m);
  const rm = 0.05 * m;
  const L = 0.14 * m;
  const bw = 0.025 * m;
  for (const [sx, sz, a] of [[1, 1, 0.4], [-1, 1, -0.5], [-1, -1, 1.1], [1, -1, -1.2]] as const) {
    const p: Vec3 = [sx * 0.33 * w, y0 + 0.55 * h, sz * 0.33 * d];
    rod(body, [0, y0 + 0.5 * h, 0], p, half, c.dark);
    body.prism([p[0], 0, p[2]], 1, y0 + 0.5 * h, y0 + 0.72 * h, rm, 8, black);
    body.orientedBox([p[0], y0 + 0.75 * h, p[2]], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [L, 0.015 * h, bw], darkSteel);
  }
  for (const sx of [-0.1, 0.1]) {
    for (const sz of [-0.12, 0.12]) rod(body, [sx * w, y0 + 0.3 * h, sz * d], [sx * w, y0 + 2 * half, sz * d], 0.6 * half, black);
    rod(body, [sx * w, y0 + 1.5 * half, -0.25 * d], [sx * w, y0 + 1.5 * half, 0.25 * d], half, black);
  }
  put(body, [-0.05, 0.05], [0.18, 0.3], [0.1, 0.2], black);
  body.disc([0, y0 + 0.24 * h, 0.2 * d + skin], 2, 0.03 * Math.min(m, h), 8, rgb('#3a6f8f'), 1);
  body.face([0, y0 + 0.46 * h, 0.2 * d + skin], [0.08 * w, 0.06 * h, 0], 2, 1, green);
  body.face([0, y0 + 0.46 * h, -0.2 * d - skin], [0.08 * w, 0.06 * h, 0], 2, -1, alarm);
};

/** Quadruped robot standing: body, sensor head, four legs with hip, knee and foot. */
const quadruped: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.32, 0.32], [0.55, 0.82], [-0.4, 0.4], c.base);
  put(body, [-0.26, 0.26], [0.82, 0.86], [-0.3, 0.3], c.dark);
  put(body, [0.32, 0.44], [0.6, 0.8], [-0.3, 0.3], darkSteel);
  body.face([0.44 * w + skin, y0 + 0.7 * h, 0], [0, 0.14 * h, 0.44 * d], 0, 1, black);
  for (const z of [-0.1, 0.1]) body.disc([0.44 * w + 2 * skin, y0 + 0.7 * h, z * d], 0, 0.04 * Math.min(h, d), 8, rgb('#3a6f8f'), 1);
  const half = Math.min(0.03 * h, 0.04 * d, 0.03 * w);
  const joint = Math.min(1.3 * half, 0.05 * d);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const z = sz * 0.45 * d;
      body.prism([sx * 0.26 * w, y0 + 0.62 * h, 0], 2, sz * 0.4 * d, z, Math.min(0.07 * h, 0.06 * w), 8, darkSteel);
      const hip: Vec3 = [sx * 0.26 * w, y0 + 0.62 * h, z];
      const knee: Vec3 = [sx * 0.26 * w + 0.08 * w, y0 + 0.32 * h, z];
      const foot: Vec3 = [sx * 0.26 * w - 0.02 * w, y0 + joint, z];
      rod(body, hip, knee, half, c.base);
      rod(body, knee, foot, 0.7 * half, darkSteel);
      body.sphere(knee, joint, 6, 3, () => darkSteel);
      body.sphere(foot, joint, 6, 3, () => black);
    }
  }
};

/** Lidar scanner on a tripod: column, hub, scanning head whose window band lights while it turns. */
const lidarScanner: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  const half = Math.min(0.01, 0.03 * m);
  const reach = 0.45 * m - 1.5 * half;
  const hub = y0 + 0.5 * h;
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + k * 2 * Math.PI / 3;
    rod(body, [0, hub, 0], [reach * Math.cos(a), y0 + 1.5 * half, reach * Math.sin(a)], half, darkSteel);
  }
  body.prism([0, 0, 0], 1, hub - 0.02 * h, hub + 0.04 * h, 0.08 * m, 8, darkSteel);
  body.prism([0, 0, 0], 1, hub + 0.04 * h, y0 + 0.85 * h, 0.04 * m, 8, steel);
  const R = 0.25 * m;
  body.prism([0, 0, 0], 1, y0 + 0.85 * h, y0 + 0.88 * h, 0.8 * R, 12, darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.88 * h, y0 + 0.93 * h, R, 16, c.base);
  lamp.prism([0, 0, 0], 1, y0 + 0.93 * h, y0 + 0.96 * h, R, 16, black);
  body.prism([0, 0, 0], 1, y0 + 0.96 * h, h / 2, R, 16, c.base, 0.8 * R);
};

/** Robot teach pendant lying face up: large screen, keys, emergency stop, cable. */
const teachPendant: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0, 0.7], [-0.46, 0.46], c.base);
  const top = y0 + 0.7 * h;
  body.face([-0.12 * w, top + skin, -0.02 * d], [0.62 * w, 0, 0.66 * d], 1, 1, screen);
  for (const [z, len] of [[-0.24, 0.4], [-0.12, 0.3], [0, 0.45], [0.12, 0.25]] as const) {
    body.face([(-0.38 + len / 2) * w, top + 2 * skin, z * d], [len * w, 0, 0.05 * d], 1, 1, cyan);
  }
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) body.face([(0.27 + 0.12 * i) * w, top + skin, (-0.24 + 0.14 * j) * d], [0.08 * w, 0, 0.09 * d], 1, 1, darkSteel);
  const m = Math.min(w, d);
  body.prism([0.32 * w, 0, -0.34 * d], 1, top, y0 + 0.78 * h, 0.1 * m, 10, hazard);
  body.prism([0.32 * w, 0, -0.34 * d], 1, y0 + 0.78 * h, h / 2, 0.07 * m, 10, alarm);
  const half = Math.min(0.004, 0.08 * h, 0.02 * m);
  rod(body, [-0.3 * w, y0 + 0.3 * h, -0.4 * d], [-0.42 * w, y0 + 1.5 * half, -0.5 * d + 1.5 * half], half, black);
};

/** AI compute rack: black cabinet of compute sleds with status lights, liquid cooling pipes and manifold on the side. */
const aiComputeRack: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.38], [0, 1], [-0.5, 0.44], black);
  const zf = 0.44 * d + skin;
  const pipe = Math.min(0.02 * w, 0.04 * d);
  const hose = Math.min(0.006, 0.4 * pipe);
  for (let i = 0; i < 8; i++) {
    const y = y0 + (0.1 + 0.1 * i) * h;
    body.face([-0.06 * w, y, zf], [0.8 * w, 0.08 * h, 0], 2, 1, c.dark);
    for (const x of [-0.3, -0.15]) stroke(body, [(x - 0.06) * w, y], [(x + 0.06) * w, y], 0.04 * h, zf + skin, black);
    lamp.face([0.26 * w, y, zf + skin], [0.04 * w, 0.02 * h, 0], 2, 1, cyan);
    rod(body, [0.33 * w, y, 0.44 * d], [0.42 * w, y, 0.4 * d], hose, darkSteel);
  }
  body.face([-0.06 * w, y0 + 0.94 * h, zf], [0.5 * w, 0.04 * h, 0], 2, 1, screen);
  for (const [x, tint] of [[0.42, blue], [0.47, alarm]] as const) body.prism([x * w, 0, 0.4 * d], 1, y0, y0 + 0.95 * h, pipe, 8, tint);
  put(body, [0.38, 0.5], [0.95, 1], [0.3, 0.5], steel);
};

/** Wall screen with the face of the AI: two eyes and a smile that light, speaker grille, camera dot. */
const aiFaceScreen: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.2], darkSteel);
  put(body, [-0.46, 0.46], [0.12, 0.94], [0.2, 0.3], black);
  const z = 0.3 * d + skin;
  for (const x of [-0.18, 0.18]) lamp.face([x * w, y0 + 0.62 * h, z], [0.12 * w, 0.22 * h, 0], 2, 1, c.base);
  const line = 0.04 * Math.min(w, h);
  const smile: [number, number][] = [[-0.2, 0.38], [-0.07, 0.29], [0.07, 0.29], [0.2, 0.38]];
  for (let i = 0; i + 1 < smile.length; i++) {
    stroke(lamp, [smile[i]![0] * w, y0 + smile[i]![1] * h], [smile[i + 1]![0] * w, y0 + smile[i + 1]![1] * h], line, z, c.base);
  }
  for (let i = 0; i < 7; i++) {
    const x = (-0.15 + 0.05 * i) * w;
    stroke(body, [x, y0 + 0.03 * h], [x, y0 + 0.09 * h], 0.012 * w, 0.2 * d + skin, black);
  }
  body.disc([0, y0 + 0.97 * h, 0.2 * d + skin], 2, 0.015 * Math.min(w, h), 8, black, 1);
};

/** Industrial vision camera on a stand: weighted base, pole, camera with lens and a ring light. */
const visionCamera: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.03 * h, 0.45 * m, 12, darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.03 * h, y0 + 0.82 * h, 0.05 * m, 8, steel);
  put(body, [-0.18, 0.18], [0.82, 0.96], [-0.2, 0.25], c.base);
  const yc = y0 + 0.89 * h;
  const rl = Math.min(0.1 * m, 0.06 * h);
  lamp.prism([0, yc, 0], 2, 0.25 * d, 0.3 * d, 1.6 * rl, 12, white);
  body.prism([0, yc, 0], 2, 0.25 * d, 0.42 * d, rl, 10, black);
  body.disc([0, yc, 0.42 * d + skin], 2, 0.7 * rl, 10, rgb('#3a6f8f'), 1);
  body.face([0, y0 + 0.93 * h, 0.25 * d + skin], [0.08 * w, 0.02 * h, 0], 2, 1, green);
  const half = Math.min(0.004, 0.015 * m);
  rod(body, [0.1 * w, y0 + 0.86 * h, -0.2 * d], [0.06 * m + half, y0 + 0.6 * h, 0], half, black);
};

/** Robot gripper on a display stand: flange, pneumatic body, two fingers with pads, air lines. */
const robotGripper: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.06], [-0.5, 0.5], darkSteel);
  put(body, [-0.06, 0.06], [0.06, 0.5], [-0.06, 0.06], steel);
  body.prism([0, 0, 0], 1, y0 + 0.5 * h, y0 + 0.56 * h, 0.25 * Math.min(w, d), 12, steel);
  put(body, [-0.3, 0.3], [0.56, 0.76], [-0.3, 0.3], c.base);
  for (const side of [-1, 1]) {
    put(body, mirrored(side, 0.2, 0.3), [0.76, 1], [-0.2, 0.2], darkSteel);
    body.face([side * (0.2 * w - skin), y0 + 0.9 * h, 0], [0, 0.12 * h, 0.3 * d], 0, side > 0 ? -1 : 1, black);
  }
  const rf = Math.min(0.04 * w, 0.06 * h, 0.05 * d);
  const half = Math.min(0.003, 0.5 * rf);
  for (const x of [-0.12, 0.12]) {
    body.prism([x * w, y0 + 0.66 * h, 0], 2, 0.3 * d, 0.38 * d, rf, 8, steel);
    rod(body, [x * w, y0 + 0.66 * h, 0.36 * d], [x * 1.5 * w, y0 + 0.06 * h + half, 0.42 * d], half, blue);
  }
};

/** Exoskeleton hanging on its stand: back plate, hip belt, leg struts with hip and knee actuators, foot plates, straps. */
const exoskeleton: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.02], [-0.5, -0.2], darkSteel);
  put(body, [-0.03, 0.03], [0.02, 0.95], [-0.45, -0.39], darkSteel);
  put(body, [-0.3, 0.3], [0.88, 0.92], [-0.45, -0.39], darkSteel);
  put(body, [-0.2, 0.2], [0.6, 0.85], [-0.39, -0.3], c.base);
  put(body, [-0.25, 0.25], [0.5, 0.58], [-0.3, 0.1], c.dark);
  const ra = Math.min(0.03 * h, 0.08 * d, 0.05 * w);
  for (const side of [-1, 1]) {
    body.prism([0, y0 + 0.54 * h, -0.1 * d], 0, side * 0.25 * w, side * 0.3 * w, ra, 10, black);
    put(body, mirrored(side, 0.24, 0.28), [0.3, 0.5], [-0.14, -0.06], c.base);
    body.prism([0, y0 + 0.3 * h, -0.1 * d], 0, side * 0.23 * w, side * 0.3 * w, 0.8 * ra, 10, black);
    put(body, mirrored(side, 0.24, 0.28), [0.04, 0.3], [-0.14, -0.06], c.base);
    put(body, mirrored(side, 0.16, 0.32), [0, 0.04], [-0.14, 0.2], darkSteel);
    put(body, mirrored(side, 0.14, 0.24), [0.4, 0.44], [-0.12, 0.06], black);
    put(body, mirrored(side, 0.14, 0.24), [0.14, 0.18], [-0.12, 0.06], black);
    put(body, mirrored(side, 0.08, 0.14), [0.85, 0.88], [-0.3, 0], black);
    put(body, mirrored(side, 0.08, 0.14), [0.7, 0.85], [-0.03, 0], black);
  }
};

/** Robot vacuum cleaner: round body with its bumper skirt, top lid, lidar turret, button and status light. */
const robotVacuum: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const R = 0.49 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.15 * h, 0.97 * R, 16, black);
  body.prism([0, 0, 0], 1, y0 + 0.15 * h, y0 + 0.75 * h, R, 16, c.base);
  body.prism([0, 0, 0], 1, y0 + 0.75 * h, y0 + 0.85 * h, R, 16, c.light, 0.93 * R);
  body.prism([0, 0, -0.08 * d], 1, y0 + 0.85 * h, h / 2, 0.2 * R, 10, darkSteel);
  const top = y0 + 0.85 * h + skin;
  body.disc([0, top, 0.25 * d], 1, 0.08 * R, 8, darkSteel, 1);
  body.disc([0.12 * w, top, 0.25 * d], 1, 0.03 * R, 6, green, 1);
};

/** Robot controller cabinet: door with screen, emergency stop and key switch, a signal tower on top that lights. */
const robotController: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.48, 0.48], [0, 0.03], [-0.46, 0.36], black);
  put(body, [-0.5, 0.5], [0.03, 0.88], [-0.5, 0.4], c.base);
  put(body, [-0.47, 0.47], [0.06, 0.85], [0.4, 0.43], c.light);
  put(body, [0.36, 0.39], [0.4, 0.6], [0.43, 0.46], steel);
  const zf = 0.43 * d + skin;
  body.face([-0.15 * w, y0 + 0.7 * h, zf], [0.4 * w, 0.14 * h, 0], 2, 1, screen);
  for (const [y, len] of [[0.74, 0.3], [0.7, 0.2], [0.66, 0.26]] as const) {
    body.face([(-0.32 + len / 2) * w, y0 + y * h, zf + skin], [len * w, 0.015 * h, 0], 2, 1, cyan);
  }
  const m = Math.min(w, h);
  body.face([0.2 * w, y0 + 0.7 * h, zf], [0.18 * w, 0.12 * h, 0], 2, 1, hazard);
  body.prism([0.2 * w, y0 + 0.7 * h, 0], 2, 0.43 * d, 0.5 * d, Math.min(0.06 * m, 0.1 * d), 10, alarm);
  body.disc([0.2 * w, y0 + 0.52 * h, zf], 2, 0.03 * m, 8, darkSteel, 1);
  warning(body, -0.15 * w, y0 + 0.3 * h, zf, 0.08 * m);
  const rt = 0.07 * Math.min(w, d);
  const x = 0.3 * w;
  const z = -0.2 * d;
  body.prism([x, 0, z], 1, y0 + 0.88 * h, y0 + 0.9 * h, 1.15 * rt, 10, black);
  for (const [i, tint] of [green, amber, alarm].entries()) lamp.prism([x, 0, z], 1, y0 + (0.9 + 0.03 * i) * h, y0 + (0.93 + 0.03 * i) * h, rt, 10, tint);
  body.prism([x, 0, z], 1, y0 + 0.99 * h, h / 2, 1.15 * rt, 10, black);
};

/** 3D printer: base with screen, two uprights and a top bar, gantry with the print head, heated bed that glows, a print, the spool behind. */
const printer3d: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.15], [-0.5, 0.4], c.dark);
  body.face([0.25 * w, y0 + 0.075 * h, 0.4 * d + skin], [0.2 * w, 0.08 * h, 0], 2, 1, rgb('#3a6f8f'));
  for (const side of [-1, 1]) put(body, mirrored(side, 0.4, 0.46), [0.15, 0.95], [-0.1, 0], c.base);
  put(body, [-0.46, 0.46], [0.95, 1], [-0.1, 0], c.base);
  put(body, [-0.4, 0.4], [0.55, 0.58], [-0.08, -0.02], steel);
  put(body, [0, 0.12], [0.5, 0.62], [-0.02, 0.1], black);
  const m = Math.min(w, d);
  body.prism([0.06 * w, 0, 0.04 * d], 1, y0 + 0.44 * h, y0 + 0.5 * h, 0.025 * m, 8, copper, 0.008 * m);
  put(body, [-0.35, 0.35], [0.15, 0.2], [-0.3, 0.35], darkSteel);
  put(lamp, [-0.38, 0.38], [0.2, 0.23], [-0.3, 0.35], rgb('#c0392b'));
  put(body, [-0.1, 0.06], [0.23, 0.3], [0, 0.14], orange);
  put(body, [-0.06, 0.02], [0.3, 0.38], [0.03, 0.11], orange);
  const rs = Math.min(0.18 * d, 0.14 * h);
  const ys = y0 + 0.72 * h;
  const zs = -0.3 * d;
  body.prism([0, ys, zs], 0, -0.2 * w, 0, rs, 12, blue);
  body.prism([0, ys, zs], 0, -0.42 * w, 0.05 * w, 0.2 * rs, 8, steel);
  const half = Math.min(0.006, 0.1 * rs);
  rod(body, [-0.43 * w, ys, -0.05 * d], [-0.43 * w, ys, zs], half, steel);
  rod(body, [-0.1 * w, ys + rs, zs], [0.06 * w, y0 + 0.62 * h, 0.04 * d], 0.3 * half, blue);
};

/** Robot battery pack: case with darker end caps, carrying handle, charge gauge (three bars of four), warning sticker. */
const batteryPack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.44, 0.44], [0, 0.75], [-0.44, 0.44], c.base);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.44, 0.5), [0, 0.78], [-0.5, 0.5], c.dark);
  for (const side of [-1, 1]) put(body, mirrored(side, 0.24, 0.3), [0.75, 0.95], [-0.06, 0.06], black);
  put(body, [-0.3, 0.3], [0.95, 1], [-0.08, 0.08], black);
  const zf = 0.44 * d + skin;
  for (let i = 0; i < 4; i++) body.face([(-0.3 + 0.1 * i) * w, y0 + 0.4 * h, zf], [0.07 * w, 0.2 * h, 0], 2, 1, i < 3 ? green : darkSteel);
  warning(body, 0.25 * w, y0 + 0.4 * h, zf, 0.2 * Math.min(w, h));
};

/** Camera calibration target on a stand: checkerboard with four corner markers. */
const calibrationTarget: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.4, 0.4], [0, 0.03], [-0.06, 0.06], darkSteel);
  put(body, [-0.06, 0.06], [0, 0.03], [-0.45, 0.45], darkSteel);
  put(body, [-0.03, 0.03], [0.03, 0.45], [-0.03, 0.03], steel);
  put(body, [-0.5, 0.5], [0.45, 1], [-0.04, 0.04], white);
  const z = 0.04 * d + skin;
  const cell = Math.min(0.88 * w / 8, 0.4 * h / 5);
  const yc = y0 + 0.725 * h;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 5; j++) {
      if ((i + j) % 2) continue;
      body.face([(i - 3.5) * cell, yc + (j - 2) * cell, z], [cell, cell, 0], 2, 1, black);
    }
  }
  const s = 0.06 * Math.min(w, h);
  for (const x of [-0.42, 0.42]) {
    for (const y of [0.5, 0.95]) {
      body.face([x * w, y0 + y * h, z], [s, s, 0], 2, 1, black);
      body.face([x * w, y0 + y * h, z + skin], [0.6 * s, 0.6 * s, 0], 2, 1, white);
      body.face([x * w + 0.1 * s, y0 + y * h + 0.1 * s, z + 2 * skin], [0.25 * s, 0.25 * s, 0], 2, 1, black);
    }
  }
};

/** AI core: stepped hexagonal plinth, three pillars, a glowing sphere held in two rings, hexagonal cap. */
const aiCore: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.1 * h, 0.48 * m, 6, darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.1 * h, y0 + 0.16 * h, 0.38 * m, 6, steel);
  body.prism([0, 0, 0], 1, y0 + 0.92 * h, h / 2, 0.42 * m, 6, darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.88 * h, y0 + 0.92 * h, 0.2 * m, 10, steel);
  const pr = 0.04 * m;
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + k * 2 * Math.PI / 3;
    body.box([0.36 * m * Math.cos(a), y0 + 0.54 * h, 0.36 * m * Math.sin(a)], [2 * pr, 0.76 * h, 2 * pr], c.dark);
  }
  const yc = y0 + 0.54 * h;
  const r = Math.min(0.24 * m, 0.3 * h);
  const glow = rgb('#7fe3f0');
  lamp.sphere([0, yc, 0], r, 12, 8, (_, ring) => (ring % 2 ? cyan : glow));
  const R = 0.32 * m;
  const half = 0.012 * m;
  const ring = (tilt: number, tint: RGB) => {
    const at = (k: number): Vec3 => {
      const t = k * Math.PI / 6;
      return [R * Math.cos(t), yc + R * Math.sin(t) * Math.sin(tilt), R * Math.sin(t) * Math.cos(tilt)];
    };
    for (let k = 0; k < 12; k++) rod(body, at(k), at(k + 1), half, tint);
  };
  ring(0, steel);
  ring(Math.PI / 3, copper);
};

export const decorLot9Builders = {
  'safety-fence': safetyFence, agv, 'humanoid-torso': humanoidTorso, 'robot-head': robotHead, 'servo-motor': servoMotor,
  drone, quadruped, 'lidar-scanner': lidarScanner, 'teach-pendant': teachPendant, 'ai-compute-rack': aiComputeRack,
  'ai-face-screen': aiFaceScreen, 'vision-camera': visionCamera, 'robot-gripper': robotGripper, exoskeleton,
  'robot-vacuum': robotVacuum, 'robot-controller': robotController, 'printer-3d': printer3d, 'battery-pack': batteryPack,
  'calibration-target': calibrationTarget, 'ai-core': aiCore,
} satisfies Partial<Record<KitAssetId, Builder>>;
