/**
 * The electric motors of R-01's tracks (SONS-1, note 59 of greg): what is heard first when the robot
 * drives, before the rub of the tracks on the floor. One small voice per track (a buzzing tone
 * through a low-pass), its pitch and loudness following that track's own speed: turning on the spot
 * makes the two tracks sing apart, a track running backwards sounds a little lower and rougher.
 * A few numbers, nothing downloaded.
 */

/** Half the distance between the two tracks (m): a turn speeds one up and slows the other. */
export const TRACK_HALF_GAUGE = 0.16;

export const MOTOR = {
  /** Pitch at rest and what full speed adds (Hz). */
  base: 70,
  span: 190,
  /** Loudness of one motor at full speed (the floor's rub stays under it). */
  gain: 0.075,
  /** Speed of a track (m/s) at which its motor is at its loudest and highest. */
  full: 1.2,
  /** Below this speed (m/s) a motor is silent. */
  quiet: 0.03,
  /** Backwards: the pitch drops by this factor and the filter closes (a rougher grumble). */
  reverse: 0.86,
  /** Filter of the buzz: its centre is this many times the pitch, closed further backwards. */
  bright: 4,
  brightReverse: 2.6,
} as const;

/** The speeds of the left and right tracks (m/s) from the robot's speed and turn rate (left positive). */
export function trackSpeeds(wheel: number, turn: number, half = TRACK_HALF_GAUGE): [number, number] {
  return [wheel - turn * half, wheel + turn * half];
}

/** What one motor plays at a track speed: loudness, pitch (Hz), filter centre (Hz), backwards or not. */
export function motorLevel(speed: number, boost = false) {
  const pace = Math.abs(speed);
  const reverse = speed < 0;
  if (pace < MOTOR.quiet) return { gain: 0, pitch: MOTOR.base, cutoff: MOTOR.base * MOTOR.bright, reverse, level: 0 };
  const level = Math.min(1, pace / MOTOR.full);
  // The boost (Maj) pushes the motors a little further: higher, not much louder.
  const pitch = (MOTOR.base + MOTOR.span * Math.sqrt(level) * (boost ? 1.25 : 1)) * (reverse ? MOTOR.reverse : 1);
  return { gain: MOTOR.gain * (0.35 + 0.65 * level), pitch, cutoff: pitch * (reverse ? MOTOR.brightReverse : MOTOR.bright), reverse, level };
}
