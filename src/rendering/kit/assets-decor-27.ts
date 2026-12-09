import type { KitAssetId } from '../../content/asset-kit';
import { shades, type Builder } from './parts';
import { rgb } from './mesher';

/*
 * Lot 27 of the kit (ADR 0083): columns for the pillars of the floor plan, in the tint of the
 * walls of their room. Low poly (8 to 12 sides), floor to ceiling: the entity box is the pillar,
 * centred, and collides as that box. Same rules as the rest of the kit (ADR 0045).
 */

/** Height of a moulding: a share of the column, never thicker than `most` metres. */
const band = (h: number, share: number, most: number) => Math.min(share * h, most);

/** Round column: a 12-sided shaft between two thin collars. */
const roundColumn: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  const collar = band(h, 0.03, 0.06);
  body.prism([0, 0, 0], 1, -h / 2, -h / 2 + collar, 0.98 * r, 12, c.dark);
  body.prism([0, 0, 0], 1, -h / 2 + collar, h / 2 - collar, 0.86 * r, 12, c.base);
  body.prism([0, 0, 0], 1, h / 2 - collar, h / 2, 0.98 * r, 12, c.dark);
};

/**
 * Column with a base: square plinth, a round torus, a shaft that tapers a little, then an echinus
 * and a square abacus under the ceiling.
 */
const plinthColumn: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  const plinth = band(h, 0.07, 0.18);
  const torus = band(h, 0.03, 0.07);
  const abacus = band(h, 0.05, 0.12);
  const echinus = band(h, 0.04, 0.09);
  const y0 = -h / 2;
  body.box([0, y0 + plinth / 2, 0], [w, plinth, d], c.dark);
  body.prism([0, 0, 0], 1, y0 + plinth, y0 + plinth + torus, 0.9 * r, 12, c.light);
  body.prism([0, 0, 0], 1, y0 + plinth + torus, h / 2 - abacus - echinus, 0.72 * r, 12, c.base, 0.64 * r);
  body.prism([0, 0, 0], 1, h / 2 - abacus - echinus, h / 2 - abacus, 0.64 * r, 12, c.light, 0.9 * r);
  body.box([0, h / 2 - abacus / 2, 0], [w, abacus, d], c.dark);
};

/** Octagonal column: a chamfered shaft (flat faces along X and Z) on a square base plate, under a cap plate. */
const octagonalColumn: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const apothem = 0.44 * Math.min(w, d);
  const plate = band(h, 0.025, 0.06);
  // Eight sides, the first corner at π/8 (the default phase): flat faces across X and Z, like the walls.
  const radius = apothem / Math.cos(Math.PI / 8);
  body.box([0, -h / 2 + plate / 2, 0], [w, plate, d], c.dark);
  body.prism([0, 0, 0], 1, -h / 2 + plate, h / 2 - plate, radius, 8, c.base);
  body.box([0, h / 2 - plate / 2, 0], [w, plate, d], c.dark);
};

/**
 * The workshop capsule closed, decor only (ADR 0148, variant `decor` of
 * prototypes/capsule-atelier-v4): its box, the dark plinth band, the orange stripe of the front
 * and the steel seam under the lid, as flat faces. 30 triangles; it stacks like any box.
 */
const capsuleCrate: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  // Heights of the V4 drawing (0.90 m high), as shares of the box.
  const at = (y: number) => -h / 2 + y / 0.9 * h;
  const skin = 0.0012;
  const around = (y0: number, y1: number, tint: ReturnType<typeof rgb>) => {
    const band: [number, number, number] = [w + skin, at(y1) - at(y0), d + skin];
    const centre: [number, number, number] = [0, (at(y0) + at(y1)) / 2, 0];
    for (const sign of [1, -1] as const) {
      body.face(centre, band, 0, sign, tint);
      body.face(centre, band, 2, sign, tint);
    }
  };
  body.box([0, 0, 0], [w, h, d], c.base);
  around(0.035, 0.15, rgb('#343c42'));
  around(0.781, 0.79, rgb('#8c999d'));
  body.face([0, (at(0.2) + at(0.245)) / 2, 0], [w * 0.76 / 1.14, at(0.245) - at(0.2), d + skin], 2, 1, rgb('#de792d'));
};

export const decorLot27Builders = {
  'round-column': roundColumn, 'plinth-column': plinthColumn, 'octagonal-column': octagonalColumn, 'capsule-crate': capsuleCrate,
} satisfies Partial<Record<KitAssetId, Builder>>;
