import type { KitAssetId } from '../../content/asset-kit';
import { FACE, selectorAngle } from '../../content/selector-face';
import { rgb, type Mesher, type Vec3 } from './mesher';
import { black, copper, darkSteel, fitted, hazard, shades, skin, steel, white, type Builder } from './parts';

/*
 * Lot 32 of the kit (lot ACT-2, greg 2026-12-21): the actuators of the « Actionneurs » tool drawn
 * again in the look of the wall controls of lot 30 (light plate, dark housing, one coloured part).
 * Wall mounted, front is +z, the entity box centred on the origin, under 150 triangles each. The
 * controls that turn (lever, crank, selector) draw their handle in the `turn` part, about the
 * centre of the box: the view turns it alone and the mount stays on the wall.
 */

const ink = rgb('#3a3f44');
const pale = rgb('#d6dade');

/** Square dots on a ring in the plane z = `z`: the marks of a dial. */
function dial(m: Mesher, radius: number, z: number, dot: number, count: number, from = 0, to = 2 * Math.PI) {
  const full = Math.abs(to - from - 2 * Math.PI) < 1e-6;
  for (let i = 0; i < count; i++) {
    const angle = from + (to - from) * i / (full ? count : Math.max(1, count - 1));
    m.face([Math.sin(angle) * radius, Math.cos(angle) * radius, z], [dot, dot, 0], 2, 1, ink);
  }
}

/** Switch: a light plate, a dark bezel and a rocker (the `light` part) marked I at the top, O at the bottom. */
const switchBox: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.2], pale);
  put(body, [-0.32, 0.32], [0.18, 0.82], [-0.2, 0.05], black);
  // Rocker: high at the top, low at the bottom. Corner index: +x (1), top (2), +z (4).
  light.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => [
    (index & 1 ? 0.26 : -0.26) * w,
    (index & 2 ? 0.27 : -0.27) * h,
    (index & 4 ? (index & 2 ? 0.5 : 0.22) : 0.05) * d,
  ]), c.light);
  const front = -0.2 * d + skin;
  body.face([0, 0.43 * h, front], [0.04 * w, 0.07 * h, 0], 2, 1, ink);
  body.disc([0, -0.43 * h, front], 2, 0.04 * Math.min(w, h), 6, ink, 1);
};

/** Timed button: a round cap (the `light` part) in a steel collar, ringed by the eight marks of a timer. */
const timerButton: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const s = Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.15], pale);
  body.prism([0, 0, 0], 2, -0.15 * d, 0.1 * d, 0.3 * s, 10, steel);
  light.prism([0, 0, 0], 2, 0.1 * d, 0.45 * d, 0.24 * s, 10, c.light, 0.2 * s);
  dial(body, 0.4 * s, -0.15 * d + skin, 0.05 * s, 8);
};

/** Step button: a square cap (the `light` part) under three rising bars, one per step. */
const stepButton: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.15], pale);
  put(body, [-0.34, 0.34], [0.08, 0.6], [-0.15, 0.05], steel);
  put(light, [-0.27, 0.27], [0.13, 0.55], [0.05, 0.45], c.light);
  const front = -0.15 * d + skin;
  for (let step = 0; step < 3; step++) {
    const bar = (step + 1) * 0.05 * h;
    body.face([(step - 1) * 0.22 * w, 0.24 * h + bar / 2, front], [0.12 * w, bar, 0], 2, 1, step === 2 ? c.dark : ink);
  }
};

/**
 * Wall lever: a plate and two cheeks hold the pivot at the centre of the box; the stick and its
 * knob (the `turn` part) swing about x. A small lamp under the pivot is the `light` part.
 */
const wallLever: Builder = ({ body, light, turn = body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const r = Math.min(0.09 * h, 0.2 * d);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.3], pale);
  // A slot in the plate where the stick goes, and the two cheeks of the pivot.
  body.face([0, 0.14 * h, -0.3 * d + skin], [0.16 * w, 0.4 * h, 0], 2, 1, black);
  for (const side of [-1, 1]) put(body, side < 0 ? [-0.42, -0.2] : [0.2, 0.42], [0.38, 0.62], [-0.3, 0.12], darkSteel);
  light.disc([0, -0.36 * h, -0.3 * d + skin], 2, 0.06 * Math.min(w, h), 8, c.light, 1);
  turn.prism([0, 0, 0], 0, -0.2 * w, 0.2 * w, r, 8, steel);
  turn.box([0, 0.2 * h, 0], [0.12 * w, 0.4 * h, 0.12 * d], steel);
  turn.prism([0, 0, 0], 1, 0.36 * h, 0.5 * h, 0.12 * Math.min(w, d) * 2, 8, c.base, 0.1 * Math.min(w, d) * 2);
};

/** Wall crank: a round plate with its marks and a bearing; the arm and the grip (the `turn` part) turn about z. */
const wallCrank: Builder = ({ body, light, turn = body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const s = Math.min(w, h);
  body.prism([0, 0, 0], 2, -0.5 * d, -0.3 * d, 0.48 * s, 12, pale);
  body.prism([0, 0, 0], 2, -0.3 * d, -0.1 * d, 0.12 * s, 8, darkSteel);
  dial(body, 0.4 * s, -0.3 * d + skin, 0.04 * s, 8);
  light.disc([0, 0.24 * s, -0.3 * d + skin], 2, 0.04 * s, 6, c.light, 1);
  turn.prism([0, 0, 0], 2, -0.1 * d, 0.12 * d, 0.1 * s, 8, steel);
  turn.box([0.17 * s, 0, 0.01 * d], [0.36 * s, 0.1 * s, 0.22 * d], steel);
  turn.prism([0.32 * s, 0, 0], 2, 0.12 * d, 0.5 * d, 0.05 * s, 6, c.base);
};

/** Rotary selector: a plate with its position marks; the knob and its pointer (the `turn` part) turn about z. */
const selectorKnob: Builder = ({ body, light, turn = body }, { size, color, mechanism }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const s = Math.min(w, h);
  const own = mechanism?.type === 'selector' ? mechanism : undefined;
  const count = own?.labels.length ?? 3, last = selectorAngle(count, count - 1);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.25], pale);
  if (own?.face) {
    // Its names are painted around it (rendering/surfaces/selector-face.ts): a smaller knob, a long pointer.
    dial(body, FACE.marks * s / 2, -0.25 * d + skin, 0.045 * s, count, -last, last);
    turn.prism([0, 0, 0], 2, -0.25 * d, 0.22 * d, FACE.knob * s / 2, 12, darkSteel, FACE.knob * s / 2 * 0.9);
    turn.box([0, 0.1 * s, 0.3 * d], [0.065 * s, 0.22 * s, 0.2 * d], c.base);
    return;
  }
  dial(body, 0.4 * s, -0.25 * d + skin, 0.06 * s, count, -last, last);
  light.disc([0.36 * s, -0.36 * s, -0.25 * d + skin], 2, 0.05 * s, 6, c.light, 1);
  turn.prism([0, 0, 0], 2, -0.25 * d, 0.22 * d, 0.27 * s, 10, darkSteel, 0.24 * s);
  turn.box([0, 0.1 * s, 0.32 * d], [0.07 * s, 0.24 * s, 0.2 * d], c.base);
};

/**
 * Weight plate: a dark frame striped yellow and black, the tread (the `light` part, lit while the
 * weight is reached) and two grooves across it.
 */
const scalePlate: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 0.55], [-0.5, 0.5], darkSteel);
  const rim = 0.1;
  for (const side of [-1, 1]) {
    put(body, side < 0 ? [-0.5, -0.5 + rim] : [0.5 - rim, 0.5], [0.55, 0.94], [-0.5, 0.5], darkSteel);
    put(body, [-0.5 + rim, 0.5 - rim], [0.55, 0.94], side < 0 ? [-0.5, -0.5 + rim] : [0.5 - rim, 0.5], darkSteel);
  }
  put(light, [-0.5 + rim, 0.5 - rim], [0.55, 0.9], [-0.5 + rim, 0.5 - rim], c.base);
  // Hazard stripes on the top of the frame, front and back.
  const top = 0.44 * h + skin;
  for (let i = 0; i < 6; i++) {
    const x = (-0.42 + i * 0.168) * w;
    for (const z of [-0.45, 0.45]) body.face([x, top, z * d], [0.08 * w, 0, 0.07 * d], 1, 1, i % 2 ? black : hazard);
  }
  // Two grip grooves across the tread.
  for (const z of [-0.14, 0.14]) body.face([0, 0.4 * h + skin, z * d], [0.6 * w, 0, 0.03 * d], 1, 1, ink);
};

/** Light sensor: a dark housing whose lens (the `light` part) looks up and ahead, a sun mark under it. */
const photoSensor: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const s = Math.min(w, h, d);
  put(body, [-0.42, 0.42], [0.12, 0.62], [-0.46, 0.2], darkSteel);
  put(body, [-0.5, 0.5], [0, 0.12], [-0.5, 0.3], steel);
  const from: Vec3 = [0, 0.05 * h, 0.05 * d];
  const to: Vec3 = [0, from[1] + 0.32 * s, from[2] + 0.32 * s];
  body.tube([0, from[1] - 0.08 * s, from[2] - 0.08 * s], from, 0.3 * s, 8, steel);
  light.tube(from, to, 0.27 * s, 8, c.light, 0.16 * s);
  const front = 0.2 * d + skin;
  body.disc([0, -0.28 * h, front], 2, 0.07 * s, 6, hazard, 1);
  dial(body, 0.14 * s, front, 0.035 * s, 6);
  body.face([0, -0.28 * h, front], [0.01 * s, 0.01 * s, 0], 2, 1, hazard);
};

/** Aiming target: a ring plate on a wall bracket; the bullseye (the `light` part) lights while R-01 faces it. */
const aimTarget: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const s = Math.min(w, h);
  put(body, [-0.12, 0.12], [0, 1], [-0.5, -0.2], darkSteel);
  body.prism([0, 0, 0], 2, -0.2 * d, 0.2 * d, 0.48 * s, 16, white);
  body.disc([0, 0, 0.2 * d + skin], 2, 0.4 * s, 16, c.dark, 1);
  body.disc([0, 0, 0.2 * d + 2 * skin], 2, 0.3 * s, 16, white, 1);
  body.disc([0, 0, 0.2 * d + 3 * skin], 2, 0.2 * s, 12, c.dark, 1);
  light.prism([0, 0, 0], 2, 0.2 * d, 0.5 * d, 0.11 * s, 10, c.light, 0.08 * s);
};

/**
 * Power cell R-01 carries in one hand (lot ACT-2, PR 371): a dark core between two steel caps, a
 * bar on top for the gripper, a gauge window (the `light` part) and two contacts underneath.
 */
const powerCell: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.4, 0.4], [0.1, 0.76], [-0.4, 0.4], darkSteel);
  put(body, [-0.46, 0.46], [0, 0.1], [-0.46, 0.46], steel);
  put(body, [-0.46, 0.46], [0.76, 0.84], [-0.46, 0.46], steel);
  for (const x of [-0.3, 0.3]) put(body, [x - 0.06, x + 0.06], [0.84, 0.92], [-0.06, 0.06], steel);
  put(body, [-0.36, 0.36], [0.92, 1], [-0.08, 0.08], c.dark);
  put(light, [-0.14, 0.14], [0.2, 0.68], [0.4, 0.46], c.light);
  put(body, [-0.38, 0.38], [0.62, 0.7], [0.4, 0.43], hazard);
};

/** Dock of the power cell: a low base, a frame around the place of the cell, two contacts and a lamp (the `light` part). */
const moduleDock: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  body.frustum([0, -0.2 * h, 0], [w, 0.6 * h, d], [0.94 * w, 0.94 * d], darkSteel);
  const hole = 0.28;
  for (const side of [-1, 1]) {
    put(body, side < 0 ? [-0.45, -hole] : [hole, 0.45], [0.6, 1], [-0.45, 0.45], steel);
    put(body, [-hole, hole], [0.6, 1], side < 0 ? [-0.45, -hole] : [hole, 0.45], steel);
  }
  for (const x of [-0.1, 0.1]) put(body, [x - 0.04, x + 0.04], [0.6, 0.72], [-0.04, 0.04], copper);
  put(light, [-0.2, 0.2], [0.15, 0.45], [0.48, 0.5], c.light);
  for (const x of [-0.36, 0.36]) body.face([x * w, -0.2 * h, 0.485 * d], [0.1 * w, 0.3 * h, 0], 2, 1, hazard);
};

/** Card reader: a dark box with a slot for the access card, a lamp over it (the `light` part) and a card mark under it. */
const cardReader: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.1], darkSteel);
  put(body, [-0.42, 0.42], [0.46, 0.66], [0.1, 0.4], steel);
  body.face([0, 0.06 * h, 0.4 * d + skin], [0.68 * w, 0.035 * h, 0], 2, 1, black);
  put(light, [-0.3, 0.3], [0.8, 0.88], [0.1, 0.3], c.light);
  const front = 0.1 * d + skin;
  body.face([0, -0.24 * h, front], [0.5 * w, 0.2 * h, 0], 2, 1, white);
  body.face([0, -0.19 * h, front + skin], [0.5 * w, 0.05 * h, 0], 2, 1, rgb('#2f7fd0'));
};

export const decorLot32Builders = {
  'switch-box': switchBox,
  'timer-button': timerButton,
  'step-button-panel': stepButton,
  'wall-lever': wallLever,
  'wall-crank': wallCrank,
  'selector-knob': selectorKnob,
  'scale-plate': scalePlate,
  'photo-sensor': photoSensor,
  'aim-target': aimTarget,
  'power-cell': powerCell,
  'module-dock': moduleDock,
  'card-reader': cardReader,
} satisfies Partial<Record<KitAssetId, Builder>>;
