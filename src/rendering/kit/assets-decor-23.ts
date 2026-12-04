import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB } from './mesher';
import { black, darkSteel, fitted, glass, hazard, shades, skin, steel, stroke, tri, white, rod, type Builder } from './parts';

/*
 * Lot 23 of the kit (docs/38): doors that open and close in front of the player (docs/engine/28).
 * Leaves are `door` entities, drawn on both faces; a hinged leaf (`swing`) keeps its hinges at −x
 * and its handle at +x, so that a door hinged on the other side is the same model turned by a
 * half turn. The rail of a sliding barn door and the opening button stay put. Same rules as the
 * rest of the kit (ADR 0045): front is +z, the entity box is centred, flat details sit `skin` proud.
 */

const frosted = mix(glass, white, 0.55);
const chrome = rgb('#c3cbd0');

/** A face on both sides of a leaf whose faces are at z = ±`half`. */
function faces(m: Mesher, x: number, y: number, half: number, w: number, h: number, color: RGB, lift = 1) {
  for (const sz of [-1, 1] as const) m.face([x, y, sz * (half + lift * skin)], [w, h, 0], 2, sz, color);
}

/** Hinge knuckles along the −x edge: short vertical barrels at the fractions `at` of the height. */
function knuckles(m: Mesher, w: number, h: number, d: number, at: readonly number[]) {
  const r = Math.min(0.012, 0.35 * d);
  const length = Math.min(0.1, 0.06 * h);
  for (const f of at) {
    const y = -h / 2 + f * h;
    m.prism([-w / 2 + r, 0, 0], 1, y - length / 2, y + length / 2, r, 8, steel);
  }
}

/**
 * Office swing door leaf: flat painted leaf, narrow frosted vision panel, lever handle at 1 m and
 * a low push plate at the robot's height, steel kick plate, hinges on the −x edge.
 */
const swingDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const t = 0.3 * d;
  put(body, [-0.5, 0.5], [0, 1], [-0.3, 0.3], c.base);
  faces(body, 0, y0 + 0.07 * h, t, 0.9 * w, 0.1 * h, steel);
  // Vision panel: a dark frame and the frosted glass a skin above it.
  faces(body, 0.15 * w, y0 + 0.7 * h, t, 0.18 * w, 0.4 * h, c.dark);
  faces(body, 0.15 * w, y0 + 0.7 * h, t, 0.13 * w, 0.37 * h, frosted, 2);
  // Low push plate for R-01 (25 to 40 cm), with its arrow.
  faces(body, 0.3 * w, y0 + 0.15 * h, t, 0.22 * w, 0.06 * h, hazard);
  const half = Math.min(0.008, 0.06 * d, 0.05 * w);
  for (const sz of [-1, 1] as const) {
    put(body, [0.36, 0.44], [0.45, 0.51], sz > 0 ? [0.3, 0.38] : [-0.38, -0.3], steel);
    rod(body, [0.4 * w, y0 + 0.48 * h, sz * 0.43 * d], [0.24 * w, y0 + 0.48 * h, sz * 0.43 * d], half, chrome);
    const z = sz * (t + 2 * skin);
    const [a, b] = sz > 0 ? [0.22 * w, 0.36 * w] : [0.36 * w, 0.22 * w];
    const y = y0 + 0.15 * h;
    const k = 0.015 * h;
    body.quad([a, y - 0.4 * k, z], [b - k, y - 0.4 * k, z], [b - k, y + 0.4 * k, z], [a, y + 0.4 * k, z], black, [0, 0, sz]);
    tri(body, [b - k, y - k, z], [b, y, z], [b - k, y + k, z], black, [0, 0, sz]);
  }
  knuckles(body, w, h, d, [0.12, 0.5, 0.88]);
};

/**
 * Leaf of a double swing door (hospital, kitchen): porthole, push plates near the free edge, kick
 * plate and a rubber bumper on the free edge (+x). The other leaf is the same model turned round.
 */
const portholeDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const t = 0.3 * d;
  put(body, [-0.5, 0.46], [0, 1], [-0.3, 0.3], c.base);
  put(body, [0.46, 0.5], [0, 1], [-0.5, 0.5], black);
  faces(body, -0.02 * w, y0 + 0.08 * h, t, 0.86 * w, 0.14 * h, steel);
  faces(body, 0.25 * w, y0 + 0.5 * h, t, 0.18 * w, 0.14 * h, chrome);
  const r = Math.min(0.2 * w, 0.08 * h);
  for (const sz of [-1, 1] as const) {
    body.disc([-0.02 * w, y0 + 0.72 * h, sz * (t + skin)], 2, r, 16, darkSteel, sz);
    body.disc([-0.02 * w, y0 + 0.72 * h, sz * (t + 2 * skin)], 2, 0.78 * r, 16, frosted, sz);
  }
  knuckles(body, w, h, d, [0.1, 0.5, 0.9]);
};

/**
 * Low barred gate (portillon), at the robot's scale: two stiles, three rails, round bars, a
 * hazard latch with its knob on the +x stile and two hinges on the −x stile.
 */
const lowGate: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [[-0.5, -0.44], [0.44, 0.5]] as const) put(body, x, [0, 1], [-0.3, 0.3], c.base);
  for (const y of [[0.04, 0.12], [0.5, 0.55], [0.92, 1]] as const) put(body, [-0.44, 0.44], y, [-0.25, 0.25], c.base);
  const r = Math.min(0.01, 0.2 * d);
  for (let k = 1; k <= 7; k++) {
    const x = -0.44 * w + k * 0.88 * w / 8;
    body.prism([x, 0, 0], 1, y0 + 0.1 * h, y0 + 0.94 * h, r, 6, c.dark);
  }
  faces(body, 0.47 * w, y0 + 0.85 * h, 0.3 * d, 0.06 * w, 0.06 * h, hazard);
  body.prism([0.47 * w, y0 + 0.85 * h, 0], 2, 0.3 * d + skin, 0.5 * d, Math.min(0.02, 0.025 * w, 0.1 * h), 8, black);
  knuckles(body, w, h, d, [0.15, 0.85]);
};

/**
 * Sliding barn door: vertical planks in two tones, a Z brace on the front, two hanger straps up to
 * the wheels that roll on a `door-rail` behind the leaf's top (the back half of the box).
 */
const barnDoor: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const tones = [c.base, mix(c.base, c.dark, 0.25)];
  for (let k = 0; k < 6; k++) put(body, [-0.5 + k / 6, -0.5 + (k + 1) / 6], [0, 0.93], [0, 0.38], tones[k % 2]!);
  for (const y of [[0.06, 0.16], [0.76, 0.86]] as const) put(body, [-0.46, 0.46], y, [0.38, 0.5], c.light);
  // The brace: from low hinge side to high latch side, flat on the planks under the front rails.
  const z = 0.38 * d + skin;
  const band = 0.05 * h;
  const [ax, ay, bx, by] = [-0.42 * w, y0 + 0.16 * h, 0.42 * w, y0 + 0.76 * h];
  body.quad([ax, ay, z], [ax + 0.06 * w, ay, z], [bx, by - band, z], [bx, by, z], c.light, [0, 0, 1]);
  const wheel = Math.min(0.025 * h, 0.12 * w);
  for (const x of [-0.33, 0.33]) {
    put(body, [x - 0.03, x + 0.03], [0.8, 0.975], [-0.12, 0.45], darkSteel);
    body.prism([x * w, h / 2 - 0.035 * h, 0], 2, -0.45 * d, -0.15 * d, wheel, 10, black);
    body.prism([x * w, h / 2 - 0.035 * h, 0], 2, -0.15 * d, -0.1 * d, 0.3 * wheel, 6, steel);
  }
  // A recessed pull handle on the front.
  body.face([0.38 * w, y0 + 0.45 * h, 0.38 * d + skin], [0.05 * w, 0.12 * h, 0], 2, 1, darkSteel);
};

/**
 * Rail of a sliding door: a flat bar that the wheels roll on (its top at 60 % of the height),
 * three wall brackets behind it and a rubber stop at each end.
 */
const doorRail: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.6], [-0.3, 0.45], steel);
  for (const x of [-0.42, 0, 0.42]) {
    put(body, [x - 0.02, x + 0.02], [0.1, 1], [-0.5, -0.25], darkSteel);
    body.face([x * w, y0 + 0.3 * h, 0.45 * d + skin], [0.012 * w, 0.25 * h, 0], 2, 1, chrome);
  }
  for (const x of [[-0.495, -0.455], [0.455, 0.495]] as const) put(body, x, [0.55, 0.9], [-0.2, 0.4], black);
};

/**
 * Automatic door opening button (accessible push plate): steel plate, large round button with a
 * door-opening pictogram, and a ring that lights while the door is commanded.
 */
const doorOpener: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const s = Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.1], steel);
  lamp.prism([0, 0, 0], 2, -0.12 * d, 0.05 * d, 0.42 * s, 16, c.light);
  body.prism([0, 0, 0], 2, -0.11 * d, 0.35 * d, 0.34 * s, 16, c.base);
  const z = 0.35 * d + skin;
  const line = 0.03 * s;
  // Two leaves parting, an arrow out of each.
  for (const side of [-1, 1]) {
    stroke(body, [side * 0.05 * s, -0.14 * s], [side * 0.05 * s, 0.14 * s], line, z, white);
    stroke(body, [side * 0.1 * s, 0], [side * 0.2 * s, 0], line, z, white);
    const tip = side * 0.26 * s;
    const base = side * 0.19 * s;
    tri(body, [base, -0.05 * s, z], [tip, 0, z], [base, 0.05 * s, z], white, [0, 0, 1]);
  }
  body.face([0, -h / 2 + 0.04 * h, -0.1 * d + skin], [0.4 * w, 0.03 * h, 0], 2, 1, darkSteel);
};

export const decorLot23Builders = {
  'swing-door': swingDoor, 'porthole-door': portholeDoor, 'low-gate': lowGate,
  'barn-door': barnDoor, 'door-rail': doorRail, 'door-opener': doorOpener,
} satisfies Partial<Record<KitAssetId, Builder>>;
