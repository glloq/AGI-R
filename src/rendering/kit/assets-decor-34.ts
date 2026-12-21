import type { KitAssetId } from '../../content/asset-kit';
import { rgb } from './mesher';
import { fitted, shades, type Builder } from './parts';

/*
 * Lot 34 of the kit (lot MEUBLES-2, greg 2026-12-21: « ajouter une souris et un clavier pour les
 * PC ou simple écran sur les meubles »): a keyboard and a mouse, the small things in front of every
 * screen of the furnished furniture. Flat boxes only, the keys drawn as a few rows. Front is +z.
 */

const keys = rgb('#d6dade');

/** Keyboard: a low case rising toward the back, four rows of keys and a space bar. */
const keyboard: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 0.55], [-0.5, 0.5], c.base);
  put(body, [-0.5, 0.5], [0.55, 0.75], [-0.5, -0.1], c.base);
  for (let row = 0; row < 4; row++) {
    const z = -0.42 + row * 0.2;
    const y = row < 2 ? 0.75 : 0.55;
    put(body, [-0.46, 0.2], [y, y + 0.25], [z, z + 0.15], keys);
    put(body, [0.26, 0.46], [y, y + 0.25], [z, z + 0.15], c.light);
  }
  put(body, [-0.22, 0.12], [0.55, 0.8], [0.38, 0.47], keys);
};

/** Mouse: a rounded body (two boxes), its two buttons split by a dark line, and a short cable. */
const computerMouse: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, 0.5], [0, 0.6], [-0.4, 0.5], c.base);
  put(body, [-0.38, 0.38], [0.6, 1], [-0.3, 0.38], c.base);
  put(body, [-0.04, 0.04], [0.6, 1.02], [-0.42, -0.05], c.dark);
  put(body, [-0.06, 0.06], [0.1, 0.25], [-0.5, -0.4], c.dark);
};

export const decorLot34Builders: Readonly<Partial<Record<KitAssetId, Builder>>> = { keyboard, 'computer-mouse': computerMouse };
