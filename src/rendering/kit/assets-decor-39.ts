import { Matrix4 } from 'three';
import { fixedPorts, needPorts, sourcePorts } from '../../content/fittings';
import { NORMALS } from '../../content/fitting-place';
import { cabinetDoor, port } from './fittings';
import { liftAt, LIFT_HIGH, PUSHED } from '../../content/parts';
import { group, HIDDEN, hood, place, puff, rigOf, smooth, still, warning, X, Y, Z, type Model } from './machine-rig';
import { capped, clear, strapping } from '../parts/shapes';
import { Mesher, rgb, type RGB, type Vec3 } from './mesher';
import { alarm, black, copper, darkSteel, glass, hazard, shades, skin, steel, white, type Builder } from './parts';

/*
 * Lot 39 of the kit (lot USINE-3, docs/172): what goes with the machines of a production line: the
 * sensor that sees its pieces go by, the post that brings its fluids and its current, and twelve more
 * machines, from the drill to the lift. They stand astride a belt 60 cm
 * wide along x whose top is at 50 cm, like those of lot 37.
 */

/**
 * Two heads on brackets, one each side of a belt that runs along x, and the beam between them. The
 * light part is the beam and the lamps: they shine while a piece is there. Its box is what it sees.
 */
const partSensor: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const out = d / 2;
  for (const side of [-1, 1] as const) {
    const z = side * (out - 0.035);
    body.box([0, -h / 2 + 0.03, z], [0.1, 0.06, 0.07], darkSteel);
    body.box([0, -h * 0.12, z], [0.035, h * 0.76 - 0.06, 0.035], steel);
    // The head: its housing, the band of colour, the dark lens towards the belt.
    body.box([0, 0, z], [Math.min(w, 0.12), 0.15, 0.07], c.base);
    body.box([0, 0.055, z], [Math.min(w, 0.12) + 0.008, 0.02, 0.066], darkSteel);
    body.prism([0, 0, 0], 2, z - side * 0.03, z - side * 0.047, 0.032, 8, black);
    light.box([0, h / 2 - 0.045, z], [0.05, 0.05, 0.05], rgb('#ff5a3c'));
  }
  body.box([0, h / 2 - 0.09, out - 0.035], [0.02, 0.05, 0.02], darkSteel);
  body.box([0, h / 2 - 0.09, -out + 0.035], [0.02, 0.05, 0.02], darkSteel);
  light.box([0, 0, 0], [0.008, 0.008, d - 0.18], rgb('#ff5a3c'));
};

/** A mat on the floor, at the foot of the volume where it feels R-01: its edge shines while R-01 is on it. */
const safetyMat: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const floor = -h / 2;
  body.box([0, floor + 0.007, 0], [w, 0.014, d], c.base);
  const top = floor + 0.014 + skin;
  body.face([0, top, 0], [w - 0.12, 0, d - 0.12], 1, 1, black);
  // Black dashes on its edge, ribs on its middle.
  const along = Math.max(2, Math.round(w / 0.2)), across = Math.max(2, Math.round(d / 0.2));
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < along; k++) body.face([((k + 0.5) / along - 0.5) * w, top, side * (d / 2 - 0.03)], [w / along / 2, 0, 0.06], 1, 1, black);
    for (let k = 0; k < across; k++) body.face([side * (w / 2 - 0.03), top, ((k + 0.5) / across - 0.5) * d], [0.06, 0, d / across / 2], 1, 1, black);
    light.face([0, top + skin, side * (d / 2 - 0.08)], [w - 0.14, 0, 0.022], 1, 1, rgb('#ff3b2e'));
    light.face([side * (w / 2 - 0.08), top + skin, 0], [0.022, 0, d - 0.14], 1, 1, rgb('#ff3b2e'));
  }
  for (let k = 1; k < 6; k++) body.face([0, top + skin, (k / 6 - 0.5) * (d - 0.2)], [w - 0.24, 0, 0.02], 1, 1, darkSteel);
};

/** A post with one point of each kind: the first ones down its front, the others on its sides, the duct of the extraction by its top. */
const utilityPost: Builder = ({ body, light }, { size, color, mechanism }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const top = h / 2;
  body.box([0, -top + 0.03, 0], [w, 0.06, d], darkSteel);
  body.box([0, -0.04, -0.06 * d], [w * 0.8, h - 0.16, d * 0.72], c.base);
  body.box([0, top - 0.088, 0], [w * 0.92, 0.1, d * 0.92], c.dark);
  // The panel that holds the points, and a plate of its colour over each.
  body.box([0, -0.02, d * 0.32], [w * 0.62, h * 0.74, 0.05], white);
  for (const { kind, at, to } of sourcePorts('utility-post')) {
    const place: Vec3 = [at[0] * w, at[1] * h, at[2] * d];
    port(body, kind, place, NORMALS[to], to === 'top' ? 0.03 : 0);
  }
  // With a switch: its isolator under the points, where no cable goes by, a handle on a yellow plate, and a lamp on each side of the head.
  if (mechanism?.type === 'switch') {
    const at: Vec3 = [-0.08 * w, -0.32 * h, 0.32 * d + 0.02];
    body.box(at, [0.13, 0.1, 0.03], hazard);
    body.prism([...at], 2, at[2] + 0.01, at[2] + 0.025, 0.034, 8, darkSteel);
    body.box([at[0], at[1], at[2] + 0.03], [0.022, 0.084, 0.024], rgb('#c0392b'));
    for (const side of [-1, 1]) light.box([side * w * 0.3, top - 0.088, d * 0.46 + 0.003], [0.05, 0.04, 0.02], rgb('#35c46a'));
  }
  for (const side of [-1, 1] as const) for (let k = 0; k < 6; k++) body.face([side * (w * 0.4 + skin), -top + 0.2 + k * 0.06, -0.06 * d], [0, 0.03, d * 0.7], 0, side, k % 2 ? black : hazard);
};

/** The leaf of a cabinet that opens: hinges at −x, the look of the closed one in front, a pocket for the diagrams behind. */
const cabinetLeaf: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  // The panel is a third of the box: what stands out of it on both sides is within.
  const thick = d / 3, front = d / 15, back = front - thick;
  body.box([0, 0, front - thick / 2], [w, h, thick], c.base);
  for (const up of [-0.28, 0.32]) body.box([-w / 2 + 0.012, up * h, front], [0.02, 0.06, 0.02], steel);
  cabinetDoor(body, [0, -0.02], front - 0.01, 1, w, h);
  body.box([0, -0.18 * h, back - 0.004], [w * 0.62, h * 0.26, 0.008], steel);
  body.face([0.02 * w, -0.1 * h, back - 0.008 - skin], [w * 0.44, h * 0.16, 0], 2, -1, white);
};
/** The latch beside it: a lock plate, and the handle that shines a little for R-01 to find it. */
const cabinetLatch: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  body.box([0, 0, -0.35 * d], [w, h, 0.3 * d], darkSteel);
  body.prism([0, 0.22 * h, 0], 2, -0.2 * d, 0.1 * d, 0.3 * w, 8, steel);
  light.box([0, 0, 0.27 * d], [0.4 * w, 0.72 * h, 0.4 * d], rgb(color));
};
/** A breaker of the plate: its case, and the toggle, high, that is lit while it is on. */
const dinBreaker: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  body.box([0, 0, -0.2 * d], [w, h, 0.6 * d], white);
  body.box([0, 0, 0.14 * d], [w * 0.92, h * 0.5, 0.1 * d], rgb('#cfd6d9'));
  body.face([0, 0, 0.19 * d + skin], [w * 0.5, h * 0.4, 0], 2, 1, black);
  for (const side of [-1, 1]) for (const x of [-0.27, 0.27]) body.face([x * w, side * 0.38 * h, 0.1 * d + skin], [w * 0.2, h * 0.1, 0], 2, 1, darkSteel);
  light.box([0, 0.05 * h, 0.32 * d], [w * 0.42, h * 0.24, 0.34 * d], rgb(color));
};

const green = rgb('#35c46a');
/** Where a vehicle comes to charge (docs/172): a low contact in front, its points behind; it is only the furniture, the wait is a step of the route. */
const agvDock: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const low = -h / 2;
  body.box([0, low + 0.03, 0], [w, 0.06, d], darkSteel);
  body.box([0, 0.02, -0.06 * d], [w * 0.62, h - 0.1, d * 0.6], c.base);
  body.box([0, h / 2 - 0.05, -0.06 * d], [w * 0.7, 0.1, d * 0.7], c.dark);
  // The two bars the vehicle touches, on their block.
  body.box([0, low + 0.17, 0.3 * d], [w * 0.8, 0.16, d * 0.34], darkSteel);
  for (const up of [0.13, 0.21]) body.box([0, low + up, 0.485 * d], [w * 0.6, 0.03, 0.01], copper);
  const face = 0.24 * d + skin;
  body.face([0, 0.17 * h, face], [w * 0.46, 0.3, 0], 2, 1, black);
  // A flash, in two triangles; the bars of a battery under it.
  const flash = face + skin, y = 0.17 * h + 0.03;
  body.quad([0.035, y + 0.1, flash], [-0.055, y - 0.015, flash], [0.01, y - 0.015, flash], [0.01, y - 0.015, flash], hazard, [0, 0, 1]);
  body.quad([-0.035, y - 0.1, flash], [0.055, y + 0.015, flash], [-0.01, y + 0.015, flash], [-0.01, y + 0.015, flash], hazard, [0, 0, 1]);
  for (let k = 0; k < 4; k++) body.face([(k - 1.5) * 0.06, 0.17 * h - 0.115, flash], [0.045, 0.03, 0], 2, 1, k < 3 ? green : steel);
  for (const { kind, at, to } of needPorts('agv-dock')) port(body, kind, [at[0] * w, at[1] * h, at[2] * d], NORMALS[to], 0);
  for (const side of [-1, 1]) body.face([side * w * 0.42, low + 0.06 + skin, 0], [w * 0.1, 0, d * 0.8], 1, 1, hazard);
};

/** The points of a unit of the supplies, on its back or its top. */
const unitPorts = (body: Mesher, model: string, [w, h, d]: Readonly<Vec3>) => { for (const { kind, at, to } of fixedPorts(model)) port(body, kind, [at[0] * w, at[1] * h, at[2] * d], NORMALS[to], 0); };
/** A dial on a front: its rim, its white face, its needle. */
const dial = (m: Mesher, x: number, y: number, z: number, r: number) => {
  m.prism([x, y, 0], 2, z, z + 0.02, r, 10, darkSteel);
  m.disc([x, y, z + 0.02 + skin], 2, r * 0.8, 10, white, 1);
  m.quad([x - 0.006, y - 0.2 * r, z + 0.02 + 2 * skin], [x + 0.006, y - 0.2 * r, z + 0.02 + 2 * skin], [x + 0.5 * r, y + 0.45 * r, z + 0.02 + 2 * skin], [x + 0.42 * r, y + 0.5 * r, z + 0.02 + 2 * skin], alarm, [0, 0, 1]);
};

/** Hydraulic power unit: the tank of oil and its gauge, the motor lying on it, the pump and the filter. */
const hydraulicUnit: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size, c = shades(color), low = -h / 2;
  for (const x of [-0.4, 0.4]) body.box([x * w, low + 0.03, 0], [0.08, 0.06, d * 0.9], darkSteel);
  body.box([0, low + 0.06 + 0.26 * h, 0], [w * 0.94, 0.52 * h, d * 0.86], c.base);
  const top = low + 0.06 + 0.52 * h;
  body.box([0, top + 0.012, 0], [w, 0.024, d * 0.94], c.dark);
  // The motor with its fins, the coupling, the block of valves.
  const y = top + 0.024 + 0.15 * h;
  body.prism([0, y, 0], 0, -0.42 * w, -0.02 * w, 0.13 * h, 10, steel);
  for (const x of [-0.36, -0.24, -0.12]) body.prism([0, y, 0], 0, x * w, x * w + 0.02, 0.145 * h, 10, darkSteel);
  body.prism([0, y, 0], 0, -0.02 * w, 0.08 * w, 0.06 * h, 8, darkSteel);
  body.box([0.17 * w, y - 0.02 * h, 0], [0.18 * w, 0.24 * h, 0.34 * d], c.light);
  body.prism([0.38 * w, 0, 0.12 * d], 1, top + 0.024, top + 0.3 * h, 0.07, 8, white);
  body.prism([0.38 * w, 0, 0.12 * d], 1, top + 0.3 * h, top + 0.33 * h, 0.05, 8, alarm);
  const front = 0.43 * d;
  dial(body, 0.17 * w, low + 0.4 * h, front, 0.07);
  body.face([-0.3 * w, low + 0.34 * h, front + skin], [0.05, 0.24 * h, 0], 2, 1, darkSteel);
  body.face([-0.3 * w, low + 0.31 * h, front + 2 * skin], [0.03, 0.15 * h, 0], 2, 1, rgb('#e8a92b'));
  body.face([0, low + 0.06 + 0.04 * h, front + skin], [w * 0.9, 0.05, 0], 2, 1, hazard);
  unitPorts(body, 'hydraulic-unit', size);
};

/** Vacuum unit: a tank lying on its feet, the pump and its motor on a plate over it. */
const vacuumUnit: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size, c = shades(color), low = -h / 2;
  const r = Math.min(0.26 * h, 0.42 * d), y = low + 0.12 + r;
  body.prism([0, y, 0], 0, -0.43 * w, 0.43 * w, r, 12, c.base);
  for (const side of [-1, 1]) {
    body.prism([0, y, 0], 0, side * 0.43 * w, side * 0.49 * w, r * 0.75, 12, c.dark);
    body.box([side * 0.28 * w, low + 0.09, 0], [0.07, 0.18, d * 0.7], darkSteel);
  }
  const plate = y + r;
  body.box([0, plate + 0.01, 0], [w * 0.8, 0.05, d * 0.6], darkSteel);
  const up = h / 2 - plate - 0.035;
  body.box([-0.2 * w, plate + 0.035 + up * 0.42, 0], [0.3 * w, up * 0.84, d * 0.5], c.light);
  for (let k = 0; k < 4; k++) body.face([-0.2 * w, plate + 0.07 + k * up * 0.18, d * 0.25 + skin], [0.24 * w, 0.02, 0], 2, 1, black);
  body.prism([0, plate + 0.035 + up * 0.4, 0], 0, -0.05 * w, 0.32 * w, up * 0.36, 10, steel);
  body.prism([-0.3 * w, 0, 0], 1, plate + 0.03 + up * 0.8, h / 2, 0.035, 8, steel);
  dial(body, 0.24 * w, y + 0.02, r * 0.97, 0.07);
  // The plate that holds its points.
  body.box([0, -0.05 * h, -0.37 * d], [w * 0.78, 0.14, d * 0.1], darkSteel);
  unitPorts(body, 'vacuum-unit', size);
};

/** Dust collector: the filter cabinet on its legs, the hopper and the bin the dust falls in; the duct comes in by its top. */
const dustCollector: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size, c = shades(color), low = -h / 2;
  const base = low + 0.4 * h;
  body.box([0, (base + h * 0.47) / 2, 0], [w * 0.94, h * 0.47 - base, d * 0.86], c.base);
  body.box([0, h * 0.47, 0], [w, 0.05 * h, d * 0.94], c.dark);
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.box([x * 0.42 * w, (low + base) / 2, z * 0.36 * d], [0.07, base - low, 0.07], darkSteel);
  // The hopper, narrow at its foot.
  const [a, b, e, f] = [0.4 * w, 0.36 * d, 0.13 * w, 0.13 * d], foot = low + 0.2 * h;
  body.hexahedron([[-e, foot, -f], [e, foot, -f], [-a, base, -b], [a, base, -b], [-e, foot, f], [e, foot, f], [-a, base, b], [a, base, b]], c.light);
  body.prism([0, 0, 0], 1, low + 0.02, foot, 0.2 * w, 10, steel);
  body.prism([0, 0, 0], 1, foot - 0.03, foot, 0.215 * w, 10, darkSteel);
  // Two doors, their handles, the slots of the clean air and the dial of the filters.
  const front = 0.43 * d;
  for (const side of [-1, 1]) {
    body.box([side * 0.225 * w, base + 0.24 * h, front], [0.42 * w, 0.4 * h, 0.03], c.light);
    body.box([side * 0.05 * w, base + 0.24 * h, front + 0.025], [0.02, 0.14, 0.03], darkSteel);
  }
  for (let k = 0; k < 5; k++) body.face([0.225 * w, base + 0.11 * h + k * 0.05, front + 0.015 + skin], [0.28 * w, 0.022, 0], 2, 1, black);
  dial(body, -0.24 * w, base + 0.33 * h, front + 0.015, 0.07);
  unitPorts(body, 'dust-collector', size);
};

const straw = rgb('#c79a5e');
const CHIPS = 5;
/** Out and back over [from, to] of the work, each way in `ramp` of it. */
const hold = (share: number, from: number, to: number, ramp: number) => share < from ? 0 : Math.min(smooth((share - from) / ramp), 1 - smooth((share - to + ramp) / ramp));

/** The feet of a machine astride the belt, and the plate that joins them under it. */
function feet(m: Mesher, w: number, half: number) {
  for (const side of [-1, 1]) m.box([0, 0.05, side * (half - 0.08)], [w, 0.1, 0.16], darkSteel);
  m.box([0, 0.06, 0], [w * 0.4, 0.06, 2 * half - 0.3], darkSteel);
}

/** Two jaws hold the piece, the drill turns and goes down into it, the chips fly, it goes back up. */
const drill: Model = {
  size: [0.9, 1.8, 1.1],
  loose: group(5, CHIPS), around: true,
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 0.9, 0.55);
    // The column at the back, the arm that carries the head over the belt, the rail it slides on.
    m.box([0, 0.94, -0.45], [0.5, 1.68, 0.2], c.base);
    m.box([0, 1.66, -0.12], [0.42, 0.24, 0.5], c.base);
    m.box([0, 1.2, -0.335], [0.16, 0.8, 0.03], steel);
    m.box([0, 0.4, 0.46], [0.6, 0.62, 0.12], c.base);
    for (const side of [-1, 1]) m.box([0, 0.6, side * 0.38], [0.16, 0.16, 0.1], darkSteel);
    // Its panel in front, and the tray for the chips.
    m.box([0.2, 0.82, 0.47], [0.2, 0.24, 0.05], darkSteel);
    m.face([0.2, 0.86, 0.495 + skin], [0.15, 0.09, 0], 2, 1, glass);
    m.face([0.15, 0.76, 0.495 + skin], [0.035, 0.035, 0], 2, 1, green);
    m.face([0.24, 0.76, 0.495 + skin], [0.035, 0.035, 0], 2, 1, alarm);
    warning(m, -0.28, 0.28, 0.2, 0.08, 0.52);
    const head = new Mesher();
    head.box([0, 0.24, -0.16], [0.2, 0.3, 0.26], c.light);
    head.prism([0, 0, 0], 1, 0.06, 0.4, 0.1, 8, white);
    head.prism([0, 0, 0], 1, 0.4, 0.46, 0.075, 8, darkSteel);
    const bit = new Mesher();
    bit.prism([0, 0, 0], 1, -0.02, 0.06, 0.055, 6, darkSteel);
    bit.prism([0, 0, 0], 1, -0.2, -0.02, 0.022, 4, steel, 0.03);
    bit.box([0.026, -0.1, 0], [0.012, 0.15, 0.014], hazard);
    const jaw = (side: number) => {
      const j = new Mesher();
      j.box([0, 0, 0], [0.2, 0.12, 0.05], steel);
      j.box([0, 0, side * 0.1], [0.07, 0.07, 0.16], white);
      return j;
    };
    return [m, head, bit, jaw(-1), jaw(1), ...Array.from({ length: CHIPS }, () => puff(0.02, hazard))];
  },
  pose({ share, run }, out) {
    const low = 1.12 - 0.26 * hold(share, 0.16, 0.86, 0.22);
    const held = hold(share, 0, 1, 0.13);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, low, 0);
    place(out[2]!, 0, low, 0, Y, share < 0 ? 0 : run * 24);
    place(out[3]!, 0, 0.62, -0.28 + 0.12 * held);
    place(out[4]!, 0, 0.62, 0.28 - 0.12 * held);
    for (let k = 0; k < CHIPS; k++) {
      const t = (share * 7 + k / CHIPS) % 1, a = k * 2.4;
      const far = 0.05 + 0.22 * t;
      place(out[5 + k]!, far * Math.cos(a), 0.78 + 0.5 * t - 0.9 * t * t, far * Math.sin(a), X, 0, share > 0.36 && share < 0.66 ? 1 - 0.5 * t : HIDDEN);
    }
  },
};

/** A closed cabin; its head goes to and fro on two rails while its beam writes on the piece. */
const laser: Model = {
  size: [1, 1.6, 1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1, 0.5);
    for (const side of [-1, 1]) {
      m.box([0, 0.42, side * 0.45], [0.94, 0.64, 0.08], c.base);
      for (const x of [-0.45, 0.45]) m.box([x, 1.02, side * 0.45], [0.08, 0.6, 0.08], c.dark);
      // The rail of the carriage, and the dark glass before it, open lower down where the beam writes.
      m.box([0, 1.2, side * 0.36], [0.84, 0.04, 0.05], steel);
      m.box([0, 1.12, side * 0.462], [0.82, 0.24, 0.012], rgb('#7a3b22'));
    }
    hood(m, -0.5, 0.5, 1.28, 1.5, 0.5, 0.08, c.base);
    m.box([-0.2, 1.54, 0], [0.36, 0.08, 0.5], darkSteel);
    m.box([0.3, 1.55, -0.3], [0.06, 0.1, 0.06], alarm);
    // The warning sign of the beam: a yellow diamond on both faces.
    for (const side of [-1, 1] as const) {
      m.orientedBox([0.32, 0.45, side * 0.486], [[Math.SQRT1_2, Math.SQRT1_2, 0], [-Math.SQRT1_2, Math.SQRT1_2, 0], [0, 0, 1]], [0.075, 0.075, 0.006], hazard);
      m.face([0.32, 0.45, side * (0.492 + skin)], [0.022, 0.07, 0], 2, side, black);
      m.face([-0.1, 0.45, side * (0.49 + skin)], [0.46, 0.05, 0], 2, side, c.light);
    }
    const carriage = new Mesher();
    carriage.box([0, 0, 0], [0.1, 0.05, 0.76], darkSteel);
    const head = new Mesher();
    head.box([0, 0, 0], [0.16, 0.2, 0.16], white);
    head.prism([0, 0, 0], 1, -0.17, -0.1, 0.03, 6, copper, 0.05);
    const beam = new Mesher();
    beam.box([0, 0, 0], [0.01, 0.2, 0.01], rgb('#ff4a34'));
    beam.sphere([0, -0.1, 0], 0.024, 5, 3, () => rgb('#ffd8a0'));
    return [m, carriage, head, beam];
  },
  pose({ share }, out) {
    const on = share > 0.14 && share < 0.86;
    const t = share < 0 ? 0 : smooth(share / 0.12) - smooth((share - 0.88) / 0.12);
    // Three lines of writing, one after the other.
    const s = Math.max(0, Math.min(2.999, (share - 0.14) / 0.24));
    const line = Math.floor(s), go = s - line;
    const x = t * 0.08 * (line % 2 ? 1 - 2 * go : 2 * go - 1);
    const z = t * 0.06 * (line - 1 + smooth((go - 0.9) / 0.1));
    place(out[0]!, 0, 0, 0);
    place(out[1]!, x, 1.2, 0);
    place(out[2]!, x, 1.09, z);
    place(out[3]!, x, 0.85, z, X, 0, on ? 1 : HIDDEN);
  },
};

/** The strip of labels goes from one reel to the other by the roller that lays them, as the pieces go by. */
const labeller: Model = {
  size: [0.9, 1.5, 1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 0.9, 0.5);
    m.box([0, 0.36, -0.42], [0.7, 0.52, 0.1], c.base);
    m.box([0, 0.36, 0.42], [0.7, 0.52, 0.1], c.base);
    // The board the reels turn on, over the back of the belt, and the arm of the roller.
    m.box([0, 1.02, -0.44], [0.86, 0.84, 0.06], c.base);
    m.box([0, 1.46, -0.42], [0.86, 0.05, 0.12], c.dark);
    m.box([0, 0.83, -0.34], [0.05, 0.05, 0.16], steel);
    // The strip, from reel to roller to reel.
    m.tube([-0.38, 1.1, -0.31], [-0.03, 0.8, -0.31], 0.012, 4, white);
    m.tube([0.03, 0.8, -0.31], [0.37, 1.14, -0.31], 0.012, 4, straw);
    // The screen of the printer.
    m.box([0, 1.3, -0.38], [0.24, 0.16, 0.08], darkSteel);
    m.face([0, 1.3, -0.34 + skin], [0.19, 0.11, 0], 2, 1, glass);
    for (const y of [1.33, 1.305, 1.28]) m.face([-0.02, y, -0.34 + 2 * skin], [0.12, 0.01, 0], 2, 1, darkSteel);
    warning(m, -0.33, 0.33, 0.18, 0.06, 0.47);
    const reel = (radius: number, wound: RGB) => {
      const r = new Mesher();
      r.prism([0, 0, 0], 2, -0.05, 0.05, radius, 12, wound);
      r.prism([0, 0, 0], 2, 0.05, 0.062, radius * 0.4, 6, darkSteel);
      for (let k = 0; k < 3; k++) r.disc([radius * 0.68 * Math.cos(k * 2.094), radius * 0.68 * Math.sin(k * 2.094), 0.05 + skin], 2, radius * 0.16, 6, c.dark, 1);
      return r;
    };
    const roller = new Mesher();
    roller.prism([0, 0, 0], 2, -0.13, 0.13, 0.045, 8, black);
    roller.box([0, 0, 0.13], [0.07, 0.014, 0.01], hazard);
    return [m, reel(0.19, white), reel(0.13, straw), roller];
  },
  pose({ run }, out) {
    place(out[0]!, 0, 0, 0);
    place(out[1]!, -0.22, 1.12, -0.35, Z, -run * 2);
    place(out[2]!, 0.27, 1.12, -0.35, Z, -run * 3);
    place(out[3]!, 0, 0.83, -0.18, Z, run * 8);
  },
};

/** A hood comes down on the piece with a flat carton round it, two arms fold the flaps, the tape goes over. */
const packer: Model = {
  size: [1.4, 1.9, 1.2],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1.4, 0.6);
    for (const side of [-1, 1]) {
      m.box([0, 0.36, side * 0.52], [1.36, 0.52, 0.12], c.base);
      for (const x of [-0.62, 0.62]) m.box([x, 1.1, side * 0.52], [0.1, 0.98, 0.1], c.dark);
    }
    m.box([0, 1.68, 0], [1.4, 0.2, 1.2], c.base);
    m.prism([0, 0, 0], 1, 1.78, 1.9, 0.12, 6, darkSteel);
    m.prism([0, 0, 0], 1, 1.36, 1.58, 0.075, 6, darkSteel);
    // The flat cartons that wait at the back, in their rack.
    m.box([0, 0.66, -0.5], [0.8, 0.06, 0.18], darkSteel);
    for (let k = 0; k < 4; k++) m.box([(k % 2) * 0.02, 0.98, -0.565 + k * 0.035], [0.62, 0.58, 0.02], k % 2 ? straw : rgb('#b98a4e'));
    // A window of bars in front, and the drawing of a carton on the beam.
    for (const y of [0.78, 1.12]) m.box([0, y, 0.55], [1.16, 0.03, 0.03], hazard);
    m.box([0, 1.68, 0.6 - 0.004], [0.2, 0.14, 0.006], straw);
    m.face([0, 1.68, 0.599 + skin], [0.03, 0.14, 0], 2, 1, white);
    warning(m, -0.62, 0.62, 0.18, 0.07, 0.58);
    const cover = new Mesher();
    cover.prism([0, 0, 0], 1, 0.34, 0.88, 0.05, 8, white);
    cover.box([0, 0.32, 0], [0.46, 0.05, 0.46], darkSteel);
    // Four walls, open underneath.
    for (const side of [-1, 1]) {
      cover.box([side * 0.19, 0.15, 0], [0.02, 0.3, 0.4], straw);
      cover.box([0, 0.15, side * 0.19], [0.36, 0.3, 0.02], straw);
      cover.box([side * 0.205, 0.26, 0], [0.012, 0.07, 0.42], steel);
      cover.box([0, 0.26, side * 0.205], [0.42, 0.07, 0.012], steel);
    }
    const arm = (side: number) => {
      const a = new Mesher();
      a.box([side * -0.11, 0, 0], [0.24, 0.03, 0.3], steel);
      a.box([side * -0.22, 0, 0], [0.03, 0.05, 0.32], c.light);
      a.prism([0, 0, 0], 2, -0.19, 0.19, 0.03, 6, darkSteel);
      return a;
    };
    const tape = new Mesher();
    tape.prism([0, 0, 0], 2, -0.03, 0.03, 0.12, 10, rgb('#d9c08a'));
    tape.prism([0, 0, 0], 2, -0.036, 0.036, 0.05, 6, darkSteel);
    tape.box([0.085, 0, 0], [0.03, 0.02, 0.066], alarm);
    return [m, cover, arm(-1), arm(1), tape];
  },
  pose({ share }, out) {
    const down = hold(share, 0.04, 0.96, 0.2);
    const fold = hold(share, 0.26, 0.74, 0.12);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, 0.97 - 0.46 * down, 0);
    place(out[2]!, -0.5, 0.88, 0, Z, 1.15 * (1 - fold));
    place(out[3]!, 0.5, 0.88, 0, Z, -1.15 * (1 - fold));
    place(out[4]!, 0.42, 1.42, 0.3, Z, -2 * Math.PI * smooth((share - 0.38) / 0.24));
  },
};

/** An arch round the belt; its head comes down on the carton, two straps close round it, the coils turn. */
const strapper: Model = {
  size: [1, 1.7, 1.2],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1, 0.6);
    // The arch, its inside in dark steel where the straps run, and the beam under the belt.
    // In front, two posts that leave the piece in sight.
    m.box([0, 0.72, -0.5], [0.5, 1.24, 0.16], c.base);
    m.box([0, 0.86, -0.41], [0.26, 0.76, 0.02], darkSteel);
    m.box([0, 0.31, 0.5], [0.5, 0.42, 0.16], c.base);
    for (const x of [-0.21, 0.21]) m.box([x, 0.92, 0.5], [0.08, 0.8, 0.14], c.base);
    for (const side of [-1, 1] as const) {
      for (const x of [-0.42, 0.42]) m.box([x, 0.36, side * 0.5], [0.12, 0.5, 0.1], c.dark);
      m.face([0, 0.42, side * (0.58 + skin)], [0.3, 0.12, 0], 2, side, black);
      m.face([0, 0.42, side * (0.58 + 2 * skin)], [0.24, 0.03, 0], 2, side, strapping);
    }
    m.box([0, 1.4, 0], [0.5, 0.16, 1.2], c.base);
    m.box([0, 1.31, 0], [0.26, 0.02, 0.8], darkSteel);
    // Its panel, on the arch.
    m.face([0, 1.4, 0.599 + skin], [0.4, 0.11, 0], 2, 1, darkSteel);
    m.face([-0.07, 1.4, 0.599 + 2 * skin], [0.2, 0.075, 0], 2, 1, glass);
    m.face([0.09, 1.4, 0.599 + 2 * skin], [0.04, 0.04, 0], 2, 1, green);
    m.face([0.155, 1.4, 0.599 + 2 * skin], [0.04, 0.04, 0], 2, 1, alarm);
    // The stand of the coils, on the arch.
    m.box([0, 1.55, -0.02], [0.05, 0.14, 0.05], darkSteel);
    const head = new Mesher();
    head.box([0, 0.04, 0], [0.3, 0.08, 0.2], steel);
    head.box([0, 0.005, 0], [0.28, 0.01, 0.18], black);
    head.prism([0, 0, 0], 1, 0.08, 0.5, 0.035, 6, white);
    const coils = new Mesher();
    for (const side of [-1, 1] as const) {
      coils.prism([0, 0, side * 0.09], 2, -0.04, 0.04, 0.13, 12, strapping);
      coils.prism([0, 0, side * 0.09], 2, side > 0 ? 0.04 : -0.052, side > 0 ? 0.052 : -0.04, 0.05, 6, steel);
      for (let k = 0; k < 3; k++) coils.disc([0.09 * Math.cos(k * 2.094), 0.09 * Math.sin(k * 2.094), side * (0.13 + skin)], 2, 0.018, 5, white, side);
    }
    const straps = new Mesher();
    for (const x of [-1, 1]) for (const side of [-1, 1]) {
      // Drawn tight, they are where the piece keeps them (`STRAP_AT`).
      straps.box([x * 0.5, 0, side], [0.13, 2, 0.05], strapping);
      straps.box([x * 0.5, side, 0], [0.13, 0.05, 2], strapping);
    }
    return [m, head, coils, straps];
  },
  pose({ share }, out) {
    const down = hold(share, 0.04, 0.98, 0.18);
    // Round the arch, then drawn tight on the piece; what the piece keeps takes over.
    const tight = smooth((share - 0.24) / 0.34);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, 1.2 - 0.44 * down, 0);
    place(out[2]!, 0, 1.55, 0, Z, share < 0 ? 0 : -2 * Math.PI * smooth((share - 0.1) / 0.5));
    place(out[3]!, 0, 0.88 - 0.26 * tight, 0, X, 0, share > 0.06 && share < 0.62 ? 0.4 - 0.275 * tight : HIDDEN);
  },
};

const CURLS = 4;
/** A hollow cutter, wider than the piece, turns and comes down round it: a cube goes in, a cylinder comes out. */
const rounder: Model = {
  size: [1, 1.8, 1.1],
  loose: group(3, CURLS), around: true,
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1, 0.55);
    // The column of the slide, the beam of the motor, and the trays for what is cut off.
    for (const side of [-1, 1] as const) {
      m.box([0, 0.38, side * 0.38], [0.8, 0.05, 0.12], darkSteel);
      for (const x of [-0.4, 0.4]) m.box([x, 0.43, side * 0.38], [0.02, 0.07, 0.12], hazard);
    }
    m.box([0, 0.76, -0.46], [0.34, 1.32, 0.16], c.base);
    m.box([0, 1.02, -0.375], [0.1, 0.66, 0.03], steel);
    // In front, two posts that leave the piece in sight.
    m.box([0, 0.3, 0.47], [0.46, 0.4, 0.14], c.base);
    for (const x of [-0.2, 0.2]) m.box([x, 0.95, 0.47], [0.06, 0.9, 0.1], c.base);
    m.box([0, 1.5, 0], [0.46, 0.2, 1.1], c.base);
    m.prism([0, 0, 0], 1, 1.6, 1.78, 0.15, 8, darkSteel);
    for (let k = 0; k < 3; k++) m.prism([0, 0, 0], 1, 1.63 + k * 0.05, 1.65 + k * 0.05, 0.165, 8, steel);
    m.face([0, 0.36, 0.54 + skin], [0.34, 0.12, 0], 2, 1, darkSteel);
    m.face([-0.05, 0.36, 0.54 + 2 * skin], [0.18, 0.08, 0], 2, 1, glass);
    m.face([0.11, 0.36, 0.54 + 2 * skin], [0.045, 0.045, 0], 2, 1, green);
    // What it does, drawn on the beam: a square, a disc.
    m.face([-0.1, 1.5, 0.549 + skin], [0.11, 0.11, 0], 2, 1, white);
    m.disc([0.1, 1.5, 0.549 + skin], 2, 0.062, 10, white, 1);
    const slide = new Mesher();
    slide.box([0, 0.42, -0.06], [0.24, 0.08, 0.62], c.light);
    slide.prism([0, 0, 0], 1, 0.46, 0.62, 0.05, 6, steel);
    const cutter = new Mesher();
    cutter.prism([0, 0, 0], 1, 0.03, 0.34, 0.19, 12, white);
    cutter.prism([0, 0, 0], 1, 0.34, 0.38, 0.1, 8, darkSteel);
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3, s = Math.sin(a), co = Math.cos(a);
      cutter.orientedBox([0.182 * co, 0.02, 0.182 * s], [[co, 0, s], [0, 1, 0], [-s, 0, co]], [0.012, 0.025, 0.03], darkSteel);
      if (k % 2) cutter.orientedBox([0.186 * co, 0.19, 0.186 * s], [[co, 0, s], [0, 1, 0], [-s, 0, co]], [0.008, 0.11, 0.022], hazard);
    }
    return [m, slide, cutter, ...Array.from({ length: CURLS }, () => puff(0.024, white))];
  },
  pose({ share, run }, out) {
    const low = 0.95 - 0.44 * hold(share, 0.06, 0.94, 0.3);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, low, 0);
    place(out[2]!, 0, low, 0, Y, share < 0 ? 0 : run * 14);
    for (let k = 0; k < CURLS; k++) {
      const t = (share * 6 + k / CURLS) % 1, a = k * 1.7 + 0.6;
      const far = 0.2 + 0.18 * t;
      place(out[3 + k]!, far * Math.cos(a), 0.56 + 0.4 * t - 0.6 * t * t, far * Math.sin(a), X, 0, share > 0.24 && share < 0.66 ? 1 - 0.5 * t : HIDDEN);
    }
  },
};

/** A hood comes down on a carton, shakes it open, and goes up from the pieces that were in it. */
const opener: Model = {
  size: [1.2, 1.9, 1.2],
  loose: group(2, 5), around: true,
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1.2, 0.6);
    for (const side of [-1, 1] as const) {
      m.box([0, 0.36, side * 0.52], [1.16, 0.52, 0.12], c.base);
      m.box([side * 0.42, 1.14, -0.52], [0.1, 1.06, 0.1], c.dark);
    }
    m.box([0, 1.72, -0.24], [1.0, 0.18, 0.68], c.base);
    m.prism([0, 0, 0], 1, 1.44, 1.64, 0.08, 8, darkSteel);
    // The flattened cartons, on their edge in the bin behind.
    m.box([0, 0.68, -0.5], [0.66, 0.1, 0.18], darkSteel);
    for (let k = 0; k < 3; k++) m.box([0.03 * (k - 1), 0.92 - k * 0.03, -0.56 + k * 0.05], [0.5, 0.42, 0.018], k % 2 ? rgb('#b98a4e') : straw);
    m.box([0.34, 0.46, 0.585], [0.24, 0.18, 0.012], darkSteel);
    m.face([0.31, 0.47, 0.591 + skin], [0.14, 0.1, 0], 2, 1, glass);
    m.face([0.42, 0.49, 0.591 + skin], [0.03, 0.03, 0], 2, 1, green);
    m.face([0.42, 0.44, 0.591 + skin], [0.03, 0.03, 0], 2, 1, alarm);
    warning(m, -0.54, 0.14, 0.18, 0.07, 0.58);
    const hood = new Mesher();
    hood.prism([0, 0, 0], 1, 0.36, 0.72, 0.045, 8, white);
    hood.box([0, 0.35, 0], [0.44, 0.04, 0.44], darkSteel);
    for (const side of [-1, 1] as const) {
      hood.box([side * 0.2, 0.17, 0], [0.025, 0.33, 0.425], c.light);
      hood.box([0, 0.17, side * 0.2], [0.375, 0.33, 0.025], c.light);
      hood.face([0, 0.2, side * (0.2125 + skin)], [0.22, 0.14, 0], 2, side, glass);
      hood.box([0, 0.03, side * 0.216], [0.44, 0.03, 0.012], hazard);
    }
    return [m, hood, ...Array.from({ length: 5 }, () => puff(0.022, straw))];
  },
  pose({ share }, out) {
    const down = hold(share, 0.04, 0.98, 0.2);
    const shake = share > 0.28 && share < 0.74 ? 0.018 * Math.sin((share - 0.28) * 90) : 0;
    place(out[0]!, 0, 0, 0);
    place(out[1]!, shake, 0.96 - 0.445 * down, 0);
    for (let k = 0; k < 5; k++) {
      const t = (share * 6 + k / 5) % 1, a = k * 2.5;
      const far = 0.24 + 0.16 * t;
      place(out[2 + k]!, far * Math.cos(a), 0.62 + 0.5 * t - 0.8 * t * t, far * Math.sin(a), Y, 6 * t, share > 0.3 && share < 0.74 ? 1 - 0.5 * t : HIDDEN);
    }
  },
};

/** Takes a cap from the pile behind the belt, brings it over the piece and screws it in. */
const PILE = -0.36;
/** A disc saw comes down on the cube, between its two guards, and leaves two halves. */
const saw: Model = {
  size: [1, 1.7, 1.1],
  loose: group(3, CHIPS),
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1, 0.55);
    for (const side of [-1, 1] as const) m.box([0, 0.33, side * 0.47], [0.94, 0.46, 0.12], c.base);
    // The column behind, the rail of the head, the motor's cover on top.
    m.box([0, 1.08, -0.45], [0.44, 1.04, 0.16], c.base);
    m.box([0, 1.6, -0.3], [0.56, 0.2, 0.46], c.dark);
    m.box([0, 1.08, -0.36], [0.14, 0.86, 0.03], steel);
    // Clear guards before and behind the blade, over the belt.
    for (const side of [-1, 1] as const) {
      m.box([side * 0.45, 0.8, 0.45], [0.05, 0.5, 0.06], c.dark);
      m.box([side * 0.28, 0.585, -0.38], [0.2, 0.05, 0.08], darkSteel);
    }
    m.box([0, 1.04, 0.45], [0.95, 0.05, 0.06], hazard);
    warning(m, -0.42, 0.42, 0.14, 0.06, 0.53);
    const head = new Mesher();
    head.box([0, 0.02, -0.25], [0.24, 0.24, 0.16], c.light);
    head.prism([0, 0, 0], 2, -0.18, -0.03, 0.06, 8, darkSteel);
    // Its hood: the blade only shows under it.
    head.box([0, 0.14, 0], [0.5, 0.22, 0.09], hazard);
    head.box([0, 0.27, 0], [0.3, 0.05, 0.08], hazard);
    const blade = new Mesher();
    blade.prism([0, 0, 0], 2, -0.006, 0.006, 0.205, 16, steel);
    // Its teeth, and two marks that show it turns.
    for (let k = 0; k < 16; k++) {
      const at = (r: number, n: number): Vec3 => [r * Math.cos(n * Math.PI / 8), r * Math.sin(n * Math.PI / 8), 0];
      for (const side of [-1, 1] as const) blade.quad(at(0.19, k), at(0.19, k + 0.9), at(0.232, k + 0.9), at(0.232, k + 0.9), white, [0, 0, side]);
    }
    for (const side of [-1, 1] as const) for (const x of [-0.12, 0.12]) blade.disc([x, 0, side * (0.006 + skin)], 2, 0.03, 6, darkSteel, side);
    blade.prism([0, 0, 0], 2, -0.02, 0.02, 0.05, 8, darkSteel);
    return [m, head, blade, ...Array.from({ length: CHIPS }, () => puff(0.02, hazard))];
  },
  pose({ share, run }, out) {
    const y = 1.18 - 0.42 * hold(share, 0.12, 0.88, 0.3);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, y, 0);
    place(out[2]!, 0, y, 0, Z, share < 0 ? 0 : -run * 24);
    for (let k = 0; k < CHIPS; k++) {
      const t = (share * 8 + k / CHIPS) % 1;
      place(out[3 + k]!, -0.12 - 0.26 * t, 0.7 + 0.35 * t - 0.6 * t * t, 0.07 * Math.sin(k * 2.4), X, 0, share > 0.34 && share < 0.66 ? 1 - 0.5 * t : HIDDEN);
    }
  },
};

/** Three stamps close on the cube, from above and from both sides of the belt: it goes on as a die. */
const stamper: Model = {
  size: [1, 1.7, 1.1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1, 0.55);
    for (const side of [-1, 1] as const) {
      m.box([0, 0.33, side * 0.47], [0.94, 0.46, 0.12], c.base);
      // The guide of each side stamp.
      m.box([0, 0.65, side * 0.48], [0.3, 0.18, 0.1], darkSteel);
    }
    for (const x of [-0.36, 0.36]) m.box([x, 1.0, -0.47], [0.12, 0.9, 0.12], c.dark);
    m.box([0, 1.5, -0.2], [0.94, 0.2, 0.66], c.base);
    m.box([0, 1.63, -0.2], [0.4, 0.14, 0.34], c.dark);
    m.prism([0, 0, 0], 1, 1.28, 1.42, 0.09, 8, darkSteel);
    // A five of a die on its front: what it makes, seen from afar.
    const front = 0.13 + skin;
    m.face([-0.3, 1.5, front], [0.15, 0.15, 0], 2, 1, white);
    for (const [u, v] of [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]] as const) m.disc([-0.3 + u * 0.04, 1.5 + v * 0.04, front + skin], 2, 0.014, 6, black, 1);
    m.face([0.3, 1.5, front], [0.03, 0.03, 0], 2, 1, green);
    warning(m, -0.42, 0.42, 0.14, 0.06, 0.53);
    const head = new Mesher();
    head.prism([0, 0, 0], 1, 0.06, 0.5, 0.045, 8, white);
    head.box([0, 0.04, 0], [0.26, 0.06, 0.26], darkSteel);
    head.box([0, 0.01, 0], [0.2, 0.02, 0.2], black);
    const jaw = (side: 1 | -1) => {
      const j = new Mesher();
      j.box([0, 0, side * 0.14], [0.08, 0.08, 0.2], steel);
      j.box([0, 0, side * 0.03], [0.24, 0.22, 0.04], darkSteel);
      j.box([0, 0, side * 0.006], [0.19, 0.17, 0.012], black);
      return j;
    };
    return [m, head, jaw(-1), jaw(1)];
  },
  pose({ share }, out) {
    // The head waits for the sides, that hold the cube in its place.
    const sides = hold(share, 0.05, 0.86, 0.18), down = hold(share, 0.2, 0.78, 0.16);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, 1.06 - 0.315 * down, 0);
    place(out[2]!, 0, 0.63, -0.3 + 0.175 * sides);
    place(out[3]!, 0, 0.63, 0.3 - 0.175 * sides);
  },
};

/** Grains fall from its hopper into a screw that pushes them, molten, between two half moulds: they part over the belt and the piece falls. */
const molder: Model = {
  size: [1.9, 1.9, 1.1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1.9, 0.55);
    // The bed on both sides of the belt, and its two rails.
    for (const side of [-1, 1] as const) {
      m.box([0, 0.38, side * 0.46], [1.84, 0.56, 0.14], c.base);
      m.box([0, 0.69, side * 0.46], [1.86, 0.06, 0.16], c.dark);
      for (const y of [0.86, 1.36]) m.box([0.08, y, side * 0.33], [1.16, 0.05, 0.05], steel);
    }
    // The two plates the bars hold, then the screw's barrel and its heating rings on one side, the ram on the other.
    for (const x of [-0.44, 0.6]) m.box([x, 1.1, 0], [0.12, 0.76, 0.84], c.light);
    m.prism([0, 1.1, 0], 0, -0.9, -0.5, 0.09, 8, darkSteel);
    for (const x of [-0.82, -0.7, -0.58]) m.prism([0, 1.1, 0], 0, x - 0.03, x + 0.03, 0.115, 8, copper);
    m.box([-0.72, 0.82, 0], [0.3, 0.24, 0.8], c.dark);
    m.prism([0, 1.1, 0], 0, 0.66, 0.92, 0.17, 8, c.base);
    m.box([0.79, 0.82, 0], [0.24, 0.24, 0.8], c.dark);
    // The hopper of grains.
    m.box([-0.7, 1.28, 0], [0.12, 0.16, 0.12], darkSteel);
    m.frustum([-0.7, 1.46, 0], [0.16, 0.2, 0.16], [0.4, 0.4], steel);
    m.box([-0.7, 1.7, 0], [0.42, 0.28, 0.42], c.base);
    m.box([-0.7, 1.86, 0], [0.45, 0.05, 0.45], darkSteel);
    // Its screen, in front of the ram.
    m.box([0.76, 1.42, 0.38], [0.28, 0.24, 0.06], darkSteel);
    m.face([0.76, 1.42, 0.41 + skin], [0.22, 0.17, 0], 2, 1, black);
    for (const [k, w] of [0.16, 0.1, 0.13].entries()) m.face([0.68 + w / 2, 1.47 - k * 0.05, 0.41 + 2 * skin], [w, 0.02, 0], 2, 1, green);
    m.box([0.76, 1.25, 0.38], [0.06, 0.12, 0.05], c.dark);
    warning(m, -0.86, 0.86, 0.14, 0.06, 0.53);
    const half = (side: 1 | -1) => {
      const h = new Mesher();
      h.box([side * 0.09, 0, 0], [0.18, 0.44, 0.44], steel);
      h.face([-side * skin, 0, 0], [0, 0.26, 0.26], 0, side === 1 ? -1 : 1, black);
      h.box([side * 0.2, 0, 0], [0.04, 0.5, 0.52], darkSteel);
      if (side > 0) h.prism([0, 0, 0], 0, 0.22, 0.44, 0.05, 8, white);
      return h;
    };
    const screw = new Mesher();
    screw.box([0, 0, 0], [0.05, 0.2, 0.2], hazard);
    return [m, half(-1), half(1), screw];
  },
  pose({ share }, out) {
    // Closed while it makes the next piece; open as it lets it go, and while the place under it is taken.
    const open = share < 0 ? 0 : 1 - hold(share, 0.03, 0.97, 0.09), push = hold(share, 0.14, 0.6, 0.2);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, -0.15 * open, 1.1, 0);
    place(out[2]!, 0.15 * open, 1.1, 0);
    place(out[3]!, -0.92 + 0.05 * push, 1.1, 0);
  },
};

const assembler: Model = {
  size: [0.9, 1.7, 1.1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 0.9, 0.55);
    m.box([0, 0.42, -0.46], [0.84, 0.66, 0.16], c.base);
    m.box([0, 0.36, 0.46], [0.84, 0.54, 0.14], c.base);
    m.box([0, 0.64, 0.46], [0.86, 0.03, 0.16], c.dark);
    // Two posts at the back carry the rail of the head, over the belt.
    for (const side of [-1, 1] as const) {
      m.box([side * 0.34, 1.15, -0.46], [0.09, 0.82, 0.12], c.base);
      m.box([side * 0.2, 1.6, -0.08], [0.05, 0.07, 0.86], steel);
    }
    m.box([0, 1.6, -0.46], [0.78, 0.14, 0.14], c.base);
    m.box([0, 1.6, 0.36], [0.5, 0.09, 0.05], darkSteel);
    // The pile of caps, held by three rods.
    m.prism([0, 0, PILE], 1, 0.75, 0.79, 0.11, 10, darkSteel);
    for (let k = 0; k < 5; k++) m.prism([0, 0, PILE], 1, 0.795 + k * 0.045, 0.832 + k * 0.045, 0.062, 8, k % 2 ? capped : white);
    for (const side of [-1, 1] as const) m.box([side * 0.08, 0.9, PILE], [0.014, 0.24, 0.02], steel);
    m.box([0.26, 0.5, 0.535], [0.22, 0.16, 0.012], darkSteel);
    m.face([0.24, 0.51, 0.541 + skin], [0.13, 0.09, 0], 2, 1, glass);
    m.face([0.34, 0.53, 0.541 + skin], [0.03, 0.03, 0], 2, 1, green);
    m.face([0.34, 0.48, 0.541 + skin], [0.03, 0.03, 0], 2, 1, alarm);
    warning(m, -0.38, 0.1, 0.2, 0.08, 0.53);
    const carriage = new Mesher();
    carriage.box([0, 1.6, 0], [0.34, 0.1, 0.2], c.light);
    carriage.box([0, 1.51, 0], [0.16, 0.1, 0.16], darkSteel);
    // The rod slides in it, and never leaves it.
    carriage.box([0, 1.34, 0], [0.08, 0.26, 0.08], c.dark);
    const rod = new Mesher();
    rod.box([0, 0.3, 0], [0.05, 0.36, 0.05], steel);
    rod.prism([0, 0, 0], 1, 0.06, 0.18, 0.06, 8, white);
    const grip = new Mesher();
    grip.prism([0, 0, 0], 1, 0.025, 0.06, 0.05, 6, darkSteel);
    for (const side of [-1, 1] as const) grip.box([side * 0.068, 0.02, 0], [0.012, 0.07, 0.03], hazard);
    const held = new Mesher();
    held.prism([0, 0, 0], 1, -0.012, 0.02, 0.06, 8, capped);
    held.face([0, 0.02 + skin, 0], [0.08, 0, 0.018], 1, 1, black);
    return [m, carriage, rod, grip, held];
  },
  pose({ share }, out) {
    const t = Math.max(0, share);
    // Down on the pile, up, over the piece, down, a few turns, up and back.
    const z = PILE * (1 - hold(t, 0.22, 1, 0.16));
    const y = 1.2 - 0.17 * hold(t, 0, 0.22, 0.1) - 0.43 * hold(t, 0.38, 0.86, 0.14);
    const turn = 2 * Math.PI * 2 * smooth((t - 0.5) / 0.24);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, 0, z);
    place(out[2]!, 0, y, z);
    place(out[3]!, 0, y, z, Y, turn);
    place(out[4]!, 0, y, z, Y, turn, share > 0.1 && share < 0.75 ? 1 : HIDDEN);
  },
};

/** A portal over the lane of a vehicle: its arm turns round the load with a roll of film that goes down, then up. */
const wrapper: Model = {
  size: [1.4, 1.9, 1.7],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    for (const side of [-1, 1] as const) {
      m.box([0, 0.03, side * 0.76], [0.9, 0.06, 0.18], darkSteel);
      m.box([0, 0.9, side * 0.76], [0.34, 1.7, 0.14], c.base);
      for (let k = 0; k < 5; k++) m.face([(k - 2) * 0.068, 0.2, side * (0.83 + skin)], [0.068, 0.12, 0], 2, side, k % 2 ? black : hazard);
      // Where the vehicle stops, painted at its feet.
      m.box([0, 0.066, side * 0.6], [0.9, 0.012, 0.05], hazard);
    }
    // Its housing at the back, where its options go.
    m.box([0, 0.42, -0.76], [1.36, 0.72, 0.15], c.base);
    m.box([0, 0.79, -0.76], [1.38, 0.03, 0.17], c.dark);
    m.box([0, 1.77, 0], [0.4, 0.2, 1.66], c.base);
    m.prism([0, 0, 0], 1, 1.87, 1.9, 0.2, 10, darkSteel);
    m.prism([0, 0, 0], 1, 1.6, 1.68, 0.16, 10, darkSteel);
    m.face([0.02, 1.2, 0.83 + skin], [0.2, 0.24, 0], 2, 1, darkSteel);
    m.face([0.02, 1.25, 0.83 + 2 * skin], [0.15, 0.09, 0], 2, 1, glass);
    m.face([-0.03, 1.13, 0.83 + 2 * skin], [0.04, 0.04, 0], 2, 1, green);
    m.face([0.07, 1.13, 0.83 + 2 * skin], [0.04, 0.04, 0], 2, 1, alarm);
    const arm = new Mesher();
    arm.box([0, 1.58, 0.24], [0.12, 0.06, 0.72], c.light);
    arm.box([0, 1.58, -0.2], [0.2, 0.08, 0.16], darkSteel);
    arm.box([0, 0.96, 0.57], [0.05, 1.24, 0.04], steel);
    const roll = new Mesher();
    roll.box([0.02, 0, 0.57], [0.1, 0.3, 0.07], darkSteel);
    roll.prism([0.1, 0, 0.55], 1, -0.13, 0.13, 0.05, 10, clear);
    roll.prism([0.1, 0, 0.55], 1, -0.15, 0.15, 0.02, 6, black);
    // The film drawn from the roll to the load.
    const film = new Mesher();
    for (const side of [-1, 1] as const) film.face([0, 0, side * 0.004], [0.36, 0.2, 0], 2, side, clear);
    return [m, arm, roll, film];
  },
  pose({ share }, out) {
    const t = Math.max(0, share);
    const turn = 2 * Math.PI * 4 * (t + (smooth(t) - t) * 0.6);
    const low = 0.95 - 0.5 * hold(t, 0.04, 0.96, 0.44);
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, 0, 0, Y, turn);
    place(out[2]!, 0, low, 0, Y, turn);
    // Out of the roll, along the side it passes: from its heading to the load.
    const a = turn + 0.5;
    place(out[3]!, 0.4 * Math.sin(a), low, 0.4 * Math.cos(a), Y, turn + 0.75, share > 0.08 && share < 0.92 ? 1 : HIDDEN);
  },
};

/** Its arm hangs from a beam over the belt; it takes a piece to the back, off the belt, and comes back. */
const pusher: Model = {
  open: true,
  size: [0.6, 1.1, 1.2],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    m.box([0, 0.04, 0.47], [0.56, 0.08, 0.26], darkSteel);
    m.box([0, 0.55, 0.49], [0.32, 0.96, 0.18], c.base);
    m.box([0, 1.03, 0], [0.24, 0.12, 1.2], c.base);
    m.box([0, 0.955, -0.02], [0.1, 0.03, 1.1], steel);
    // Arrows along both sides of the beam: the way it sends them.
    for (const side of [-1, 1] as const) for (let k = 0; k < 4; k++) m.disc([side * (0.12 + skin), 1.03, 0.2 - k * 0.2], 0, 0.045, 3, black, side);
    m.box([0, 0.72, 0.59], [0.16, 0.2, 0.02], darkSteel);
    m.face([0, 0.76, 0.6 + skin - 0.001], [0.1, 0.05, 0], 2, 1, green);
    // The eye that looks at the pieces.
    m.box([0.2, 0.66, 0.42], [0.08, 0.1, 0.1], hazard);
    m.disc([0.2, 0.66, 0.37 - skin], 2, 0.026, 8, black, -1);
    const blade = new Mesher();
    blade.box([0, 0.3, 0.05], [0.16, 0.08, 0.16], darkSteel);
    blade.box([0, 0.14, 0.05], [0.06, 0.28, 0.05], steel);
    blade.box([0, 0, 0], [0.34, 0.22, 0.03], c.light);
    blade.box([0, 0, -0.02], [0.32, 0.18, 0.012], black);
    return [m, blade];
  },
  pose({ share }, out) {
    const gone = share < 0 ? 0 : share < PUSHED ? smooth(share / PUSHED) : 1 - smooth((share - PUSHED) / (1 - PUSHED));
    place(out[0]!, 0, 0, 0);
    // It goes as far as the piece does (`PUSH_PAST`).
    place(out[1]!, 0, 0.64, 0.17 - 0.65 * gone);
  },
};

/** A plate across the belt, down while it is stopped: it holds back the piece that is before it. */
const gate: Model = {
  size: [0.5, 1.1, 1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    for (const side of [-1, 1] as const) {
      m.box([0, 0.05, side * 0.42], [0.5, 0.1, 0.16], darkSteel);
      m.box([0.17, 0.57, side * 0.42], [0.14, 0.94, 0.12], c.base);
      m.face([0.1 - skin, 0.6, side * 0.42], [0, 0.3, 0.05], 0, -1, hazard);
    }
    m.box([0.17, 1.03, 0], [0.18, 0.14, 0.96], c.base);
    m.prism([0.17, 0, 0], 1, 0.8, 0.97, 0.06, 8, darkSteel);
    const plate = new Mesher();
    plate.box([0, 0.1, 0], [0.03, 0.2, 0.6], white);
    for (let k = 0; k < 4; k++) for (const side of [-1, 1] as const) plate.face([side * (0.015 + skin), 0.1, (k - 1.5) * 0.15], [0, 0.2, 0.075], 0, side, alarm);
    plate.prism([0, 0, 0], 1, 0.2, 0.4, 0.03, 6, steel);
    return [m, plate];
  },
  pose({ going }, out) {
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0.17, 0.52 + 0.25 * smooth(going), 0);
  },
};

const SPARKS = 4;
const joint = new Matrix4();
/** Two torches, one on each side: they come down on the edges of the piece and follow them, in sparks. */
const welder: Model = {
  size: [1.2, 1.6, 1.2],
  loose: group(5, SPARKS),
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1.2, 0.6);
    for (const side of [-1, 1]) {
      m.box([0, 0.38, side * 0.5], [1.14, 0.56, 0.16], c.base);
      m.prism([0, 0, side * 0.5], 1, 0.66, 1.06, 0.1, 8, darkSteel);
      // The coils of wire, one at each end.
      m.prism([side * 0.42, 0.76, 0], 2, side * 0.42, side * 0.54, 0.1, 10, copper);
      m.prism([side * 0.42, 0.76, 0], 2, side * 0.41, side * 0.55, 0.04, 6, black);
    }
    // The hood that takes the smoke, held at the back.
    m.box([0, 1.1, -0.57], [0.16, 0.88, 0.06], c.dark);
    m.hexahedron([[-0.42, 1.36, -0.42], [0.42, 1.36, -0.42], [-0.16, 1.54, -0.2], [0.16, 1.54, -0.2], [-0.42, 1.36, 0.42], [0.42, 1.36, 0.42], [-0.16, 1.54, 0.2], [0.16, 1.54, 0.2]], c.light);
    m.box([0, 1.57, 0], [0.32, 0.06, 0.4], darkSteel);
    m.box([0, 1.45, -0.5], [0.12, 0.12, 0.2], c.dark);
    warning(m, -0.52, 0.52, 0.2, 0.08, 0.58);
    const foot = () => {
      const f = new Mesher();
      f.prism([0, 0, 0], 1, 0, 0.09, 0.09, 8, c.base);
      for (const x of [-0.07, 0.07]) f.box([x, 0.13, 0], [0.03, 0.12, 0.1], c.base);
      return f;
    };
    const torch = (side: number) => {
      const t = new Mesher();
      t.box([0, 0, -side * 0.12], [0.1, 0.09, 0.36], c.base);
      t.prism([0, 0, 0], 2, Math.min(-side * 0.3, -side * 0.43), Math.max(-side * 0.3, -side * 0.43), 0.034, 6, darkSteel);
      t.prism([0, 0, 0], 2, Math.min(-side * 0.43, -side * 0.52), Math.max(-side * 0.43, -side * 0.52), 0.018, 6, copper);
      return t;
    };
    const spark = () => { const s = new Mesher(); s.box([0, 0, 0], [0.07, 0.012, 0.012], hazard); s.box([0, 0, 0], [0.012, 0.07, 0.012], white); return s; };
    return [m, foot(), torch(-1), foot(), torch(1), ...Array.from({ length: SPARKS }, spark)];
  },
  pose({ share, run }, out) {
    const down = hold(share, 0.02, 0.98, 0.16);
    const go = Math.max(0, Math.min(1, (share - 0.2) / 0.6));
    place(out[0]!, 0, 0, 0);
    ([[-1, 1], [1, 3]] as const).forEach(([side, at], k) => {
      // There and back along the edge, one against the other.
      const yaw = down * 0.26 * (k ? 1 : -1) * Math.cos(2 * Math.PI * go);
      place(out[at]!, 0, 1.04, side * 0.5, Y, yaw);
      out[at + 1]!.copy(out[at]!).multiply(place(joint, 0, 0.14, 0, X, -side * (-0.25 + 0.95 * down)));
      for (let n = 0; n < SPARKS / 2; n++) {
        const t = (run * 4 + n / 2 + k / 4) % 1, a = n * 3 + k * 2 + Math.floor(run * 4) * 1.7;
        place(out[5 + k * 2 + n]!, -side * Math.sin(yaw) * 0.42 + 0.14 * t * Math.cos(a), 0.78 + 0.12 * t, side * 0.1 + 0.14 * t * Math.sin(a), Z, run * 9 + n, share > 0.18 && share < 0.82 ? 1 - 0.7 * t : HIDDEN);
      }
    });
  },
};
/** The needle of a large dial goes up while the piece is weighed. */
const scale: Model = {
  size: [0.8, 1.5, 1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 0.8, 0.5);
    m.box([0, 0.26, 0], [0.6, 0.34, 0.5], c.base);
    m.box([0, 0.52, -0.42], [0.2, 0.9, 0.1], c.base);
    m.box([0, 0.36, 0.42], [0.56, 0.46, 0.08], c.base);
    m.prism([0, 1.18, 0], 2, -0.48, -0.36, 0.31, 16, c.base);
    m.disc([0, 1.18, -0.36 + skin], 2, 0.27, 16, white, 1);
    // Its graduations: red at the end.
    for (let k = 0; k < 9; k++) {
      const a = (1.25 - k * 0.3125) * Math.PI;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      m.orientedBox([x * 0.225, 1.18 + y * 0.225, -0.354], [[x, y, 0], [-y, x, 0], [0, 0, 1]], [k % 4 ? 0.018 : 0.03, 0.007, 0.004], k > 6 ? alarm : darkSteel);
    }
    m.box([0, 1.02, -0.354], [0.16, 0.06, 0.008], darkSteel);
    m.face([0, 1.02, -0.35 + skin], [0.12, 0.035, 0], 2, 1, green);
    m.box([0, 0.48, 0.464], [0.3, 0.13, 0.012], darkSteel);
    m.face([0, 0.48, 0.47 + skin], [0.25, 0.08, 0], 2, 1, green);
    warning(m, -0.26, 0.26, 0.19, 0.06, 0.46);
    const needle = new Mesher();
    needle.box([0.08, 0, 0], [0.26, 0.018, 0.01], alarm);
    needle.prism([0, 0, 0], 2, -0.01, 0.012, 0.032, 8, darkSteel);
    return [m, needle];
  },
  pose({ share }, out) {
    place(out[0]!, 0, 0, 0);
    // It overshoots a little, settles, and falls back.
    const t = share < 0 ? 0 : share < 0.8 ? 1 - Math.exp(-share * 9) * Math.cos(share * 22) : 1 - smooth((share - 0.8) / 0.2);
    place(out[1]!, 0, 1.18, -0.34, Z, (1.25 - 0.85 * t) * Math.PI);
  },
};

/** Two pads take the piece by its sides; their beam goes up its columns, then carries it ahead, onto the belt above. */
const lift: Model = {
  open: true,
  size: [1, 2.6, 1.1],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    feet(m, 1, 0.55);
    for (const side of [-1, 1]) {
      for (const x of [-0.42, 0.42]) m.box([x, 1.3, side * 0.47], [0.1, 2.4, 0.1], c.base);
      m.box([0, 2.52, side * 0.47], [0.94, 0.14, 0.12], c.base);
      m.box([0, 0.3, side * 0.47], [0.74, 0.3, 0.06], c.base);
      m.box([0, 1.4, side * 0.47], [0.05, 2.1, 0.05], steel);
      for (const y of [1.05, 1.75]) m.box([0, y, side * 0.485], [0.74, 0.04, 0.03], hazard);
    }
    for (const x of [-0.42, 0.42]) m.box([x, 2.54, 0], [0.1, 0.1, 0.86], c.dark);
    m.box([-0.15, 2.52, 0.3], [0.3, 0.14, 0.2], darkSteel);
    warning(m, -0.36, 0.36, 0.3, 0.1, 0.5);
    const beam = new Mesher();
    beam.box([0, 0, 0], [0.92, 0.08, 0.12], c.light);
    for (const side of [-1, 1]) {
      beam.box([0, 0, side * 0.25], [0.1, 0.06, 0.4], steel);
      beam.box([0, 0, side * 0.43], [0.16, 0.18, 0.06], darkSteel);
    }
    const carriage = new Mesher();
    carriage.box([-0.08, -0.06, 0], [0.2, 0.05, 0.5], darkSteel);
    const pad = (side: number) => {
      const p = new Mesher();
      p.box([-0.08, -0.17, side * 0.03], [0.06, 0.24, 0.03], steel);
      p.box([0, -0.3, side * 0.015], [0.22, 0.12, 0.03], black);
      return p;
    };
    return [m, beam, carriage, pad(-1), pad(1)];
  },
  pose({ share }, out) {
    const back = share < 0.68 ? 0 : 1;
    const { up, ahead } = share < 0 ? { up: 0, ahead: 0 } : back ? { up: 1 - smooth((share - 0.8) / 0.2), ahead: 1 - smooth((share - 0.72) / 0.1) } : liftAt(share);
    const y = 0.94 + (this.size[1] * LIFT_HIGH - 0.5) * up;
    const x = 0.55 * ahead;
    const open = 0.19 - 0.05 * (share < 0 ? 0 : smooth(share / 0.07) - smooth((share - 0.66) / 0.05));
    place(out[0]!, 0, 0, 0);
    place(out[1]!, 0, y, 0);
    place(out[2]!, x, y, 0);
    place(out[3]!, x, y, -open);
    place(out[4]!, x, y, open);
  },
};

/* ---------- Compteur de production ---------- */

/** The bars of a digit, as [x, y, upright] in halves of its width and height: top, right, right, bottom, left, left, middle. */
const BARS = [[0, 1, 0], [1, 0.5, 1], [1, -0.5, 1], [0, -1, 0], [-1, -0.5, 1], [-1, 0.5, 1], [0, 0, 0]] as const;
/** Which of them make each digit, one bit each. */
const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f] as const;
const PLACES = 3;
/** The number a `count` holds, on a dark face: the bars that are lit come out of it, the others stay behind. */
const counter: Model = {
  size: [0.66, 0.36, 0.12],
  build(color) {
    const c = shades(color);
    const m = new Mesher();
    for (const x of [-0.24, 0.24]) m.box([x, 0.03, 0], [0.04, 0.06, 0.08], darkSteel);
    m.box([0, 0.21, -0.006], [0.66, 0.3, 0.108], c.base);
    m.face([0, 0.21, 0.048 + skin], [0.58, 0.23, 0], 2, 1, black);
    const bar = (tint: RGB, upright: number, x = 0, y = 0, z = 0, target = new Mesher()) => {
      target.face([x, y, z], upright ? [0.022, 0.066, 0] : [0.072, 0.022, 0], 2, 1, tint);
      return target;
    };
    const lit: Mesher[] = [];
    for (let place = 0; place < PLACES; place++) for (const [x, y, upright] of BARS) {
      bar(rgb('#35201c'), upright, (place - 1) * 0.18 + x * 0.047, 0.21 + y * 0.082, 0.048 + 2 * skin, m);
      lit.push(bar(rgb('#ff5a3c'), upright));
    }
    return [m, ...lit];
  },
  pose({ value }, out) {
    place(out[0]!, 0, 0, 0);
    const text = String(Math.max(0, Math.min(999, Math.round(value)))).padStart(PLACES, ' ');
    for (let k = 0; k < PLACES; k++) BARS.forEach(([x, y], bar) => {
      const on = text[k] !== ' ' && (DIGITS[Number(text[k])]! >> bar & 1) === 1;
      place(out[1 + k * BARS.length + bar]!, (k - 1) * 0.18 + x * 0.047, 0.21 + y * 0.082, 0.048 + 3 * skin, X, 0, on ? 1 : HIDDEN);
    });
  },
};

/** Read by Meshs too (`mesh-asset/machine-source.ts`). */
export const models = { 'cube-molder': molder, 'cube-saw': saw, 'dice-stamper': stamper, 'carton-opener': opener, 'part-assembler': assembler, 'pallet-wrapper': wrapper, 'carton-strapper': strapper, 'part-rounder': rounder, 'part-drill': drill, 'laser-marker': laser, 'part-labeller': labeller, 'carton-packer': packer, 'part-pusher': pusher, 'part-gate': gate, 'part-welder': welder, 'part-scale': scale, 'part-lift': lift } as const;

export const decorLot39Builders = {
  'cabinet-door': cabinetLeaf, 'cabinet-latch': cabinetLatch, 'din-breaker': dinBreaker, 'part-sensor': partSensor, 'safety-mat': safetyMat, 'utility-post': utilityPost, 'agv-dock': agvDock, 'hydraulic-unit': hydraulicUnit, 'vacuum-unit': vacuumUnit, 'dust-collector': dustCollector, 'count-display': still(counter),
  ...Object.fromEntries(Object.entries(models).map(([id, model]) => [id, still(model)])) as Record<keyof typeof models, Builder>,
};

export const decorLot39Rigs = Object.fromEntries(Object.entries({ ...models, 'count-display': counter }).map(([id, model]) => [id, rigOf(model)]));
