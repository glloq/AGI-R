import type { Mesher } from './mesher';

/**
 * Free relief of the low-poly kit (lot GR-1, docs/61; docs/engine/32 R2/L3): the body's vertex
 * colours are shaded once, when the asset is meshed, so the image costs nothing more to draw.
 * - Ground occlusion: the lowest 50 cm of an object darken towards its base, as under a ceiling
 *   light (at most {@link RELIEF_FLOOR}, a ceiling of blackness: hue kept, never a hidden marking).
 * - Facing: faces turned up are a little brighter, faces turned down darker, so a box reads as a
 *   volume even under flat light (Éco, no shadow); sides along x are a shade darker than along z.
 * The light part (indicators, state lamps) is never touched: clues keep their exact colour.
 */
export const RELIEF_FLOOR = 0.62;
const GROUND_REACH = 0.5;
const UP = 1.1;
const DOWN = 0.75;
/** Sides along the local x axis a shade darker than those along z: two sides of a box never merge. */
const SIDE = 0.92;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Relief factor of a vertex at `y` (asset centred: base at −height/2) with normal y `ny`. */
export function reliefFactor(y: number, height: number, ny: number, nx = 0) {
  const reach = Math.min(GROUND_REACH, Math.max(1e-3, height));
  const above = Math.min(1, Math.max(0, (y + height / 2) / reach));
  const ground = RELIEF_FLOOR + (1 - RELIEF_FLOOR) * smooth(above);
  const facing = ny > 0.5 ? UP : ny < -0.5 ? DOWN : Math.abs(nx) > 0.5 ? SIDE : 1;
  return ground * facing;
}

/** Shades the body of a kit asset in place (its vertex colours), `height` its local height. */
export function shadeRelief(body: Mesher, height: number) {
  const { positions, normals, colors } = body;
  for (let i = 0; i < colors.length; i += 3) {
    const factor = reliefFactor(positions[i + 1]!, height, normals[i + 1]!, normals[i]!);
    colors[i] = Math.min(1, colors[i]! * factor);
    colors[i + 1] = Math.min(1, colors[i + 1]! * factor);
    colors[i + 2] = Math.min(1, colors[i + 2]! * factor);
  }
  return body;
}
