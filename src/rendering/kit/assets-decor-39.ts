import { sourcePorts } from '../../content/fittings';
import { port } from './fittings';
import { rgb, type Vec3 } from './mesher';
import { black, darkSteel, hazard, shades, skin, steel, white, type Builder } from './parts';

/*
 * Lot 39 of the kit (lot USINE-3, docs/172): what goes with the machines of a production line: the
 * sensor that sees its pieces go by, and the post that brings its fluids and its current.
 */

/**
 * Two heads on brackets, one each side of a belt that runs along x, and the beam between them. The
 * light part is the beam and the lamps: they shine while a piece is there. Its box is what it sees.
 */
const partSensor: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const out = d / 2;
  for (const side of [-1, 1] as const) {
    const z = side * (out - 0.035);
    body.box([0, -h / 2 + 0.03, z], [0.1, 0.06, 0.07], darkSteel);
    body.box([0, -h * 0.12, z], [0.035, h * 0.76 - 0.06, 0.035], steel);
    // The head: its housing, the band of colour, the dark lens towards the belt.
    body.box([0, 0, z], [Math.min(w, 0.12), 0.15, 0.07], c.base);
    body.box([0, 0.055, z], [Math.min(w, 0.12) + 0.008, 0.02, 0.066], darkSteel);
    body.prism([0, 0, 0], 2, z - side * 0.03, z - side * 0.047, 0.032, 8, black);
    light.box([0, h / 2 - 0.045, z], [0.05, 0.05, 0.05], rgb('#ff5a3c'));
  }
  body.box([0, h / 2 - 0.09, out - 0.035], [0.02, 0.05, 0.02], darkSteel);
  body.box([0, h / 2 - 0.09, -out + 0.035], [0.02, 0.05, 0.02], darkSteel);
  light.box([0, 0, 0], [0.008, 0.008, d - 0.18], rgb('#ff5a3c'));
};

/** A post with one point of each kind, down its front; the duct of the extraction leaves by its top. */
const utilityPost: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const top = h / 2;
  body.box([0, -top + 0.03, 0], [w, 0.06, d], darkSteel);
  body.box([0, -0.04, -0.06 * d], [w * 0.8, h - 0.16, d * 0.72], c.base);
  body.box([0, top - 0.088, 0], [w * 0.92, 0.1, d * 0.92], c.dark);
  // The panel that holds the points, and a plate of its colour over each.
  body.box([0, -0.02, d * 0.32], [w * 0.62, h * 0.74, 0.05], white);
  for (const { kind, at, to } of sourcePorts('utility-post')) {
    const place: Vec3 = [at[0] * w, at[1] * h, at[2] * d];
    port(body, kind, place, to === 'top' ? [0, 1, 0] : [0, 0, 1], to === 'top' ? 0.03 : 0.07);
  }
  for (const side of [-1, 1] as const) for (let k = 0; k < 6; k++) body.face([side * (w * 0.4 + skin), -top + 0.2 + k * 0.06, -0.06 * d], [0, 0.03, d * 0.7], 0, side, k % 2 ? black : hazard);
};

export const decorLot39Builders = { 'part-sensor': partSensor, 'utility-post': utilityPost };
