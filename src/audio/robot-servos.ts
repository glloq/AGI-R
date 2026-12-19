/**
 * SONS-6 (greg, 2026-12-18: « bruits de servomoteur pour les mouvements ») : R-01's servos, heard
 * while they move and not only when a gesture starts. A few numbers and pure functions: the voice
 * itself is in `sound-player.ts`, nothing downloaded.
 *
 * - The head's servo whines as long as the head turns, looks up or down or leans: higher and louder
 *   the faster it goes, with the buzz of its gears (two tones a few hertz apart), and a small tick
 *   when it stops on its position.
 * - The humanoid's legs: a short servo chirp at each step while it moves, left and right a little
 *   apart, quicker the faster it goes.
 */

export const SERVO = {
  /** Pitch of the whine at the slowest audible sweep, and what full speed adds (Hz). */
  base: 520,
  span: 780,
  /** Angular speed (rad/s) at which the servo is at its loudest and highest. */
  full: 3,
  /** Below this angular speed (rad/s) the servo is silent (the damped tail of a sweep). */
  quiet: 0.2,
  /** Loudness at full speed (under the track motors). */
  gain: 0.032,
  /** The gears' buzz: the second tone this many hertz above the first. */
  buzz: 34,
  /** Band-pass of the whine: its centre this many times the pitch, its resonance. */
  bright: 2.1,
  q: 2.4,
  /** Time constants (s): the whine follows the head quickly, dies a little slower. */
  attack: 0.025,
  release: 0.07,
  /** A sweep this long (s) at least ends with a tick when the servo stops on its position. */
  tickAfter: 0.12,
  /** The tick: a short burst of filtered noise. */
  tickGain: 0.11,
  tickCentre: 2600,
  tickSeconds: 0.03,
} as const;

/** What the head servo plays at an angular speed (rad/s): loudness, pitch, band-pass centre. */
export function servoLevel(rate: number) {
  const speed = Math.abs(rate);
  if (!(speed >= SERVO.quiet)) return { gain: 0, pitch: SERVO.base, centre: SERVO.base * SERVO.bright, level: 0 };
  const level = Math.min(1, speed / SERVO.full);
  const pitch = SERVO.base + SERVO.span * Math.sqrt(level);
  return { gain: SERVO.gain * (0.4 + 0.6 * level), pitch, centre: pitch * SERVO.bright, level };
}

/** The angular speed of the head (rad/s) from one tick's change of aim (yaw, pitch, roll) and neck (m). */
export function headRate(aimDelta: readonly number[], neckDelta: number, seconds: number) {
  if (!(seconds > 0)) return 0;
  // The neck slides: 10 cm/s heard like one radian a second.
  const turn = Math.hypot(...aimDelta.map(value => value || 0), (neckDelta || 0) * 10);
  return turn / seconds;
}

/**
 * Follows the head servo from tick to tick: says when a sweep long enough ends (`'tick'`), so the
 * servo clicks on its position once, not at every jitter.
 */
export class ServoWatch {
  private moving = 0;

  step(rate: number, seconds: number): 'tick' | undefined {
    if (Math.abs(rate) >= SERVO.quiet) {
      this.moving += seconds;
      return undefined;
    }
    const long = this.moving >= SERVO.tickAfter;
    this.moving = 0;
    return long ? 'tick' : undefined;
  }

  reset() { this.moving = 0; }
}

export const STRIDE = {
  /** Steps per second when the humanoid barely moves, and at full speed (m/s below). */
  slow: 1.4,
  fast: 3.2,
  full: 1.2,
  /** Below this speed (m/s) the legs are still. */
  quiet: 0.05,
  /** The chirp of a step: pitch from and to (Hz), length (s), loudness; the right leg a little higher. */
  from: 620,
  to: 1050,
  seconds: 0.11,
  gain: 0.05,
  right: 1.06,
} as const;

/**
 * The humanoid's legs: counts its steps from its speed. `step` returns the leg that steps this
 * tick (0 left, 1 right), at most one a tick.
 */
export class StrideWatch {
  private phase = 1;
  private leg: 0 | 1 = 1;

  step(speed: number, seconds: number): 0 | 1 | undefined {
    const pace = Math.abs(speed);
    if (pace < STRIDE.quiet) {
      // Standing still: the next move starts with a step at once.
      this.phase = 1;
      return undefined;
    }
    const level = Math.min(1, pace / STRIDE.full);
    this.phase += seconds * (STRIDE.slow + (STRIDE.fast - STRIDE.slow) * level);
    if (this.phase < 1) return undefined;
    this.phase %= 1;
    this.leg = this.leg ? 0 : 1;
    return this.leg;
  }

  reset() { this.phase = 1; this.leg = 1; }
}
