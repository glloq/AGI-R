import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import type { KitAssetId } from '../../content/asset-kit';
import type { PartShape } from '../../content/parts';
import { SHAPES } from '../parts/shapes';
import { mix, Mesher, rgb, type RGB, type Vec3 } from './mesher';
import { alarm, black, copper, darkSteel, glass, hazard, shades, skin, steel, white, type Builder } from './parts';
import { bake, PosedParts } from './posed';
import { hiddenTriangles } from './solids';
import type { KitRig, KitRigSpec, RigWork } from './rigs';

/*
 * Lot 37 of the kit: the machines of a production line (lot USINE-1, docs/161, ADR 0233). They stand
 * over a conveyor 60 cm wide whose top is at 50 cm, that runs through them along x; their front, with
 * the window, looks along +z. Each is modelled in metres in parts that hang from their joint, then
 * brought to the box of the object. The still model is these parts at rest; in a level that runs, the
 * same parts are posed at each picture from what the machine does (`rigs.ts`).
 */

const cyan = rgb('#4fd1e0');
const green = rgb('#35c46a');
const orange = rgb('#ff8a2a');
const fire = rgb('#ffc24a');
const rubber = rgb('#23282c');
const water = rgb('#8fe3ff');
const steam = rgb('#f4f7f8');
const straw = rgb('#d7b47a');

/** What a machine is drawn doing. */
export interface Pose {
  /** Share of the work on the piece it holds, −1 without one. */
  share: number;
  /** Seconds it has run: what turns, turns by this. */
  run: number;
  /** 0 stopped, 1 at work, in between while it starts or stops. */
  going: number;
  /** Metres gone and radians turned by a vehicle. */
  forward: number;
  turned: number;
  /** Heading, distance and height of the hand of an arm (its own frame, metres). */
  yaw: number;
  far: number;
  high: number;
}
export const REST: Pose = { share: -1, run: 0, going: 0, forward: 0, turned: 0, yaw: 0, far: 0.7, high: 1.15 };

export interface Model {
  readonly size: Vec3;
  /** Scaled whole (a robot), or stretched along each axis to its box (a machine). */
  readonly whole?: true;
  build(color: string, shape?: PartShape): Mesher[];
  pose(pose: Pose, out: readonly Matrix4[]): void;
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const spot = new Vector3();
const spin = new Quaternion();
const grow = new Vector3();
/** `out` = a part whose joint is at (x, y, z), turned by `angle` about `axis`, `size` times as large. */
const place = (out: Matrix4, x: number, y: number, z: number, axis = X, angle = 0, size = 1) => out.compose(spot.set(x, y, z), spin.setFromAxisAngle(axis, angle), grow.setScalar(size));
/** A part that is not seen: a dot. */
const HIDDEN = 0.001;

/** A closed ring of a box with its four edges along x cut (`cut`). */
function hood(m: Mesher, x0: number, x1: number, y0: number, y1: number, half: number, cut: number, color: RGB) {
  const ring = (x: number): Vec3[] => [[x, y0, half], [x, y1 - cut, half], [x, y1, half - cut], [x, y1, -half + cut], [x, y1 - cut, -half], [x, y0, -half]];
  m.loft(ring(x0), ring(x1), color);
}

/** Black and yellow blocks along x on the front and the back of a machine. */
function warning(m: Mesher, x0: number, x1: number, y: number, height: number, half: number) {
  const count = Math.max(4, Math.round((x1 - x0) / 0.12));
  const wide = (x1 - x0) / count;
  for (const sign of [-1, 1] as const) for (let k = 0; k < count; k++) m.face([x0 + (k + 0.5) * wide, y, sign * (half + skin)], [wide, height, 0], 2, sign, k % 2 ? black : hazard);
}

/** The body all the tunnels share: two sides on the floor, a hood over the belt, dark mouths, a lamp column. */
function tunnel(m: Mesher, [w, h, d]: Vec3, color: string) {
  const c = shades(color);
  const half = d / 2;
  const x = w / 2;
  for (const side of [-1, 1]) {
    m.box([0, 0.06, side * (half - 0.06)], [w, 0.12, 0.12], darkSteel);
    m.box([0, 0.5, side * (half - 0.05)], [w - 0.06, 0.76, 0.08], c.base);
  }
  hood(m, -x + 0.02, x - 0.02, 0.86, h - 0.08, half, 0.12, c.base);
  // The mouths: a proud frame, and a dark strip curtain that stops above the pieces.
  for (const side of [-1, 1] as const) {
    m.box([side * (x - 0.02), 0.89, 0], [0.04, 0.06, d - 0.06], darkSteel);
    for (let k = 0; k < 5; k++) m.box([side * (x - 0.05), 0.855, (k - 2) * 0.13], [0.012, 0.09, 0.11], black);
  }
  m.box([0, h - 0.06, 0], [w * 0.5, 0.06, d * 0.4], darkSteel);
  warning(m, -x + 0.05, x - 0.05, 0.16, 0.06, half - 0.01);
}

/** The window in the front of a machine, its frame, and what is seen of the inside. */
function pane(m: Mesher, x: number, y: number, width: number, height: number, half: number, inside: RGB) {
  for (const sign of [-1, 1] as const) {
    m.box([x, y, sign * (half + 0.006)], [width + 0.06, height + 0.06, 0.02], darkSteel);
    m.face([x, y, sign * (half + 0.017 + skin)], [width, height, 0], 2, sign, inside);
  }
}

/** A roller along z with ribs that show it turning. */
function brush(length: number, radius: number, dark: RGB, light: RGB) {
  const m = new Mesher();
  m.prism([0, 0, 0], 2, -length / 2, length / 2, radius * 0.55, 6, darkSteel);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    m.orientedBox([c * radius * 0.72, s * radius * 0.72, 0], [[c, s, 0], [-s, c, 0], [0, 0, 1]], [radius * 0.28, radius * 0.26, length / 2], k % 2 ? dark : light);
  }
  return m;
}

/** A puff, a drop: a small faceted ball. */
function puff(radius: number, color: RGB) {
  const m = new Mesher();
  m.sphere([0, 0, 0], radius, 5, 3, () => color);
  return m;
}
/** 0 → 1 → 0 over [from, to]. */
const bump = (t: number, from: number, to: number) => t <= from || t >= to ? 0 : Math.sin(Math.PI * (t - from) / (to - from));
const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

/* ---------- Arrivée au plafond ---------- */

const chute: Model = {
  size: [0.7, 1.2, 0.7],
  build(color, shape) {
    const c = shades(color);
    const m = new Mesher();
    // The duct from the ceiling, the shoulder, the hopper and its funnel.
    m.box([0, 1.18, 0], [0.5, 0.04, 0.5], darkSteel);
    m.box([0, 1.08, 0], [0.4, 0.2, 0.4], c.dark);
    m.frustum([0, 0.94, 0], [0.64, 0.12, 0.64], [0.4, 0.4], c.light);
    m.box([0, 0.65, 0], [0.64, 0.46, 0.64], c.base);
    for (const y of [0.43, 0.87]) m.box([0, y, 0], [0.7, 0.05, 0.7], darkSteel);
    m.prism([0, 0, 0], 1, 0.17, 0.41, 0.3, 4, c.light, 0.45);
    m.box([0, 0.19, 0], [0.46, 0.06, 0.46], darkSteel);
    warning(m, -0.33, 0.33, 0.43, 0.05, 0.35);
    // The mouth, seen from below: a dark opening behind the two flaps.
    m.box([0, 0.155, 0], [0.42, 0.04, 0.42], black);
    // The plate of the front: the shape that falls from it, tipped to show its top.
    m.box([0, 0.65, 0.325], [0.42, 0.34, 0.03], darkSteel);
    if (shape) {
      const emblem = new Mesher();
      SHAPES[shape](emblem);
      const turn = new Quaternion().setFromAxisAngle(X, 0.5).multiply(new Quaternion().setFromAxisAngle(Y, shape === 'cube' ? 0.6 : 0));
      bake(m, emblem, new Matrix4().compose(new Vector3(0, 0.65, 0.37), turn, new Vector3(0.23, 0.23, 0.23)));
    }
    const flap = (side: number) => {
      const f = new Mesher();
      f.box([-side * 0.1, -0.012, 0], [0.2, 0.024, 0.4], hazard);
      return f;
    };
    return [m, flap(-1), flap(1)];
  },
  pose({ going }, out) {
    place(out[0]!, 0, 0, 0);
    for (const [index, side] of [[1, -1], [2, 1]] as const) place(out[index]!, side * 0.2, 0.13, 0, Z, side * going * 1.45);
  },
};

/* ---------- Lavage ---------- */

const DROPS = 6;
const wash: Model = {
  size: [1.2, 1.4, 1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    tunnel(m, this.size, color);
    pane(m, 0, 1.06, 0.7, 0.24, 0.5, mix(c.dark, water, 0.45));
    // The water tank on the roof and its pipe.
    m.prism([0, 1.33, -0.18], 0, -0.4, 0.4, 0.07, 8, white);
    m.tube([0.44, 1.3, -0.18], [0.44, 0.2, -0.47], 0.02, 6, copper);
    for (let k = 0; k < 3; k++) m.box([-0.3 + k * 0.3, 0.85, 0], [0.03, 0.03, 0.62], steel);
    return [m, brush(0.62, 0.12, rgb('#2c6fb0'), white), brush(0.62, 0.12, rgb('#2c6fb0'), white), ...Array.from({ length: DROPS }, () => puff(0.028, water))];
  },
  pose({ run, going }, out) {
    place(out[0]!, 0, 0, 0);
    place(out[1]!, -0.32, 0.93, 0, Z, -run * 7);
    place(out[2]!, 0.32, 0.93, 0, Z, run * 7);
    for (let k = 0; k < DROPS; k++) {
      const t = (run * 1.7 + k / DROPS) % 1;
      place(out[3 + k]!, -0.52 + (k * 0.41 % 1) * 1.04, 0.84 - 0.3 * t * t, k % 2 ? 0.34 : -0.34, X, 0, going > 0.1 ? 1 - t * 0.4 : HIDDEN);
    }
  },
};

/* ---------- Four ---------- */

/** Three metres of fire (greg 2026-12-23): the pieces cross it without a stop. */
const heat: Model = {
  size: [3.2, 1.4, 1.08],
  build(color) {
    const m = new Mesher();
    tunnel(m, [3.2, 1.4, 1], color);
    // Glowing bars behind each window, and over the belt.
    for (let k = 0; k < 5; k++) {
      const x = (k - 2) * 0.58;
      pane(m, x, 1.06, 0.4, 0.2, 0.5, black);
      for (const y of [1.025, 1.095]) m.face([x, y, 0.519 + 2 * skin], [0.37, 0.036, 0], 2, 1, y > 1.06 ? fire : orange);
      if (k % 2 === 0) m.box([x, 0.855, 0], [0.3, 0.03, 0.7], orange);
    }
    // Hoops around the shell, the burners' pipe and the two chimneys.
    for (const x of [-0.29, 0.29]) m.box([x, 1.33, 0], [0.07, 0.05, 0.86], darkSteel);
    m.box([0, 0.72, 0.52], [2.9, 0.035, 0.035], copper);
    for (const x of CHIMNEYS) m.prism([x, 0, -0.2], 1, 1.3, 1.4, 0.09, 6, darkSteel);
    return [m, ...Array.from({ length: 4 }, () => puff(0.06, steam))];
  },
  pose({ run, going }, out) {
    place(out[0]!, 0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const t = (run * 0.6 + k / 4) % 1;
      place(out[1 + k]!, CHIMNEYS[k % 2]! + 0.05 * Math.sin(t * 5 + k), 1.4 + t * 0.45, -0.2, Y, k, going > 0.1 ? 0.4 + 1.1 * bump(t, -0.4, 1) : HIDDEN);
    }
  },
};
const CHIMNEYS = [-0.86, 0.86] as const;

/* ---------- Refroidissement ---------- */

const FANS = [-0.62, 0, 0.62] as const;
const FAN_AT = 1.06;
/** Three fans in the front that blow on the pieces coming out of the oven, on the move too. */
const cool: Model = {
  size: [2, 1.5, 1.14],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    tunnel(m, [2, 1.5, 1], color);
    for (const x of FANS) {
      // A round mouth in the shell: a ring, the dark inside, four bars in front of the blades.
      m.prism([x, FAN_AT, 0], 2, 0.5, 0.53, 0.27, 12, darkSteel);
      m.disc([x, FAN_AT, 0.53 + skin], 2, 0.24, 12, mix(c.dark, black, 0.5), 1);
      m.box([x, 1.47, 0], [0.36, 0.06, 0.5], darkSteel);
    }
    // The cold water of the coil.
    m.box([0, 0.72, 0.51], [1.8, 0.035, 0.035], cyan);
    const fan = () => {
      const f = new Mesher();
      f.prism([0, 0, 0], 2, 0, 0.03, 0.055, 6, white);
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2;
        const [x, y] = [Math.cos(a), Math.sin(a)];
        // A blade widens to its end, one edge forward.
        const edge = (far: number, side: number, z: number): Vec3 => [x * far - y * side, y * far + x * side, z];
        f.quad(edge(0.04, -0.025, 0), edge(0.22, -0.06, 0), edge(0.22, 0.06, 0.025), edge(0.04, 0.025, 0.01), steel, [0, 0, 1]);
      }
      return f;
    };
    return [m, ...FANS.map(fan), ...Array.from({ length: 4 }, () => puff(0.045, water))];
  },
  pose({ run, going }, out) {
    place(out[0]!, 0, 0, 0);
    FANS.forEach((x, k) => place(out[1 + k]!, x, FAN_AT, 0.565, Z, (k % 2 ? -1 : 1) * run * 13));
    // The cold air comes out at both ends.
    for (let k = 0; k < 4; k++) {
      const t = (run * 1.1 + k / 4) % 1;
      const side = k % 2 ? 1 : -1;
      place(out[4 + k]!, side * (0.95 + 0.4 * t), 0.72 + 0.12 * Math.sin(k * 2 + t * 4), k < 2 ? 0.22 : -0.22, Y, 0, going > 0.1 ? HIDDEN + 1.1 * bump(t, 0, 1) : HIDDEN);
    }
  },
};

/* ---------- Polissage ---------- */

const polish: Model = {
  size: [1.2, 1.4, 1],
  build(color) {
    const m = new Mesher();
    tunnel(m, this.size, color);
    pane(m, 0, 1.06, 0.7, 0.24, 0.5, mix(shades(color).dark, white, 0.3));
    // A soft wheel that turns over the pieces, with a coloured mark on each quarter.
    const wheel = (tint: RGB) => {
      const w = new Mesher();
      w.prism([0, 0, 0], 1, -0.035, 0.035, 0.24, 12, tint);
      w.prism([0, 0, 0], 1, 0.035, 0.12, 0.05, 8, steel);
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2;
        w.orientedBox([0.14 * Math.cos(a), -0.037, 0.14 * Math.sin(a)], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [0.09, 0.004, 0.02], alarm);
      }
      return w;
    };
    const star = () => {
      const s = new Mesher();
      s.box([0, 0, 0], [0.09, 0.014, 0.014], fire);
      s.box([0, 0, 0], [0.014, 0.09, 0.014], fire);
      return s;
    };
    return [m, wheel(rgb('#e7d7b2')), wheel(rgb('#e7d7b2')), star(), star()];
  },
  pose({ run, going, share }, out) {
    place(out[0]!, 0, 0, 0);
    place(out[1]!, -0.27, 0.86, 0, Y, run * 9);
    place(out[2]!, 0.27, 0.86, 0, Y, -run * 9);
    for (const k of [0, 1]) {
      const t = (run * 2.3 + k / 2) % 1;
      place(out[3 + k]!, k ? 0.2 : -0.16, 0.72 + 0.08 * k, k ? 0.3 : -0.3, Z, run * 4, going > 0.1 && share >= 0 ? HIDDEN + bump(t, 0, 0.7) : HIDDEN);
    }
  },
};

/* ---------- Broyeur ---------- */

const DRUMS = 1.42;
/** Fed from above (greg 2026-12-23): an open hopper, two drums behind the bay, the granules out under them. */
const grinder: Model = {
  size: [1.3, 2.2, 1.1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    for (const side of [-1, 1]) {
      m.box([0, 0.06, side * 0.47], [1.3, 0.12, 0.14], darkSteel);
      m.box([0, 0.5, side * 0.48], [1.2, 0.76, 0.12], c.base);
      m.box([0, 0.94, side * 0.48], [1.2, 0.12, 0.12], darkSteel);
      // The bay of the drums, open at the front and the back.
      m.box([side * 0.56, 1.32, 0], [0.14, 0.72, 1.04], c.base);
    }
    m.box([0, 1.36, 0], [0.98, 0.66, 0.5], black);
    m.box([0, 1.72, 0], [1.26, 0.12, 1.06], c.base);
    // The hopper: four slanted sides, open, the dark at the bottom.
    const low = 1.78, high = 2.16, inner = 0.23, outer = [0.6, 0.5] as const;
    m.face([0, low + skin, 0], [2 * inner, 0, 2 * inner], 1, 1, black);
    const ring = (y: number, x: number, z: number): Vec3[] => [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]];
    const [a, b] = [ring(low, inner, inner), ring(high, outer[0], outer[1])];
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      const out: Vec3 = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][k] as Vec3;
      m.quad(a[k]!, a[n]!, b[n]!, b[k]!, c.light, [out[0], -0.6, out[2]]);
      m.quad(a[k]!, a[n]!, b[n]!, b[k]!, c.dark, [-out[0], 0.6, -out[2]]);
    }
    for (const side of [-1, 1]) {
      m.box([0, 2.17, side * 0.51], [1.26, 0.06, 0.06], darkSteel);
      m.box([side * 0.6, 2.17, 0], [0.06, 0.06, 0.96], darkSteel);
      for (const x of [-0.5, 0.5]) m.box([x, 1.96, side * 0.44], [0.05, 0.38, 0.05], darkSteel);
    }
    warning(m, -0.6, 0.6, 1.72, 0.08, 0.53);
    warning(m, -0.6, 0.6, 0.18, 0.08, 0.54);
    // The motor at the side, with its red stop button.
    m.prism([0.34, 0.5, 0.485], 0, -0.16, 0.16, 0.09, 8, steel);
    m.box([-0.4, 0.56, 0.545], [0.14, 0.2, 0.03], hazard);
    m.box([-0.4, 0.56, 0.56], [0.06, 0.06, 0.03], alarm);
    const drum = () => {
      const d = new Mesher();
      d.prism([0, 0, 0], 2, -0.5, 0.5, 0.15, 10, steel);
      for (let row = 0; row < 3; row++) for (let k = 0; k < 2; k++) {
        const a = k * Math.PI + row * 1.05;
        const [cos, sin] = [Math.cos(a), Math.sin(a)];
        d.orientedBox([cos * 0.17, sin * 0.17, -0.3 + row * 0.3], [[cos, sin, 0], [-sin, cos, 0], [0, 0, 1]], [0.06, 0.04, 0.09], row % 2 ? white : hazard);
      }
      return d;
    };
    return [m, drum(), drum(), ...Array.from({ length: 4 }, () => puff(0.035, straw))];
  },
  pose({ run, going, share }, out) {
    // The whole housing shakes while it bites.
    const bite = share >= 0 ? going : 0;
    const shake = bite * 0.006 * Math.sin(run * 70);
    place(out[0]!, shake, 0, 0);
    place(out[1]!, -0.21 + shake, DRUMS, 0, Z, -run * 5);
    place(out[2]!, 0.21 + shake, DRUMS, 0, Z, run * 5 + 0.6);
    // Crumbs that jump out of the hopper.
    for (let k = 0; k < 4; k++) {
      const t = (run * 2.2 + k / 4) % 1;
      place(out[3 + k]!, (k - 1.5) * 0.2, 2 + 0.35 * Math.sin(Math.PI * t), (k % 2 ? 1 : -1) * (0.1 + 0.25 * t), X, t * 6, bite > 0.1 ? 1 - 0.5 * t : HIDDEN);
    }
  },
};

/* ---------- Presse à cubes ---------- */

const PUFFS = 4;
/** Top of a pressed cube on the belt, where the ram stops. */
const RAM_LOW = 0.81;
const RAM_HIGH = 1.16;
/** The jaws at the sides and the gates at both ends: their inner face, open and shut (half a cube is 0.15). */
const JAW_OPEN = 0.4;
const JAW_SHUT = 0.155;
const GATE_AT = 0.185;
const GATE_UP = 0.44;
/**
 * It shuts, presses, opens, lets go (greg 2026-12-23): the gates come down before and behind the
 * piece, the jaws close on its sides, the ram slams; then everything opens and the cube goes on.
 */
const press: Model = {
  size: [1.4, 2.3, 1.4],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    for (const z of [-0.55, 0.55]) {
      m.box([0, 0.07, z], [1.4, 0.14, 0.3], darkSteel);
      for (const x of [-0.55, 0.55]) {
        m.prism([x, 0, z], 1, 0.14, 1.72, 0.065, 6, steel);
      }
      // The block of the cylinder that pushes the jaw of this side.
      m.box([0, 0.66, z * 1.13], [0.2, 0.2, 0.14], c.base);
      m.box([0, 0.35, z * 1.13], [0.14, 0.42, 0.1], darkSteel);
    }
    // The crown, its cylinder and its two accumulators.
    m.box([0, 1.84, 0], [1.4, 0.26, 1.4], c.base);
    m.prism([0, 0, 0], 1, 1.97, 2.27, 0.24, 8, c.light);
    m.prism([0, 0, 0], 1, 2.24, 2.3, 0.27, 8, darkSteel);
    for (const x of [-0.5, 0.5]) m.prism([x, 0, -0.4], 1, 1.97, 2.2, 0.09, 6, hazard);
    warning(m, -0.68, 0.68, 1.84, 0.1, 0.7);
    m.face([0.45, 1.95, 0.7 + 2 * skin], [0.12, 0.04, 0], 2, 1, green);
    // The anvil under the belt.
    m.box([0, 0.2, 0], [0.8, 0.4, 0.5], darkSteel);
    const ram = new Mesher();
    ram.prism([0, 0, 0], 1, 0.4, 1.15, 0.11, 8, white);
    ram.box([0, 0.46, 0], [1.24, 0.12, 0.7], c.base);
    ram.box([0, 0.2, 0], [0.32, 0.4, 0.29], steel);
    warning(ram, -0.62, 0.62, 0.46, 0.1, 0.35);
    const jaw = (side: number) => {
      const j = new Mesher();
      j.box([0, 0, side * 0.04], [0.33, 0.28, 0.08], steel);
      j.box([0, 0, side * 0.09], [0.26, 0.2, 0.03], hazard);
      j.prism([0, 0, 0], 2, side > 0 ? 0.1 : -0.3, side > 0 ? 0.3 : -0.1, 0.05, 6, white);
      return j;
    };
    const gate = () => {
      const g = new Mesher();
      g.box([0, 0.16, 0], [0.035, 0.32, 0.36], c.dark);
      g.box([0, 0.03, 0], [0.045, 0.05, 0.36], hazard);
      for (const z of [-0.14, 0.14]) g.box([0, 0.6, z], [0.03, 0.6, 0.03], steel);
      return g;
    };
    return [m, ram, jaw(-1), jaw(1), gate(), gate(), ...Array.from({ length: PUFFS }, () => puff(0.1, steam))];
  },
  pose({ share }, out) {
    place(out[0]!, 0, 0, 0);
    // All at once down; it bounces, steam bursts out, it goes back up.
    const down = share < 0.14 ? 0 : share < 0.48 ? ((share - 0.14) / 0.34) ** 4 : share < 0.6 ? 1 - 0.1 * bump(share, 0.48, 0.58) : 1 - smooth((share - 0.6) / 0.24);
    place(out[1]!, 0, RAM_HIGH + (RAM_LOW - RAM_HIGH) * down, 0);
    const jaws = share < 0 ? 0 : share < 0.5 ? smooth((share - 0.1) / 0.2) : 1 - smooth((share - 0.62) / 0.2);
    const gates = share < 0 ? 0 : share < 0.5 ? smooth(share / 0.14) : 1 - smooth((share - 0.74) / 0.22);
    for (const [index, side] of [[2, -1], [3, 1]] as const) place(out[index]!, 0, 0.66, side * (JAW_OPEN + (JAW_SHUT - JAW_OPEN) * jaws));
    for (const [index, side] of [[4, -1], [5, 1]] as const) place(out[index]!, side * GATE_AT, 0.52 + GATE_UP * (1 - gates), 0);
    const t = share < 0.46 ? 0 : (share - 0.46) / 0.54;
    for (let k = 0; k < PUFFS; k++) {
      const a = (k + 0.5) * 2 * Math.PI / PUFFS;
      const far = 0.25 + 0.6 * Math.sqrt(t);
      place(out[6 + k]!, far * Math.cos(a), 0.72 + 0.22 * t * (1 + k % 3), far * Math.sin(a), Y, a, HIDDEN + 1.5 * bump(t, 0, 1));
    }
  },
};

/* ---------- Cabine de peinture ---------- */

/** The shoulders of the painting arms: two on the floor, on both sides of the belt, one under the roof. */
const PAINTERS: readonly Readonly<Vec3>[] = [[-0.62, 0.62, 0.52], [0.62, 0.62, -0.52], [0, 1.5, 0]];
const UPPER = 0.42;
const FORE = 0.44;
/** From the middle of the piece to the nozzle, and the height of that middle. */
const SPRAY = 0.34;
const PIECE_AT = 0.65;
const from = new Vector3(), wrist = new Vector3(), along = new Vector3();
const turned = new Quaternion();
/** `out` = a part at `at`, turned by `yaw` about y then bent by `pitch` about its own x. */
const bent = (out: Matrix4, at: Vector3, yaw: number, pitch: number) => out.compose(at, spin.setFromAxisAngle(Y, yaw).multiply(turned.setFromAxisAngle(X, pitch)), grow.setScalar(1));

/** Three quick arms go round the cube and paint all its sides (greg 2026-12-23). */
const paint: Model = {
  size: [1.9, 1.8, 1.4],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    for (const side of [-1, 1]) {
      m.box([0, 0.06, side * 0.63], [1.9, 0.12, 0.12], darkSteel);
      m.box([0, 0.3, side * 0.64], [1.84, 0.36, 0.08], c.base);
      for (const x of [-0.88, 0.88]) m.box([x, 0.86, side * 0.63], [0.1, 1.48, 0.1], c.base);
    }
    m.box([0, 0.51, 0.64], [1.84, 0.06, 0.1], steel);
    hood(m, -0.95, 0.95, 1.58, 1.74, 0.7, 0.08, c.base);
    warning(m, -0.85, 0.85, 0.2, 0.07, 0.68);
    // The filter wall, seen through the open front, with old paint on it.
    m.box([0, 1.04, -0.64], [1.66, 1, 0.03], glass);
    for (const [x, y, r, tint] of [[-0.55, 1.12, 0.1, white], [0.15, 1.3, 0.07, white], [0.5, 1.0, 0.12, white], [-0.15, 0.92, 0.07, hazard]] as const) m.disc([x, y, -0.624 + skin], 2, r, 6, tint, 1);
    // Three pots of paint and the fan on the roof.
    [white, hazard, cyan].forEach((tint, k) => { m.prism([-0.65 + k * 0.2, 0, 0.3], 1, 1.7, 1.8, 0.07, 6, tint); });
    m.prism([0.5, 0, 0], 1, 1.7, 1.78, 0.22, 10, darkSteel);
    // The feet of the arms.
    for (const [x, y, z] of PAINTERS) m.prism([x, 0, z], 1, z ? 0.42 : y + 0.05, z ? y - 0.05 : 1.6, 0.09, 6, darkSteel);
    const turret = () => {
      const t = new Mesher();
      t.prism([0, 0, 0], 0, -0.08, 0.08, 0.08, 8, orange);
      return t;
    };
    const upper = () => {
      const u = new Mesher();
      u.frustum([0, UPPER / 2, 0], [0.1, UPPER, 0.1], [0.075, 0.075], orange);
      u.prism([0, UPPER, 0], 0, -0.055, 0.055, 0.05, 6, darkSteel);
      return u;
    };
    const fore = () => {
      const f = new Mesher();
      f.frustum([0, (FORE - 0.05) / 2, 0], [0.07, FORE - 0.05, 0.07], [0.05, 0.05], orange);
      f.frustum([0, FORE - 0.025, 0], [0.055, 0.05, 0.055], [0.03, 0.03], steel);
      return f;
    };
    const cone = () => {
      const s = new Mesher();
      s.frustum([0, 0.09, 0], [0.035, 0.18, 0.035], [0.17, 0.17], white);
      return s;
    };
    return [m, ...PAINTERS.flatMap(([, , z]) => z ? [turret(), upper(), fore(), cone()] : [turret(), fore(), cone()])];
  },
  pose({ share, run }, out) {
    place(out[0]!, 0, 0, 0);
    const near = share < 0 ? 0 : smooth(share / 0.12) * (1 - smooth((share - 0.88) / 0.12));
    const spraying = share > 0.1 && share < 0.9;
    const t = Math.max(0, share) * 2 * Math.PI;
    /** The paint goes from the nozzle to the piece, by bursts. */
    const spray = (cone: Matrix4, nozzle: Vector3, k: number) => {
      along.set(0, PIECE_AT, 0).sub(nozzle).normalize();
      cone.compose(nozzle, spin.setFromUnitVectors(Y, along), grow.setScalar(spraying ? 0.9 + 0.35 * Math.sin(run * 40 + k * 2) : HIDDEN));
    };
    PAINTERS.forEach((at, k) => {
      const [turretOut, upperOut, foreOut, coneOut] = out.slice(1 + k * 4, 5 + k * 4) as [Matrix4, Matrix4, Matrix4, Matrix4];
      from.set(...(at as Vec3));
      if (!at[2]) {
        // One beam hung from the roof goes over the top of the piece.
        const yaw = Math.PI / 2 + 0.9 * near * Math.sin(2 * t), pitch = Math.PI - 1.1 + near * (0.75 + 0.15 * Math.sin(3 * t));
        bent(turretOut, from, yaw, 0);
        bent(upperOut, from, yaw, pitch);
        spray(foreOut, wrist.copy(from).addScaledVector(along.set(Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch), Math.sin(pitch) * Math.cos(yaw)), FORE), k);
        return;
      }
      // Each floor arm sweeps its side, up and down as it goes.
      const a = Math.atan2(at[2], at[0]) + Math.sin(2 * t);
      wrist.set(Math.cos(a) * SPRAY, PIECE_AT + 0.12 + 0.16 * Math.sin(3 * t + k * 2), Math.sin(a) * SPRAY);
      wrist.lerp(along.set(at[0] * 0.7, 1.25, at[2] * 0.7), 1 - near);
      // Two beams in the upright plane of the shoulder and the wrist, the elbow above.
      along.subVectors(wrist, from);
      const yaw = Math.atan2(along.x, along.z);
      const reach = Math.min(along.length(), (UPPER + FORE) * 0.998);
      const lean = Math.atan2(Math.hypot(along.x, along.z), along.y);
      const first = (UPPER * UPPER + reach * reach - FORE * FORE) / (2 * reach);
      const pitch = lean - Math.acos(Math.max(-1, Math.min(1, first / UPPER)));
      bent(turretOut, from, yaw, 0);
      bent(upperOut, from, yaw, pitch);
      const second = lean + Math.acos(Math.max(-1, Math.min(1, (reach - first) / FORE)));
      const elbow = from.addScaledVector(along.set(Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch), Math.sin(pitch) * Math.cos(yaw)), UPPER);
      bent(foreOut, elbow, yaw, second);
      spray(coneOut, wrist, k);
    });
  },
};

/* ---------- Portique de contrôle ---------- */

const gantry: Model = {
  size: [0.3, 1.3, 1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    for (const side of [-1, 1]) {
      m.box([0, 0.04, side * 0.44], [0.3, 0.08, 0.12], darkSteel);
      m.box([0, 0.6, side * 0.45], [0.16, 1.04, 0.1], c.base);
      m.face([0.08 + skin, 0.75, side * 0.45], [0, 0.4, 0.04], 0, 1, cyan);
      m.face([-0.08 - skin, 0.75, side * 0.45], [0, 0.4, 0.04], 0, -1, cyan);
    }
    m.box([0, 1.17, 0], [0.22, 0.14, 1], c.base);
    m.box([0, 1.27, 0.3], [0.08, 0.06, 0.08], green);
    m.box([0, 1.09, 0], [0.12, 0.04, 0.3], black);
    const bar = new Mesher();
    bar.box([0, 0, 0], [0.02, 0.014, 0.8], alarm);
    return [m, bar];
  },
  pose({ share }, out) {
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, 1.06 - 0.48 * bump(share, 0, 1), 0, X, 0, share >= 0 ? 1 : HIDDEN);
  },
};

/* ---------- Bras de palettisation ---------- */

const SHOULDER = 0.62;
const ARM = 0.98;
const TOOL = 0.3;
/** Half the height of what it holds: its cup is on top of the piece. */
const GRIP = 0.12;
const stacker: Model = {
  size: [0.6, 1.3, 0.6],
  whole: true,
  build(color) {
    const c = shades(color);
    const base = new Mesher();
    base.box([0, 0.03, 0], [0.6, 0.06, 0.6], darkSteel);
    base.prism([0, 0, 0], 1, 0.06, 0.34, 0.2, 12, c.base, 0.17);
    for (const x of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) base.prism([x, 0, z], 1, 0.06, 0.08, 0.025, 6, steel);
    warning(base, -0.28, 0.28, 0.03, 0.05, 0.3);
    const turret = new Mesher();
    turret.prism([0, 0, 0], 1, 0.34, 0.42, 0.21, 12, darkSteel);
    for (const x of [-0.13, 0.13]) turret.box([x, 0.56, 0], [0.07, 0.3, 0.2], c.base);
    turret.box([0, 0.5, -0.16], [0.18, 0.16, 0.14], black);
    // Each beam goes from its joint along +y.
    const beam = (r: number, tint: RGB) => {
      const b = new Mesher();
      b.prism([0, 0, 0], 0, -0.1, 0.1, r, 10, darkSteel);
      b.frustum([0, ARM / 2, 0], [0.15, ARM - 0.1, 0.17], [0.11, 0.12], tint);
      b.box([0, ARM * 0.3, 0.09], [0.06, ARM * 0.36, 0.03], black);
      return b;
    };
    const fore = beam(0.1, c.light);
    fore.prism([0, ARM, 0], 0, -0.08, 0.08, 0.075, 8, darkSteel);
    // The hand hangs straight down: a plate and its four suction cups.
    const hand = new Mesher();
    hand.prism([0, 0, 0], 1, -TOOL + 0.06, 0.04, 0.04, 8, steel);
    hand.box([0, -TOOL + 0.05, 0], [0.22, 0.03, 0.22], hazard);
    for (const x of [-0.07, 0.07]) for (const z of [-0.07, 0.07]) hand.prism([x, 0, z], 1, -TOOL, -TOOL + 0.04, 0.035, 6, black, 0.02);
    return [base, turret, beam(0.12, c.base), fore, hand];
  },
  pose({ yaw, far, high }, out) { reachOut(out, yaw, far, high + GRIP + TOOL, SHOULDER, ARM); },
};
const heading = new Quaternion();

/** The five parts of an arm (foot, turret, two equal beams, hand) with its wrist at `far` from its axis and at height `wristAt`. */
function reachOut(out: readonly Matrix4[], yaw: number, far: number, wristAt: number, shoulder: number, beam: number) {
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, 0, 0, Y, yaw);
    // The elbow above the line from the shoulder to the wrist.
    const up = wristAt - shoulder;
    const span = Math.min(2 * beam * 0.995, Math.hypot(far, up));
    const line = Math.atan2(far, up);
    const open = Math.acos(span / (2 * beam));
    const first = line - open;
    const second = line + open;
    const elbow = [Math.sin(first) * beam, shoulder + Math.cos(first) * beam] as const;
    const wrist = [elbow[0] + Math.sin(second) * beam, elbow[1] + Math.cos(second) * beam] as const;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const turn = heading.setFromAxisAngle(Y, yaw);
    const joint = (matrix: Matrix4, [r, y]: readonly [number, number], lean: number) => matrix.compose(spot.set(s * r, y, c * r), spin.setFromAxisAngle(X, lean).premultiply(turn), grow.setScalar(1));
    joint(out[2]!, [0, shoulder], first);
    joint(out[3]!, elbow, second);
    joint(out[4]!, wrist, 0);
}

/* ---------- Gros bras à fourches ---------- */

const FORK_SHOULDER = 1.05;
const FORK_BEAM = 1.62;
/** From the middle of a pallet back to the mast, and from the forks up to the wrist. */
const FORK_BACK = 0.62;
const FORK_MAST = 1.16;
const forks: Model = {
  size: [1.1, 2.2, 1.1],
  whole: true,
  build(color) {
    const c = shades(color);
    const base = new Mesher();
    base.box([0, 0.05, 0], [1.1, 0.1, 1.1], darkSteel);
    base.prism([0, 0, 0], 1, 0.1, 0.55, 0.42, 12, c.base, 0.36);
    warning(base, -0.5, 0.5, 0.05, 0.08, 0.55);
    const turret = new Mesher();
    turret.prism([0, 0, 0], 1, 0.55, 0.7, 0.44, 12, darkSteel);
    for (const x of [-0.27, 0.27]) turret.box([x, 0.95, 0], [0.13, 0.52, 0.38], c.base);
    // The counterweight, behind.
    turret.box([0, 0.9, -0.42], [0.5, 0.4, 0.34], black);
    turret.box([0, 0.9, -0.6], [0.44, 0.1, 0.02], hazard);
    const beam = (r: number, wide: number, tint: RGB) => {
      const b = new Mesher();
      b.prism([0, 0, 0], 0, -0.2, 0.2, r, 10, darkSteel);
      b.frustum([0, FORK_BEAM / 2, 0], [wide, FORK_BEAM - 0.16, wide * 1.15], [wide * 0.72, wide * 0.8], tint);
      b.box([0, FORK_BEAM * 0.36, wide * 0.58], [0.1, FORK_BEAM * 0.42, 0.05], black);
      return b;
    };
    const fore = beam(0.18, 0.26, c.light);
    fore.prism([0, FORK_BEAM, 0], 0, -0.17, 0.17, 0.14, 10, darkSteel);
    // The hand hangs straight down: a mast and two forks that point outwards, under the pallet.
    const hand = new Mesher();
    hand.box([0, -0.14, 0], [0.2, 0.28, 0.16], darkSteel);
    hand.box([0, -0.34, 0.02], [0.78, 0.14, 0.1], c.base);
    for (const x of [-0.27, 0.27]) {
      hand.box([x, -FORK_MAST / 2 - 0.14, 0.04], [0.1, FORK_MAST - 0.28, 0.06], darkSteel);
      hand.box([x, -FORK_MAST + 0.025, 0.52], [0.12, 0.04, 1], steel);
    }
    hand.box([0, -FORK_MAST + 0.16, 0.04], [0.74, 0.1, 0.07], hazard);
    return [base, turret, beam(0.22, 0.32, c.base), fore, hand];
  },
  pose({ yaw, far, high }, out) { reachOut(out, yaw, far - FORK_BACK, high + FORK_MAST, FORK_SHOULDER, FORK_BEAM); },
};

/* ---------- Pile de palettes ---------- */

const stand: Model = {
  size: [0.86, 0.56, 0.86],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    // Angles at the four corners, just outside: the pallets themselves come from the level.
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      m.box([x * 0.455, 0.34, z * 0.39], [0.03, 0.68, 0.14], c.base);
      m.box([x * 0.39, 0.34, z * 0.455], [0.14, 0.68, 0.03], c.base);
      m.box([x * 0.455, 0.62, z * 0.39], [0.034, 0.06, 0.144], black);
      m.box([x * 0.39, 0.62, z * 0.455], [0.144, 0.06, 0.034], black);
    }
    return [m];
  },
  pose(_, out) { place(out[0]!, 0, 0, 0); },
};

/* ---------- Emplacement de palette ---------- */

/** Where an arm builds a pallet: a low plate striped at the edges, a guide at two corners. */
const bay: Model = {
  size: [1, 0.1, 1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    m.box([0, 0.04, 0], [1, 0.08, 1], black);
    m.box([0, 0.09, 0], [0.86, 0.02, 0.86], [0.26, 0.29, 0.31]);
    for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
      m.box([-0.4 + k * 0.2, 0.083, side * 0.465], [0.1, 0.008, 0.07], c.base);
      m.box([side * 0.465, 0.083, -0.4 + k * 0.2], [0.07, 0.008, 0.1], c.base);
    }
    return [m];
  },
  pose(_, out) { place(out[0]!, 0, 0, 0); },
};

/* ---------- AGV porte-palette ---------- */

const WHEEL = 0.09;
const TRACK = 0.4;
const pallet: Model = {
  size: [0.9, 0.3, 0.9],
  whole: true,
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    const ring = (y: number, half: number, cut: number): Vec3[] => [[half - cut, y, half], [half, y, half - cut], [half, y, -half + cut], [half - cut, y, -half], [-half + cut, y, -half], [-half, y, -half + cut], [-half, y, half - cut], [-half + cut, y, half]];
    m.loft(ring(0.05, 0.4, 0.09), ring(0.1, 0.42, 0.09), black);
    m.loft(ring(0.1, 0.43, 0.1), ring(0.23, 0.42, 0.1), c.base);
    m.loft(ring(0.23, 0.4, 0.09), ring(0.245, 0.4, 0.09), cyan);
    m.loft(ring(0.245, 0.43, 0.1), ring(0.3, 0.43, 0.1), darkSteel);
    // An arrow on the deck, two eyes at the front, its lamps at the back.
    for (const side of [-1, 1]) m.quad([0, 0.3 + skin, 0.32], [side * 0.14, 0.3 + skin, 0.18], [side * 0.14, 0.3 + skin, 0.1], [0, 0.3 + skin, 0.24], hazard, [0, 1, 0]);
    m.box([0, 0.165, 0.425], [0.44, 0.085, 0.03], black);
    for (const side of [-1, 1]) m.face([side * 0.11, 0.165, 0.44 + skin], [0.075, 0.045, 0], 2, 1, cyan);
    for (const x of [-0.24, 0.24]) m.box([x, 0.18, -0.43], [0.09, 0.03, 0.02], alarm);
    for (const side of [-1, 1] as const) for (let k = 0; k < 6; k++) m.face([side * (0.428 + skin), 0.125, -0.25 + k * 0.1], [0, 0.03, 0.1], 0, side, k % 2 ? black : hazard);
    for (const z of [-0.3, 0.3]) for (const x of [-0.24, 0.24]) m.prism([0, 0.04, z], 0, x - 0.02, x + 0.02, 0.04, 8, rubber);
    const wheel = (side: number) => {
      const w = new Mesher();
      w.prism([0, 0, 0], 0, -0.03, 0.03, WHEEL, 12, rubber);
      w.disc([side * (0.03 + skin / 2), 0, 0], 0, 0.06, 8, steel, side > 0 ? 1 : -1);
      w.face([side * (0.03 + 1.3 * skin), 0, 0], [0, 0.11, 0.02], 0, side > 0 ? 1 : -1, darkSteel);
      return w;
    };
    return [m, wheel(-1), wheel(1)];
  },
  pose({ forward, turned }, out) {
    place(out[0]!, 0, 0, 0);
    for (const [index, side] of [[1, -1], [2, 1]] as const) place(out[index]!, side * TRACK, WHEEL, 0, X, (forward - side * turned * TRACK) / WHEEL);
  },
};

/* ---------- Camion autonome ---------- */

const TRUCK_WHEEL = 0.24;
const TRUCK_TRACK = 0.88;
/** Height of the deck, and how far back of its middle it is (`MOBILE_ROBOTS['pallet-truck'].deck`). */
const DECK = 0.48;
const DECK_BACK = 0.468;
const truck: Model = {
  size: [2, 1.6, 3.9],
  whole: true,
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    m.box([0, 0.3, -0.1], [1.5, 0.16, 3.6], black);
    // The deck, its three rows of places, a rail in front of the load.
    m.box([0, DECK - 0.04, -DECK_BACK], [2, 0.08, 2.92], darkSteel);
    for (const x of [-0.99, 0.99]) m.box([x, DECK - 0.09, -DECK_BACK], [0.03, 0.06, 2.92], hazard);
    for (const z of [-0.46, 0.46]) m.face([0, DECK + skin, -DECK_BACK + z], [1.9, 0, 0.04], 1, 1, hazard);
    m.face([0, DECK + skin, -DECK_BACK], [0.04, 0, 2.8], 1, 1, hazard);
    m.box([0, 0.98, 1.06], [1.9, 0.92, 0.05], c.dark);
    // The cab without a driver: a slanted nose, a dark visor with two eyes.
    m.loft([[1, 0.2, 1.1], [1, 1.5, 1.1], [1, 1.5, 1.5], [1, 0.8, 1.92], [1, 0.2, 1.92]], [[-1, 0.2, 1.1], [-1, 1.5, 1.1], [-1, 1.5, 1.5], [-1, 0.8, 1.92], [-1, 0.2, 1.92]], c.base);
    m.box([0, 1.55, 1.28], [1.6, 0.1, 0.3], darkSteel);
    m.box([0, 0.6, 1.93], [1.7, 0.3, 0.03], black);
    for (const x of [-0.45, 0.45]) m.face([x, 0.6, 1.945 + skin], [0.34, 0.17, 0], 2, 1, cyan);
    m.box([0, 0.26, 1.93], [1.9, 0.14, 0.05], hazard);
    for (const side of [-1, 1] as const) m.face([side * (1 + skin), 1.05, 1.32], [0, 0.42, 0.3], 0, side, black);
    for (const x of [-0.5, 0.5]) m.box([x, 1.62 - 0.03, 1.28], [0.12, 0.06, 0.12], orange);
    for (const x of [-0.8, 0.8]) m.box([x, 0.3, -1.93], [0.24, 0.1, 0.03], alarm);
    const wheel = (side: number) => {
      const w = new Mesher();
      w.prism([0, 0, 0], 0, -0.1, 0.1, TRUCK_WHEEL, 12, rubber);
      w.disc([side * (0.1 + skin / 2), 0, 0], 0, 0.14, 8, steel, side > 0 ? 1 : -1);
      w.face([side * (0.1 + 1.3 * skin), 0, 0], [0, 0.26, 0.05], 0, side > 0 ? 1 : -1, darkSteel);
      return w;
    };
    return [m, ...[-1.45, -0.6, 1.35].flatMap(() => [wheel(-1), wheel(1)])];
  },
  pose({ forward, turned }, out) {
    place(out[0]!, 0, 0, 0);
    [-1.45, -0.6, 1.35].forEach((z, k) => {
      for (const [index, side] of [[1, -1], [2, 1]] as const) place(out[k * 2 + index]!, side * TRUCK_TRACK, TRUCK_WHEEL, z, X, (forward - side * turned * TRUCK_TRACK) / TRUCK_WHEEL);
    });
  },
};

/* ---------- Terminal de ligne ---------- */

/** The seven bars of a digit, from the top round to the middle, that are lit for 1 to 8. */
const DIGITS = [0b0110000, 0b1101101, 0b1111001, 0b0110011, 0b1011011, 0b1011111, 0b1110000, 0b1111111] as const;
/** Where they are and how large: from its middle, across, up, width, height (m). */
const BARS = [[0, 0.04, 0.036, 0.01], [0.02, 0.02, 0.01, 0.036], [0.02, -0.02, 0.01, 0.036], [0, -0.04, 0.036, 0.01], [-0.02, -0.02, 0.01, 0.036], [-0.02, 0.02, 0.01, 0.036], [0, 0, 0.036, 0.01]] as const;
/** Between two machines of the panel (m): a level stands a lamp under each of them, on the shelf. */
const STEP = 0.25;
/**
 * The control desk of a whole line (greg 2026-12-23): the big controls go on its upright front, and
 * the panel behind draws the line from its arrivals to the truck, numbered like the signs of the hall.
 * It is only the furniture: its buttons and its lamps are objects of the level, wired in the open.
 */
const terminal: Model = {
  size: [2.2, 1.75, 0.7],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    const night = rgb('#14262e');
    m.box([0, 0.04, -0.02], [2.1, 0.08, 0.56], black);
    m.box([0, 0.42, 0.01], [2.2, 0.68, 0.64], c.base);
    for (const x of [-1.03, 1.03]) m.box([x, 0.42, 0.335], [0.06, 0.6, 0.01], hazard);
    m.box([0, 0.47, 0.335], [1.94, 0.44, 0.012], darkSteel);
    // The sloped desk, with its keys and dials.
    const y0 = 0.76, y1 = 0.96, z0 = 0.35, z1 = -0.04;
    m.hexahedron([[-1.1, y0 - 0.06, z1], [1.1, y0 - 0.06, z1], [-1.1, y1, z1], [1.1, y1, z1], [-1.1, y0 - 0.06, z0], [1.1, y0 - 0.06, z0], [-1.1, y0, z0], [1.1, y0, z0]], c.light);
    const desk = (x: number, t: number, w: number, d: number, tint: RGB, up = 0.004) => {
      const at = (dx: number, dt: number): Vec3 => [x + dx, y0 + (y1 - y0) * (t + dt) + up, z0 + (z1 - z0) * (t + dt)];
      m.quad(at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2), tint, [0, 1, 0.5]);
    };
    desk(-0.6, 0.5, 0.8, 0.7, darkSteel);
    desk(0.55, 0.5, 0.9, 0.7, night);
    for (let k = 0; k < 10; k++) desk(-0.9 + (k % 5) * 0.15, k < 5 ? 0.65 : 0.35, 0.1, 0.18, [white, cyan, hazard, white, green][(k * 3) % 5]!, 0.008);
    // Bars of the output of the day.
    for (let k = 0; k < 8; k++) { const high = 0.2 + 0.4 * ((k * 5 % 8) / 8); desk(0.2 + k * 0.1, 0.2 + high / 2, 0.06, high, k === 5 ? hazard : green, 0.008); }
    // The panel of the line.
    m.box([0, 1.33, -0.21], [2.2, 0.84, 0.2], c.base);
    m.face([0, 1.4, -0.11 + skin], [2.08, 0.62, 0], 2, 1, night);
    m.box([0, 1, -0.05], [2.1, 0.06, 0.14], darkSteel);
    for (let k = 0; k < 8; k++) m.prism([(k - 3.5) * STEP, 0, -0.04], 1, 1.02, 1.04, 0.055, 8, steel);
    const z = -0.11 + 2 * skin;
    const draw = (x: number, y: number, w: number, h: number, tint: RGB, over = 0) => m.face([x, y, z + over * skin], [w, h, 0], 2, 1, tint);
    const at = (k: number) => (k - 3.5) * STEP;
    draw(0, 1.2, 1.94, 0.022, steel);
    for (let k = 0; k < 8; k++) {
      const x = at(k);
      BARS.forEach(([dx, dy, w, h], bar) => { if (DIGITS[k]! >> (6 - bar) & 1) draw(x + dx, 1.52 + dy, w, h, white); });
    }
    const wide = (x: number, y: number, low: number, high: number, h: number, tint: RGB) => m.quad([x - low / 2, y - h / 2, z], [x + low / 2, y - h / 2, z], [x + high / 2, y + h / 2, z], [x - high / 2, y + h / 2, z], tint, [0, 0, 1]);
    // Arrivals, grinder, press, painting, oven, cooling, pallets, truck.
    draw(at(0), 1.38, 0.1, 0.08, rgb('#5b8bb0')); wide(at(0), 1.31, 0.05, 0.1, 0.06, rgb('#5b8bb0')); draw(at(0), 1.235, 0.045, 0.045, alarm);
    wide(at(1), 1.38, 0.07, 0.16, 0.08, rgb('#8d9c74')); draw(at(1), 1.3, 0.13, 0.08, rgb('#8d9c74')); m.disc([at(1) - 0.03, 1.3, z + skin], 2, 0.027, 8, steel, 1); m.disc([at(1) + 0.03, 1.3, z + skin], 2, 0.027, 8, steel, 1);
    draw(at(2), 1.4, 0.16, 0.04, rgb('#d0492f')); draw(at(2), 1.34, 0.03, 0.08, white); draw(at(2), 1.295, 0.07, 0.03, steel);
    for (const side of [-1, 1]) { draw(at(2) + side * 0.07, 1.31, 0.02, 0.16, rgb('#d0492f')); draw(at(2) + side * 0.04, 1.24, 0.018, 0.05, hazard); }
    draw(at(2), 1.238, 0.045, 0.045, white);
    draw(at(3), 1.41, 0.17, 0.03, white);
    for (const [dx, tint] of [[-0.06, orange], [0, orange], [0.06, orange]] as const) { draw(at(3) + dx, 1.36, 0.018, 0.08, tint); wide(at(3) + dx, 1.3, 0.05, 0.015, 0.035, cyan); }
    draw(at(3), 1.238, 0.045, 0.045, white);
    draw(at(4), 1.32, 0.2, 0.15, rgb('#c4622d')); for (const dx of [-0.055, 0, 0.055]) draw(at(4) + dx, 1.32, 0.035, 0.06, fire, 1);
    draw(at(5), 1.32, 0.18, 0.15, rgb('#4f8fc0')); m.disc([at(5), 1.32, z + skin], 2, 0.055, 12, night, 1); for (const [w, h] of [[0.09, 0.02], [0.02, 0.09]] as const) draw(at(5), 1.32, w, h, water, 2);
    for (let k = 0; k < 4; k++) draw(at(6) + (k % 2 ? 0.032 : -0.032), 1.27 + (k > 1 ? 0.064 : 0), 0.056, 0.056, white); draw(at(6), 1.227, 0.15, 0.02, straw);
    draw(at(7) - 0.02, 1.3, 0.13, 0.1, white); draw(at(7) + 0.075, 1.285, 0.045, 0.07, hazard); for (const dx of [-0.055, 0.06]) m.disc([at(7) + dx, 1.235, z + skin], 2, 0.022, 8, steel, 1);
    return [m];
  },
  pose(_, out) { place(out[0]!, 0, 0, 0); },
};

/** Read by Meshs too (`mesh-asset/machine-source.ts`), which opens them in their moving parts. */
export const models = {
  'part-chute': chute, 'wash-tunnel': wash, 'heat-tunnel': heat, 'cool-tunnel': cool, 'polish-tunnel': polish, 'part-grinder': grinder, 'cube-press': press,
  'paint-booth': paint, 'check-gantry': gantry, 'stacker-arm': stacker, 'pallet-stand': stand, 'pallet-place': bay, 'pallet-agv': pallet, 'fork-arm': forks, 'pallet-truck': truck,
} as const satisfies Partial<Record<KitAssetId, Model>>;

/** Into the box of the object, standing on its base (the box is centred). */
export function fitTo({ size: [w, h, d], whole }: Model, size: Vec3) {
  const each = [size[0] / w, size[1] / h, size[2] / d] as const;
  const least = Math.min(...each);
  const scale: Vec3 = whole ? [least, least, least] : [...each];
  return { scale, matrix: new Matrix4().makeScale(...scale).setPosition(0, -size[1] / 2, 0) };
}

const still = (model: Model): Builder => ({ body }, { size, color }) => {
  const parts = model.build(color);
  const frames = parts.map(() => new Matrix4());
  model.pose(REST, frames);
  const { matrix } = fitTo(model, size);
  // Drops, steam and dust are not there at rest.
  parts.forEach((part, index) => { if (frames[index]!.determinant() > 1e-6) bake(body, part, frames[index]!.premultiply(matrix)); });
};

/** Further than this in one picture (m), it did not travel: a reload, an edit, a restart. */
const JUMP = 0.5;
const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

class Machine implements KitRig {
  readonly geometry;
  private readonly body: PosedParts;
  private readonly frames: Matrix4[];
  private readonly fit;
  private readonly state: Pose = { ...REST };
  private readonly last = { position: new Vector3(), heading: 0, seconds: 0, seen: false, share: -1 };
  private readonly front = new Vector3();
  private readonly hand = new Vector3();

  constructor(private readonly model: Model, spec: KitRigSpec) {
    const parts = model.build(spec.color, spec.shape);
    // Faces shut inside another volume of the same part are never seen.
    for (const part of parts) part.remove(hiddenTriangles([{ group: 0, part: 'body', positions: part.positions, colors: part.colors, prims: part.prims }]));
    this.frames = parts.map(() => new Matrix4());
    this.fit = fitTo(model, spec.size);
    model.pose(REST, this.frames);
    for (const frame of this.frames) frame.premultiply(this.fit.matrix);
    this.body = new PosedParts(parts, this.frames, spec.size[1]);
    this.geometry = this.body.geometry;
    // An arm reaches far out of its foot.
    if (model === stacker || model === forks) this.geometry.boundingSphere!.radius = 2 * spec.size[1];
  }

  update(object: Object3D, seconds: number, work?: RigWork) {
    const { state, last } = this;
    const passed = last.seen ? Math.max(0, Math.min(0.2, seconds - last.seconds)) : 0;
    last.seconds = seconds;
    let moved = !last.seen;
    if (this.model === pallet || this.model === truck) moved = this.travel(object) || moved;
    last.seen = true;
    if (work) {
      const aim = work.on ? 1 : 0;
      if (state.going !== aim) {
        state.going += (aim - state.going) * (passed > 0 ? 1 - Math.exp(-passed * 10) : 1);
        if (Math.abs(state.going - aim) < 0.01) state.going = aim;
        moved = true;
      }
      // The chute only opens and closes; the other machines turn while they work.
      if (state.going > 0 && passed > 0 && this.model !== chute && this.model !== stand) { state.run += passed * state.going; moved = true; }
      state.share = work.share ?? -1;
      if (state.share !== last.share) moved = true;
      last.share = state.share;
      if (work.hand && (this.model === stacker || this.model === forks)) moved = this.reach(object, work.hand, passed) || moved;
    }
    if (!moved) return false;
    this.body.settle();
    this.model.pose(state, this.frames);
    for (const frame of this.frames) frame.premultiply(this.fit.matrix);
    this.body.draw();
    return true;
  }

  private travel(object: Object3D) {
    const { state, last } = this;
    this.front.set(0, 0, 1).applyQuaternion(object.quaternion);
    const heading = Math.atan2(this.front.x, this.front.z);
    const ahead = (object.position.x - last.position.x) * this.front.x + (object.position.z - last.position.z) * this.front.z;
    const turned = turnBetween(last.heading, heading);
    const still = !last.seen || object.position.distanceTo(last.position) > JUMP;
    last.position.copy(object.position);
    last.heading = heading;
    if (still || (Math.abs(ahead) < 1e-5 && Math.abs(turned) < 1e-4)) return false;
    state.forward += ahead / this.fit.scale[0];
    state.turned += turned;
    return true;
  }

  /** The hand in the frame of the foot; it keeps its heading while it is over it. */
  private reach(object: Object3D, hand: Readonly<Vec3>, passed: number) {
    const { state } = this;
    const [sx, sy] = this.fit.scale;
    this.hand.set(...(hand as Vec3)).sub(object.position).applyQuaternion(spin.copy(object.quaternion).invert());
    const radius = Math.hypot(this.hand.x, this.hand.z) / sx;
    const far = Math.max(this.model === forks ? 1.5 : 0.5, radius);
    const before = [state.yaw, state.far, state.high];
    const high = this.hand.y / sy + this.model.size[1] / 2;
    if (radius > 0.12) {
      // It turns at the speed of a machine, not of the eye.
      const turn = turnBetween(state.yaw, Math.atan2(this.hand.x, this.hand.z));
      state.yaw += passed > 0 ? Math.sign(turn) * Math.min(Math.abs(turn), passed * 5) : turn;
    }
    state.far = far;
    state.high = high;
    return before[0] !== state.yaw || before[1] !== far || before[2] !== high;
  }

  dispose() {
    this.geometry.dispose();
  }
}

/** The lens of a lamp set in a control desk, whose socket is the desk's: nothing but its light, in one draw. */
const panelLamp: Builder = ({ light }, { size: [w, h, d], color }) => {
  const r = Math.min(w, d) / 2;
  const lens = shades(color).light;
  light.prism([0, 0, 0], 1, -h / 2, h * 0.2, r, 8, lens, 0.9 * r);
  light.prism([0, 0, 0], 1, h * 0.2, h / 2, 0.9 * r, 8, lens, 0.45 * r);
};

export const decorLot37Builders = {
  ...Object.fromEntries(Object.entries({ ...models, 'line-console': terminal }).map(([id, model]) => [id, still(model)])) as Record<keyof typeof models | 'line-console', Builder>,
  'panel-lamp': panelLamp,
};

export const decorLot37Rigs = Object.fromEntries(Object.entries(models).filter(([, model]) => model !== stand).map(([id, model]) => [id, (spec: KitRigSpec): KitRig => new Machine(model, spec)]));
