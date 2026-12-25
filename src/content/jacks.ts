/**
 * A platform on jacks (lot VERINS-1, docs/195): three or six jacks hold its deck, which leans every
 * way while R-01 stands on it. What an author sets; how it moves is in `runtime/jacks.ts`.
 */
export const JACK_MOTIONS = ['still', 'roll', 'pitch', 'swirl', 'waves', 'jolts', 'all'] as const;
export type JackMotion = (typeof JACK_MOTIONS)[number];
export const JACK_MODES = ['always', 'auto', 'signal'] as const;

/** What a control that sends a number chooses: it takes the place of the setting. */
export const JACK_DIALS = ['motion', 'angle', 'pace'] as const;
export type JackDial = (typeof JACK_DIALS)[number];

export interface Jacks {
  /** Six jacks also slide and turn the deck a little (motion `all`). */
  readonly count: 3 | 6;
  readonly motion: JackMotion;
  /** The most it leans, degrees. */
  readonly angle: number;
  /** Seconds of one swing. */
  readonly period: number;
  /** `still`: the side that goes down, degrees (0: the front, −z; 90: the right, +x), turned with the deck. */
  readonly toward?: number | undefined;
  /** `always` at work; `auto`: once R-01 is on it; `signal`: while `on` sends yes. At rest it lies low and flat. */
  readonly mode: (typeof JACK_MODES)[number];
  readonly on?: string | undefined;
  readonly dials?: { readonly [key in JackDial]?: string | undefined } | undefined;
}

export const JACK_ANGLE = [2, 35] as const;
export const JACK_PERIOD = [1, 20] as const;
/** Height of the deck at rest (m): R-01 drives onto it like onto any step. */
export const JACK_LOW = 0.07;
/** Thickness of a deck on jacks, and what stays free under its lowest corner (m). */
const DECK = 0.06;
const CLEAR = 0.02;

/** What each step of a control means: 5° a step, and the seconds of a swing. */
export const JACK_ANGLE_STEP = 5;
export const JACK_PACES = [8, 5, 3, 1.6] as const;

export const JACK_MOTION_LABELS: Readonly<Record<JackMotion, string>> = {
  still: 'Penchée fixe', roll: 'Gauche-droite', pitch: 'Avant-arrière', swirl: 'Tourne', waves: 'Houle', jolts: 'Secousses', all: 'Tous les axes',
};

/** Steepest lean (tangent) before a corner of the deck meets the floor. */
export function steepestLean(width: number, depth: number, height: number, gx: number, gz: number) {
  const length = Math.hypot(gx, gz);
  if (length < 1e-9) return Infinity;
  return Math.max(0, height - DECK - CLEAR) / ((Math.abs(gx) * width + Math.abs(gz) * depth) / 2 / length);
}
/** The angle (degrees) a deck of that size really reaches, whatever its side. */
export const reachedAngle = (width: number, depth: number, height: number) =>
  Math.atan(Math.min(steepestLean(width, depth, height, 1, 0), steepestLean(width, depth, height, 0, 1))) * 180 / Math.PI;
