import { sourcePorts } from '../../content/fittings';
import { port } from './fittings';
import { PUSHED } from '../../content/parts';
import { HIDDEN, hood, place, puff, rigOf, smooth, still, warning, X, Y, Z, type Model } from './machine-rig';
import { Mesher, rgb, type RGB, type Vec3 } from './mesher';
import { alarm, black, copper, darkSteel, glass, hazard, shades, skin, steel, white, type Builder } from './parts';

/*
 * Lot 39 of the kit (lot USINE-3, docs/172): what goes with the machines of a production line: the
 * sensor that sees its pieces go by, the post that brings its fluids and its current, and five more
 * machines: drill, laser marker, labeller, carton packer and pusher. They stand astride a belt 60 cm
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

/** A post with one point of each kind, down its front; the duct of the extraction leaves by its top. */
const utilityPost: Builder = ({ body }, { size, color }) => {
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
    port(body, kind, place, to === 'top' ? [0, 1, 0] : [0, 0, 1], to === 'top' ? 0.03 : 0.07);
  }
  for (const side of [-1, 1] as const) for (let k = 0; k < 6; k++) body.face([side * (w * 0.4 + skin), -top + 0.2 + k * 0.06, -0.06 * d], [0, 0.03, d * 0.7], 0, side, k % 2 ? black : hazard);
};

const straw = rgb('#c79a5e');
const green = rgb('#35c46a');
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
    m.prism([0, 0, 0], 1, 1.78, 1.9, 0.12, 8, darkSteel);
    m.prism([0, 0, 0], 1, 1.36, 1.58, 0.075, 8, darkSteel);
    // The flat cartons that wait at the back, in their rack.
    m.box([0, 0.66, -0.5], [0.8, 0.06, 0.18], darkSteel);
    for (let k = 0; k < 5; k++) m.box([(k % 2) * 0.02, 0.98, -0.565 + k * 0.03], [0.62, 0.58, 0.02], k % 2 ? straw : rgb('#b98a4e'));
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

/** Its arm hangs from a beam over the belt; it takes a piece to the back, off the belt, and comes back. */
const pusher: Model = {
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

/** Read by Meshs too (`mesh-asset/machine-source.ts`). */
export const models = { 'part-drill': drill, 'laser-marker': laser, 'part-labeller': labeller, 'carton-packer': packer, 'part-pusher': pusher } as const;

export const decorLot39Builders = {
  'part-sensor': partSensor, 'utility-post': utilityPost,
  ...Object.fromEntries(Object.entries(models).map(([id, model]) => [id, still(model)])) as Record<keyof typeof models, Builder>,
};

export const decorLot39Rigs = Object.fromEntries(Object.entries(models).map(([id, model]) => [id, rigOf(model)]));
