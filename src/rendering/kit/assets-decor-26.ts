import type { KitAssetId } from '../../content/asset-kit';
import { rgb } from './mesher';
import { black, darkSteel, fitted, shades, skin, steel, type Builder } from './parts';

/*
 * Lot 26 of the kit (docs/38): speakers for announcements (docs/engine/30). Each one has a small
 * amber light (`light` mesher) that is on while it speaks, the functional indicator of the
 * speaker's output. Same rules as the rest of the kit (ADR 0045): front is +z, the entity box is
 * centred, flat details sit `skin` proud.
 */

const ledAmber = rgb('#ffb02e');

/**
 * Horn loudspeaker of a public-address system: wall plate, a yoke holding the driver, the flared
 * horn pointing along +z with its dark mouth, and the light on the plate under it.
 */
const paHorn: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const s = Math.min(w, h);
  put(body, [-0.3, 0.3], [0.05, 0.95], [-0.5, -0.44], c.dark);
  // Yoke: a stem from the plate and two cheeks either side of the driver.
  put(body, [-0.08, 0.08], [0.1, 0.2], [-0.44, -0.12], c.dark);
  for (const side of [-1, 1]) put(body, side < 0 ? [-0.3, -0.24] : [0.24, 0.3], [0.1, 0.55], [-0.24, -0.12], c.dark);
  const rd = 0.2 * s;
  body.prism([0, 0, 0], 2, -0.42 * d, -0.08 * d, rd, 10, darkSteel);
  body.prism([0, 0, 0], 2, -0.08 * d, 0.5 * d - skin, 0.12 * s, 12, c.base, 0.48 * s);
  body.disc([0, 0, 0.5 * d], 2, 0.4 * s, 12, black, 1);
  lamp.disc([0, y0 + 0.12 * h, -0.44 * d + skin], 2, Math.min(0.008, 0.05 * s), 6, ledAmber, 1);
};

/** Wall speaker cabinet: box on a wall bracket, grille front with woofer and tweeter, light below. */
const wallSpeaker: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.15, 0.15], [0.3, 0.7], [-0.5, -0.36], darkSteel);
  // The front sits four skins inside the box: grille, surround, cone and cap stack up to its edge.
  const zf = d / 2 - 4 * skin;
  put(body, [-0.5, 0.5], [0, 1], [-0.36, zf / d], c.base);
  body.face([0, 0, zf + skin], [0.86 * w, 0.92 * h, 0], 2, 1, c.dark);
  const s = Math.min(w, h);
  // Woofer: a light surround, the dark cone, the dust cap; the tweeter above it.
  body.disc([0, y0 + 0.4 * h, zf + 2 * skin], 2, 0.38 * s, 14, steel, 1);
  body.disc([0, y0 + 0.4 * h, zf + 3 * skin], 2, 0.32 * s, 14, black, 1);
  body.disc([0, y0 + 0.4 * h, zf + 4 * skin], 2, 0.1 * s, 8, steel, 1);
  body.disc([0, y0 + 0.8 * h, zf + 2 * skin], 2, 0.12 * s, 8, steel, 1);
  body.disc([0, y0 + 0.8 * h, zf + 3 * skin], 2, 0.08 * s, 8, black, 1);
  lamp.disc([0.3 * w, y0 + 0.1 * h, zf + 2 * skin], 2, Math.min(0.007, 0.04 * s), 6, ledAmber, 1);
};

/** Ceiling speaker set in the ceiling: round trim, grille facing down with its cone, light on the trim. */
const ceilingSpeaker: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0 + 0.55 * h, y0 + h, r, 16, c.base);
  body.prism([0, 0, 0], 1, y0 + 2 * skin, y0 + 0.55 * h, 0.84 * r, 16, c.light);
  body.disc([0, y0 + skin, 0], 1, 0.74 * r, 16, c.dark, -1);
  body.disc([0, y0, 0], 1, 0.26 * r, 8, darkSteel, -1);
  lamp.disc([0, y0 + 0.55 * h - skin, 0.92 * r], 1, Math.min(0.007, 0.05 * r), 6, ledAmber, -1);
};

export const decorLot26Builders = {
  'pa-horn': paHorn, 'wall-speaker': wallSpeaker, 'ceiling-speaker': ceilingSpeaker,
} satisfies Partial<Record<KitAssetId, Builder>>;
