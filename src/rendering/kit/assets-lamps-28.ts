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

/**
 * Industrial pendant: a cord, a conical shade, the bulb under it. The shade keeps its own height
 * (from its width) and the cord takes the rest, so a lamp may hang lower (MS-3, `fixtures.drop`).
 */
const pendantCone: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  const shade = Math.min(0.85 * r, 0.8 * h);
  const bottom = -h / 2;
  body.prism([0, 0, 0], 1, h / 2 - 0.02, h / 2, 0.22 * r, 8, darkSteel);
  body.prism([0, 0, 0], 1, bottom + shade + 0.03, h / 2 - 0.02, 0.025 * r + 0.004, 6, black);
  body.prism([0, 0, 0], 1, bottom + shade, bottom + shade + 0.035, 0.2 * r, 10, c.dark);
  // The shade opens downwards: wide at the bottom, narrow at the top.
  body.prism([0, 0, 0], 1, bottom + 0.02, bottom + shade, r, 12, c.base, 0.22 * r);
  light.prism([0, 0, 0], 1, bottom + 0.015, bottom + 0.06, 0.82 * r, 12, glow('#fff4d8'), 0.45 * r);
};

/** Globe pendant: a ceiling cup, a cord and an opal ball (the cord takes the height left). */
const pendantGlobe: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const r = Math.min(w, d) / 2;
  const ball = Math.min(r, 0.42 * h);
  body.prism([0, 0, 0], 1, h / 2 - 0.03, h / 2, 0.35 * r, 10, steel, 0.4 * r);
  body.prism([0, 0, 0], 1, -h / 2 + 2 * ball, h / 2 - 0.03, 0.02 * r + 0.004, 6, black);
  body.prism([0, 0, 0], 1, -h / 2 + 2 * ball - 0.02, -h / 2 + 2 * ball + 0.01, 0.22 * ball, 8, steel);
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

/** Bare fluorescent tube (MS-3): two small clips on the ceiling, the tube under them. */
const neonTube: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const along = w >= d ? 0 : 2;
  const length = Math.max(w, d);
  const tube = Math.min(0.35 * Math.min(w, d), 0.35 * h);
  for (const end of [-1, 1]) {
    const at: [number, number, number] = along === 0 ? [end * 0.47 * length, 0, 0] : [0, 0, end * 0.47 * length];
    body.box(at, along === 0 ? [0.04 * length, h, 2.2 * tube] : [2.2 * tube, h, 0.04 * length], darkSteel);
  }
  light.prism([0, -h / 2 + tube, 0], along, -0.46 * length, 0.46 * length, tube, 6, glow('#eef6ff'));
};

/** Recessed downlight (MS-3): a flat ring flush with the ceiling, the glowing disc inside it. */
const downlight: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const r = Math.min(w, d) / 2;
  body.prism([0, 0, 0], 1, -h / 2 + 0.3 * h, h / 2, r, 10, rgb('#d9dde0'), 0.82 * r);
  light.prism([0, 0, 0], 1, -h / 2, -h / 2 + 0.35 * h, 0.72 * r, 10, glow('#fff8ec'));
};

/** Enamel dish pendant (MS-3): a cord and a wide shallow shade, white inside, the bulb under it. */
const pendantDish: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  const shade = Math.min(0.32 * r, 0.6 * h);
  const bottom = -h / 2;
  body.prism([0, 0, 0], 1, h / 2 - 0.02, h / 2, 0.16 * r, 8, darkSteel);
  body.prism([0, 0, 0], 1, bottom + shade, h / 2 - 0.02, 0.02 * r + 0.004, 6, black);
  body.prism([0, 0, 0], 1, bottom + 0.01, bottom + shade, r, 12, c.base, 0.18 * r);
  light.prism([0, 0, 0], 1, bottom, bottom + 0.035, 0.9 * r, 12, glow('#fff1d6'));
};

/** Hanging batten (MS-3): two wires from the ceiling, a slim lit box at their end. */
const pendantBatten: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const along = w >= d ? 0 : 2;
  const length = Math.max(w, d);
  const across = Math.min(w, d);
  const box = Math.min(0.06, 0.4 * h);
  const bottom = -h / 2;
  for (const end of [-1, 1]) {
    const at: [number, number, number] = along === 0 ? [end * 0.42 * length, (bottom + box + h / 2) / 2, 0] : [0, (bottom + box + h / 2) / 2, end * 0.42 * length];
    body.box(at, [0.008, h - box, 0.008], black);
  }
  const housing: [number, number, number] = along === 0 ? [length, 0.7 * box, across] : [across, 0.7 * box, length];
  body.box([0, bottom + box * 0.65, 0], housing, darkSteel);
  light.box([0, bottom + box * 0.15, 0], along === 0 ? [0.96 * length, 0.3 * box, 0.8 * across] : [0.8 * across, 0.3 * box, 0.96 * length], glow('#f4f8ff'));
};

export const lampLot28Builders = {
  'neon-tube': neonTube, downlight, 'pendant-dish': pendantDish, 'pendant-batten': pendantBatten,
  'pendant-cone': pendantCone, 'pendant-globe': pendantGlobe, 'led-panel': ledPanel, 'twin-tube': twinTube, 'cage-lamp': cageLamp,
} satisfies Partial<Record<KitAssetId, Builder>>;
