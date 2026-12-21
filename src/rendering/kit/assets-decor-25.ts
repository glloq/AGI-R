import type { KitAssetId } from '../../content/asset-kit';
import { rgb } from './mesher';
import { black, darkSteel, fitted, rod, shades, skin, steel, type Builder } from './parts';

/*
 * Lot 25 of the kit (docs/38): surveillance camera (docs/engine/29). The camera head
 * turns about its own centre (yaw of the sweep, then pitch), so it is modelled alone, centred,
 * lens on +z; its wall bracket is a separate model whose post ends right under that centre. The
 * printer is the office printer already in the kit (its slot is declared in content/asset-kit).
 * Same rules as the rest of the kit (ADR 0045): front is +z, the entity box is centred, flat details sit
 * `skin` proud.
 */

const ledRed = rgb('#ff3b30');
const lensBlue = rgb('#2a3a5a');

/**
 * Head of a surveillance camera: housing under a sunshield, lens and its glass on +z, a cable
 * gland at the back, the pivot block underneath, and a red LED that lights while it sees R-01.
 */
const securityCamera: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.12, 0.12], [0, 0.12], [-0.12, 0.12], darkSteel);
  put(body, [-0.4, 0.4], [0.12, 0.78], [-0.42, 0.34], c.base);
  put(body, [-0.48, 0.48], [0.78, 0.86], [-0.4, 0.5], c.light);
  const lr = Math.min(0.035, 0.3 * w, 0.24 * h);
  const ly = y0 + 0.45 * h;
  body.prism([0, ly, 0], 2, 0.34 * d, 0.46 * d, lr, 10, black);
  body.disc([0, ly, 0.46 * d + skin], 2, 0.6 * lr, 10, lensBlue, 1);
  body.prism([0, ly, 0], 2, -0.5 * d, -0.42 * d, 0.12 * Math.min(w, h), 6, darkSteel);
  lamp.disc([0.3 * w, y0 + 0.22 * h, 0.34 * d + skin], 2, Math.min(0.006, 0.05 * w, 0.04 * h), 6, ledRed, 1);
};

/**
 * Wall bracket of a surveillance camera: wall plate, an arm out along +z with its brace, and a
 * short post whose top, at the front of the box, carries the camera head's pivot.
 */
const cameraBracket: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.42], c.dark);
  put(body, [-0.25, 0.25], [0.45, 0.6], [-0.42, 0.45], c.base);
  put(body, [-0.18, 0.18], [0.6, 1], [0.25, 0.45], c.base);
  rod(body, [0, y0 + 0.1 * h, -0.42 * d], [0, y0 + 0.47 * h, 0.1 * d], Math.min(0.008, 0.12 * w), c.base);
  for (const y of [0.15, 0.85]) body.prism([0, y0 + y * h, 0], 2, -0.42 * d, -0.4 * d, Math.min(0.008, 0.1 * w, 0.05 * h), 6, steel);
};

/**
 * Ball camera (CAMERAS-2, greg 2026-12-21): a round head on the same wall arm as the orientable
 * one, lens on +z. Centred like the other head, so it turns about its own middle.
 */
const ballCamera: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const r = 0.48 * Math.min(w, h, d);
  body.sphere([0, 0, 0], r, 10, 6, (_, ring) => (ring >= 4 ? c.light : c.base));
  body.prism([0, -0.92 * r, 0], 1, -h / 2, -0.8 * r, 0.3 * r, 6, darkSteel);
  const lr = 0.36 * r;
  body.prism([0, 0.05 * r, 0], 2, 0.6 * r, 1.08 * r, lr, 10, black);
  body.disc([0, 0.05 * r, 1.08 * r + skin], 2, 0.62 * lr, 10, lensBlue, 1);
  lamp.disc([0.5 * r, -0.35 * r, Math.sqrt(Math.max(0, r * r - 0.37 * r * r)) + skin], 2, Math.min(0.006, 0.06 * r), 6, ledRed, 1);
};

/**
 * Turning dome under the ceiling (CAMERAS-2): ceiling base, smoked half-dome and the lens seen
 * through it, looking down to the front. It only turns about the vertical (the view keeps its
 * pitch flat), so the dome itself never tilts off the ceiling.
 */
const ptzDome: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  const smoke = rgb('#2b3238');
  body.prism([0, 0, 0], 1, y0 + 0.78 * h, h / 2, r, 14, c.base);
  body.prism([0, 0, 0], 1, y0 + 0.66 * h, y0 + 0.78 * h, 0.9 * r, 14, c.dark, r);
  body.prism([0, 0, 0], 1, y0 + 0.42 * h, y0 + 0.66 * h, 0.78 * r, 14, smoke, 0.86 * r);
  body.prism([0, 0, 0], 1, y0 + 0.16 * h, y0 + 0.42 * h, 0.52 * r, 14, smoke, 0.78 * r);
  body.prism([0, 0, 0], 1, y0, y0 + 0.16 * h, 0.12 * r, 14, smoke, 0.52 * r);
  // The lens, looking down to the front through the smoke.
  const lr = 0.16 * r;
  body.tube([0, y0 + 0.5 * h, 0.2 * r], [0, y0 + 0.28 * h, 0.68 * r], lr, 8, black);
  body.tube([0, y0 + 0.28 * h, 0.68 * r], [0, y0 + 0.26 * h, 0.71 * r], 0.62 * lr, 8, lensBlue);
  lamp.box([0, y0 + 0.84 * h, 0.97 * r], [0.08 * r, 0.06 * h, 0.06 * r], ledRed);
};

export const decorLot25Builders = {
  'security-camera': securityCamera, 'camera-bracket': cameraBracket, 'ball-camera': ballCamera, 'ptz-dome': ptzDome,
} satisfies Partial<Record<KitAssetId, Builder>>;
