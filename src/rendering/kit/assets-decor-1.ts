import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Axis, type Mesher, type RGB, type Vec3 } from './mesher';
import {
  black, darkSteel, fitted, glass, hazard, shades, skin, steel, white, wood, type Builder,
} from './parts';
import { planar } from './assets';

/*
 * Lot 1 of the kit (lot OP-7, docs/61): office, kitchen and home furniture, plants. Out of the kit always loaded, each loaded
 * on demand (`decor-lots.ts`) by a room that uses one of them: the campaign downloads none.
 */

const desk: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, h / 2 - 0.03 * h, 0], [w, 0.06 * h, d], c.base);
  // Drawer block on the right, a panel leg on the left, a modesty panel at the back: the robot passes under.
  body.box([0.33 * w, y0 + 0.47 * h, 0], [0.3 * w, 0.88 * h, 0.92 * d], c.light);
  for (let i = 0; i < 3; i++) body.box([0.33 * w, y0 + (0.17 + i * 0.28) * h, 0.47 * d], [0.05 * w, 0.025 * h, 0.03 * d], darkSteel);
  body.box([-0.47 * w, y0 + 0.47 * h, 0], [0.04 * w, 0.94 * h, 0.92 * d], c.light);
  body.box([-0.07 * w, y0 + 0.72 * h, -0.44 * d], [0.76 * w, 0.4 * h, 0.03 * d], c.dark);
};

/** Office chair: star base, gas column, seat, a spine holding the backrest and armrests on their posts. */
const officeChair: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const r = 0.48 * Math.min(w, d);
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5;
    const along: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    body.orientedBox([along[0] * r / 2, y0 + 0.025 * h, along[2] * r / 2], [along, [0, 1, 0], [along[2], 0, -along[0]]], [r / 2, 0.025 * h, 0.07 * r], darkSteel);
  }
  body.prism([0, 0, 0], 1, y0 + 0.05 * h, y0 + 0.44 * h, 0.09 * r, 6, steel);
  put(body, [-0.45, 0.45], [0.44, 0.52], [-0.42, 0.45], c.base);
  put(body, [-0.07, 0.07], [0.46, 0.72], [-0.48, -0.4], black);
  put(body, [-0.4, 0.4], [0.6, 0.98], [-0.46, -0.36], c.base);
  for (const side of [-1, 1]) {
    const x: [number, number] = side < 0 ? [-0.47, -0.42] : [0.42, 0.47];
    put(body, x, [0.48, 0.66], [-0.02, 0.06], black);
    put(body, side < 0 ? [-0.49, -0.4] : [0.4, 0.49], [0.66, 0.7], [-0.2, 0.26], black);
  }
};

/** Printer: a stack of blank paper stands in the rear feeder, printed sheets come out on the front tray. */
const printer: Builder = ({ body, light }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  const [shell, cover] = [rgb('#d9dde0'), rgb('#9aa3a8')];
  put(body, [-0.5, 0.5], [0, 0.62], [-0.5, 0.26], shell);
  put(body, [-0.46, 0.46], [0.62, 0.7], [-0.3, 0.22], cover);
  // Rear feeder: a back rest and the paper stack going down into the machine.
  put(body, [-0.4, 0.4], [0.5, 1], [-0.48, -0.42], cover);
  put(body, [-0.33, 0.33], [0.5, 0.95], [-0.42, -0.34], white);
  // Front: the slot, the tray under it and the printed sheets lying on the tray.
  body.face([0, -0.2 * h, 0.26 * d], [0.72 * w, 0.1 * h, 2 * skin], 2, 1, black);
  put(body, [-0.38, 0.38], [0.18, 0.23], [0.1, 0.5], darkSteel);
  put(body, [-0.31, 0.31], [0.23, 0.26], [0.1, 0.46], white);
  light.face([0.4 * w, 0.04 * h, 0.26 * d], [0.06 * w, 0.06 * h, 2 * skin], 2, 1, rgb('#5bd16b'));
};

/** Water cooler: a cabinet with a dispensing alcove and two taps, under an upturned bottle. */
const waterCooler: Builder = ({ body }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  put(body, [-0.5, 0.5], [0, 0.36], [-0.5, 0.5], white);
  put(body, [-0.5, 0.5], [0.36, 0.52], [-0.5, 0.2], white);
  put(body, [-0.5, 0.5], [0.52, 0.62], [-0.5, 0.5], white);
  body.face([0, y0 + 0.36 * h, 0.35 * d], [0.7 * w, 2 * skin, 0.24 * d], 1, 1, darkSteel);
  for (const [x, tap] of [[-0.16, '#2a7de1'], [0.16, '#d1495b']] as const) put(body, [x - 0.05, x + 0.05], [0.46, 0.52], [0.2, 0.34], rgb(tap));
  // The bottle stands neck down in a collar: neck, shoulder, body, rounded base.
  const levels: [number, number][] = [[0.62, 0.72], [0.65, 0.3], [0.7, 0.3], [0.78, 0.84], [0.96, 0.84], [1, 0.62]];
  for (let i = 0; i + 1 < levels.length; i++) {
    const [low, from] = levels[i]!;
    const [high, to] = levels[i + 1]!;
    body.prism([0, 0, 0], 1, y0 + low * h, y0 + high * h, from * r, 8, i === 0 ? darkSteel : glass, i === 0 ? from * r : to * r);
  }
};

/** Coat stand: a round foot, a pole and four hooks rising from its top. */
const coatRack: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.025 * h, 0.8 * r, 8, darkSteel, 0.7 * r);
  body.prism([0, 0, 0], 1, y0 + 0.025 * h, y0 + 0.96 * h, 0.08 * r, 6, wood);
  body.prism([0, 0, 0], 1, y0 + 0.96 * h, y0 + h, 0.14 * r, 6, rgb('#6e5033'), 0.06 * r);
  const rise = 0.6;
  const reach = Math.min(1.05 * r, 0.14 * h);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const out: Vec3 = [Math.sin(a) * Math.cos(rise), Math.sin(rise), Math.cos(a) * Math.cos(rise)];
    const flat: Vec3 = [Math.cos(a), 0, -Math.sin(a)];
    const up: Vec3 = [-Math.sin(a) * Math.sin(rise), Math.cos(rise), -Math.cos(a) * Math.sin(rise)];
    body.orientedBox([out[0] * reach / 2, y0 + 0.84 * h + out[1] * reach / 2, out[2] * reach / 2], [out, flat, up], [reach / 2, 0.05 * r, 0.05 * r], rgb('#6e5033'));
  }
};

const corkboard: Builder = ({ body }, { size }) => {
  const thin = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const [u, v] = planar(size, thin);
  const plane = (cu: number, cv: number, su: number, sv: number, depth: number, front: number, color: RGB) => {
    const center: Vec3 = [0, 0, 0];
    const extent: Vec3 = [0, 0, 0];
    center[u] = cu * size[u]; center[v] = cv * size[v]; center[thin] = front * size[thin];
    extent[u] = su * size[u]; extent[v] = sv * size[v]; extent[thin] = depth * size[thin];
    body.box(center, extent, color);
  };
  plane(0, 0, 1, 1, 0.6, -0.2, wood);
  plane(0, 0, 0.92, 0.9, 0.4, 0.2, rgb('#b88a5a'));
  const notes = ['#f4e285', '#f2f2f2', '#8ecae6', '#f4a261', '#f2f2f2'];
  notes.forEach((color, i) => plane(-0.34 + i * 0.17, (i % 2 ? 0.18 : -0.12), 0.13, 0.22 + (i % 3) * 0.04, 0.2, 0.38, rgb(color)));
};

/** Cardboard box: tape over the top seam, folded down both ends, and a shipping label. */
const cardboardBox: Builder = ({ body }, { size: [w, h, d] }) => {
  const lip = Math.min(skin, 0.02 * Math.min(h, d));
  const tape = rgb('#d8c49a');
  body.box([0, -lip / 2, 0], [w, h - lip, d - 2 * lip], rgb('#b78a55'));
  body.face([0, 0, 0], [0.16 * w, h, d - 2 * lip], 1, 1, tape);
  for (const side of [-1, 1] as const) body.face([0, 0.38 * h - lip / 2, 0], [0.16 * w, 0.24 * h - lip, d], 2, side, tape);
  body.face([-0.22 * w, -0.08 * h, 0], [0.34 * w, 0.26 * h, d - lip], 2, 1, white);
  body.face([-0.22 * w, -0.14 * h, 0], [0.26 * w, 0.05 * h, d], 2, 1, black);
};

/** Fridge: a freezer door over the main door, each with a bar handle standing proud. */
const fridge: Builder = ({ body }, { size }) => {
  const put = fitted(size);
  put(body, [-0.46, 0.46], [0, 0.02], [-0.46, 0.4], darkSteel);
  put(body, [-0.5, 0.5], [0.02, 1], [-0.5, 0.42], rgb('#e4e8ea'));
  put(body, [-0.48, 0.48], [0.03, 0.66], [0.42, 0.47], white);
  put(body, [-0.48, 0.48], [0.68, 0.99], [0.42, 0.47], white);
  put(body, [0.36, 0.4], [0.4, 0.62], [0.47, 0.5], steel);
  put(body, [0.36, 0.4], [0.72, 0.9], [0.47, 0.5], steel);
};

const kitchenCounter: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.47 * h, -0.02 * d], [w, 0.94 * h, 0.96 * d], c.light);
  body.box([0, h / 2 - 0.03 * h, 0], [w, 0.06 * h, d], rgb('#3b4248'));
  for (const x of [-0.25, 0.25]) {
    body.box([x * w, y0 + 0.45 * h, 0.47 * d], [0.46 * w, 0.8 * h, 0.04 * d], white);
    body.box([x * w + 0.18 * w * Math.sign(-x), y0 + 0.75 * h, 0.485 * d], [0.02 * w, 0.1 * h, 0.03 * d], steel);
  }
  body.box([0.2 * w, h / 2 - 0.02 * h, 0.02 * d], [0.3 * w, 0.02 * h, 0.6 * d], steel);
  // Faucet: kept inside the box (the counter top is the box top).
  body.box([0.2 * w, h / 2 - 0.08 * h, -0.4 * d], [0.03 * w, 0.06 * h, 0.06 * d], steel);
};

/** Mug with its handle: goes under the coffee machine or on a desk. */
const mug: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = 0.36 * Math.min(w, d);
  const lip = Math.min(2 * skin, 0.06 * h);
  body.prism([-0.12 * w, 0, 0], 1, -h / 2, h / 2 - lip, r, 8, c.base);
  body.disc([-0.12 * w, h / 2, 0], 1, 0.8 * r, 8, rgb('#3a2418'), 1);
  body.box([0.33 * w, 0, 0], [0.3 * w, 0.5 * h, 0.14 * d], c.base);
};
/** Coffee machine: the cup is a separate object (asset `mug`) standing on the drip tray. */
const coffeeMachine: Builder = ({ body, light }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  put(body, [-0.5, 0.5], [0, 0.1], [-0.5, 0.5], black);
  put(body, [-0.5, 0.5], [0.1, 1], [-0.5, 0.1], darkSteel);
  put(body, [-0.5, 0.5], [0.7, 1], [0.1, 0.4], darkSteel);
  put(body, [-0.08, 0.08], [0.62, 0.7], [0.18, 0.32], black);
  body.face([0, -0.4 * h, 0.28 * d], [0.7 * w, 2 * skin, 0.3 * d], 1, 1, steel);
  light.face([0.3 * w, 0.38 * h, 0.4 * d], [0.12 * w, 0.06 * h, 2 * skin], 2, 1, rgb('#ff8a3d'));
};

/** Microwave: a door with its dark window and a handle, a control panel with a display and two dials. */
const microwave: Builder = ({ body, light }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  const lip = Math.min(2 * skin, 0.01 * d);
  const front = 0.5 - lip / d;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.46], rgb('#d4d8db'));
  put(body, [-0.48, 0.2], [0.06, 0.94], [0.46, front], rgb('#b9bfc4'));
  put(body, [0.22, 0.48], [0.06, 0.94], [0.46, front], darkSteel);
  body.face([-0.17 * w, 0, 0.5 * d - skin], [0.52 * w, 0.62 * h, 0], 2, 1, black);
  body.face([0.165 * w, 0, 0.5 * d], [0.03 * w, 0.7 * h, 0], 2, 1, steel);
  light.face([0.35 * w, 0.26 * h, 0.5 * d], [0.2 * w, 0.14 * h, 0], 2, 1, rgb('#5bd16b'));
  for (const y of [0, -0.24]) body.disc([0.35 * w, y * h, 0.5 * d], 2, 0.09 * Math.min(w, h), 8, steel, 1);
};

/** Vending machine: products behind a recessed window, a control column, a delivery bin and a lit banner. */
const vendingMachine: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const lip = Math.min(2 * skin, 0.01 * d);
  const front = 0.5 - lip / d;
  /** Flat rectangle looking forward, at depth `z` (fractions of the box, as `fitted`). */
  const flat = (m: Mesher, x: readonly [number, number], y: readonly [number, number], z: number, tint: RGB) =>
    m.face([(x[0] + x[1]) / 2 * w, ((y[0] + y[1]) / 2 - 0.5) * h, z * d], [(x[1] - x[0]) * w, (y[1] - y[0]) * h, 0], 2, 1, tint);
  put(body, [-0.47, 0.47], [0, 0.03], [-0.46, 0.44], darkSteel);
  put(body, [-0.5, 0.5], [0.03, 1], [-0.5, 0.38], c.base);
  put(body, [-0.5, -0.44], [0.3, 0.93], [0.38, front], c.base);
  put(body, [-0.5, 0.5], [0.93, 1], [0.38, front], c.base);
  put(body, [0.2, 0.5], [0.3, 0.93], [0.38, front], c.base);
  put(body, [-0.5, 0.5], [0.03, 0.3], [0.38, front], c.base);
  // Behind the window: four shelves of products.
  const [pane, stock] = [0.38 + skin / d, 0.38 + 3 * skin / d];
  flat(body, [-0.44, 0.2], [0.3, 0.93], pane, rgb('#16232b'));
  const tints = ['#d1495b', '#2a9d8f', '#e9c46a', '#3d5a80'];
  for (let row = 0; row < 4; row++) {
    const y = 0.33 + row * 0.15;
    flat(body, [-0.43, 0.19], [y, y + 0.012], stock, steel);
    for (let col = 0; col < 4; col++) {
      const x = -0.41 + col * 0.15;
      flat(body, [x, x + 0.11], [y + 0.012, y + 0.105], stock, rgb(tints[(row + col) % 4]!));
    }
  }
  // Control column: selection screen, keypad, coin slot. Then the delivery bin and the banner.
  flat(light, [0.25, 0.45], [0.74, 0.84], 0.5, rgb('#7fe8ff'));
  flat(body, [0.27, 0.43], [0.52, 0.7], 0.5, black);
  flat(body, [0.32, 0.38], [0.4, 0.46], 0.5, steel);
  flat(body, [-0.4, 0.16], [0.08, 0.24], 0.5 - lip / (2 * d), black);
  flat(body, [-0.4, 0.16], [0.2, 0.24], 0.5, steel);
  flat(light, [-0.46, 0.46], [0.945, 0.985], 0.5, rgb('#fff1c1'));
};

const armchair: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  // The seat base sits between the armrests, which go down to the feet.
  body.box([0, y0 + 0.27 * h, 0.05 * d], [0.68 * w, 0.34 * h, 0.9 * d], c.base);
  body.box([0, y0 + 0.64 * h, -0.38 * d], [w, 0.72 * h, 0.24 * d], c.dark);
  for (const side of [-1, 1]) body.box([side * 0.42 * w, y0 + 0.4 * h, 0.05 * d], [0.16 * w, 0.6 * h, 0.9 * d], c.dark);
  body.box([0, y0 + 0.47 * h, 0.1 * d], [0.66 * w, 0.08 * h, 0.66 * d], c.light);
  for (const x of [-0.42, 0.42]) for (const z of [-0.4, 0.4]) body.box([x * w, y0 + 0.05 * h, z * d], [0.08 * w, 0.1 * h, 0.08 * d], darkSteel);
};

const coffeeTable: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, h / 2 - 0.06 * h, 0], [w, 0.12 * h, d], c.base);
  body.box([0, y0 + 0.2 * h, 0], [0.9 * w, 0.06 * h, 0.85 * d], c.dark);
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.box([x * 0.45 * w, -0.06 * h, z * 0.42 * d], [0.05 * w, 0.88 * h, 0.08 * d], c.dark);
};

/** Rug: one slab; the field, the two end stripes and the medallion are woven flat, one above the other. */
const rug: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const lip = Math.min(skin, 0.15 * h);
  body.box([0, -lip, 0], [w, h - 2 * lip, d], c.dark);
  body.face([0, -lip, 0], [0.9 * w, h, 0.84 * d], 1, 1, c.base);
  for (const x of [-0.36, 0.36]) body.face([x * w, 0, 0], [0.05 * w, h, 0.76 * d], 1, 1, c.light);
  body.face([0, 0, 0], [0.4 * w, h, 0.4 * d], 1, 1, c.light);
};

const tvStand: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, y0 + 0.2 * h, -skin / 2], [w, 0.4 * h, d - skin], wood);
  for (const x of [-0.25, 0.25]) body.face([x * w, y0 + 0.2 * h, 0.49 * d], [0.44 * w, 0.32 * h, 0.02 * d], 2, 1, rgb('#6e5033'));
  body.box([0, y0 + 0.44 * h, -0.1 * d], [0.3 * w, 0.06 * h, 0.4 * d], black);
  body.box([0, y0 + 0.72 * h, -0.1 * d], [0.92 * w, 0.52 * h, 0.12 * d], black);
  light.face([0, y0 + 0.72 * h, -0.04 * d], [0.86 * w, 0.46 * h, 2 * skin], 2, 1, rgb('#203a4a'));
};

const storageRack: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const post = 0.05 * Math.min(w, d) + 0.02;
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.box([x * (w - post) / 2, 0, z * (d - post) / 2], [post, h, post], rgb('#2f6db3'));
  const levels = 4;
  for (let i = 0; i < levels; i++) {
    const y = -h / 2 + 0.04 * h + i * 0.31 * h;
    for (const z of [-1, 1]) body.box([0, y, z * (d - post) / 2], [w - 2 * post, 0.03 * h, post], hazard);
    body.box([0, y + 0.02 * h, 0], [w - 2 * post, 0.01 * h, d - 2 * post], c.dark);
    if (i === levels - 1) continue;
    for (let b = 0; b < 3; b++) body.box([(-0.3 + b * 0.3) * w, y + 0.11 * h, 0], [0.26 * w, 0.17 * h, 0.75 * d], rgb(['#b78a55', '#a0784a', '#c9a06a'][(b + i) % 3]!));
  }
};

const stackedBoxes: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const tones = ['#b78a55', '#a0784a', '#c9a06a'];
  body.box([-0.25 * w, y0 + 0.2 * h, 0], [0.5 * w, 0.4 * h, d], rgb(tones[0]!));
  body.box([0.25 * w, y0 + 0.2 * h, 0], [0.5 * w, 0.4 * h, d], rgb(tones[1]!));
  body.box([-0.1 * w, y0 + 0.58 * h, -0.05 * d], [0.6 * w, 0.36 * h, 0.9 * d], rgb(tones[2]!));
  body.box([-0.05 * w, y0 + 0.88 * h, 0], [0.45 * w, 0.24 * h, 0.7 * d], rgb(tones[0]!));
};

// ---- Kit lot 3: furniture and equipment for offices, laboratories and workshops (front +Z). ----

/** Whiteboard: a framed writing surface, a tray under it with two markers. */
const whiteboard: Builder = ({ body }, { size: [w, h, d] }) => {
  const lip = Math.min(skin, 0.05 * d);
  body.box([0, 0, -0.1 * d - lip / 2], [w, h, 0.8 * d - lip], steel);
  body.face([0, 0.03 * h, 0.3 * d], [0.94 * w, 0.86 * h, 0], 2, 1, white);
  body.box([0, -0.47 * h, 0.35 * d], [0.6 * w, 0.06 * h, 0.3 * d], steel);
  for (const [x, color] of [[-0.2, '#d1495b'], [-0.08, '#1f6fd1']] as const) {
    body.box([x * w, -0.425 * h, 0.4 * d], [0.07 * w, 0.03 * h, 0.2 * d], rgb(color));
  }
};

/** Filing cabinet: four drawer fronts, each with a handle and a label holder. */
const filingCabinet: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const lip = Math.min(2 * skin, 0.01 * d);
  body.box([0, 0, -0.03 * d], [w, h, 0.94 * d], c.base);
  for (let i = 0; i < 4; i++) {
    const y = -h / 2 + (i + 0.5) * h / 4;
    body.box([0, y, 0.47 * d - lip / 2], [0.9 * w, 0.22 * h, 0.06 * d - lip], c.light);
    body.face([0, y + 0.05 * h, 0.5 * d], [0.34 * w, 0.025 * h, 0], 2, 1, darkSteel);
    body.face([0, y - 0.02 * h, 0.5 * d], [0.2 * w, 0.035 * h, 0], 2, 1, white);
  }
};

/** Snake plant: stiff blades of different heights fanning out of the pot. */
const plantSnake: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  const soil = plantPot(body, size);
  const blades = 7;
  for (let i = 0; i < blades; i++) {
    const a = i * 2.4;
    const radial: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    const side: Vec3 = [Math.cos(a), 0, -Math.sin(a)];
    const height = (0.62 + 0.38 * ((i * 5) % blades) / (blades - 1)) * (h - soil);
    const [foot, tip] = [i ? 0.3 * r : 0, i ? 0.72 * r : 0];
    // Corner index: tip (1), far edge (2), outer face (4).
    body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
      const out = (index & 1 ? tip : foot) + (index & 4 ? 0.05 : -0.05) * r;
      const across = (index & 2 ? 1 : -1) * (index & 1 ? 0.07 : 0.2) * r;
      return [radial[0] * out + side[0] * across, y0 + soil + (index & 1 ? height : -0.02 * h), radial[2] * out + side[2] * across];
    }), [leaf, leafLight, leafDark][i % 3]!);
  }
};
/** Cactus: a ribless column with two bent arms. */
const plantCactus: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  const soil = plantPot(body, size);
  const tall = h - soil;
  const trunk = 0.3 * r;
  body.prism([0, 0, 0], 1, y0 + soil, y0 + soil + 0.9 * tall, trunk, 6, leaf);
  body.prism([0, 0, 0], 1, y0 + soil + 0.9 * tall, y0 + h, trunk, 6, leafLight, 0.5 * trunk);
  for (const [side, low, high] of [[-1, 0.36, 0.74], [1, 0.5, 0.86]] as const) {
    const arm = 0.62 * trunk;
    body.box([side * 0.5 * r, y0 + soil + low * tall, 0], [0.56 * r, 2 * arm, 1.6 * arm], leafDark);
    body.prism([side * 0.72 * r, 0, 0], 1, y0 + soil + low * tall + arm, y0 + soil + high * tall, 0.9 * arm, 6, leaf, 0.6 * arm);
  }
};
/** Terracotta pot with its rim and soil; returns the height of the soil above the floor. */
function plantPot(body: Mesher, [w, h, d]: Vec3) {
  const r = 0.5 * Math.min(w, d);
  const top = Math.min(0.32 * h, 1.5 * r);
  const y0 = -h / 2;
  body.prism([0, 0, 0], 1, y0, y0 + 0.86 * top, 0.52 * r, 8, rgb('#b0603c'), 0.7 * r);
  body.prism([0, 0, 0], 1, y0 + 0.86 * top, y0 + top, 0.76 * r, 8, rgb('#c97a50'));
  body.disc([0, y0 + top + skin / 2, 0], 1, 0.64 * r, 8, rgb('#4a3423'), 1);
  return top;
}
const leaf = rgb('#3f8f4a');
const leafDark = rgb('#2f6b38');
const leafLight = rgb('#5aa863');
/** Potted shrub: a short trunk under three faceted tiers of foliage. */
const plant: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  const soil = plantPot(body, size);
  const crown = y0 + soil + 0.3 * (h - soil);
  body.prism([0, 0, 0], 1, y0 + soil, crown + 0.05 * h, 0.07 * r, 5, rgb('#5a4430'));
  const tiers: [number, number, number, RGB][] = [[0, 0.5, 0.98, leafDark], [0.34, 0.98, 0.8, leaf], [0.66, 0.8, 0.28, leafLight]];
  tiers.forEach(([from, low, high, color], i) => {
    const next = tiers[i + 1]?.[0] ?? 1;
    body.prism([0, 0, 0], 1, crown + from * (h / 2 - crown), crown + next * (h / 2 - crown), low * r, 6, color, high * r, i * 0.5);
  });
};

/** Sofa: the seat base sits between armrests that go down to the feet; seat and back cushions. */
const sofa: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.4, 0.4], [0.1, 0.4], [-0.4, 0.5], c.base);
  put(body, [-0.5, 0.5], [0.3, 1], [-0.5, -0.26], c.dark);
  for (const side of [-1, 1]) {
    put(body, side < 0 ? [-0.5, -0.4] : [0.4, 0.5], [0.1, 0.75], [-0.4, 0.5], c.dark);
    const x: [number, number] = side < 0 ? [-0.39, -0.01] : [0.01, 0.39];
    put(body, x, [0.4, 0.5], [-0.26, 0.47], c.light);
    put(body, x, [0.5, 0.88], [-0.26, -0.13], c.base);
    for (const z of [-0.4, 0.4]) put(body, side < 0 ? [-0.48, -0.42] : [0.42, 0.48], [0, 0.1], [z - 0.03, z + 0.03], darkSteel);
  }
};

const bookcase: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  // Back panel and shelves fit between the two sides; the books stand on the shelves.
  body.box([0, 0, -0.45 * d], [0.88 * w, h, 0.1 * d], c.dark);
  for (const side of [-1, 1]) body.box([side * 0.47 * w, 0, 0], [0.06 * w, h, d], c.base);
  const shelves = 5;
  const colors = ['#8c2f39', '#2a6f97', '#c9a227', '#3d5a40', '#6d597a', '#b56576'];
  for (let i = 0; i < shelves; i++) {
    const y = -h / 2 + i * h / (shelves - 1) * 0.96 + 0.02 * h;
    body.box([0, y, 0.05 * d], [0.88 * w, 0.03 * h, 0.9 * d], c.base);
    if (i === shelves - 1) continue;
    for (let b = 0; b < 6; b++) {
      const bw = 0.11 * w;
      body.box([-0.36 * w + b * 0.145 * w, y + 0.085 * h, 0], [bw, 0.14 * h, 0.8 * d], rgb(colors[(b + i) % colors.length]!));
    }
  }
};

const clock: Builder = ({ body }, { size }) => {
  const thin = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const radius = 0.5 * Math.min(...size.filter((_, k) => k !== thin));
  body.prism([0, 0, 0], thin, -size[thin] / 2, size[thin] / 2 - 0.2 * size[thin], radius, 12, darkSteel);
  body.prism([0, 0, 0], thin, size[thin] / 2 - 0.2 * size[thin], size[thin] / 2, 0.88 * radius, 12, white);
  const hand = (length: number, angle: number) => {
    const center: Vec3 = [0, 0, 0];
    const half: Vec3 = [0, 0, 0];
    const [u, v] = ([0, 1, 2] as Axis[]).filter(k => k !== thin) as [Axis, Axis];
    center[u] = Math.cos(angle) * length / 2;
    center[v] = Math.sin(angle) * length / 2;
    center[thin] = size[thin] / 2 - 0.05 * size[thin];
    half[u] = Math.abs(Math.cos(angle)) * length / 2 + 0.02 * radius;
    half[v] = Math.abs(Math.sin(angle)) * length / 2 + 0.02 * radius;
    half[thin] = 0.04 * size[thin];
    body.box(center, [2 * half[0], 2 * half[1], 2 * half[2]], black);
  };
  hand(0.5 * radius, Math.PI / 2);
  hand(0.75 * radius, 0);
};

const trashBin: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, -h / 2, h / 2 - 0.06 * h, 0.8 * r, 8, c.base, 0.95 * r);
  body.prism([0, 0, 0], 1, h / 2 - 0.06 * h, h / 2, r, 8, c.dark);
  // Crumpled paper just below the rim.
  body.box([0.15 * r, h / 2 - 0.1 * h, 0.1 * r], [0.5 * r, 0.12 * h, 0.45 * r], white);
  body.box([-0.25 * r, h / 2 - 0.12 * h, -0.2 * r], [0.4 * r, 0.1 * h, 0.4 * r], rgb('#f4e285'));
};

export const decorLot1Builders: Partial<Record<KitAssetId, Builder>> = {
  desk, 'office-chair': officeChair, printer, 'water-cooler': waterCooler, 'coat-rack': coatRack, corkboard, 'cardboard-box': cardboardBox, fridge, 'kitchen-counter': kitchenCounter, mug, 'coffee-machine': coffeeMachine, microwave, 'vending-machine': vendingMachine, armchair, 'coffee-table': coffeeTable, rug, 'tv-stand': tvStand, 'storage-rack': storageRack, 'stacked-boxes': stackedBoxes, whiteboard, 'filing-cabinet': filingCabinet, 'plant-snake': plantSnake, 'plant-cactus': plantCactus, plant, sofa, bookcase, clock, 'trash-bin': trashBin,
};
