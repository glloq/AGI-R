import * as z from 'zod/mini';

/**
 * Light language of a level (`room.settings.lightLanguage`, schema v23, ADR 0045 § 3 and
 * docs/engine/24). Pure data and functions; presentation only: nothing here changes what a
 * sensor reads or how a puzzle is solved.
 *
 * - Night glow: the indicator of a control the player operates keeps a faint glow of its own
 *   colour while it is off, so a control can be found in a dark room. What must be found
 *   (markings, hidden clues) never glows.
 * - Blink: the indicator of a control whose state is temporary (a timed button while its delay
 *   runs) blinks on a clock shared by every indicator.
 */
/** No glow unless the author sets one (lot GR-5a, docs/61: only the author makes a thing visible in the dark). */
export const NIGHT_GLOW = { min: 0, max: 0.3, step: 0.01, default: 0 } as const;

export const lightLanguageSchema = z.strictObject({
  /** Emissive share of the entity's colour on the idle indicator of an operated control (0: none). */
  nightGlow: z.optional(z.number().check(z.gte(NIGHT_GLOW.min), z.lte(NIGHT_GLOW.max))),
  /** `false`: the indicator of a temporary state stays steady. */
  blink: z.optional(z.boolean()),
});
export type LightLanguage = z.infer<typeof lightLanguageSchema>;

export const nightGlow = (language?: LightLanguage) => language?.nightGlow ?? NIGHT_GLOW.default;
export const blinks = (language?: LightLanguage) => language?.blink ?? true;

/**
 * Black floor: the lowest ambience recommended for a dark room. Under it, what no lamp reaches is
 * plain black and the volumes of the room cannot be told apart (a check of the level, never a clamp).
 */
export const BLACK_FLOOR = 0.03;

/** Emissive share of an indicator that is on (the value the engine has always used). */
export const ACTIVE_GLOW = 0.65;

/**
 * Common clock of every blinking indicator: one period per second, lit during its first half.
 * Read from simulation time, so every indicator switches in the same frame, a paused game stops
 * blinking and a replay shows the same image. Two renders per second at most are due to it.
 */
export const BLINK_HZ = 1;
export const blinkPhase = (seconds: number) => Math.floor(seconds * 2 * BLINK_HZ);
export const blinkOn = (seconds: number) => blinkPhase(seconds) % 2 === 0;

/**
 * Colours the Studio proposes for indicators (never imposed: the colour an author gives an
 * entity is the one drawn). Cyan is R-01's own (head lamp, eyes), green what is validated
 * (the battery gauge), amber what is operated, red a fault.
 */
export const LANGUAGE_COLORS = [
  { id: 'robot', label: 'R-01', color: '#7fe8ff' },
  { id: 'valid', label: 'Validé', color: '#5df08f' },
  { id: 'control', label: 'Manipulable', color: '#ffb84d' },
  { id: 'fault', label: 'Défaut', color: '#ff5d5d' },
] as const;
