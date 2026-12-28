/**
 * Interpolations of the animation workshop: pure functions of a share (0..1), no state, no
 * allocation on the scalar paths. Shared by the simulation, the view and the Studio curves.
 */
export const easings = ['step', 'linear', 'ease-in', 'ease-out', 'ease-in-out', 'smoothstep', 'sine', 'bounce', 'elastic'] as const;
export type Easing = typeof easings[number];
/**
 * A curve drawn by the author (docs/227): its points `[share of the time, share of the way]`
 * between the start (0, 0) and the end (1, 1), which are not written; times strictly increasing.
 */
export type DrawnCurve = [t: number, v: number][];
export type EaseShape = Easing | DrawnCurve;
/** `points` at most; the way may go before the start (`low`) or past the end (`high`). */
export const DRAWN = { points: 16, low: -1, high: 2 } as const;

export const easingLabels: Record<Easing, string> = {
  step: 'Palier', linear: 'Linéaire', 'ease-in': 'Accélération', 'ease-out': 'Décélération', 'ease-in-out': 'Accélération puis décélération',
  smoothstep: 'Adouci', sine: 'Sinusoïdal', bounce: 'Rebond', elastic: 'Élastique',
};

function bounce(t: number) {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
}

/**
 * The drawn curve at `t`: through every point, and never beyond two neighbours (Fritsch-Carlson),
 * so a value the author did not draw never shows up. Nothing is allocated.
 */
function drawn(points: DrawnCurve, t: number): number {
  const time = (index: number) => (index < 0 ? 0 : points[index]?.[0] ?? 1);
  const value = (index: number) => (index < 0 ? 0 : points[index]?.[1] ?? 1);
  /** Slope of the chord that ends at point `index`. */
  const chord = (index: number) => (value(index) - value(index - 1)) / (time(index) - time(index - 1));
  const slope = (index: number) => {
    if (index < 0) return chord(0);
    const before = chord(index);
    if (index >= points.length) return before;
    const after = chord(index + 1);
    return before * after <= 0 ? 0 : 2 * before * after / (before + after);
  };
  let end = 0;
  while (end < points.length && points[end]![0] <= t) end++;
  const span = time(end) - time(end - 1);
  const s = (t - time(end - 1)) / span;
  const from = value(end - 1), way = value(end) - from;
  const a = slope(end - 1) * span, b = slope(end) * span;
  return from + s * (a + s * (3 * way - 2 * a - b + s * (a + b - 2 * way)));
}

/** Eased share of a segment: 0 at its start, 1 at its end (`step` holds the start value until the end). */
export function ease(kind: EaseShape, t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (typeof kind === 'object') return drawn(kind, t);
  switch (kind) {
    case 'step': return 0;
    case 'linear': return t;
    case 'ease-in': return t * t * t;
    case 'ease-out': return 1 - (1 - t) ** 3;
    case 'ease-in-out': return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    case 'smoothstep': return t * t * (3 - 2 * t);
    case 'sine': return (1 - Math.cos(Math.PI * t)) / 2;
    case 'bounce': return bounce(t);
    case 'elastic': return 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
  }
}

/**
 * The curve of an interpolation as an SVG path in a `width` × `height` box: time runs to the
 * right, the value goes up. `y0` and `y1` are the heights of the start and end values, so a
 * drawing can show them as lines and an overshoot (« Élastique ») reads above the end line.
 */
export function easingPath(kind: EaseShape, width: number, height: number, pad = 2): { readonly d: string; readonly y0: number; readonly y1: number } {
  const samples = 48;
  const values = Array.from({ length: samples + 1 }, (_, index) => ease(kind, index / samples));
  const low = Math.min(0, ...values);
  const high = Math.max(1, ...values);
  const x = (share: number) => Number((pad + share * (width - 2 * pad)).toFixed(1));
  const y = (value: number) => Number((height - pad - (value - low) / (high - low) * (height - 2 * pad)).toFixed(1));
  // A step holds the start value, then jumps: two straight strokes, not a slope between two samples.
  const d = kind === 'step' ? `M${x(0)} ${y(0)}H${x(1)}V${y(1)}` : values.map((value, index) => `${index ? 'L' : 'M'}${x(index / samples)} ${y(value)}`).join('');
  return { d, y0: y(0), y1: y(1) };
}

/** How an angle goes from one key to the next: as written, shortest way, or forced direction. */
export const turns = ['raw', 'short', 'cw', 'ccw'] as const;
export type Turn = typeof turns[number];

/** Angle (degrees) at share `t` between two keys, following `turn`. */
export function lerpAngle(from: number, to: number, t: number, turn: Turn = 'raw'): number {
  let delta = to - from;
  if (turn !== 'raw') {
    delta = ((delta % 360) + 540) % 360 - 180;
    if (turn === 'cw' && delta > 0) delta -= 360;
    if (turn === 'ccw' && delta < 0) delta += 360;
  }
  return from + delta * t;
}

type Quaternion = [number, number, number, number];

/** Quaternion of Euler angles in degrees, order XYZ (three.js default). */
function quaternion([x, y, z]: readonly number[]): Quaternion {
  const k = Math.PI / 360;
  const [c1, c2, c3] = [Math.cos(x! * k), Math.cos(y! * k), Math.cos(z! * k)];
  const [s1, s2, s3] = [Math.sin(x! * k), Math.sin(y! * k), Math.sin(z! * k)];
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
}

/** Euler angles in degrees (order XYZ) of a unit quaternion. */
function euler([x, y, z, w]: Quaternion): [number, number, number] {
  const m11 = 1 - 2 * (y * y + z * z);
  const m12 = 2 * (x * y - z * w);
  const m13 = 2 * (x * z + y * w);
  const m22 = 1 - 2 * (x * x + z * z);
  const m23 = 2 * (y * z - x * w);
  const m32 = 2 * (y * z + x * w);
  const m33 = 1 - 2 * (x * x + y * y);
  const deg = 180 / Math.PI;
  const ry = Math.asin(Math.max(-1, Math.min(1, m13)));
  return Math.abs(m13) < 0.9999999
    ? [Math.atan2(-m23, m33) * deg, ry * deg, Math.atan2(-m12, m11) * deg]
    : [Math.atan2(m32, m22) * deg, ry * deg, 0];
}

/** Shortest rotation between two orientations given as Euler degrees (XYZ), at share `t`. */
export function slerpEuler(from: readonly number[], to: readonly number[], t: number): [number, number, number] {
  const a = quaternion(from);
  let b = quaternion(to);
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (dot < 0) {
    b = [-b[0], -b[1], -b[2], -b[3]];
    dot = -dot;
  }
  if (dot > 0.9995) return [0, 1, 2].map(axis => from[axis]! + (to[axis]! - from[axis]!) * t) as [number, number, number];
  const angle = Math.acos(dot);
  const sa = Math.sin((1 - t) * angle) / Math.sin(angle);
  const sb = Math.sin(t * angle) / Math.sin(angle);
  return euler([a[0] * sa + b[0] * sb, a[1] * sa + b[1] * sb, a[2] * sa + b[2] * sb, a[3] * sa + b[3] * sb]);
}

/** `#rrggbb` as a number, read digit by digit: no regular expression, nothing allocated. */
export function hexColor(color: string): number {
  let value = 0;
  for (let index = 1; index < 7; index++) {
    const code = color.charCodeAt(index);
    value = value * 16 + (code <= 57 ? code - 48 : (code | 32) - 87);
  }
  return value;
}

/** `#rrggbb` to 0..255 channels. */
export function channels(color: string): [number, number, number] {
  const value = hexColor(color);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

const DIGITS = [...'0123456789abcdef'].map(digit => digit.charCodeAt(0));

/**
 * Mix of two `#rrggbb` colours at share `t` (per channel, like the room's light colours). Called
 * for every picture of a colour fade: the only thing made is the resulting string, in one piece.
 */
export function lerpColor(from: string, to: string, t: number): string {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const a = hexColor(from);
  const b = hexColor(to);
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const r = Math.round(ar + (((b >> 16) & 255) - ar) * t);
  const g = Math.round(ag + (((b >> 8) & 255) - ag) * t);
  const c = Math.round(ab + ((b & 255) - ab) * t);
  return String.fromCharCode(35, DIGITS[r >> 4]!, DIGITS[r & 15]!, DIGITS[g >> 4]!, DIGITS[g & 15]!, DIGITS[c >> 4]!, DIGITS[c & 15]!);
}

/** Deterministic pseudo-random share (0..1) of an integer pair: same result on every machine. */
export function hash(seed: number, index: number): number {
  let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(index | 0, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
