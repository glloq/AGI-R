import type { KitAssetId } from '../../content/asset-kit';
import { black, fitted, shades, skin, steel, white, type Builder } from './parts';
import { rgb } from './mesher';

const ink = rgb('#3a3f44');

/*
 * Lot 30 of the kit (lot AC-8, docs/93): the buttons and switches of the « Actionneurs » tool. One
 * mechanism, several light shapes: a square, a triangle and a round button (the cap is the `light`
 * part, lit while the button is on), a toggle switch and a flat switch. Wall mounted, front is +z,
 * a few dozen triangles each. Same rules as the rest of the kit (ADR 0045).
 */

/** A shaped push button: a white plate, a steel collar and a cap of `sides` sides (`phase` turns it). */
const shapedButton = (sides: number, phase: number, scale = 1): Builder => ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const s = Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.1], white);
  body.prism([0, 0, 0], 2, -0.1 * d, 0.12 * d, 0.42 * s * scale, sides, steel, 0.42 * s * scale, phase);
  lamp.prism([0, 0, 0], 2, 0.12 * d, 0.45 * d, 0.34 * s * scale, sides, c.light, 0.3 * s * scale, phase);
  body.face([0, -h / 2 + 0.06 * h, -0.1 * d + skin], [0.4 * w, 0.05 * h, 0], 2, 1, ink);
};

/** Toggle switch: a dark plate, a round boss and a bat leaning up while off, down while on. */
const toggleSwitch: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const s = Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.25], black);
  body.face([0, 0.36 * h, -0.25 * d + skin], [0.5 * w, 0.06 * h, 0], 2, 1, white);
  body.face([0, -0.36 * h, -0.25 * d + skin], [0.5 * w, 0.06 * h, 0], 2, 1, c.dark);
  body.prism([0, 0, 0], 2, -0.25 * d, -0.05 * d, 0.24 * s, 8, steel);
  const tilt = 0.45;
  const [cs, sn] = [Math.cos(tilt), Math.sin(tilt)];
  const reach = Math.min(0.5 * d, 0.3 * h);
  // The bat and its tip are the `light` part: lit while on, and turned upside down (scene.ts, `FLIPPED_WHEN_ON`).
  lamp.orientedBox([0, sn * reach / 2, -0.05 * d + cs * reach / 2], [[1, 0, 0], [0, cs, -sn], [0, sn, cs]], [0.05 * s, 0.05 * s, reach / 2], c.base);
  lamp.prism([0, sn * reach, -0.05 * d + cs * reach - 0.05 * s], 2, 0, 0.1 * s, 0.09 * s, 6, c.light);
};

/** Flat switch: a thin plate and a wide flush pad (the `light` part) with a small mark. */
const flatSwitch: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.1], white);
  put(lamp, [-0.36, 0.36], [0.14, 0.86], [0.1, 0.4], c.light);
  body.face([0, 0.2 * h, 0.4 * d + skin], [0.2 * w, 0.04 * h, 0], 2, 1, ink);
  body.face([0, -0.44 * h, 0.1 * d + skin], [0.3 * w, 0.03 * h, 0], 2, 1, c.dark);
};

export const decorLot30Builders = {
  'button-square': shapedButton(4, Math.PI / 4, 0.95),
  'button-triangle': shapedButton(3, Math.PI / 2, 1.1),
  'button-round': shapedButton(14, 0),
  'toggle-switch': toggleSwitch,
  'flat-switch': flatSwitch,
} satisfies Partial<Record<KitAssetId, Builder>>;
