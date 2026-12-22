import type { Mesher } from './mesher';

/**
 * Free relief of the low-poly kit (lot GR-1, docs/61; docs/engine/32 R2/L3): the body's vertex
 * colours are shaded once, when the asset is meshed, so the image costs nothing more to draw.
 * - Ground occlusion: the lowest 50 cm of an object darken towards its base, as under a ceiling
 *   light (at most {@link RELIEF_FLOOR}, a ceiling of blackness: hue kept, never a hidden marking).
 * - Facing: faces turned up are a little brighter, faces turned down darker, so a box reads as a
 *   volume even under flat light (Éco, no shadow); sides along x are a shade darker than along z.
 * - Each part on its own (OBJETS-1, greg 2026-12-22): its sides go from shade at its foot to light at
 *   its top, its top face from light (upper left, like the painted floors) to shade, and what stands
 *   just under another part (a leg under its table top, a drawer under a worktop) falls in its shadow.
 *   The parts of an object read apart without a triangle more.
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

/** Shade at the foot of a part, light at its top; half of it across a top face. */
const PART = { foot: 0.62, head: 1.3 } as const;
/** A part lower than this gets less of it: thin trims keep their colour. */
const PART_HEIGHT = 0.12;
/** Shadow under another part, when it is less than this above (m). */
const OVERHANG = { reach: 0.1, shade: 0.55 } as const;

interface Bounds { readonly min: number[]; readonly max: number[]; readonly start: number; readonly end: number }

function partBounds({ positions, prims }: Mesher): Bounds[] {
  return prims.filter(prim => prim.end > prim.start).map(({ start, end }) => {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = start * 9; i < end * 9; i++) {
      const value = positions[i]!;
      if (value < min[i % 3]!) min[i % 3] = value;
      if (value > max[i % 3]!) max[i % 3] = value;
    }
    return { min, max, start, end };
  });
}

/** Shades the body of a kit asset in place (its vertex colours), `height` its local height. */
export function shadeRelief(body: Mesher, height: number) {
  const { positions, normals, colors } = body;
  const local = new Float32Array(colors.length / 3).fill(1);
  const parts = partBounds(body);
  for (const part of parts) {
    const { min, max } = part;
    const tall = max[1]! - min[1]!;
    const strength = Math.min(1, tall / PART_HEIGHT);
    const across = max[0]! - min[0]! + max[2]! - min[2]!;
    // Only the parts that hang just over this one can shade it.
    const above = parts.filter(other => other !== part && other.min[1]! > min[1]! + 1e-4 && other.min[1]! < max[1]! + OVERHANG.reach
      && other.min[0]! < max[0]! && other.max[0]! > min[0]! && other.min[2]! < max[2]! && other.max[2]! > min[2]!);
    for (let vertex = part.start * 3; vertex < part.end * 3; vertex++) {
      const [x, y, z] = [positions[vertex * 3]!, positions[vertex * 3 + 1]!, positions[vertex * 3 + 2]!];
      const [nx, ny, nz] = [normals[vertex * 3]!, normals[vertex * 3 + 1]!, normals[vertex * 3 + 2]!];
      if (ny < -0.5) continue;
      const lit = ny > 0.5 ? 0.25 + 0.5 * (1 - (x - min[0]! + z - min[2]!) / Math.max(1e-6, across)) : (y - min[1]!) / Math.max(1e-6, tall);
      const factor = PART.foot + (PART.head - PART.foot) * lit;
      local[vertex] = 1 + (factor - 1) * (ny > 0.5 ? 1 : strength);
      // A hair outside the face, so that a part flush with this one does not count as over it.
      const [px, pz] = [x + nx * 5e-3, z + nz * 5e-3];
      if (above.some(({ min: low, max: high }) => low[1]! >= y - 1e-4 && low[1]! < y + OVERHANG.reach && px > low[0]! && px < high[0]! && pz > low[2]! && pz < high[2]!)) local[vertex]! *= OVERHANG.shade;
    }
  }
  for (let i = 0; i < colors.length; i += 3) {
    const ny = normals[i + 1]!;
    const whole = reliefFactor(positions[i + 1]!, height, ny, normals[i]!);
    // The ceiling of blackness holds for both together.
    const factor = Math.max(whole * local[i / 3]!, Math.min(whole, RELIEF_FLOOR));
    colors[i] = Math.min(1, colors[i]! * factor);
    colors[i + 1] = Math.min(1, colors[i + 1]! * factor);
    colors[i + 2] = Math.min(1, colors[i + 2]! * factor);
  }
  return body;
}
