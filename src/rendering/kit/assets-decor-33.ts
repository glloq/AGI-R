import type { KitAssetId } from '../../content/asset-kit';
import { rgb } from './mesher';
import { black, darkSteel, fitted, hazard, shades, skin, steel, type Builder } from './parts';

/*
 * Lot 33 of the kit (lot ACT-4, greg 2026-12-21: « ajouter un maximum de types d'actionneurs »):
 * new actuators on the mechanisms the engine already plays. A counting button (counter), a foot
 * pedal (plate), a pull handle (timed button) and a thumbwheel (crank about x, its wheel the `turn`
 * part). Same look as lot 32: light plate, dark housing, one coloured part. Front is +z.
 */

const ink = rgb('#3a3f44');
const pale = rgb('#d6dade');

/** Counting button: a round cap (the `light` part) under a dark window of two digits' marks. */
const counterButton: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const s = Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.15], pale);
  put(body, [-0.34, 0.34], [0.66, 0.9], [-0.15, 0], black);
  for (const x of [-0.14, 0.14]) {
    // Two eights in outline: what a mechanical counter shows.
    for (const y of [0.72, 0.84]) body.face([x * w, (y - 0.5) * h, skin], [0.16 * w, 0.015 * h, 0], 2, 1, c.light);
  }
  body.prism([0, -0.12 * h, 0], 2, -0.15 * d, 0.1 * d, 0.24 * s, 10, steel);
  light.prism([0, -0.12 * h, 0], 2, 0.1 * d, 0.45 * d, 0.19 * s, 10, c.light, 0.16 * s);
};

/** Foot pedal: a low dark base and a ribbed tread (the `light` part) tilted up toward the back. */
const footPedal: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 0.3], [-0.5, 0.48], darkSteel);
  put(body, [-0.46, 0.46], [0.3, 1], [-0.5, -0.36], darkSteel);
  // Tread: low at the front, high at the back. Corner index: +x (1), top (2), +z (4).
  light.hexahedron(Array.from({ length: 8 }, (_, index) => [
    (index & 1 ? 0.42 : -0.42) * w,
    (index & 2 ? (index & 4 ? 0.55 : 0.96) : 0.3) * h - h / 2,
    (index & 4 ? 0.46 : -0.36) * d,
  ] as [number, number, number]), c.base);
  for (const x of [-0.42, 0.42]) body.face([x * w, -0.35 * h, 0.48 * d + skin], [0.12 * w, 0.2 * h, 0], 2, 1, hazard);
};

/** Pull handle: a wall bracket and a T-handle (the `light` part) on a short steel rod. */
const pullHandle: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.3, 0.3], [0.4, 1], [-0.5, -0.2], pale);
  put(body, [-0.14, 0.14], [0.76, 0.9], [-0.2, 0.1], darkSteel);
  put(body, [-0.04, 0.04], [0.28, 0.84], [0, 0.08], steel);
  put(light, [-0.5, 0.5], [0, 0.28], [-0.1, 0.3], c.base);
  body.face([0, 0.2 * h, -0.2 * d + skin], [0.3 * w, 0.03 * h, 0], 2, 1, ink);
};

/** Thumbwheel: a plate and a slot; the knurled wheel (the `turn` part) turns about x through it. */
const thumbwheel: Builder = ({ body, light, turn = body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const r = Math.min(0.36 * h, 0.46 * d);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.3], pale);
  body.face([0, 0, -0.3 * d + skin], [0.44 * w, 0.82 * h, 0], 2, 1, black);
  for (const y of [-0.3, -0.15, 0, 0.15, 0.3]) body.face([0.36 * w, y * h, -0.3 * d + skin], [0.12 * w, 0.02 * h, 0], 2, 1, ink);
  light.disc([-0.36 * w, 0.36 * h, -0.3 * d + skin], 2, 0.06 * Math.min(w, h), 6, c.light, 1);
  turn.prism([0, 0, 0], 0, -0.18 * w, 0.18 * w, r, 12, darkSteel);
  turn.prism([0, 0, 0], 0, -0.06 * w, 0.06 * w, r * 1.04, 12, c.base);
};

export const decorLot33Builders = {
  'counter-button': counterButton,
  'foot-pedal': footPedal,
  'pull-handle': pullHandle,
  thumbwheel,
} satisfies Partial<Record<KitAssetId, Builder>>;
