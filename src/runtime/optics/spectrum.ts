import type { spectrum } from '../../content/room';
import type * as z from 'zod/mini';

/** Light colour as three transmissions or intensities, 0..1 per channel (red, green, blue). */
export type Rgb = readonly [number, number, number];
export type SpectrumName = z.infer<typeof spectrum>;

export const SPECTRA: Record<SpectrumName, Rgb> = {
  red: [1, 0, 0], green: [0, 1, 0], blue: [0, 0, 1],
  yellow: [1, 1, 0], magenta: [1, 0, 1], cyan: [0, 1, 1], white: [1, 1, 1],
};

/** Below this, a channel carries no light (filters multiply, receivers compare channel sets). */
export const DARK = 1e-3;

export const multiply = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
export const isDark = (rgb: Rgb) => rgb[0] <= DARK && rgb[1] <= DARK && rgb[2] <= DARK;
/** The lit channels as a set (bit 1 red, 2 green, 4 blue). */
export const channels = (rgb: Rgb) => (rgb[0] > DARK ? 1 : 0) | (rgb[1] > DARK ? 2 : 0) | (rgb[2] > DARK ? 4 : 0);
/** A receiver tuned to `name` reacts when exactly its channels are lit. */
export const matches = (rgb: Rgb, name: SpectrumName) => channels(rgb) === channels(SPECTRA[name]);
