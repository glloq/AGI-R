/**
 * Positions of a part moved by a number (docs/35, SN-1): a mirror, lens, splitter or prism turns
 * (degrees), a diaphragm opens and a slider travels (percent). The part decides how it moves; the
 * lever or crank only says which step it is on (1, 2, 3…).
 *
 * - regular: step `n` is at `start + (n − 1) × step` (any number, even 0 or beyond the last step);
 * - table: step `n` is at `table[n − 1]`, the nearest end below 1 or past the last one, and a
 *   number between two steps takes the nearest step.
 */
export type Positions = { start: number; step: number } | { table: number[] };

export function positionAt(positions: Positions, n: number): number {
  if ('table' in positions) {
    const index = Math.min(positions.table.length - 1, Math.max(0, Math.round(n) - 1));
    return positions.table[index]!;
  }
  return positions.start + (n - 1) * positions.step;
}

/** Default positions of a new part: 15° per step from 0° (turning parts), 50 % per step from 0 % (slider), open (diaphragm). */
export const defaultPositions = {
  turn: { start: 0, step: 15 },
  slide: { start: 0, step: 50 },
  open: { start: 100, step: 0 },
} as const;

/**
 * The shortest exact description of positions given as values by step (1, 2, …): regular when
 * the steps are evenly spaced (within 1e-9), otherwise a table.
 */
export function describePositions(values: readonly number[]): Positions {
  const clean = values.map(value => Number(value.toFixed(9)));
  if (clean.length === 1) return { start: clean[0]!, step: 0 };
  const step = Number((clean[1]! - clean[0]!).toFixed(9));
  const regular = clean.every((value, index) => Math.abs(value - (clean[0]! + index * step)) < 1e-9);
  return regular ? { start: clean[0]!, step } : { table: clean };
}

/** Readable summary: « 0°, puis 15° par cran » or « 0°, 40°, −10° ». */
export function positionsText(positions: Positions, unit: '°' | '%') {
  const value = (number: number) => `${Number(number.toFixed(2)).toString().replace('.', ',').replace('-', '−')}${unit}`;
  if ('table' in positions) return positions.table.map(value).join(', ');
  return positions.step === 0 ? `${value(positions.start)} à tous les crans` : `${value(positions.start)}, puis ${value(positions.step)} par cran`;
}

/** Degrees of an angle in radians. */
export const degreesOf = (radians: number) => radians * 180 / Math.PI;

/**
 * Positions of a part that turns exactly as the detents of a lever used to turn it (before v16 a
 * part took the lever's angle as its own): step n of the lever puts the part at detent n.
 */
export function positionsOfDetents(detents: readonly number[], factor = 1): Positions {
  return describePositions(detents.map(angle => degreesOf(angle * factor)));
}

/**
 * Notches typed by the author: numbers in percent separated by spaces, commas or semicolons (a
 * decimal comma between digits is kept). Empty: no notches. A reason when it cannot be read.
 */
export function readNotches(text: string): Positions | undefined | string {
  const tokens = text.replace(/(\d),(\d)/g, '$1.$2').split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) return undefined;
  const values = tokens.map(Number);
  if (values.some(value => !Number.isFinite(value) || Math.abs(value) > 100000)) return 'Crans : des nombres en %, séparés par des espaces (ex. 0 50 100).';
  if (values.length > 32) return 'Crans : 32 au plus.';
  return describePositions(values);
}
