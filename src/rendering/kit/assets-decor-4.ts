import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  alarm, black, copper, darkSteel, fitted, glass, grass, hazard, paper, rod, rust, shades, skin, steel, stroke, tri, white, wood,
  type Builder,
} from './parts';

/*
 * Lot 4 of the decor kit (docs/38): traces of the robots and researchers who came before, clue
 * carriers, a photographic darkroom, objects at the robot's own scale. Same rules as the rest of
 * the kit (ADR 0045): front is +z, the entity box is centred on the origin, flat details sit
 * `skin` proud of their support, and anything lying flat is a thin slab resting on what is under
 * it, never a sheet floating above it.
 */

const blue = rgb('#2a6f97');
const green = rgb('#3f8f4a');
const gray = rgb('#9aa3a9');

/** Box between absolute bounds. */
function slab(m: Mesher, x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], color: RGB) {
  m.box([(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], [x[1] - x[0], y[1] - y[0], z[1] - z[0]], color);
}

/** Seven-segment strokes of the digit `digit` in a cell centred on (x, y), facing +z at depth `z`. */
const segments: Record<string, string> = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
};
function digit(m: Mesher, value: string, x: number, y: number, width: number, height: number, line: number, z: number, color: RGB) {
  const l = x - width / 2;
  const r = x + width / 2;
  const t = y + height / 2;
  const b = y - height / 2;
  const ends: Record<string, [[number, number], [number, number]]> = {
    a: [[l, t], [r, t]], b: [[r, t], [r, y]], c: [[r, y], [r, b]], d: [[l, b], [r, b]],
    e: [[l, y], [l, b]], f: [[l, t], [l, y]], g: [[l, y], [r, y]],
  };
  for (const segment of segments[value] ?? '') {
    const [p, q] = ends[segment]!;
    // Trimmed by half a line so that the bars meet without overlapping (no coplanar overlap).
    const horizontal = p[1] === q[1];
    const trim = line / 2;
    stroke(m, horizontal ? [p[0] + trim, p[1]] : [p[0], p[1] - trim], horizontal ? [q[0] - trim, q[1]] : [q[0], q[1] + trim], line, z, color);
  }
}

/* ---------- Ceux d’avant ---------- */

/** An older robot, switched off for good: two tracks, a boxy body with its wires out, head slumped forward. */
const oldRobot: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const wheel = Math.min(0.12 * h, 0.08 * d);
  for (const side of [-1, 1]) {
    put(body, side < 0 ? [-0.49, -0.33] : [0.33, 0.49], [0.02, 0.26], [-0.42, 0.42], darkSteel);
    for (const z of [-0.42, 0.42]) body.prism([0, y0 + 0.14 * h, z * d], 0, side < 0 ? -0.5 * w : 0.32 * w, side < 0 ? -0.32 * w : 0.5 * w, wheel, 8, black);
  }
  put(body, [-0.3, 0.3], [0.2, 0.66], [-0.34, 0.3], c.base);
  // Open service panel: dark cavity, three wires hanging to the floor.
  body.face([0, y0 + 0.42 * h, 0.3 * d + skin], [0.34 * w, 0.2 * h, 0], 2, 1, black);
  const wire = Math.min(0.006, 0.02 * d, 0.02 * h, 0.02 * w);
  for (const [x, tint] of [[-0.08, copper], [0, alarm], [0.08, blue]] as const) {
    rod(body, [x * w, y0 + 0.4 * h, 0.3 * d + wire], [(x * 1.6 + 0.02) * w, y0 + 0.06 * h, 0.5 * d - wire], wire, tint);
  }
  body.face([0.3 * w + skin, y0 + 0.5 * h, 0.05 * d], [0, 0.14 * h, 0.24 * d], 0, 1, rust);
  body.face([-0.1 * w, y0 + 0.66 * h + skin, -0.2 * d], [0.16 * w, 0, 0.18 * d], 1, 1, rust);
  // Head nodding forward, resting on the body: one dark lens, one cracked.
  const a = 0.3;
  const hy = Math.min(0.1 * h, 0.2 * d);
  const hz = Math.min(0.2 * d, 0.25 * h);
  const reach = Math.cos(a) * hy + Math.sin(a) * hz;
  const head: Vec3 = [0.02 * w, y0 + 0.64 * h + reach, 0.02 * d];
  const axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]];
  body.orientedBox(head, axes, [0.2 * w, hy, hz], c.light);
  const eye = Math.min(0.05 * w, 0.4 * hy);
  for (const [x, tint] of [[-0.08, black], [0.08, mix(glass, black, 0.3)]] as const) {
    const at: Vec3 = [head[0] + x * w, head[1] + 0.2 * hy * axes[1][1] + (hz + skin) * axes[2][1], head[2] + 0.2 * hy * axes[1][2] + (hz + skin) * axes[2][2]];
    body.orientedBox(at, axes, [eye, eye, skin], tint);
  }
  // One arm hanging down onto its track, the other one torn off.
  const arm = Math.min(0.03 * w, 0.03 * h, 0.05 * d);
  rod(body, [0.31 * w, y0 + 0.58 * h, 0], [0.38 * w, y0 + 0.32 * h, 0.12 * d], arm, darkSteel);
  body.box([0.38 * w, y0 + 0.3 * h, 0.12 * d], [3 * arm, 0.06 * h, 3 * arm], steel);
  body.prism([0, y0 + 0.58 * h, 0], 0, -0.36 * w, -0.3 * w, 1.5 * arm, 6, darkSteel);
};

/** Charging dock: low base with two contact rails, back tower with the charge lamp and a bolt. */
const chargingDock: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.12], [-0.5, 0.5], darkSteel);
  for (const x of [-0.18, 0.18]) put(body, [x - 0.04, x + 0.04], [0.12, 0.15], [-0.22, 0.42], copper);
  put(body, [-0.32, 0.32], [0.12, 1], [-0.5, -0.22], gray);
  put(light, [-0.2, 0.2], [0.66, 0.86], [-0.22, -0.18], c.base);
  const z = -0.22 * d + skin;
  const bolt = 0.03 * w;
  stroke(body, [0.05 * w, y0 + 0.58 * h], [-0.04 * w, y0 + 0.42 * h], bolt, z, hazard);
  stroke(body, [-0.04 * w, y0 + 0.42 * h], [0.04 * w, y0 + 0.42 * h], bolt, z, hazard);
  stroke(body, [0.04 * w, y0 + 0.42 * h], [-0.05 * w, y0 + 0.26 * h], bolt, z, hazard);
  const cable = Math.min(0.008, 0.03 * h, 0.03 * d, 0.03 * w);
  rod(body, [0.32 * w, y0 + 0.4 * h, -0.36 * d], [0.46 * w, y0 + 0.12 * h + cable, -0.36 * d], cable, black);
};

/** Workshop robot arm frozen mid-gesture: base, turret, upper arm and forearm, wrist and two fingers. */
const robotArm: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const ra = Math.min(0.06 * w, 0.035 * h, 0.16 * d);
  const rb = Math.min(0.2 * w, 0.4 * d);
  const xb = -0.5 * w + rb;
  body.prism([xb, 0, 0], 1, y0, y0 + 0.06 * h, rb, 10, darkSteel);
  body.prism([xb, 0, 0], 1, y0 + 0.06 * h, y0 + 0.08 * h, rb, 10, hazard);
  body.prism([xb, 0, 0], 1, y0 + 0.08 * h, y0 + 0.2 * h, 0.7 * rb, 10, c.base);
  const shoulder: Vec3 = [xb, y0 + 0.24 * h, 0];
  const elbow: Vec3 = [0.05 * w, y0 + 0.8 * h, 0];
  const wrist: Vec3 = [0.3 * w, y0 + 0.56 * h, 0];
  body.tube(shoulder, elbow, ra, 6, c.base);
  body.tube(elbow, wrist, 0.8 * ra, 6, c.base);
  for (const [at, r] of [[shoulder, 1.4 * ra], [elbow, 1.2 * ra], [wrist, ra]] as const) body.prism([at[0], at[1], 0], 2, -1.6 * ra, 1.6 * ra, r, 8, darkSteel);
  body.box([wrist[0], wrist[1] - 1.6 * ra, 0], [1.8 * ra, 2 * ra, 1.8 * ra], darkSteel);
  for (const z of [-0.6, 0.6]) body.box([wrist[0], wrist[1] - 3.8 * ra, z * ra], [0.5 * ra, 2.6 * ra, 0.35 * ra], steel);
  const cable = 0.25 * ra;
  rod(body, [xb + 0.7 * rb, y0 + 0.14 * h, 0], [shoulder[0] + 0.4 * ra, shoulder[1] + 2.2 * ra, 1.2 * ra], cable, black);
};

/** Stacking bin of spare parts: sloped sides, open front, gears, a motor, a circuit board, bolts. */
const partsBin: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const side = (xa: number, xb: number) => {
    const corners: Vec3[] = [];
    for (let i = 0; i < 8; i++) {
      const front = (i & 4) !== 0;
      corners.push([(i & 1 ? xb : xa) * w, i & 2 ? y0 + (front ? 0.45 : 1) * h : y0, (front ? 0.5 : -0.5) * d]);
    }
    body.hexahedron(corners, c.base);
  };
  side(-0.5, -0.44);
  side(0.44, 0.5);
  put(body, [-0.44, 0.44], [0, 0.08], [-0.42, 0.42], c.base);
  put(body, [-0.44, 0.44], [0, 1], [-0.5, -0.42], c.base);
  body.box([0, y0 + 0.225 * h, (0.42 * d + 0.5 * d - skin) / 2], [0.88 * w, 0.45 * h, 0.08 * d - skin], c.base);
  body.face([0, y0 + 0.25 * h, 0.5 * d], [0.4 * w, 0.22 * h, 0], 2, 1, white);
  const floor = y0 + 0.08 * h;
  const g1 = Math.min(0.14 * w, 0.2 * d);
  body.prism([-0.22 * w, 0, 0.1 * d], 1, floor, floor + 0.08 * h, g1, 10, steel);
  const g2 = Math.min(0.12 * w, 0.3 * h, 0.2 * d);
  body.prism([0.16 * w, floor + g2, 0], 2, -0.12 * d, -0.04 * d, g2, 10, copper);
  const motor = Math.min(0.12 * h, 0.1 * d);
  body.prism([0, floor + motor, 0.2 * d], 0, 0.02 * w, 0.3 * w, motor, 8, darkSteel);
  body.prism([0, floor + motor, 0.2 * d], 0, 0.3 * w, 0.38 * w, 0.25 * motor, 6, steel);
  put(body, [-0.4, -0.06], [0.08, 0.62], [-0.42, -0.38], green);
  for (const [x, y] of [[-0.32, 0.45], [-0.18, 0.3], [-0.14, 0.5]] as const) body.face([x * w, y0 + y * h, -0.38 * d + skin], [0.08 * w, 0.08 * h, 0], 2, 1, black);
  for (const [x, z] of [[-0.05, 0.3], [0.3, -0.2], [-0.35, -0.15], [0.12, 0.32]] as const) {
    body.box([x * w, floor + 0.02 * h, z * d], [0.06 * w, 0.04 * h, 0.04 * d], steel);
  }
};

/* ---------- Supports d’indices ---------- */

/** Evacuation plan: green plate, white map of five rooms around a corridor, « you are here », escape route. */
const evacuationPlan: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const zp = d / 2 - 2 * skin;
  body.box([0, 0, (zp - d / 2) / 2], [w, h, zp + d / 2], c.base);
  const z1 = zp + skin;
  const z2 = d / 2;
  const at = (x: number, y: number): [number, number] => [x * w, y * h];
  body.face([0, -0.06 * h, z1], [0.92 * w, 0.78 * h, 0], 2, 1, white);
  stroke(body, at(-0.3, 0.42), at(0.1, 0.42), 0.05 * h, z1, white);
  stroke(body, at(0.16, 0.42), at(0.3, 0.42), 0.05 * h, z1, white);
  const wall = Math.min(0.012 * h, 0.01 * w);
  const walls: [number, number, number, number][] = [
    [-0.42, -0.3, 0.42, -0.3], [0.42, -0.3, 0.42, 0.24], [0.42, 0.24, -0.42, 0.24],
    [-0.42, 0.24, -0.42, 0.04], [-0.42, -0.04, -0.42, -0.3],
    [-0.42, 0.04, -0.32, 0.04], [-0.24, 0.04, 0.02, 0.04], [0.1, 0.04, 0.22, 0.04], [0.32, 0.04, 0.42, 0.04],
    [-0.42, -0.04, -0.26, -0.04], [-0.16, -0.04, 0.16, -0.04], [0.26, -0.04, 0.42, -0.04],
    [-0.14, 0.04, -0.14, 0.24], [0.14, 0.04, 0.14, 0.24], [0, -0.3, 0, -0.04],
  ];
  for (const [x1, y1, x2, y2] of walls) {
    // Walls are drawn end to end with their own width, trimmed so that corners do not overlap.
    const horizontal = y1 === y2;
    const t = wall / 2 / (horizontal ? w : h);
    const p = horizontal ? at(Math.min(x1, x2) + t, y1) : at(x1, Math.min(y1, y2) + t);
    const q = horizontal ? at(Math.max(x1, x2) - t, y1) : at(x1, Math.max(y1, y2) - t);
    stroke(body, p, q, wall, z2, darkSteel);
  }
  for (let i = 0; i < 4; i++) stroke(body, at(0.24 + 0.04 * i, -0.26), at(0.24 + 0.04 * i, -0.1), 0.5 * wall, z2, gray);
  const route = 0.02 * h;
  body.disc([0.28 * w, 0.14 * h, z2], 2, Math.min(0.03 * h, 0.03 * w), 8, alarm, 1);
  stroke(body, at(0.28, 0.11), at(0.28, route / 2 / h), route, z2, green);
  stroke(body, at(0.28 + route / 2 / w, 0), at(-0.36, 0), route, z2, green);
  tri(body, [-0.44 * w, 0, z2], [-0.36 * w, 0.025 * h, z2], [-0.36 * w, -0.025 * h, z2], green, [0, 0, 1]);
  for (const [x, y] of [[-0.3, 0.2], [0.05, -0.26]] as const) body.face([x * w, y * h, z2], [0.025 * w, 0.03 * h, 0], 2, 1, alarm);
  body.disc([-0.38 * w, -0.4 * h, z2], 2, Math.min(0.02 * h, 0.02 * w), 6, alarm, 1);
  stroke(body, at(-0.34, -0.4), at(-0.12, -0.4), 0.5 * wall, z2, gray);
  tri(body, [-0.02 * w, -0.4 * h, z2], [0.03 * w, -0.38 * h, z2], [0.03 * w, -0.42 * h, z2], green, [0, 0, 1]);
  stroke(body, at(0.06, -0.4), at(0.26, -0.4), 0.5 * wall, z2, gray);
  body.face([0.32 * w, -0.4 * h, z2], [0.025 * w, 0.03 * h, 0], 2, 1, alarm);
  stroke(body, at(0.36, -0.4), at(0.43, -0.4), 0.5 * wall, z2, gray);
};

/** Room plate: a lab flask pictogram and the room number in large digits. */
const roomPlate: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const zp = d / 2 - 2 * skin;
  body.box([0, 0, (zp - d / 2) / 2], [w, h, zp + d / 2], c.base);
  const z1 = zp + skin;
  const z2 = d / 2;
  body.face([-0.31 * w, 0, z1], [0.26 * w, 0.7 * h, 0], 2, 1, white);
  const line = Math.min(0.06 * h, 0.03 * w);
  stroke(body, [-0.34 * w, 0.24 * h], [-0.34 * w, 0.02 * h], line, z2, c.base);
  stroke(body, [-0.28 * w, 0.24 * h], [-0.28 * w, 0.02 * h], line, z2, c.base);
  tri(body, [-0.31 * w, 0.06 * h, z2], [-0.4 * w, -0.26 * h, z2], [-0.22 * w, -0.26 * h, z2], c.base, [0, 0, 1]);
  for (const [i, value] of [...'107'].entries()) digit(body, value, (0.0 + 0.15 * i) * w, 0.08 * h, 0.1 * w, 0.46 * h, Math.min(0.08 * h, 0.025 * w), z1, white);
  stroke(body, [-0.05 * w, -0.3 * h], [0.32 * w, -0.3 * h], 0.05 * h, z1, rgb('#9fb3c4'));
};

/** Arrow painted on the floor, with two dashes of its tail. */
const floorArrow: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.26, 0.1], [0, 1], [-0.14, 0.14], c.base);
  for (const x of [-0.5, -0.4]) put(body, [x, x + 0.07], [0, 1], [-0.14, 0.14], c.base);
  const head = (y: number): Vec3[] => [[0.1 * w, y, -0.5 * d], [0.5 * w, y, 0], [0.1 * w, y, 0.5 * d]];
  body.loft(head(-h / 2), head(h / 2), c.base);
};

/** Typewriter: stepped key rows, space bar, platen with a typed sheet, carriage return lever. */
const typewriter: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.25], [-0.5, 0.5], c.base);
  put(body, [-0.5, 0.5], [0.25, 0.55], [-0.5, 0], c.base);
  put(body, [-0.44, 0.44], [0.25, 0.3], [0, 0.47], darkSteel);
  for (let row = 0; row < 4; row++) {
    const zc = 0.42 - 0.1 * row;
    const top = 0.3 + 0.06 * row;
    if (row > 0) put(body, [-0.44, 0.44], [0.25, top], [zc - 0.05, zc + 0.05], darkSteel);
    const y = y0 + (row > 0 ? top : 0.3) * h + skin;
    if (row === 0) body.face([0, y, zc * d], [0.5 * w, 0, 0.05 * d], 1, 1, paper);
    else for (let k = 0; k < 9; k++) body.face([(-0.36 + 0.09 * k) * w, y, zc * d], [0.06 * w, 0, 0.06 * d], 1, 1, paper);
  }
  put(body, [-0.4, 0.4], [0.55, 0.6], [-0.42, 0], darkSteel);
  const platen = Math.min(0.08 * h, 0.1 * d);
  body.prism([0, y0 + 0.62 * h, -0.2 * d], 0, -0.42 * w, 0.42 * w, platen, 10, black);
  for (const [a, b] of [[-0.5, -0.42], [0.42, 0.5]] as const) body.prism([0, y0 + 0.62 * h, -0.2 * d], 0, a * w, b * w, 0.7 * platen, 8, darkSteel);
  put(body, [-0.24, 0.24], [0.6, 1], [-0.33, -0.31], paper);
  for (const [i, length] of [0.36, 0.4, 0.3, 0.38, 0.22].entries()) {
    const y = y0 + (0.95 - 0.04 * i) * h;
    stroke(body, [-0.2 * w, y], [(-0.2 + length) * w, y], 0.012 * h, -0.31 * d + skin, darkSteel);
  }
  const lever = Math.min(0.006, 0.02 * h, 0.02 * w);
  rod(body, [-0.42 * w, y0 + 0.66 * h, -0.15 * d], [-0.45 * w, y0 + 0.74 * h, 0.1 * d], lever, steel);
};

/** Rubber stamp standing on its rubber beside an open ink pad. */
const rubberStamp: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.02], [0, 0.14], [-0.45, 0.45], c.base);
  put(body, [-0.45, -0.03], [0.14, 0.17], [-0.4, 0.4], rgb('#4b2a6f'));
  put(body, [0.12, 0.48], [0, 0.08], [-0.3, 0.3], black);
  put(body, [0.1, 0.5], [0.08, 0.3], [-0.34, 0.34], wood);
  body.prism([0.3 * w, 0, 0], 1, y0 + 0.3 * h, y0 + 0.55 * h, Math.min(0.06 * w, 0.1 * d), 8, mix(wood, black, 0.3));
  body.prism([0.3 * w, 0, 0], 1, y0 + 0.55 * h, y0 + h, Math.min(0.14 * w, 0.2 * d), 8, alarm, Math.min(0.09 * w, 0.13 * d));
};

/** Pile of six folders, slightly askew; papers stick out, the top one has a label and a rubber band. */
const fileStack: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const folders = [
    [0.18, c.base, 0.02, -0.01], [0.14, rgb('#c9b26a'), -0.02, 0.02], [0.2, gray, 0.01, 0.025],
    [0.12, alarm, -0.025, -0.02], [0.16, c.dark, 0.02, 0.01], [0.14, rgb('#c9b26a'), -0.01, -0.025],
  ] as const;
  let y = y0;
  for (const [i, [t, tint, dx, dz]] of folders.entries()) {
    const thick = t * h;
    body.box([dx * w, y + thick / 2, dz * d], [0.88 * w, thick, 0.88 * d], tint);
    if (i === 1 || i === 3) {
      // Papers sticking out of the front of the folder.
      const front = (dz + 0.44) * d;
      slab(body, [(dx - 0.15) * w, (dx + 0.25) * w], [y + 0.3 * thick, y + 0.7 * thick], [front - 0.05 * d, Math.min(0.495 * d, front + 0.04 * d)], paper);
    }
    y += thick;
  }
  const [, , dx, dz] = folders[5];
  const top = y;
  body.box([dx * w, top + skin, dz * d], [0.3 * w, 2 * skin, 0.12 * d], white);
  body.box([(dx + 0.22) * w, top - 0.07 * h, dz * d], [0.03 * w, 0.14 * h + 2 * skin, 0.88 * d + 2 * skin], black);
};

/** Investigation board: cork in a wooden frame, photos, notes and a map pinned up, joined by red strings. */
const investigationBoard: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const frame = mix(wood, black, 0.25);
  put(body, [-0.5, 0.5], [0, 0.05], [-0.5, 0.5], frame);
  put(body, [-0.5, 0.5], [0.95, 1], [-0.5, 0.5], frame);
  put(body, [-0.5, -0.47], [0.05, 0.95], [-0.5, 0.5], frame);
  put(body, [0.47, 0.5], [0.05, 0.95], [-0.5, 0.5], frame);
  const zc = d / 2 - 4 * skin;
  body.box([0, 0, (zc - d / 2) / 2], [0.94 * w, 0.9 * h, zc + d / 2], c.base);
  const [l1, l2, l3] = [zc + skin, zc + 2 * skin, zc + 3 * skin];
  type Item = { x: number; y: number; sx: number; sy: number; kind: 'photo' | 'note' | 'map'; tint: RGB };
  const items: Record<string, Item> = {
    A: { x: -0.33, y: 0.22, sx: 0.14, sy: 0.22, kind: 'photo', tint: rgb('#5d6b73') },
    B: { x: -0.02, y: 0.26, sx: 0.14, sy: 0.22, kind: 'photo', tint: rgb('#7a8a6a') },
    C: { x: 0.3, y: 0.25, sx: 0.12, sy: 0.16, kind: 'note', tint: rgb('#f4e285') },
    D: { x: 0.24, y: -0.18, sx: 0.26, sy: 0.3, kind: 'map', tint: paper },
    E: { x: -0.3, y: -0.2, sx: 0.14, sy: 0.22, kind: 'photo', tint: rgb('#4a4f63') },
    F: { x: -0.02, y: -0.06, sx: 0.12, sy: 0.14, kind: 'note', tint: rgb('#e8b4b8') },
  };
  const pin = Math.min(0.012, 0.03 * w, 0.03 * h);
  const pins: Record<string, [number, number]> = {};
  for (const [name, item] of Object.entries(items)) {
    const x = item.x * w;
    const y = item.y * h;
    if (item.kind === 'photo') {
      body.face([x, y, l1], [item.sx * w, item.sy * h, 0], 2, 1, white);
      body.face([x, y + 0.03 * h, l2], [0.8 * item.sx * w, 0.7 * item.sy * h, 0], 2, 1, item.tint);
    } else {
      body.face([x, y, l1], [item.sx * w, item.sy * h, 0], 2, 1, item.tint);
      const lines = item.kind === 'map' ? 4 : 3;
      for (let i = 0; i < lines; i++) {
        const ly = y + (0.2 - 0.14 * i) * item.sy * h;
        stroke(body, [x - 0.35 * item.sx * w, ly], [x + (0.35 - 0.1 * i) * item.sx * w, ly - (item.kind === 'map' ? 0.1 * item.sy * h : 0)], 0.012 * h, l2, item.kind === 'map' ? blue : darkSteel);
      }
    }
    pins[name] = [x, y + 0.4 * item.sy * h];
  }
  body.disc([0.3 * w, -0.24 * h, l3], 2, 0.03 * Math.min(w, h), 8, alarm, 1);
  const string = Math.min(0.004, 0.01 * h);
  for (const [a, b] of [['A', 'B'], ['B', 'C'], ['B', 'F'], ['F', 'D'], ['F', 'E'], ['A', 'E']] as const) stroke(body, pins[a]!, pins[b]!, string, l3, alarm);
  for (const [x, y] of Object.values(pins)) body.box([x, y, (zc + d / 2) / 2], [pin, pin, d / 2 - zc], alarm);
};

/** Drafting table: steel trestles, tilted board, a blueprint pinned on it, parallel rule and pencil. */
const draftingTable: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const a = 0.35;
  const [ca, sa] = [Math.cos(a), Math.sin(a)];
  const thick = Math.min(0.025, 0.05 * h, 0.05 * d);
  const half: Vec3 = [0.48 * w, thick / 2, 0.45 * d];
  const cy = h / 2 - half[2] * sa - thick;
  const n: Vec3 = [0, ca, sa];
  const t: Vec3 = [0, -sa, ca];
  body.orientedBox([0, cy, 0], [[1, 0, 0], n, t], half, c.base);
  for (const x of [-0.42, 0.42]) {
    for (const z of [-0.36, 0.36]) {
      const top = cy - z * d * Math.tan(a);
      body.box([x * w, (y0 + top) / 2, z * d], [0.04 * w, top - y0, 0.04 * d], darkSteel);
    }
    put(body, [x - 0.03, x + 0.03], [0, 0.04], [-0.45, 0.45], darkSteel);
  }
  put(body, [-0.42, 0.42], [0.3, 0.34], [-0.38, -0.34], darkSteel);
  // Things lying on the board, offset along its normal.
  const on = (u: number, s: number, lift: number): Vec3 => [u * w, cy + n[1] * lift + t[1] * s * d, n[2] * lift + t[2] * s * d];
  const paperThick = Math.min(0.002, 0.2 * thick);
  const sheet = thick / 2 + paperThick / 2;
  body.orientedBox(on(-0.04, -0.06, sheet), [[1, 0, 0], n, t], [0.36 * w, paperThick / 2, 0.32 * d], rgb('#2a5f9e'));
  const lift = thick / 2 + paperThick + skin;
  const line = (p: [number, number], q: [number, number]) => {
    const dx = (q[0] - p[0]) * w;
    const ds = (q[1] - p[1]) * d;
    const length = Math.hypot(dx, ds);
    const width = Math.min(0.006, 0.01 * w);
    const ou = -ds / length * width / 2 / w;
    const os = dx / length * width / 2 / d;
    body.quad(on(p[0] + ou, p[1] + os, lift), on(q[0] + ou, q[1] + os, lift), on(q[0] - ou, q[1] - os, lift), on(p[0] - ou, p[1] - os, lift), white, n);
  };
  const plan: [number, number, number, number][] = [
    [-0.3, -0.3, 0.1, -0.3], [0.1, -0.3, 0.1, 0.06], [0.1, 0.06, -0.3, 0.06], [-0.3, 0.06, -0.3, -0.3],
    [-0.3, -0.12, -0.1, -0.12], [-0.1, -0.12, -0.1, 0.06], [0.16, -0.3, 0.16, 0.06], [-0.3, 0.14, 0.1, 0.14],
    [0.2, -0.2, 0.28, -0.28], [0.2, -0.04, 0.28, 0.04],
  ];
  for (const [u1, s1, u2, s2] of plan) line([u1, s1], [u2, s2]);
  const rule = Math.min(0.01, 0.2 * thick);
  body.orientedBox(on(0, 0.32, thick / 2 + rule / 2), [[1, 0, 0], n, t], [0.46 * w, rule / 2, 0.03 * d], rgb('#c8d8dc'));
  body.orientedBox(on(0.3, 0.12, thick / 2 + rule / 2), [[1, 0, 0], n, t], [0.06 * w, rule / 2, rule / 2], hazard);
};

/* ---------- Labo photo ---------- */

/** Photo enlarger: baseboard and easel with a sheet, column, lamp head, pleated bellows, lens and red filter. */
const photoEnlarger: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.04], [-0.5, 0.5], mix(wood, white, 0.4));
  put(body, [-0.36, 0.36], [0.04, 0.055], [-0.2, 0.42], white);
  for (const [x, z] of [[[-0.4, -0.36], [-0.24, 0.46]], [[0.36, 0.4], [-0.24, 0.46]]] as const) put(body, x, [0.04, 0.07], z, hazard);
  for (const z of [[-0.24, -0.2], [0.42, 0.46]] as const) put(body, [-0.36, 0.36], [0.04, 0.07], z, hazard);
  const rc = Math.min(0.05 * w, 0.06 * d);
  body.prism([0, 0, -0.38 * d], 1, y0 + 0.04 * h, h / 2, rc, 8, steel);
  body.box([0, y0 + 0.7 * h, -0.38 * d], [3 * rc, 0.08 * h, 3 * rc], darkSteel);
  put(body, [-0.06, 0.06], [0.7, 0.74], [-0.38, -0.12], darkSteel);
  put(body, [-0.24, 0.24], [0.74, 0.94], [-0.2, 0.24], c.base);
  put(body, [-0.14, 0.14], [0.94, 1], [-0.1, 0.14], darkSteel);
  for (const [i, [y1, y2]] of [[0.68, 0.74], [0.62, 0.68], [0.56, 0.62]].entries()) {
    const k = i % 2 ? 0.34 : 0.4;
    put(body, [-k / 2 - 0.02, k / 2 + 0.02], [y1!, y2!], [0.02 - k / 2, 0.02 + k / 2], i % 2 ? darkSteel : black);
  }
  put(body, [-0.16, 0.16], [0.53, 0.56], [-0.14, 0.18], darkSteel);
  const lens = Math.min(0.07 * w, 0.07 * d);
  body.prism([0, 0, 0.02 * d], 1, y0 + 0.45 * h, y0 + 0.53 * h, lens, 8, black);
  body.disc([0, y0 + 0.45 * h - skin, 0.02 * d], 1, 0.6 * lens, 8, glass, -1);
  put(body, [0.1, 0.22], [0.47, 0.49], [-0.02, 0.12], alarm);
  const crank = Math.min(0.04 * h, 0.5 * rc);
  body.prism([0, y0 + 0.7 * h, -0.38 * d], 0, 1.5 * rc, 1.5 * rc + 0.1 * w, crank, 6, darkSteel);
};

/** Three developing trays (developer, stop, fixer), a print soaking in the first, tongs across the rims. */
const developingTrays: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const wall = Math.min(0.01, 0.04 * w, 0.04 * d);
  const floor = 0.12 * h;
  const level = y0 + 0.6 * h;
  const trays = [[-0.335, c.base, rgb('#8a7a4a')], [0, alarm, rgb('#7a5a4a')], [0.335, gray, rgb('#5f6f6a')]] as const;
  for (const [x, tint, liquid] of trays) {
    const cx = x * w;
    const hw = 0.155 * w;
    slab(body, [cx - hw, cx + hw], [y0, y0 + floor], [-d / 2, d / 2], tint);
    for (const z of [-1, 1]) slab(body, [cx - hw, cx + hw], [y0, h / 2], z < 0 ? [-d / 2, -d / 2 + wall] : [d / 2 - wall, d / 2], tint);
    for (const s of [-1, 1]) slab(body, s < 0 ? [cx - hw, cx - hw + wall] : [cx + hw - wall, cx + hw], [y0, h / 2], [-d / 2 + wall, d / 2 - wall], tint);
    slab(body, [cx - hw + wall, cx + hw - wall], [y0 + floor, level], [-d / 2 + wall, d / 2 - wall], liquid);
  }
  const px = -0.335 * w;
  slab(body, [px - 0.09 * w, px + 0.09 * w], [level, level + 0.04 * h], [-0.3 * d, 0.3 * d], white);
  slab(body, [px - 0.075 * w, px + 0.075 * w], [level + 0.04 * h, level + 0.08 * h], [-0.24 * d, 0.24 * d], rgb('#55606a'));
  const tong = Math.min(0.004, 0.06 * h, 0.02 * d);
  for (const x of [-0.17, 0.17]) {
    for (const dz of [-0.02, 0.02]) rod(body, [(x - 0.1) * w, h / 2 - 1.5 * tong, (-0.2 + dz) * d], [(x + 0.1) * w, h / 2 - 1.5 * tong, (0.1 + dz) * d], tong, wood);
  }
};

/** Drying line on the wall: wire sagging between two hooks, four prints held by clothespins. */
const dryingLine: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const top = y0 + 0.92 * h;
  const sag = y0 + 0.84 * h;
  for (const s of [-1, 1]) slab(body, s < 0 ? [-0.5 * w, -0.46 * w] : [0.46 * w, 0.5 * w], [y0 + 0.86 * h, h / 2], [-d / 2, 0.1 * d], c.base);
  const wire = Math.min(0.0015, 0.05 * d, 0.01 * h);
  rod(body, [-0.46 * w, top, 0], [0, sag, 0], wire, darkSteel);
  rod(body, [0, sag, 0], [0.46 * w, top, 0], wire, darkSteel);
  const wireAt = (x: number) => sag + (top - sag) * Math.abs(x) / (0.46 * w);
  const thick = Math.min(0.002, 0.1 * d);
  const z1 = thick / 2 + skin;
  const z2 = thick / 2 + 2 * skin;
  const pw = 0.16 * w;
  const ph = 0.62 * h;
  for (const [i, f] of [-0.33, -0.11, 0.11, 0.33].entries()) {
    const x = f * w;
    const yt = wireAt(x) - 0.02 * h;
    const yc = yt - ph / 2;
    body.box([x, yc, 0], [pw, ph, thick], white);
    const iw = 0.84 * pw;
    const ih = 0.8 * ph;
    const iy = yc + 0.04 * ph;
    if (i === 0) {
      body.face([x, iy + ih / 4, z1], [iw, ih / 2, 0], 2, 1, rgb('#9fd3ea'));
      body.face([x, iy - ih / 4, z1], [iw, ih / 2, 0], 2, 1, mix(grass, black, 0.2));
      body.face([x + 0.15 * iw, iy - 0.1 * ih, z2], [0.16 * iw, 0.4 * ih, 0], 2, 1, darkSteel);
    } else if (i === 1) {
      body.face([x, iy, z1], [iw, ih, 0], 2, 1, rgb('#3a3f44'));
      body.disc([x, iy, z2], 2, 0.25 * Math.min(iw, ih), 8, white, 1);
    } else if (i === 2) {
      body.face([x, iy, z1], [iw, ih, 0], 2, 1, gray);
      for (const k of [-1, 1]) {
        stroke(body, [x + k * 0.2 * iw, iy - 0.45 * ih], [x + k * 0.2 * iw, iy + 0.45 * ih], 0.04 * iw, z2, white);
        stroke(body, [x - 0.45 * iw, iy + k * 0.2 * ih], [x + 0.45 * iw, iy + k * 0.2 * ih], 0.04 * ih, z2, white);
      }
    } else {
      body.face([x, iy, z1], [iw, ih, 0], 2, 1, rgb('#22272b'));
      body.face([x - 0.1 * iw, iy + 0.1 * ih, z2], [0.3 * iw, 0.2 * ih, 0], 2, 1, rgb('#3f474d'));
    }
    const peg = Math.min(0.012, 0.02 * w);
    body.box([x, wireAt(x) - 0.04 * h, 0], [peg, 0.14 * h, Math.min(0.012, 0.6 * d)], wood);
  }
};

/** Darkroom safelight: wall bracket, housing, recessed red pane (the lamp) in its bezel. */
const safelight: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.2, 0.2], [0.25, 0.75], [-0.5, -0.42], darkSteel);
  put(body, [-0.5, 0.5], [0.42, 0.58], [-0.5, -0.4], darkSteel);
  for (const x of [[-0.5, -0.42], [0.42, 0.5]] as const) put(body, x, [0.42, 0.58], [-0.4, -0.05], darkSteel);
  put(body, [-0.42, 0.42], [0, 1], [-0.4, 0.1], black);
  put(body, [-0.42, 0.42], [0, 0.12], [0.1, 0.5], black);
  put(body, [-0.42, 0.42], [0.88, 1], [0.1, 0.5], black);
  put(body, [-0.42, -0.32], [0.12, 0.88], [0.1, 0.5], black);
  put(body, [0.32, 0.42], [0.12, 0.88], [0.1, 0.5], black);
  put(light, [-0.32, 0.32], [0.12, 0.88], [0.1, 0.36], c.base);
};

/** Overhead projector: body with its glass stage (the lamp), column, focus knob, head with lens and mirror. */
const overheadProjector: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  body.box([0, y0 + 0.15 * h, -skin / 2], [w, 0.3 * h, d - skin], gray);
  for (let i = 0; i < 4; i++) stroke(body, [(-0.3 + 0.06 * i) * w, y0 + 0.08 * h], [(-0.3 + 0.06 * i) * w, y0 + 0.22 * h], 0.02 * w, d / 2, darkSteel);
  body.face([0.3 * w, y0 + 0.15 * h, d / 2], [0.08 * w, 0.06 * h, 0], 2, 1, alarm);
  put(light, [-0.4, 0.4], [0.3, 0.32], [-0.36, 0.44], c.base);
  put(body, [-0.05, 0.05], [0.3, 0.92], [-0.5, -0.42], darkSteel);
  body.prism([0, y0 + 0.62 * h, -0.46 * d], 0, 0.05 * w, 0.12 * w, Math.min(0.03 * h, 0.04 * d), 8, black);
  put(body, [-0.04, 0.04], [0.86, 0.92], [-0.42, -0.06], darkSteel);
  body.prism([0, 0, 0.04 * d], 1, y0 + 0.72 * h, y0 + 0.82 * h, Math.min(0.1 * w, 0.1 * d), 8, black);
  const [yb, yt] = [y0 + 0.82 * h, h / 2];
  const [zb, zt, zr] = [0.02 * d, 0.16 * d, -0.06 * d];
  const corners: Vec3[] = [];
  for (let i = 0; i < 8; i++) {
    const high = (i & 2) !== 0;
    corners.push([(i & 1 ? 0.14 : -0.14) * w, high ? yt : yb, i & 4 ? (high ? zt : zb) : zr]);
  }
  body.hexahedron(corners, darkSteel);
  const length = Math.hypot(yt - yb, zt - zb);
  const nrm: Vec3 = [0, -(zt - zb) / length, (yt - yb) / length];
  const face = (x: number, s: number): Vec3 => [x * w, yb + (yt - yb) * s + nrm[1] * skin, zb + (zt - zb) * s + nrm[2] * skin];
  body.quad(face(-0.12, 0.1), face(0.12, 0.1), face(0.12, 0.9), face(-0.12, 0.9), mix(glass, black, 0.55), nrm);
};

/* ---------- À l’échelle du robot ---------- */

/** Cable protector across a passage: trapezoid ramp, yellow chevrons, two cables in and out of its channels. */
const cableProtector: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const top = h / 2 - skin;
  const corners: Vec3[] = [];
  for (let i = 0; i < 8; i++) {
    const high = (i & 2) !== 0;
    corners.push([(i & 1 ? 0.42 : -0.42) * w, high ? top : y0, (i & 4 ? 1 : -1) * (high ? 0.2 : 0.5) * d]);
  }
  body.hexahedron(corners, c.base);
  for (let k = 0; k < 6; k++) {
    const x = (-0.38 + 0.12 * k) * w;
    body.quad([x, h / 2, -0.2 * d], [x + 0.04 * w, h / 2, -0.2 * d], [x + 0.1 * w, h / 2, 0.2 * d], [x + 0.06 * w, h / 2, 0.2 * d], hazard, [0, 1, 0]);
  }
  const cable = Math.min(0.012, 0.25 * h, 0.05 * d);
  for (const s of [-1, 1]) {
    for (const z of [-0.12, 0.12]) {
      body.face([s * (0.42 * w + skin), y0 + 1.1 * cable, z * d], [0, 2.2 * cable, 2.6 * cable], 0, s as 1 | -1, black);
      body.prism([0, y0 + cable, z * d], 0, s < 0 ? -0.5 * w : 0.42 * w, s < 0 ? -0.42 * w : 0.5 * w, cable, 6, z < 0 ? black : blue);
    }
  }
};

/** Pile of six books, each a little askew: covers, spine, page block set back from the edges. */
const bookStack: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const books = [
    [0.2, 0.05, 1, 1, alarm], [0.14, -0.08, 0.86, 0.9, blue], [0.18, 0.02, 0.95, 0.8, green],
    [0.12, 0.1, 0.8, 0.85, c.base], [0.2, -0.04, 0.9, 0.92, rgb('#2f4858')], [0.16, 0.06, 0.7, 0.75, rgb('#b5651d')],
  ] as const;
  const X = 0.5 * w;
  const Z = 0.5 * d;
  let y = y0;
  for (const [i, [t, yaw, fx, fz, tint]] of books.entries()) {
    const ht = t * h / 2;
    const [cs, sn] = [Math.cos(yaw), Math.sin(Math.abs(yaw))];
    const k = Math.min(X / (cs * X + sn * Z), Z / (sn * X + cs * Z));
    const hx = k * X * fx;
    const hz = k * Z * fz;
    const axes: [Vec3, Vec3, Vec3] = [[Math.cos(yaw), 0, -Math.sin(yaw)], [0, 1, 0], [Math.sin(yaw), 0, Math.cos(yaw)]];
    const centre: Vec3 = [0, y + ht, 0];
    const at = (lx: number, ly: number, lz: number): Vec3 =>
      [centre[0] + axes[0][0] * lx + axes[2][0] * lz, centre[1] + ly, centre[2] + axes[0][2] * lx + axes[2][2] * lz];
    const cover = Math.min(0.15 * ht * 2, 0.004);
    const inset = Math.min(0.006, 0.06 * hx, 0.06 * hz);
    const spine = i % 2 ? 1 : -1;
    body.orientedBox(at(0, -ht + cover / 2, 0), axes, [hx, cover / 2, hz], tint);
    body.orientedBox(at(0, ht - cover / 2, 0), axes, [hx, cover / 2, hz], tint);
    body.orientedBox(at(spine * (hx - cover / 2), 0, 0), axes, [cover / 2, ht, hz], tint);
    // Page block from the spine to `inset` short of the fore edge, set back from head and tail.
    body.orientedBox(at(spine * (inset - cover) / 2, 0, 0), axes, [hx - (cover + inset) / 2, ht - cover, hz - inset], paper);
    y += 2 * ht;
  }
};

/** Low access hatch in the wall: frame, panel, two quarter-turn locks, hinges, warning sticker and label. */
const wallHatch: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.07], [-0.5, 0.5], c.dark);
  put(body, [-0.5, 0.5], [0.93, 1], [-0.5, 0.5], c.dark);
  put(body, [-0.5, -0.43], [0.07, 0.93], [-0.5, 0.5], c.dark);
  put(body, [0.43, 0.5], [0.07, 0.93], [-0.5, 0.5], c.dark);
  put(body, [-0.43, 0.43], [0.07, 0.93], [-0.5, -0.3], black);
  put(body, [-0.42, 0.42], [0.08, 0.92], [-0.3, 0.3], c.base);
  const zf = 0.3 * d;
  const lock = Math.min(0.04 * w, 0.04 * h);
  for (const y of [0.3, 0.7]) {
    body.prism([0.32 * w, y0 + y * h, 0], 2, zf, d / 2 - skin, lock, 8, darkSteel);
    body.face([0.32 * w, y0 + y * h, d / 2], [0.3 * lock, 1.4 * lock, 0], 2, 1, black);
    put(body, [-0.45, -0.39], [y - 0.05, y + 0.05], [0.3, 0.4], darkSteel);
  }
  const z1 = zf + skin;
  const z2 = zf + 2 * skin;
  tri(body, [-0.1 * w, y0 + 0.78 * h, z1], [-0.2 * w, y0 + 0.6 * h, z1], [0, y0 + 0.6 * h, z1], hazard, [0, 0, 1]);
  stroke(body, [-0.1 * w, y0 + 0.73 * h], [-0.1 * w, y0 + 0.66 * h], 0.02 * w, z2, black);
  body.face([-0.1 * w, y0 + 0.625 * h, z2], [0.02 * w, 0.02 * h, 0], 2, 1, black);
  body.face([-0.05 * w, y0 + 0.4 * h, z1], [0.4 * w, 0.1 * h, 0], 2, 1, white);
  stroke(body, [-0.2 * w, y0 + 0.4 * h], [0.05 * w, y0 + 0.4 * h], 0.03 * h, z2, black);
  for (let i = 0; i < 4; i++) stroke(body, [-0.2 * w, y0 + (0.2 + 0.035 * i) * h], [0.1 * w, y0 + (0.2 + 0.035 * i) * h], 0.015 * h, z1, c.dark);
};

export const decorLot4Builders = {
  'old-robot': oldRobot, 'charging-dock': chargingDock, 'robot-arm': robotArm, 'parts-bin': partsBin,
  'evacuation-plan': evacuationPlan, 'room-plate': roomPlate, 'floor-arrow': floorArrow, typewriter, 'rubber-stamp': rubberStamp,
  'file-stack': fileStack, 'investigation-board': investigationBoard, 'drafting-table': draftingTable,
  'photo-enlarger': photoEnlarger, 'developing-trays': developingTrays, 'drying-line': dryingLine, safelight,
  'overhead-projector': overheadProjector, 'cable-protector': cableProtector, 'book-stack': bookStack, 'wall-hatch': wallHatch,
} satisfies Partial<Record<KitAssetId, Builder>>;
