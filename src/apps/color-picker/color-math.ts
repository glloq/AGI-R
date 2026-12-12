/**
 * Colour conversions of the Lab's colour picker (color-picker.ts): `#rrggbb` (the value of every
 * colour field), RGB 0..255, HSV (the wheel: hue = angle, saturation = distance to the centre,
 * value = the brightness slider) and HSL (typed by hand). Pure functions, no DOM: unit tested.
 */
export interface Rgb { r: number; g: number; b: number }
/** h in degrees 0..360, s and v in 0..1. */
export interface Hsv { h: number; s: number; v: number }
/** h in degrees 0..360, s and l in 0..1. */
export interface Hsl { h: number; s: number; l: number }

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const byte = (value: number) => clamp(Math.round(value), 0, 255);
const wrap = (hue: number) => ((hue % 360) + 360) % 360;

export function rgbToHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map(part => byte(part).toString(16).padStart(2, '0')).join('')}`;
}

export function hexToRgb(hex: string): Rgb | undefined {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return undefined;
  const digits = match[1]!.length === 3 ? [...match[1]!].map(digit => digit + digit).join('') : match[1]!;
  const value = Number.parseInt(digits, 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const max = Math.max(red, green, blue);
  const delta = max - Math.min(red, green, blue);
  let h = 0;
  if (delta > 0) {
    if (max === red) h = 60 * (((green - blue) / delta) % 6);
    else if (max === green) h = 60 * ((blue - red) / delta + 2);
    else h = 60 * ((red - green) / delta + 4);
  }
  return { h: wrap(h), s: max === 0 ? 0 : delta / max, v: max };
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const hue = wrap(h) / 60;
  const chroma = clamp(v, 0, 1) * clamp(s, 0, 1);
  const x = chroma * (1 - Math.abs((hue % 2) - 1));
  const m = clamp(v, 0, 1) - chroma;
  const [r, g, b] = hue < 1 ? [chroma, x, 0] : hue < 2 ? [x, chroma, 0] : hue < 3 ? [0, chroma, x]
    : hue < 4 ? [0, x, chroma] : hue < 5 ? [x, 0, chroma] : [chroma, 0, x];
  return { r: byte((r + m) * 255), g: byte((g + m) * 255), b: byte((b + m) * 255) };
}

export function hsvToHsl({ h, s, v }: Hsv): Hsl {
  const l = v * (1 - s / 2);
  return { h, s: l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l), l };
}

export function hslToHsv({ h, s, l }: Hsl): Hsv {
  const v = l + s * Math.min(l, 1 - l);
  return { h, s: v === 0 ? 0 : 2 * (1 - l / v), v };
}

const number = /-?\d+(?:\.\d+)?/g;

/**
 * Reads a colour typed or pasted by the author: `#rgb`, `#rrggbb`, `rgb(255, 0, 0)`, `255 0 0`,
 * `255,0,0`, `hsl(120, 50%, 40%)`, `hsv(120, 50%, 40%)`, or three numbers 0..1 (`1 0.5 0`, as in
 * Blender). Returns `#rrggbb`, or undefined when it is not a colour.
 */
export function parseColor(text: string): string | undefined {
  const value = text.trim().toLowerCase();
  if (!value) return undefined;
  const hex = hexToRgb(value);
  if (hex) return rgbToHex(hex);
  const parts = (value.match(number) ?? []).map(Number);
  if (parts.length < 3 || parts.length > 4) return undefined;
  const [a, b, c] = parts as [number, number, number];
  const percent = (part: number) => clamp(part > 1 ? part / 100 : part, 0, 1);
  if (value.startsWith('hsl')) return rgbToHex(hsvToRgb(hslToHsv({ h: a, s: percent(b), l: percent(c) })));
  if (value.startsWith('hsv') || value.startsWith('hsb')) return rgbToHex(hsvToRgb({ h: a, s: percent(b), v: percent(c) }));
  if (!/^(rgba?\s*\()?[\d\s.,%;/()-]*\)?$/.test(value)) return undefined;
  if ([a, b, c].some(part => part < 0 || part > 255)) return undefined;
  // Three numbers all within 0..1 with a decimal point: a float colour.
  const floats = [a, b, c].every(part => part <= 1) && /\d\.\d/.test(value);
  return rgbToHex(floats ? { r: a * 255, g: b * 255, b: c * 255 } : { r: a, g: b, b: c });
}
