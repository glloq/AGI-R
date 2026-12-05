import type { KitAssetId } from '../../content/asset-kit';
import { rgb } from './mesher';
import { black, darkSteel, glass, shades, steel, type Builder } from './parts';

/*
 * Lot 28 of the kit (ADR 0085): ceiling lamps for the floor plan, low poly (6 to 12 sides). The top
 * of the box touches the ceiling; the `light` parts glow while the light is on (dim when off), like
 * the other lamps of the kit. Same rules as the rest of the kit (ADR 0045).
 */

/** Glowing part: a warm white, a little brighter than the lamp's colour. */
const glow = (color: string) => rgb(color, 1.25);

/** Industrial pendant: a cord, a conical shade, the bulb under it. */
const pendantCone: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  body.prism([0, 0, 0], 1, h / 2 - 0.04 * h, h / 2, 0.22 * r, 8, darkSteel);
  body.prism([0, 0, 0], 1, -0.05 * h, h / 2 - 0.04 * h, 0.025 * r + 0.004, 6, black);
  body.prism([0, 0, 0], 1, -0.12 * h, -0.05 * h, 0.2 * r, 10, c.dark);
  // The shade opens downwards: wide at the bottom, narrow at the top.
  body.prism([0, 0, 0], 1, -h / 2 + 0.04 * h, -0.12 * h, r, 12, c.base, 0.22 * r);
  light.prism([0, 0, 0], 1, -h / 2 + 0.03 * h, -h / 2 + 0.12 * h, 0.82 * r, 12, glow('#fff4d8'), 0.45 * r);
};

/** Globe pendant: a ceiling cup, a cord and an opal ball. */
const pendantGlobe: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const r = Math.min(w, d) / 2;
  const ball = Math.min(r, 0.3 * h);
  body.prism([0, 0, 0], 1, h / 2 - 0.05 * h, h / 2, 0.35 * r, 10, steel, 0.4 * r);
  body.prism([0, 0, 0], 1, -h / 2 + 2 * ball, h / 2 - 0.05 * h, 0.02 * r + 0.004, 6, black);
  body.prism([0, 0, 0], 1, -h / 2 + 2 * ball - 0.03 * h, -h / 2 + 2 * ball + 0.01, 0.22 * ball, 8, steel);
  light.sphere([0, -h / 2 + ball, 0], ball, 10, 6, () => glow('#fff6e6'));
};

/** Square LED panel: a thin frame flush with the ceiling, the diffuser inside. */
const ledPanel: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const rim = 0.06 * Math.min(w, d);
  body.box([0, 0.25 * h, 0], [w, 0.5 * h, d], rgb('#d9dde0'));
  body.box([0, -0.25 * h, -d / 2 + rim / 2], [w, 0.5 * h, rim], rgb('#c3c9cd'));
  body.box([0, -0.25 * h, d / 2 - rim / 2], [w, 0.5 * h, rim], rgb('#c3c9cd'));
  body.box([-w / 2 + rim / 2, -0.25 * h, 0], [rim, 0.5 * h, d - 2 * rim], rgb('#c3c9cd'));
  body.box([w / 2 - rim / 2, -0.25 * h, 0], [rim, 0.5 * h, d - 2 * rim], rgb('#c3c9cd'));
  light.box([0, -0.25 * h, 0], [w - 2 * rim, 0.45 * h, d - 2 * rim], glow('#f4f8ff'));
};

/** Twin fluorescent batten: a white channel and two bare tubes along its length. */
const twinTube: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const along = w >= d ? 0 : 2;
  const length = Math.max(w, d);
  const across = Math.min(w, d);
  const tube = Math.min(0.18 * across, 0.3 * h);
  const housing: [number, number, number] = along === 0 ? [length, 0.4 * h, 0.7 * across] : [0.7 * across, 0.4 * h, length];
  body.box([0, h / 2 - 0.2 * h, 0], housing, rgb('#e3e6e2'));
  for (const side of [-1, 1]) {
    const offset = side * 0.22 * across;
    const centre: [number, number, number] = along === 0 ? [0, -h / 2 + 1.25 * tube, offset] : [offset, -h / 2 + 1.25 * tube, 0];
    light.prism(centre, along, -0.47 * length, 0.47 * length, tube, 6, glow('#eef6ff'));
    // End caps holding each tube.
    for (const end of [-1, 1]) {
      const cap: [number, number, number] = along === 0 ? [end * 0.48 * length, -h / 2 + 1.25 * tube, offset] : [offset, -h / 2 + 1.25 * tube, end * 0.48 * length];
      body.box(cap, along === 0 ? [0.03 * length, 2.4 * tube, 2.4 * tube] : [2.4 * tube, 2.4 * tube, 0.03 * length], darkSteel);
    }
  }
};

/** Caged bulkhead lamp: a round base on the ceiling, a glass dome behind a wire cage. */
const cageLamp: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  body.prism([0, 0, 0], 1, h / 2 - 0.3 * h, h / 2, r, 10, c.base);
  light.prism([0, 0, 0], 1, -h / 2 + 0.08 * h, h / 2 - 0.3 * h, 0.72 * r, 10, glow('#fff1cc'), 0.55 * r);
  // The cage: four bars down the dome and a ring at its bottom.
  for (let index = 0; index < 4; index++) {
    const angle = index * Math.PI / 2 + Math.PI / 4;
    const [x, z] = [Math.cos(angle) * 0.8 * r, Math.sin(angle) * 0.8 * r];
    body.box([x, -0.15 * h, z], [0.07 * r, 0.7 * h, 0.07 * r], c.dark);
  }
  body.prism([0, 0, 0], 1, -h / 2, -h / 2 + 0.08 * h, 0.82 * r, 10, c.dark, 0.82 * r);
  body.prism([0, 0, 0], 1, -h / 2 + 0.02 * h, -h / 2 + 0.07 * h, 0.4 * r, 8, glass);
};

export const lampLot28Builders = {
  'pendant-cone': pendantCone, 'pendant-globe': pendantGlobe, 'led-panel': ledPanel, 'twin-tube': twinTube, 'cage-lamp': cageLamp,
} satisfies Partial<Record<KitAssetId, Builder>>;
