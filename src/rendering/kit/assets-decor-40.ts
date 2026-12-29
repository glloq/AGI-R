import { Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { CLERK_DISPLAY, CLERK_PRESS, type ClerkPhase } from '../../content/clerk';
import { CLERK_GESTURES, type ClerkGesture } from '../../content/clerk-gestures';
import { CLERK_JOINTS, jointShare, jointTitle, jointValue } from '../../content/kit-joints';
import { clerkPartsOf, partShareOf, partValueOf } from '../../content/clerk-parts';
import { HIDDEN, place, smooth, X } from './machine-rig';
import { Mesher, rgb, type RGB, type Vec3 } from './mesher';
import { shades, skin, type Builder } from './parts';
import { bake, PosedParts } from './posed';
import { within } from './joint-drive';
import type { KitModel, KitRig, KitRigSpec, RigWork } from './rigs';
import { hiddenTriangles } from './solids';

/*
 * Lot 40 of the kit (lot CLERK-1, docs/197): CLERK, the clerk of transit, and its counter in one
 * piece, from the model V12 of greg. The furniture is one part; the robot is a chain of joints
 * (lift, trunk, neck, two arms of two segments) solved from where each hand must be. The display is
 * made of segments shown or not: no texture to draw again. One geometry, one draw call.
 */

/** The model in its own metres: from the back of the library to the front panel; its floor at y = 0. */
const SIZE: Vec3 = [2.66, 2.23, 1.82];
/** What brings the middle of its depth to the middle of the box. */
const SHIFT = 0.016;

const cream = rgb('#e6d9bb'), dark = rgb('#42474a'), green = rgb('#268b43'), cabinet = rgb('#747575'), trim = rgb('#bcb9ac'), wood = rgb('#c9b58e');
const night = rgb('#35383b'), metal = rgb('#718078'), ink = rgb('#303638'), red = rgb('#b92f25'), logo = rgb('#b62b22'), screen = rgb('#041a0b'), glow = rgb('#a6ff3a');

// ---- The counter --------------------------------------------------------------------------------

/** A flat shape of the floor (x, z), convex, given a height. */
const slab = (m: Mesher, points: readonly (readonly [number, number])[], y: number, height: number, color: RGB) =>
  m.loft(points.map(([x, z]): Vec3 => [x, y, z]), points.map(([x, z]): Vec3 => [x, y + height, z]), color);
/** A label, facing the front. */
const label = (m: Mesher, x: number, y: number, z: number, w: number, h: number, color: RGB) => m.face([x, y, z], [w, h, 0], 2, 1, color);
/** The « Z » of Zindustries, in three strokes. */
function zed(m: Mesher, x: number, y: number, z: number, w: number, h: number) {
  const [a, b, t] = [w / 2, h / 2, h / 4];
  label(m, x, y + b - t / 2, z, w, t, logo);
  label(m, x, y - b + t / 2, z, w, t, logo);
  m.quad([x + a, y + b - t, z], [x + a - w / 3, y + b - t, z], [x - a, y - b + t, z], [x - a + w / 3, y - b + t, z], logo, [0, 0, 1]);
}

function counter(color: string) {
  const m = new Mesher();
  const front = shades(color).base;
  slab(m, [[-1.28, 0.34], [1.28, 0.34], [1.28, 0.66], [1.13, 0.81], [-1.13, 0.81], [-1.28, 0.66]], 0.07, 0.72, front);
  slab(m, [[-1.18, 0.39], [1.18, 0.39], [1.18, 0.65], [1.06, 0.72], [-1.06, 0.72], [-1.18, 0.65]], 0, 0.07, night);
  // The top, a U around the robot: its front, and a wing on each side.
  slab(m, [[-1.32, 0.34], [1.32, 0.34], [1.32, 0.68], [1.16, 0.85], [-1.16, 0.85], [-1.32, 0.68]], 0.79, 0.075, wood);
  for (const s of [-1, 1]) {
    slab(m, [[s * 1.32, -0.86], [s * 0.83, -0.86], [s * 0.83, 0.24], [s * 1.32, 0.24]], 0.79, 0.075, wood);
    slab(m, [[s * 1.32, 0.24], [s * 0.83, 0.24], [s * 0.68, 0.34], [s * 1.32, 0.34]], 0.79, 0.075, wood);
    m.box([s * 1.075, 0.43, -0.26], [0.43, 0.72, 1.2], cabinet);
    m.box([s * 1.075, 0.035, -0.26], [0.35, 0.07, 1.1], night);
    // The cut corner: the dark band of the top, and three drawers under it.
    m.quad([s * 1.32, 0.79, 0.68 + 2 * skin], [s * 1.32, 0.83, 0.68 + 2 * skin], [s * 1.16, 0.83, 0.85 + 2 * skin], [s * 1.16, 0.79, 0.85 + 2 * skin], dark, [s, 0, 1]);
    const drawers = new Mesher();
    label(drawers, 0, 0, 0.004, 0.194, 0.59, night);
    for (let k = 0; k < 3; k++) {
      label(drawers, 0, (1 - k) * 0.195, 0.006, 0.176, 0.172, trim);
      label(drawers, 0, (1 - k) * 0.195 + 0.04, 0.008, 0.08, 0.026, night);
    }
    bake(m, drawers, place(new Matrix4(), s * 1.205, 0.425, 0.735, UP, s * Math.PI / 4));
    // The service plates of the sides, their vents, and those of the front.
    m.box([s * 1.293, 0.39, 0.01], [0.018, 0.38, 0.54], dark);
    m.box([s * 1.306, 0.39, 0.01], [0.022, 0.32, 0.48], trim);
    for (let j = 0; j < 4; j++) m.face([s * (1.317 + skin), 0.3 + j * 0.058, 0.01], [0, 0.026, 0.32], 0, s as 1 | -1, dark);
    label(m, s * 0.92, 0.69, 0.81 + skin, 0.24, 0.035, rgb('#e9c66c'));
    m.box([s * 0.69, 0.36, 0.848], [0.106, 0.064, 0.02], dark);
    label(m, s * 0.69, 0.36, 0.858 + skin, 0.069, 0.023, s < 0 ? rgb('#9b332e') : rgb('#529c45'));
  }
  label(m, 0, 0.81, 0.85 + 2 * skin, 2.32, 0.04, dark);
  // The library: dark back, thick sides, two rows of files, a yellow frame.
  m.box([0, 1.08, -0.88], [2.64, 2.16, 0.075], night);
  m.box([0, 2.16, -0.68], [2.64, 0.1, 0.46], trim);
  m.box([0, 0.39, -0.68], [2.46, 0.78, 0.4], cabinet);
  for (const s of [-1, 1]) {
    m.box([s * 1.272, 1.08, -0.68], [0.095, 2.16, 0.42], trim);
    m.box([s * 0.79, 1.49, -0.68], [0.055, 1.25, 0.36], trim);
    m.box([s * 1.272, 1.16, -0.452], [0.065, 1.98, 0.025], front);
    m.box([s * 1.19, 2.105, -0.438], [0.18, 0.12, 0.028], front);
  }
  for (const y of [0.85, 1.32, 1.76]) {
    m.box([0, y, -0.68], [2.45, 0.055, 0.4], wood);
    label(m, 0, y, -0.48 + skin, 2.45, 0.025, trim);
  }
  m.box([0, 2.105, -0.438], [2.36, 0.09, 0.028], dark);
  label(m, 0, 2.105, -0.424 + skin, 1.2, 0.045, rgb('#e9c66c'));
  for (let j = 0; j < 3; j++) {
    const y = [0.88, 1.35, 1.79][j]!, h = 0.25 + j * 0.015;
    for (const s of [-1, 1]) {
      m.box([s * 1.01, y + h / 2, -0.68], [0.32, h, 0.26], [cream, front, rgb('#829083')][j]!);
      label(m, s * 1.01, y + h * 0.68, -0.55 + skin, 0.18, 0.045, rgb('#e3decb'));
    }
    if (j === 2) continue;
    m.box([-0.4, y + 0.11, -0.68], [0.37, 0.22, 0.25], rgb('#9c896b'));
    label(m, -0.4, y + 0.15, -0.555 + skin, 0.18, 0.045, cream);
  }
  // The plate the robot comes out of, and the beam that holds it.
  m.box([0, 0.81, -0.02], [0.46, 0.045, 0.42], dark);
  m.box([0, 0.745, -0.02], [1.7, 0.1, 0.38], cabinet);
  // Its own little screen, turned to it: green lines that never change.
  const crt = new Mesher(), monitor = new Mesher();
  crt.box([0, 0.0115, 0], [0.245, 0.023, 0.2], dark);
  crt.box([0, 0.068, -0.015], [0.085, 0.09, 0.083], rgb('#646e66'));
  const ring = (w: number, h: number, z: number): Vec3[] => [[-w / 2, -h / 2, z], [w / 2, -h / 2, z], [w / 2, h / 2, z], [-w / 2, h / 2, z]];
  monitor.loft(ring(0.28, 0.19, -0.11), ring(0.4, 0.274, 0.11), cream);
  label(monitor, 0, 0.012, 0.11 + skin, 0.334, 0.209, screen);
  [[0.15, 0.075], [0.29, 0.05], [0.19, 0.02], [0.23, -0.01], [0.29, -0.045], [0.12, -0.065]].forEach(([w, y]) => label(monitor, (w! - 0.29) / 2, 0.012 + y!, 0.11 + 2 * skin, w!, 0.011, glow));
  label(monitor, 0.15, -0.117, 0.11 + skin, 0.019, 0.011, rgb('#74af51'));
  bake(crt, monitor, place(new Matrix4(), 0, 0.225, 0, X, -0.14));
  bake(m, crt, place(new Matrix4(), 1.035, 0.865, 0.06, UP, Math.atan2(-1.035, -0.08)));
  // The keyboard: a surface of keys.
  m.box([0, 0.869, 0.43], [0.6, 0.012, 0.22], rgb('#393e3d'));
  m.box([0, 0.9, 0.43], [0.57, 0.035, 0.19], dark);
  const top = 0.9175 + skin;
  for (let row = 0; row < 3; row++) for (let key = 0; key < 8; key++) {
    m.face([(key - 3.5) * 0.067, top, 0.36 + row * 0.04], [0.058, 0, 0.032], 1, 1, key === 7 || (row === 0 && key === 0) ? rgb('#9b9d8d') : cream);
  }
  m.face([0, top, 0.486], [0.22, 0, 0.036], 1, 1, cream);
  for (const s of [-1, 1]) m.face([s * 0.2, top, 0.486], [0.07, 0, 0.036], 1, 1, rgb('#a7a99a'));
  // The tray of the files that come in, the tray of those that go out.
  m.box([-0.73, 0.874, 0.59], [0.31, 0.018, 0.235], dark);
  m.box([-0.73, 0.899, 0.59], [0.28, 0.032, 0.2], cream);
  m.box([0.76, 0.874, 0.65], [0.25, 0.018, 0.18], dark);
  m.box([0.76, 0.892, 0.65], [0.2, 0.012, 0.14], cream);
  m.box([0.76, 0.9, 0.57], [0.25, 0.052, 0.014], trim);
  for (const s of [-1, 1]) {
    m.box([-0.73 + s * 0.147, 0.9, 0.59], [0.015, 0.039, 0.235], dark);
    m.box([0.76 + s * 0.118, 0.9, 0.65], [0.014, 0.052, 0.18], trim);
  }
  m.box([-0.96, 0.915, 0.12], [0.19, 0.05, 0.19], dark);
  // The front: a grey panel, the badge, the frame of the display.
  label(m, 0, 0.73, 0.81 + skin, 2.22, 0.065, dark);
  m.box([0, 0.34, 0.827], [1.64, 0.42, 0.022], cabinet);
  label(m, 1, 0.56, 0.81 + skin, 0.18, 0.09, trim);
  zed(m, 1, 0.56, 0.81 + 2 * skin, 0.07, 0.06);
  m.box([0, 0.36, 0.846], [1.2, 0.31, 0.033], dark);
  m.box([0, 0.36, 0.872], [1.1, 0.236, 0.018], screen);
  return m;
}

// ---- The display --------------------------------------------------------------------------------

/** Fourteen segments in a cell from −1 to 1: the outline a to f, the middle G H, the diagonals and the upright I to N. */
const BARS: Readonly<Record<string, readonly [number, number, number, number]>> = {
  a: [-0.8, 1, 0.8, 1], b: [1, 0.9, 1, 0.1], c: [1, -0.1, 1, -0.9], d: [-0.8, -1, 0.8, -1], e: [-1, -0.9, -1, -0.1], f: [-1, 0.1, -1, 0.9],
  G: [-0.8, 0, -0.1, 0], H: [0.1, 0, 0.8, 0], I: [-0.75, 0.85, -0.15, 0.12], J: [0, 0.88, 0, 0.12], K: [0.75, 0.85, 0.15, 0.12], L: [-0.75, -0.85, -0.15, -0.12], M: [0, -0.88, 0, -0.12], N: [0.75, -0.85, 0.15, -0.12],
};
const NAMES = Object.keys(BARS);
const LETTERS: Readonly<Record<string, string>> = {
  A: 'abcefGH', B: 'abcdHJM', C: 'adef', D: 'abcdJM', E: 'adefGH', F: 'aefG', G: 'acdefH', H: 'bcefGH', I: 'adJM', J: 'bcde', K: 'efGKN', L: 'def', M: 'bcefIK',
  N: 'bcefIN', O: 'abcdef', P: 'abefGH', Q: 'abcdefN', R: 'abefGHN', S: 'acdfGH', T: 'aJM', U: 'bcdef', V: 'efKL', W: 'bcefLN', X: 'IKLN', Y: 'IKM', Z: 'adKL',
  0: 'abcdefKL', 1: 'bcK', 2: 'abdeGH', 3: 'abcdH', 4: 'bcfGH', 5: 'acdfGH', 6: 'acdefGH', 7: 'abc', 8: 'abcdefGH', 9: 'abcdfGH', '-': 'GH',
};
const CELL = 1.04 / CLERK_DISPLAY, HALF: readonly [number, number] = [0.026, 0.055], THICK = 0.0062;

function segment([x0, y0, x1, y1]: readonly [number, number, number, number]) {
  const m = new Mesher();
  const [ax, ay, bx, by] = [x0 * HALF[0], y0 * HALF[1], x1 * HALF[0], y1 * HALF[1]];
  const length = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / length * THICK, ny = (bx - ax) / length * THICK;
  m.quad([ax + nx, ay + ny, 0], [ax - nx, ay - ny, 0], [bx - nx, by - ny, 0], [bx + nx, by + ny, 0], glow, [0, 0, 1]);
  return m;
}

/** Lights the segments of `text`, centred. */
function write(text: string, frames: readonly Matrix4[]) {
  const pad = Math.floor((CLERK_DISPLAY - text.length) / 2);
  for (let cell = 0; cell < CLERK_DISPLAY; cell++) {
    const lit = LETTERS[text[cell - pad] ?? ' '] ?? '';
    const shift = (text.length - CLERK_DISPLAY) % 2 ? CELL / 2 : 0;
    NAMES.forEach((name, k) => place(frames[cell * NAMES.length + k]!, (cell - (CLERK_DISPLAY - 1) / 2) * CELL + shift, 0.36, 0.881 + 2 * skin, X, 0, lit.includes(name) ? 1 : HIDDEN));
  }
}

// ---- The robot ----------------------------------------------------------------------------------

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0);
const UPPER = 0.34, FORE = 0.36, FINGER = 0.129;
/** Height of the trunk at rest, and what its tubes come out of. */
const HOME = 0.94, FOOT = 0.832;
const PAPER: Vec3 = [-0.48, 0.868, 0.6], BOX: Vec3 = [0.12, 1.905, -0.6], CAP = 0.97;

/** A box with its four long edges cut, along z. */
function bevel(m: Mesher, w: number, h: number, d: number, y: number, color: RGB, k = 0.032) {
  const a = w / 2, b = h / 2;
  const ring = (z: number) => ([[-a + k, -b], [a - k, -b], [a, -b + k], [a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k]] as const).map(([u, v]): Vec3 => [u, y + v, z]);
  m.loft(ring(-d / 2), ring(d / 2), color);
}

function trunk(color: RGB) {
  const m = new Mesher();
  m.frustum([0, 0.15, 0], [0.169, 0.28, 0.145], [0.29, 0.205], dark);
  bevel(m, 0.305, 0.217, 0.207, 0.191, cream);
  m.frustum([0, 0.17, 0.117], [0.168, 0.175, 0.026], [0.228, 0.027], color);
  m.box([0, 0.056, 0.097], [0.185, 0.032, 0.024], metal);
  m.face([0, 0.18, -0.1035 - skin], [0.177, 0.14, 0], 2, -1, ink);
  for (const y of [0.143, 0.181, 0.219]) m.face([0, y, -0.1035 - 2 * skin], [0.12, 0.012, 0], 2, -1, metal);
  label(m, 0, 0.267, 0.1035 + skin, 0.08, 0.019, rgb('#39463d'));
  label(m, 0, 0.267, 0.1035 + 2 * skin, 0.038, 0.01, rgb('#80b75f'));
  zed(m, 0, 0.18, 0.1305 + skin, 0.11, 0.092);
  for (const s of [-1, 1]) {
    m.box([s * 0.149, 0.18, 0], [0.024, 0.1, 0.113], color);
    m.box([s * 0.187, 0.28, 0], [0.111, 0.038, 0.102], dark);
    m.prism([s * 0.235, 0, 0], 1, 0.2585, 0.2895, 0.056, 6, metal, 0.051);
  }
  m.prism([0, 0, 0], 1, 0.291, 0.327, 0.071, 6, color, 0.066);
  m.frustum([0, 0.391, 0], [0.068, 0.162, 0.071], [0.086, 0.084], metal);
  label(m, 0, 0.39, 0.042 + skin, 0.035, 0.113, cream);
  m.prism([0, 0, 0], 1, 0.463, 0.493, 0.058, 6, dark);
  return m;
}

function face() {
  const m = new Mesher();
  bevel(m, 0.264, 0.17, 0.217, 0.066, cream);
  const plate = ([[-0.102, 0.0085], [0.102, 0.0085], [0.121, 0.0275], [0.121, 0.1045], [0.102, 0.1235], [-0.102, 0.1235], [-0.121, 0.1045], [-0.121, 0.0275]] as const);
  m.loft(plate.map(([x, y]): Vec3 => [x, y, 0.1]), plate.map(([x, y]): Vec3 => [x, y, 0.125]), rgb('#16472b'));
  m.face([0, 0.065, -0.1085 - skin], [0.155, 0.069, 0], 2, -1, dark);
  for (const s of [-1, 1]) m.prism([0, 0.066, 0], 0, s * 0.131, s * 0.151, 0.026, 6, metal);
  // The one eye: a dark tube, its steel rim, a green lens.
  m.prism([0, 0.066, 0], 2, 0.125, 0.153, 0.071, 6, ink);
  m.disc([0, 0.066, 0.153 + skin], 2, 0.07, 6, metal, 1);
  m.prism([0, 0.066, 0], 2, 0.153, 0.168, 0.057, 6, dark, 0.053);
  m.prism([0, 0.066, 0], 2, 0.168, 0.176, 0.05, 6, rgb('#569b40'), 0.028);
  m.disc([0, 0.066, 0.176 + skin], 2, 0.026, 6, rgb('#123923'), 1);
  label(m, -0.018, 0.082, 0.176 + 2 * skin, 0.017, 0.009, rgb('#c2e9a1'));
  // The visor of a clerk: a band open on top, and a green peak.
  m.box([0, 0.1625, -0.102], [0.265, 0.027, 0.024], green);
  for (const s of [-1, 1]) m.box([s * 0.125, 0.1625, -0.004], [0.023, 0.027, 0.199], green);
  const peak = new Mesher();
  slab(peak, [[-0.133, -0.015], [0.133, -0.015], [0.16, 0.065], [0.12, 0.139], [-0.12, 0.139], [-0.16, 0.065]], 0, 0.021, green);
  bake(m, peak, place(new Matrix4(), 0, 0.153, 0.082, X, -0.14));
  return m;
}

/** The parts of an arm: its fork, its two segments, its hand and the two fingers. */
function limb(side: number, color: RGB) {
  const [fork, upper, fore, hand] = [new Mesher(), new Mesher(), new Mesher(), new Mesher()];
  fork.prism([0, 0, 0], 1, 0.013, 0.039, 0.046, 6, ink, 0.041);
  fork.box([0, 0.0225, 0], [0.124, 0.025, 0.082], color);
  for (const s of [-1, 1]) fork.box([s * 0.05, -0.0135, 0], [0.024, 0.047, 0.082], color);
  fork.prism([0, 0, 0], 0, -0.0695, 0.0695, 0.024, 6, metal);
  upper.prism([0, 0, 0], 0, -0.037, 0.037, 0.039, 6, dark);
  upper.frustum([0, -UPPER / 2, 0], [0.052, UPPER - 0.06, 0.056], [0.07, 0.068], cream);
  label(upper, 0, -UPPER / 2, 0.036, 0.022, 0.195, metal);
  fore.prism([0, 0, 0], 0, -0.038, 0.038, 0.038, 6, ink);
  fore.prism([0, 0, 0], 0, side * 0.035, side * 0.047, 0.023, 6, color);
  fore.frustum([0, -FORE / 2, 0], [0.051, FORE - 0.062, 0.05], [0.066, 0.069], cream);
  label(fore, 0, -FORE / 2, 0.036, 0.022, 0.204, dark);
  hand.box([0, 0.004, 0], [0.056, 0.043, 0.058], metal);
  hand.box([0, -0.037, 0], [0.086, 0.052, 0.069], ink);
  const fingers = [-1, 1].map(k => {
    const m = new Mesher();
    const ring = (z: number) => ([[0, 0], [0.019, 0], [0.03, -0.043], [0.011, -0.075], [-0.009, -0.075]] as const).map(([x, y]): Vec3 => [x * k, y, z]);
    m.loft(ring(-0.014), ring(0.014), metal);
    return m;
  });
  return [fork, upper, fore, hand, ...fingers];
}

const solid = (center: Vec3, size: Vec3, color: RGB) => { const m = new Mesher(); m.box(center, size, color); return m; };

function build(color: string): Mesher[] {
  const base = shades(color).base;
  const cap = new Mesher();
  cap.prism([0, 0, 0], 1, -0.0325, 0.0325, 0.075, 8, red);
  return [
    counter(color), trunk(base), face(), ...limb(-1, base), ...limb(1, base), cap,
    solid([0, 0, 0], [0.13, 0.006, 0.19], cream), solid([0, 0, 0], [0.068, 0.22, 0.15], base),
    ...[0.237, 0.187, 0.142].flatMap((w, k) => [solid([0, 0, 0], [w, 1, w * 0.86], k === 1 ? metal : dark), solid([0, 0, 0], [w + 0.019, 0.024, w * 0.86 + 0.019], ink)]),
    ...Array.from({ length: CLERK_DISPLAY }, () => NAMES.map(name => segment(BARS[name]!))).flat(),
  ];
}

/** Where the chain of its joints goes from, for its copy in Meshs (mesh-asset/clerk-source.ts). */
export const CLERK_CHAIN = { home: HOME, back: -0.02, shift: SHIFT, neck: [0.485, 0.035], shoulder: [0.235, 0.225], upper: UPPER, fore: FORE, finger: [0.032, -0.054], cap: [-0.96, CAP, 0.12] } as const;
/** The pieces of the robot and its counter, each in the frame of its joint, without what the game adds to a copy. */
export function clerkPieces(color: string) {
  const [counter, trunk, face, ...rest] = build(color);
  const arms = [rest.slice(0, 6), rest.slice(6, 12)] as const;
  // The three tubes go into each other as it goes up: one still column, hidden in the counter.
  const column = new Mesher();
  column.box([0, -0.35, 0], [0.187, 0.74, 0.161], metal);
  return { counter: counter!, column, trunk: trunk!, face: face!, arms, cap: rest[12]! };
}
/** The parts of {@link build} the game adds to a copy: the sheet and the box (they change hands), the display. */
const isAdded = (part: number) => part === 16 || part === 17 || part > 23;

interface Arm { readonly yaw: Object3D; readonly upper: Object3D; readonly fore: Object3D; readonly hand: Object3D; readonly fingers: readonly Object3D[] }
type Key = readonly number[];
/** The values of a track at `t`: `keys` are [time, ...values], eased from one to the next. */
function track(t: number, keys: readonly Key[]): number[] {
  const next = keys.findIndex(key => t <= key[0]!);
  if (next <= 0) return [...(next ? keys.at(-1)! : keys[0]!)].slice(1);
  const a = keys[next - 1]!, b = keys[next]!, u = smooth((t - a[0]!) / (b[0]! - a[0]!));
  return a.slice(1).map((value, k) => value + (b[k + 1]! - value) * u);
}
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const vec = (x: number, y: number, z: number) => new Vector3(x, y, z);
const DEGREE = Math.PI / 180;
const SIDES = ['droit', 'gauche'] as const;
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** Its work: 12 s at the keyboard and reading a sheet, three times, then 24 s in the archives. */
const WORK = 12, ARCHIVE = 24, ROUND = 3 * WORK + ARCHIVE;
/** What its body does by itself: one thing to the next is one movement, never a jump. */
function doing(phase: ClerkPhase, seconds: number, clock: number): readonly [ClerkGesture | 'attend', number] {
  switch (phase) {
    case 'work': case 'next': {
      const q = clock % ROUND;
      return q < 3 * WORK ? ['type', q % WORK] : ['file', q - 3 * WORK];
    }
    case 'check': return ['check', seconds];
    case 'stamp': return ['stamp', seconds];
    case 'greet': return seconds < CLERK_GESTURES.wave.seconds ? ['wave', seconds] : ['attend', seconds];
    case 'denied': return seconds < CLERK_GESTURES.refuse.seconds ? ['refuse', seconds] : ['attend', seconds];
    case 'open': return seconds < CLERK_GESTURES.point.seconds ? ['point', seconds] : ['attend', seconds];
  }
}

/**
 * The gestures told by keys, in the frame of the trunk: time, its height (m) and turn (°), the head's
 * turn and tilt (°, + down), the tips of the right and left hands (m), and how open each one is.
 */
const R = [-0.17, 0, 0.43] as const, L = [0.16, 0, 0.46] as const, IDLE = [0, 0, 0, 0, 12, ...R, ...L, 0.1, 0.1] as const;
const KEYED: Partial<Record<ClerkGesture, { readonly keys: readonly Key[]; /** The head stays on R-01, its keys on top. */ readonly watch?: true }>> = {
  refuse: { watch: true, keys: [[0, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1], [0.2, 0, 0, 24, 0, ...R, ...L, 0.1, 0.1], [0.55, 0, 0, -24, 0, ...R, ...L, 0.1, 0.1], [0.9, 0, 0, 20, 0, ...R, ...L, 0.1, 0.1], [1.25, 0, 0, -12, 0, ...R, ...L, 0.1, 0.1], [1.6, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1]] },
  wave: { watch: true, keys: [[0, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1], [0.5, 0.06, 0, 0, -6, -0.62, 0.72, 0.18, ...L, 1, 0.1], [0.85, 0.06, 0, 0, 0, -0.34, 0.8, 0.18, ...L, 1, 0.1], [1.2, 0.06, 0, 0, -6, -0.62, 0.72, 0.18, ...L, 1, 0.1], [1.55, 0.06, 0, 0, 0, -0.34, 0.8, 0.18, ...L, 1, 0.1], [2.4, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1]] },
  nod: { watch: true, keys: [[0, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1], [0.3, 0, 0, 0, 22, ...R, ...L, 0.1, 0.1], [0.6, 0, 0, 0, -8, ...R, ...L, 0.1, 0.1], [0.95, 0, 0, 0, 20, ...R, ...L, 0.1, 0.1], [1.6, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1]] },
  patience: { watch: true, keys: [[0, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1], [0.45, 0.02, 0, 0, 8, -0.24, 0.42, 0.52, ...L, 1, 0.1], [0.9, 0.02, 0, 0, 2, -0.24, 0.36, 0.58, ...L, 1, 0.1], [1.35, 0.02, 0, 0, 8, -0.24, 0.42, 0.52, ...L, 1, 0.1], [2.2, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1]] },
  knock: { watch: true, keys: [[0, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1], [0.3, 0.05, 0, 0, 6, -0.34, 0.3, 0.44, ...L, 0, 0.1], [0.45, 0, 0, 0, 14, -0.34, -0.03, 0.48, ...L, 0, 0.1], [0.7, 0.03, 0, 0, 6, -0.34, 0.26, 0.44, ...L, 0, 0.1], [0.85, 0, 0, 0, 14, -0.34, -0.03, 0.48, ...L, 0, 0.1], [1.1, 0.03, 0, 0, 6, -0.34, 0.26, 0.44, ...L, 0, 0.1], [1.25, 0, 0, 0, 14, -0.34, -0.03, 0.48, ...L, 0, 0.1], [1.8, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1]] },
  shrug: { watch: true, keys: [[0, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1], [0.5, 0.07, 0, 12, -10, -0.62, 0.28, 0.34, 0.62, 0.28, 0.34, 1, 1], [1.2, 0.07, 0, -12, -10, -0.62, 0.32, 0.34, 0.62, 0.32, 0.34, 1, 1], [2, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1]] },
  facepalm: { keys: [IDLE, [0.6, 0, 0, 0, 26, -0.03, 0.52, 0.34, ...L, 0.5, 0.1], [0.95, 0, 0, 14, 30, -0.05, 0.5, 0.33, ...L, 0.5, 0.1], [1.3, 0, 0, -14, 30, 0.02, 0.5, 0.33, ...L, 0.5, 0.1], [1.65, 0, 0, 10, 30, -0.05, 0.5, 0.33, ...L, 0.5, 0.1], [2.6, ...IDLE.slice(1)]] },
  clap: { watch: true, keys: [[0, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1], ...[0.4, 0.65, 0.9, 1.15, 1.4, 1.65, 1.9].map((t, k): Key => [t, 0.05, 0, 0, k % 2 ? 6 : 0, ...(k % 2 ? [-0.05, 0.24, 0.5, 0.05, 0.24, 0.5] : [-0.24, 0.26, 0.5, 0.24, 0.26, 0.5]), 0.3, 0.3]), [2.4, 0, 0, 0, 0, ...R, ...L, 0.1, 0.1]] },
  search: { keys: [IDLE, [0.8, 0.32, 0, 0, 10, ...R, ...L, 0.1, 0.1], [1.5, 0.32, -35, -50, 14, ...R, ...L, 0.1, 0.1], [2.5, 0.32, 35, 50, 14, ...R, ...L, 0.1, 0.1], [3.2, 0.32, 0, 0, 10, ...R, ...L, 0.1, 0.1], [4, ...IDLE.slice(1)]] },
  stretch: { keys: [IDLE, [1.1, 0.42, 0, 0, -34, -0.42, 0.9, 0.06, 0.42, 0.9, 0.06, 1, 1], [1.8, 0.5, 12, 10, -40, -0.5, 0.86, 0.02, 0.36, 0.95, 0.06, 1, 1], [2.5, 0.5, -12, -10, -40, -0.36, 0.95, 0.06, 0.5, 0.86, 0.02, 1, 1], [4, ...IDLE.slice(1)]] },
  sleep: { keys: [[0, 0, 0, 14, 42, -0.1, -0.01, 0.4, 0.12, -0.01, 0.4, 0.3, 0.3], [3, 0.025, 0, 14, 36, -0.1, -0.01, 0.4, 0.12, -0.01, 0.4, 0.3, 0.3], [6, 0, 0, 14, 42, -0.1, -0.01, 0.4, 0.12, -0.01, 0.4, 0.3, 0.3]] },
  dance: { keys: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k): Key => [k / 2, k % 2 ? 0.02 : 0.16, k === 8 || !k ? 0 : k % 4 < 2 ? 32 : -32, k % 2 ? 20 : -20, k % 2 ? 10 : -12, ...(k % 4 < 2 ? [-0.5, 0.72, 0.2, 0.42, 0.16, 0.42] : [-0.42, 0.16, 0.42, 0.5, 0.72, 0.2]), 0.7, 0.7]) },
};
/** Where the way out is when no exit says it (« Animer », Meshs): on the floor, on its right. */
const WAY_OUT = vec(-1.5, 0.35, 1.9);
/** « Montrer la sortie »: how far its arm is up, how far its claws are lifted off the way out, how much its eye is on it (the rest on R-01). */
const POINT: readonly Key[] = [[0, 0, 0, 0], [0.55, 1, 1, 0.6], [0.85, 1, 0, 1], [1.3, 1, 0, 1], [1.55, 1, 1, 0], [1.8, 1, 0, 0], [2.05, 1, 1, 0], [2.3, 1, 0, 0], [2.55, 1, 1, 0], [2.8, 1, 0, 1], [3.4, 1, 0, 1], [4, 0, 0, 0]];
/** « Chasser de la main »: how far its arm is up, how far its claws have swept R-01 off, its eye going down to its work. */
const SHOO: readonly Key[] = [[0, 0, 0, 0], [0.45, 1, 0, 0], [0.7, 1, 1, 0], [0.9, 1, 1, 0], [1.2, 1, 0, 0], [1.45, 1, 1.15, 0], [1.75, 1, 1.15, 0.4], [2.5, 0, 0, 1]];
/** When it takes and puts down its sheet, then its box (twice). */
const SHEET: readonly [number, number] = [6.15, 9.72], TAKES = [4.5, 13.8] as const, DROPS = [10.5, 20.5] as const;
const ROOT: readonly Key[] = [[0, 0, 0], [0.5, 0, 0], [2.5, 0.6, 180], [5.5, 0.6, 180], [8.5, 0, 0], [15, 0, 0], [18, 0.6, 180], [21.5, 0.6, 180], [24, 0, 0]];
const carry = [-0.12, 0.28, 0.37], low = [-0.32, -0.07, 0.4], shelf = [-0.12, 0.365, 0.5], desk = [-0.34, 0.035, 0.57];
const HAND: readonly Key[] = [[0, ...low], [2.5, ...carry], [4, ...shelf], [4.5, ...shelf], [5.5, ...carry], [8.5, ...carry], [10.5, ...desk], [11, ...desk], [12, ...carry], [13.2, ...desk], [13.8, ...desk], [15, ...carry], [18, ...carry], [20, ...shelf], [20.5, ...shelf], [21.5, ...carry], [24, ...low]];
/** Whom it looks at when nobody is there: someone in front of the counter. */
const FACING = vec(0, 0.4, 2.2);
/** Where its own little screen is, for its eye. */
const SCREEN = vec(1.02, 1.1, 0.06);

/** Its joints, posed by what each hand must reach. */
class Joints {
  private readonly root = new Object3D();
  private readonly body = this.node(this.root, 0, HOME, -0.02);
  private readonly turn = this.node(this.body, 0, 0.485, 0);
  private readonly head = this.node(this.turn, 0, 0.035, 0);
  private readonly arms = [-1, 1].map((side): Arm => {
    const yaw = this.node(this.body, side * 0.235, 0.225, 0), upper = this.node(yaw, 0, 0, 0), fore = this.node(upper, 0, -UPPER, 0), hand = this.node(fore, 0, -FORE, 0);
    return { yaw, upper, fore, hand, fingers: [-1, 1].map(k => this.node(hand, k * 0.032, -0.054, 0)) };
  });
  private readonly cap = this.node(this.root, -0.96, CAP, 0.12);
  private readonly paper = this.node(this.root, ...PAPER);
  private readonly box = this.node(this.root, ...BOX);
  /** Shares of what goes in its right hand: the sheet, the box; and whether the box lives on the counter now, not on its shelf. It waits there while R-01 is received. */
  private readonly things = { sheet: 0, box: 0, desk: 0 };
  /** Everything that moves by itself, for the way from one pose to the next. */
  private readonly moving = [this.body, this.turn, this.head, ...this.arms.flatMap(arm => [arm.yaw, arm.upper, arm.fore, arm.hand, ...arm.fingers]), this.cap, this.paper, this.box];
  /** In the order of the parts of the model, after its furniture. */
  private readonly parts = [this.body, this.head, ...this.arms.flatMap(arm => [arm.yaw, arm.upper, arm.fore, arm.hand, ...arm.fingers]), this.cap, this.paper, this.box];
  /** Where the hand holds the sheet, then the box at each of its two journeys; the box on the counter. */
  private readonly held: { sheet: Matrix4; box: Matrix4; put: Matrix4 } | undefined;
  private readonly robot = new Vector3();

  constructor() {
    const grasp = (thing: Matrix4) => this.arms[0]!.hand.matrixWorld.clone().invert().multiply(thing);
    const at = (position: Vec3) => new Matrix4().makeTranslation(...position);
    this.typing(SHEET[0]);
    this.root.updateMatrixWorld(true);
    const sheet = grasp(at(PAPER));
    this.filing(TAKES[0]);
    this.root.updateMatrixWorld(true);
    const box = grasp(at(BOX));
    this.filing(DROPS[0]);
    this.root.updateMatrixWorld(true);
    this.held = { sheet, box, put: this.arms[0]!.hand.matrixWorld.clone().multiply(box) };
    this.things.desk = 0;
  }

  private node(parent: Object3D, x: number, y: number, z: number) {
    const node = new Object3D();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }

  /** The frames of the parts after the furniture, then those of the three tubes and their rings. */
  frames(out: readonly Matrix4[]) {
    this.root.updateMatrixWorld(true);
    this.parts.forEach((part, k) => out[k]!.copy(part.matrixWorld));
    const span = Math.max(0.08, this.body.position.y - FOOT), each = span / 3;
    for (let k = 0; k < 3; k++) {
      const middle = -span + (k + 0.5) * each;
      const [tube, ring] = [out[this.parts.length + 2 * k]!, out[this.parts.length + 2 * k + 1]!];
      tube.makeScale(1, each + 0.002, 1).setPosition(0, middle, 0).premultiply(this.body.matrixWorld);
      ring.makeTranslation(0, middle + each / 2 - 0.012, 0).premultiply(this.body.matrixWorld);
    }
    return this.parts.length + 6;
  }

  /**
   * One instant of a gesture, or `attend`: its hands on the counter, its eye on R-01, who stands at
   * `robot` (the model's metres). `clock` keeps its fingers going; `exit`: where it points.
   */
  pose(gesture: ClerkGesture | 'attend', t: number, clock = t, robot: Vector3 | undefined = undefined, exit: Vector3 | undefined = undefined) {
    const { things } = this;
    things.sheet = things.box = 0;
    this.cap.position.y = CAP;
    this.robot.copy(robot ?? FACING);
    if (gesture === 'type') this.typing(t);
    else if (gesture === 'file') this.filing(t);
    else if (gesture === 'check' || gesture === 'stamp' || gesture === 'attend') this.receive(gesture, t, clock);
    else if (gesture === 'point' || gesture === 'shoo') this.sendOff(gesture, t, exit ?? WAY_OUT);
    else this.keyed(gesture, t);
    this.hold();
  }

  /** Where it stands before R-01: it types while it checks, looks from the file to R-01 and back, then hits the red button. */
  private receive(gesture: 'check' | 'stamp' | 'attend', t: number, clock: number) {
    this.stand(0, 0);
    const [out = 0, press = 0] = gesture === 'stamp' ? track(t, [[0, 0, 0], [CLERK_PRESS - 0.25, 1, 0], [CLERK_PRESS, 1, 1], [CLERK_PRESS + 0.15, 1, 1], [1.7, 0, 0]]) : [];
    const busy = gesture === 'check' ? 1 : 0;
    this.reach(0, vec(mix(-0.17, -0.91, out), mix(0.94 + busy * 0.03 * Math.sin(clock * 9), 1.0025 - 0.024 * press, out), mix(0.41, 0.14, out)), DOWN, 0.06);
    this.reach(1, vec(0.16, 0.94 + busy * 0.03 * Math.sin(clock * 9 + 2), 0.44), DOWN, 0.12);
    this.cap.position.y = CAP - 0.024 * press;
    if (out > 0.4) this.look(vec(-0.91, 1, 0.14));
    else if (busy && t > 0.8 && t < 2.4) this.look(vec(0, 1.01, 0.44));
    else this.look(this.robot);
  }

  /** Its eye goes from what it does to `at`, by `share`. */
  glance(at: Vector3, share: number) {
    if (share <= 0) return;
    const turn = this.turn.rotation.y, tilt = this.head.rotation.x;
    this.look(at);
    this.turn.rotation.y = mix(turn, this.turn.rotation.y, share);
    this.head.rotation.x = mix(tilt, this.head.rotation.x, share);
  }

  private keyed(gesture: ClerkGesture, t: number) {
    const { keys, watch } = KEYED[gesture]!;
    const [lift, yaw, side, tilt, rx, ry, rz, lx, ly, lz, right, left] = track(t, keys) as [number, number, number, number, number, number, number, number, number, number, number, number];
    this.stand(lift, yaw * DEGREE);
    if (watch) this.look(this.robot);
    else { this.turn.rotation.set(0, 0, 0); this.head.rotation.set(0, 0, 0); }
    this.turn.rotation.y += side * DEGREE;
    this.head.rotation.x = clamp(this.head.rotation.x + tilt * DEGREE, -Math.PI / 4, Math.PI / 4);
    const tips = [vec(rx, ry, rz), vec(lx, ly, lz)] as const;
    tips.forEach((tip, k) => {
      const index = k as 0 | 1, shoulder = this.arms[index]!.yaw.position;
      // Low, the fingers point at the counter; raised, they go on along the arm.
      const along = DOWN.clone().lerp(tip.clone().sub(shoulder).normalize(), smooth((tip.y - shoulder.y + 0.2) / 0.2)).normalize();
      this.reach(index, this.body.localToWorld(tip), along.applyQuaternion(this.body.quaternion), index ? left : right);
    });
  }

  /**
   * R-01 shown the way out, then sent there (greg, 2026-12-27): the arm on that side goes up over the
   * counter, its claws aim at the exit and beat up and down on it; or they sweep it off, twice.
   */
  private sendOff(gesture: 'point' | 'shoo', t: number, exit: Vector3) {
    const point = gesture === 'point', [up, beat, eye] = track(t, point ? POINT : SHOO) as [number, number, number];
    const index = exit.x > 0 ? 1 : 0, side = index ? 1 : -1;
    // It stands up and turns to the exit a little: the arm shows clear of its body.
    // An exit at its side or behind it turns it round until its arm reaches that way.
    const angle = Math.atan2(exit.x, exit.z), away = Math.abs(angle);
    this.stand((point ? 0.24 : 0.14) * up, Math.sign(angle) * Math.max(Math.min(away * 0.4, 0.6), away - 1.4) * up);
    this.look(this.robot);
    if (point) this.glance(exit, eye);
    else this.head.rotation.x = mix(this.head.rotation.x, 0.6, eye);
    const shoulder = this.arms[index]!.yaw.position, to = this.body.worldToLocal(exit.clone()).sub(shoulder);
    const flat = vec(to.x, 0, to.z).normalize(), wrist = vec(0, 0, 0), along = vec(0, 0, 0);
    if (point) {
      wrist.copy(flat).multiplyScalar(0.5).add(vec(0, 0.3 + 0.07 * beat, 0));
      along.copy(to).sub(wrist).normalize();
      // Lifted: up along the same line, never aside.
      const pitch = Math.asin(along.y) + 1.25 * beat;
      along.copy(flat).multiplyScalar(Math.cos(pitch)).add(vec(0, Math.sin(pitch), 0));
    } else {
      // The claws hang before its chest, then the back of the hand throws them out to the way out.
      wrist.set(-side * 0.02, 0.12, 0.42).lerp(flat.clone().multiplyScalar(0.55).add(vec(0, 0.26, 0)), beat);
      const swing = -2 + 2.5 * beat;
      along.copy(flat).multiplyScalar(Math.cos(swing)).add(vec(0, Math.sin(swing), 0));
    }
    wrist.add(shoulder);
    ([R, L] as const).forEach((rest, k) => {
      const hand = new Vector3(...rest).addScaledVector(DOWN, -FINGER), way = DOWN.clone();
      if (k === index) { hand.lerp(wrist, up); way.lerp(along, up).normalize(); }
      this.reach(k as 0 | 1, this.body.localToWorld(hand.addScaledVector(way, FINGER)), way.applyQuaternion(this.body.quaternion), k !== index ? 0.1 : point ? 0.1 * (1 - up) : mix(0.1, 0.35 + 0.65 * beat, up));
    });
  }

  /** Which way its claws point (radians round the vertical, 0 in front of it, + to +x; then down) once it shows `exit`. */
  aim(exit: Vector3): readonly [round: number, down: number] {
    this.pose('point', 1.1, 1.1, undefined, exit);
    this.root.updateMatrixWorld(true);
    const { hand } = this.arms[exit.x > 0 ? 1 : 0]!, way = DOWN.clone().applyQuaternion(hand.getWorldQuaternion(new Quaternion()));
    return [Math.atan2(way.x, way.z), -Math.asin(way.y)];
  }

  /** The keyboard, then a sheet taken, read and put back. */
  private typing(q: number) {
    this.things.desk = 0;
    this.stand(0, 0);
    const taps = (shift: number) => 0.5 + 0.5 * Math.sin(q * 7 + shift);
    const blend = track(q, [[0, 0], [4.8, 0], [6.1, 1], [9.8, 1], [10.9, 0], [12, 0]])[0]!;
    const up = track(q, [[0, 0], [6.25, 0], [7.35, 1], [8.65, 1], [9.65, 0], [12, 0]])[0]!;
    const holds = q >= SHEET[0] && q < SHEET[1];
    const read = vec(0, -0.62, 0.785).normalize().lerp(vec(0, 0.26, 0.966).normalize(), up).normalize();
    const tip = vec(-0.17 + 0.025 * Math.sin(q * 1.1), 0.931 + 0.04 * taps(0), 0.41 + 0.027 * Math.sin(q * 2)).lerp(vec(-0.48, 0.872, 0.509).lerp(vec(-0.33, 1.27, 0.3), up), blend);
    this.reach(0, tip, DOWN.clone().lerp(read, blend).normalize(), holds ? 0.04 : mix(0.12, 0.75, blend), Math.PI / 2 * blend);
    this.reach(1, vec(0.16 + 0.026 * Math.cos(q * 1.2), 0.931 + 0.04 * taps(Math.PI), 0.44 + 0.024 * Math.cos(q * 2)), DOWN, 0.12);
    this.look(vec(0, 1.01, 0.44).lerp(SCREEN, 0.5 + 0.5 * Math.sin(q * 0.62)).lerp(tip, blend));
    this.things.sheet = holds ? 1 : 0;
  }

  /** A box brought from its shelf to the counter, then back to the same shelf. */
  private filing(q: number) {
    const [lift, yaw] = track(q, ROOT) as [number, number];
    this.stand(lift, yaw * Math.PI / 180);
    const carries = (q >= TAKES[0] && q < DROPS[0]) || (q >= TAKES[1] && q < DROPS[1]);
    const tip = this.body.localToWorld(vec(...track(q, HAND) as Vec3));
    this.reach(0, tip, vec(0, 0, 1).applyQuaternion(this.body.quaternion), carries ? 0.07 : 0.8);
    this.reach(1, this.body.localToWorld(vec(0.29, -0.015, 0.28)), DOWN, 0.15);
    this.look(tip);
    this.things.box = carries ? 1 : 0;
    this.things.desk = q > 7.5 && q < 17 ? 1 : 0;
  }

  /** The sheet and the box: where they live, or in its right hand. */
  hold() {
    if (!this.held) return;
    const { hand } = this.arms[0]!, { things, held } = this;
    hand.updateWorldMatrix(true, false);
    this.paper.position.set(...PAPER); this.paper.quaternion.identity();
    this.carry(this.paper, hand.matrixWorld.clone().multiply(held.sheet), things.sheet);
    this.box.position.set(...BOX); this.box.quaternion.identity();
    this.carry(this.box, held.put, things.desk);
    this.carry(this.box, hand.matrixWorld.clone().multiply(held.box), things.box);
  }

  private carry(thing: Object3D, to: Matrix4, share: number) {
    if (share <= 0) return;
    const position = new Vector3(), quaternion = new Quaternion();
    to.decompose(position, quaternion, new Vector3());
    thing.position.lerp(position, share);
    thing.quaternion.slerp(quaternion, share);
  }

  /** The value of each joint of content/kit-joints.ts now, in its own unit, nearest to `near` when an angle has several. */
  values(near?: ReadonlyMap<string, number>): Map<string, number> {
    const out = new Map<string, number>();
    const put = (id: string, value: number) => out.set(id, value);
    const angle = (id: string, radians: number) => {
      let value = radians / DEGREE;
      const last = near?.get(id);
      if (last !== undefined) for (const other of [value - 360, value + 360]) if (Math.abs(other) <= 180.5 && Math.abs(other - last) < Math.abs(value - last)) value = other;
      out.set(id, value);
    };
    put('buste-monte', this.body.position.y - HOME);
    angle('buste-tourne', this.body.rotation.y);
    angle('tete-tourne', this.turn.rotation.y);
    angle('tete-incline', this.head.rotation.x);
    this.arms.forEach((arm, index) => {
      const side = SIDES[index]!;
      const wrist = new Euler().setFromQuaternion(arm.hand.quaternion, 'XZY');
      angle(`epaule-${side}-tourne`, arm.yaw.rotation.y);
      angle(`epaule-${side}-leve`, -arm.upper.rotation.x);
      angle(`coude-${side}`, -arm.fore.rotation.x);
      angle(`poignet-${side}-plie`, wrist.x);
      angle(`poignet-${side}-cote`, wrist.z);
      angle(`poignet-${side}-tourne`, wrist.y);
      put(`pince-${side}`, arm.fingers[1]!.rotation.z / DEGREE);
    });
    put('bouton', CAP - this.cap.position.y);
    put('feuille', this.things.sheet * 100);
    put('classeur', this.things.box * 100);
    put('classeur-pose', this.things.desk * 100);
    return out;
  }

  /** Puts joints where an animation wants them, over the pose they have. */
  drive(values: ReadonlyMap<string, number>) {
    const { things } = this;
    const with_ = (id: string, use: (value: number) => void) => { const value = values.get(id); if (value !== undefined) use(value); };
    with_('buste-monte', value => { this.body.position.y = HOME + value; });
    with_('buste-tourne', value => { this.body.rotation.set(0, value * DEGREE, 0); });
    with_('tete-tourne', value => { this.turn.rotation.set(0, value * DEGREE, 0); });
    with_('tete-incline', value => { this.head.rotation.set(value * DEGREE, 0, 0); });
    this.arms.forEach((arm, index) => {
      const side = SIDES[index]!;
      with_(`epaule-${side}-tourne`, value => { arm.yaw.rotation.set(0, value * DEGREE, 0); });
      with_(`epaule-${side}-leve`, value => { arm.upper.rotation.set(-value * DEGREE, 0, 0); });
      with_(`coude-${side}`, value => { arm.fore.rotation.set(-value * DEGREE, 0, 0); });
      const wrist = ['plie', 'tourne', 'cote'].map(name => values.get(`poignet-${side}-${name}`));
      if (wrist.some(value => value !== undefined)) {
        const now = new Euler().setFromQuaternion(arm.hand.quaternion, 'XZY');
        arm.hand.quaternion.setFromEuler(new Euler(...(wrist.map((value, k) => (value === undefined ? [now.x, now.y, now.z][k]! : value * DEGREE)) as Vec3), 'XZY'));
      }
      with_(`pince-${side}`, value => { arm.fingers.forEach((finger, k) => finger.rotation.set(0, 0, (k ? 1 : -1) * value * DEGREE)); });
    });
    with_('bouton', value => { this.cap.position.y = CAP - value; });
    with_('feuille', value => { things.sheet = value / 100; });
    with_('classeur', value => { things.box = value / 100; });
    with_('classeur-pose', value => { things.desk = value / 100; });
    this.hold();
  }

  private stand(lift: number, yaw: number) {
    this.body.position.y = HOME + lift;
    this.body.rotation.set(0, yaw, 0);
    this.body.updateWorldMatrix(true, false);
  }

  private look(at: Vector3) {
    const to = this.body.worldToLocal(at.clone()).sub(vec(0, 0.52, 0));
    this.turn.rotation.set(0, Math.atan2(to.x, to.z), 0);
    this.head.rotation.set(clamp(-Math.atan2(to.y, Math.hypot(to.x, to.z)), -Math.PI / 4, Math.PI / 4), 0, 0);
  }

  /** The fingers of an arm at `tip`, pointing along `along`: two rigid segments, the wrist turns the hand. */
  private reach(index: 0 | 1, tip: Vector3, along: Vector3, open: number, twist = 0) {
    const arm = this.arms[index]!;
    const to = this.body.worldToLocal(tip.clone().addScaledVector(along, -FINGER)).sub(arm.yaw.position);
    const aim = along.clone().applyQuaternion(this.body.quaternion.clone().invert()).normalize();
    const flat = Math.hypot(to.x, to.z), d = clamp(to.length(), Math.abs(UPPER - FORE) + 0.001, UPPER + FORE - 0.001);
    if (flat > 0.0001) arm.yaw.rotation.set(0, Math.atan2(to.x, to.z), 0);
    const raise = Math.atan2(flat, -to.y) - Math.acos(clamp((UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d), -1, 1));
    arm.upper.rotation.set(-raise, 0, 0);
    arm.fore.rotation.set(-Math.acos(clamp((d * d - UPPER * UPPER - FORE * FORE) / (2 * UPPER * FORE), -1, 1)), 0, 0);
    const turned = arm.yaw.quaternion.clone().multiply(arm.upper.quaternion).multiply(arm.fore.quaternion).invert();
    const wrist = new Quaternion().setFromUnitVectors(DOWN, aim);
    if (twist) wrist.multiply(new Quaternion().setFromAxisAngle(DOWN, twist));
    arm.hand.quaternion.copy(turned.multiply(wrist));
    arm.fingers.forEach((finger, k) => finger.rotation.set(0, 0, (k ? 1 : -1) * (0.08 + 0.52 * open)));
  }

  /** The pose as it is, to leave from. */
  keep() {
    return this.moving.map(({ position, quaternion }) => ({ position: position.clone(), quaternion: quaternion.clone() }));
  }

  /** From a pose kept to the one just taken. */
  blend(from: ReturnType<Joints['keep']>, share: number) {
    this.moving.forEach((node, k) => {
      node.position.lerpVectors(from[k]!.position, node.position, share);
      node.quaternion.copy(from[k]!.quaternion.clone().slerp(node.quaternion, share));
    });
  }
}

const fit = (size: Readonly<Vec3>) => {
  const scale = Math.min(size[0] / SIZE[0], size[1] / SIZE[1], size[2] / SIZE[2]);
  return { scale, matrix: new Matrix4().makeScale(scale, scale, scale).setPosition(0, -size[1] / 2, SHIFT * scale) };
};

const station: Builder = ({ body }, { size, color }) => {
  const parts = build(color), frames = parts.map(() => new Matrix4());
  const joints = new Joints();
  joints.pose('type', 0);
  write('OCCUPE', frames.slice(1 + joints.frames(frames.slice(1))));
  const { matrix } = fit(size);
  parts.forEach((part, k) => { if (frames[k]!.determinant() > 1e-6) bake(body, part, frames[k]!.premultiply(matrix)); });
};

/** The seconds it takes to go from one thing to the next: longer out of the archives. */
const PASS = 0.6, RETURN = 1.1;
/**
 * Seconds between two poses: near, one for each picture (greg, 2026-12-27: ten a second looked like the
 * game lagging, and saved a tenth of a millisecond each); from afar, ten a second.
 */
const NEAR = 1 / 30, FAR = 0.1;

/**
 * A copy of CLERK made in Meshs, at a counter of a level (lot CLERK-3): the game decides as for the
 * model of the kit, the copy's own parts follow, each within the limits its author gave it.
 */
class Copy {
  readonly parts;
  constructor(private readonly model: KitModel) {
    this.parts = clerkPartsOf(model.parts) ?? [];
  }

  /** The value of a joint an animation puts at `share` of a part. */
  value(id: string, share: number): readonly [joint: string, value: number] | undefined {
    const found = this.parts.find(({ part }) => part.id === id);
    return found && [found.kit.joint.id, partValueOf(found.kit, found.part, share)];
  }

  /** A part that is not CLERK's, at `share`, or where it rests. */
  own(id: string, share?: number) {
    const part = this.model.parts.find(item => item.id === id);
    if (part && !this.parts.some(item => item.part === part)) this.model.pose(id, share ?? part.rest ?? 0);
  }

  /** `held`: the parts an animation holds, left where it wants them. */
  follow(values: ReadonlyMap<string, number>, held: ReadonlyMap<string, number>) {
    for (const { part, kit } of this.parts) this.model.pose(part.id, held.get(part.id) ?? partShareOf(kit, part, values.get(kit.joint.id)!, true));
  }
}

class ClerkRig implements KitRig {
  readonly geometry;
  private readonly copy: Copy | undefined;
  /** The shares an animation gives the parts of the copy. */
  private readonly held = new Map<string, number>();
  private readonly joints = new Joints();
  private readonly frames: Matrix4[];
  private readonly body: PosedParts;
  private readonly fit: { readonly matrix: Matrix4 };
  private readonly seen = { seconds: -Infinity, gesture: '', text: 'OCCUPE', driven: 0 };
  /** The way from the pose it had to the one it takes; `over`: an animation came or left, its joints go along. */
  private pass: { from: ReturnType<Joints['keep']>; at: number; lasts: number; over: boolean } | undefined;
  /** What an animation wants of its joints (lot CLERK-2), in their own units. */
  private readonly driven = new Map<string, number>();
  private touched = false;
  private readonly back = new Quaternion();

  constructor(private readonly spec: KitRigSpec) {
    const parts = build(spec.color);
    for (const part of parts.slice(0, 3)) part.remove(hiddenTriangles([{ group: 0, part: 'body', positions: part.positions, colors: part.colors, prims: part.prims }]));
    this.frames = parts.map(() => new Matrix4());
    this.copy = spec.model && new Copy(spec.model);
    this.fit = spec.model ? { matrix: spec.model.matrix.clone().multiply(new Matrix4().makeTranslation(0, 0, SHIFT)) } : fit(spec.size);
    this.joints.pose('type', 0);
    this.place('OCCUPE');
    const drawn = (_: unknown, k: number) => !this.copy || isAdded(k);
    this.body = new PosedParts(parts.filter(drawn), this.frames.filter(drawn), spec.size[1]);
    this.geometry = this.body.geometry;
  }

  private place(text: string) {
    this.frames[0]!.identity();
    write(text, this.frames.slice(1 + this.joints.frames(this.frames.slice(1))));
    for (const frame of this.frames) frame.premultiply(this.fit.matrix);
  }

  pose(id: string, share: number) {
    const [name, value] = this.copy?.value(id, share) ?? [];
    if (name === undefined) {
      // Of a copy, the game still holds the sheet and the box; a part its author added has only the animation.
      const joint = CLERK_JOINTS.find(item => item.id === id && (!this.copy || item.unit === '%'));
      if (!joint) { this.copy?.own(id, share); return; }
      this.driven.set(id, jointValue(joint, share));
    } else {
      this.held.set(id, share);
      // Its two fingers are one joint: the first says it.
      if (name === id) this.driven.set(name, value!);
    }
    this.touched = true;
  }

  release(id: string) {
    const held = this.held.delete(id), driven = this.driven.delete(id);
    if (held || driven) this.touched = true;
    else this.copy?.own(id);
  }

  update(object: Object3D, seconds: number, work?: RigWork) {
    const { seen, joints, driven } = this, clerk = work?.clerk;
    // The world went back (a restart, a save): from there again.
    if (seconds < seen.seconds) { seen.seconds = -Infinity; this.pass = undefined; }
    const [own, t] = doing(clerk?.phase ?? 'work', clerk?.seconds ?? 0, seconds);
    const gesture = clerk?.gesture?.id ?? own, at = clerk?.gesture ? clerk.gesture.seconds % CLERK_GESTURES[clerk.gesture.id].seconds : t;
    const changed = gesture !== seen.gesture, text = clerk?.text || (gesture === 'file' ? 'ARCHIVAGE' : 'OCCUPE');
    const pace = clerk?.far ? FAR : NEAR;
    if (!changed && !(this.touched && (clerk?.still || !driven.size)) && text === seen.text && seconds - seen.seconds < pace - 1e-6) return false;
    // Not in the picture: it goes on from where it will be seen next.
    if (clerk?.hidden && !clerk.still) return false;
    const inverse = this.fit.matrix.clone().invert();
    this.back.copy(object.quaternion).invert();
    const local = (point: readonly number[]) => new Vector3(...point as Vec3).sub(object.position).applyQuaternion(this.back).applyMatrix4(inverse);
    this.body.settle();
    const over = driven.size > 0 !== seen.driven > 0;
    if (clerk?.still) this.pass = undefined;
    else if ((changed || over) && Number.isFinite(seen.seconds)) {
      const from = joints.keep();
      this.pass = { from, at: seconds, over, lasts: from[0]!.position.y > HOME + 0.05 || Math.abs(from[0]!.quaternion.y) > 0.3 ? RETURN : PASS };
    }
    Object.assign(seen, { seconds, gesture, text, driven: driven.size });
    this.touched = false;
    const robot = clerk && local(clerk.robot);
    joints.pose(gesture, at, seconds, robot, clerk?.exit && local(clerk.exit));
    // R-01 walks by while it types: a glance now and then.
    if (robot && gesture === 'type' && !clerk.gesture && !clerk.still && robot.z > 0.6 && robot.length() < 3.4) joints.glance(robot, track(seconds % 7, [[0, 0], [0.7, 1], [2.6, 1], [3.3, 0], [7, 0]])[0]!);
    const share = this.pass ? (seconds - this.pass.at) / this.pass.lasts : 1;
    if (share >= 1) this.pass = undefined;
    if (this.pass && !this.pass.over) joints.blend(this.pass.from, smooth(share));
    if (driven.size) joints.drive(driven);
    if (this.pass?.over) joints.blend(this.pass.from, smooth(share));
    const { limits } = this.spec;
    if (limits) {
      const now = joints.values();
      joints.drive(new Map(Object.keys(limits).flatMap(id => {
        const value = now.get(id), kept = value === undefined ? value : within(limits, id, value);
        return kept === value ? [] : [[id, kept!] as const];
      })));
    }
    this.copy?.follow(joints.values(), this.held);
    this.place(text);
    this.body.draw();
    return true;
  }

  dispose() {
    this.geometry.dispose();
  }
}

/** How far a key may be left out (in the unit of its joint), and the time between two looks at a gesture (s). */
const LOOSE = { '°': 3, m: 0.006, '%': 2 } as const, SAMPLE = 0.05;
/** Which way CLERK points for an exit at `exit` (its own metres, + z in front of it): see `Joints.aim`. */
export const clerkAim = (exit: Vec3) => new Joints().aim(new Vector3(...exit));

/**
 * A gesture as keys of its joints (lot CLERK-2): what « Animer » lays on the timeline for the author
 * to change. Joints that keep still have one key. Shares of their travel, straight from key to key.
 */
export function clerkGestureKeys(gesture: ClerkGesture): { readonly part: string; readonly title: string; readonly keys: readonly (readonly [t: number, share: number])[] }[] {
  const { seconds } = CLERK_GESTURES[gesture];
  const joints = new Joints(), count = Math.round(seconds / SAMPLE);
  const seen: Map<string, number>[] = [];
  for (let k = 0; k <= count; k++) {
    // The last instant of a round is that of its end, not of the next one.
    joints.pose(gesture, Math.min(seconds - 1e-4, k * seconds / count));
    seen.push(joints.values(seen[k - 1]));
  }
  return CLERK_JOINTS.map(joint => {
    const values = seen.map(values => clamp(values.get(joint.id)!, joint.from, joint.to));
    const kept = new Set([0, count]);
    const cut = (a: number, b: number) => {
      let worst = LOOSE[joint.unit] as number, at = 0;
      for (let k = a + 1; k < b; k++) {
        const off = Math.abs(values[k]! - mix(values[a]!, values[b]!, (k - a) / (b - a)));
        if (off > worst) { worst = off; at = k; }
      }
      if (at) { kept.add(at); cut(a, at); cut(at, b); }
    };
    cut(0, count);
    const keys = [...kept].sort((a, b) => a - b).map(k => [Math.round(k * seconds / count * 100) / 100, Math.round(jointShare(joint, values[k]!) * 1000) / 1000] as const);
    return { part: joint.id, title: jointTitle(joint), keys: keys.every(key => key[1] === keys[0]![1]) ? keys.slice(0, 1) : keys };
  });
}

export const decorLot40Builders = { 'clerk-station': station } as const;
export const decorLot40Rigs = { 'clerk-station': (spec: KitRigSpec): KitRig => new ClerkRig(spec) };
