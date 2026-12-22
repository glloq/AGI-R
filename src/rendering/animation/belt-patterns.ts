/**
 * Pictures of the belt designs (lot TAPIS-2), computed once per design and colour: one repeat of
 * the surface, u along the way it carries, v across. Pure (no three): the Lab draws its choices
 * from the same pixels.
 */
import { BELT_TINTS, type BeltDesign } from '../../content/conveyor-look';

/** Pixels of a side of the picture. */
export const BELT_PIXELS = 128;
/** Radius of a roller (m): its picture goes once round it. */
export const ROLLER_RADIUS = 0.035;
/** Length of one repeat along the belt (m). */
export const BELT_PERIOD: Readonly<Record<BeltDesign, number>> = {
  chevron: 0.3, ribs: 0.4, slats: 0.3, rollers: 2 * Math.PI * ROLLER_RADIUS, links: 0.12, arrows: 0.4,
};
/** Width of one repeat across the belt (m); the belt takes a whole number of them. */
export const BELT_ROW: Readonly<Record<BeltDesign, number>> = {
  chevron: 0.55, ribs: 0, slats: 0, rollers: 0, links: 0.12, arrows: 0.6,
};

type Rgb = readonly [number, number, number];
const grey = (value: number): Rgb => [value, value + 2, value + 5];
const times = (color: Rgb, by: number): Rgb => [color[0] * by, color[1] * by, color[2] * by];
const wrap = (value: number) => value - Math.floor(value);

/** Colour (0 to 255) of a design at `u`, `v` (0 to 1). */
function shade(design: BeltDesign, tint: Rgb, u: number, v: number, grain: number): Rgb {
  const edge = Math.min(v, 1 - v);
  const middle = Math.abs(v - 0.5);
  const rubber = grey(34 + grain * 9);
  switch (design) {
    case 'chevron': {
      if (edge < 0.09) return rubber;
      const band = wrap(u + middle * 0.95);
      return band > 0.7 && band < 0.94 ? times(tint, 0.78 + grain * 0.16) : rubber;
    }
    case 'arrows': {
      const across = middle / 0.27;
      const head = u > 0.42 && u < 0.86 && across < (0.86 - u) / 0.44;
      const tail = u > 0.14 && u <= 0.42 && across < 0.36;
      return head || tail ? tint : grey(26 + grain * 6);
    }
    case 'ribs': {
      if (edge > 0.05 && edge < 0.075) return times(tint, 0.8 + grain * 0.15);
      const rib = wrap(u * 8);
      if (edge < 0.1) return rubber;
      return grey(rib < 0.16 ? 74 : rib < 0.34 ? 52 : rib < 0.5 ? 16 : 32 + grain * 8);
    }
    case 'slats': {
      const slat = wrap(u * 3);
      if (slat < 0.07) return grey(18);
      if (edge < 0.07) return times(tint, 0.85);
      const rivet = Math.hypot((slat - 0.53) * 0.1, (edge - 0.13) * 0.6);
      if (rivet < 0.012) return grey(rivet < 0.007 ? 178 : 70);
      return grey((slat < 0.14 ? 162 : slat > 0.92 ? 88 : 122) + grain * 12);
    }
    case 'links': {
      // Two rows of oval holes, one half a link further than the other.
      const row = Math.floor(v * 2);
      const x = Math.abs(wrap(u + row * 0.5) - 0.5);
      const y = Math.abs(wrap(v * 2) - 0.5);
      const hole = Math.hypot(Math.max(0, x - 0.12) / 0.16, y / 0.27);
      if (hole < 1) return grey(20);
      const seam = Math.min(y - 0.5, 0) > -0.05 || x > 0.465;
      return times(tint, seam ? 0.5 : hole < 1.35 ? 1.12 : 0.86 + grain * 0.06);
    }
    case 'rollers': {
      if (edge > 0.05 && edge < 0.09) return times(tint, 0.95);
      // A worn stripe along the roller shows it turning.
      return grey((u < 0.12 ? 92 : u > 0.5 && u < 0.56 ? 172 : 142) + grain * 8);
    }
  }
}

const rgbOf = (hex: string): Rgb => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb;

/** The picture of a design, RGBA, `BELT_PIXELS` a side; 2 × 2 samples a pixel: clean slants. */
export function beltPixels(design: BeltDesign, tint: string = BELT_TINTS[design]) {
  const color = rgbOf(tint);
  const n = BELT_PIXELS;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const at = (y * n + x) * 4;
      const grain = ((x * 73 + y * 151 + ((x * y) % 61) * 17) % 97) / 97;
      const sum = [0, 0, 0];
      for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const) {
        const sample = shade(design, color, (x + dx) / n, (y + dy) / n, grain);
        for (let i = 0; i < 3; i++) sum[i]! += sample[i]! / 4;
      }
      for (let i = 0; i < 3; i++) data[at + i] = Math.min(255, Math.round(sum[i]!));
      data[at + 3] = 255;
    }
  }
  return data;
}
