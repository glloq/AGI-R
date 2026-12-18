/**
 * The electric motors of R-01's tracks (SONS-1, note 59 of greg): what is heard first when the robot
 * drives, before the rub of the tracks on the floor. One small voice per track, its pitch and
 * loudness following that track's own speed: turning on the spot makes the two tracks sing apart,
 * a track running backwards sounds a little lower.
 * SONS-2 (greg, 2026-12-18: « moteur de drone bien trop agressif ») : the voice is now a small toy
 * motor, a soft rounded whine (a triangle through a gentle low-pass, no resonance), higher and
 * quieter, the two motors almost in tune so they no longer beat like propellers.
 * A few numbers, nothing downloaded.
 */

/** Half the distance between the two tracks (m): a turn speeds one up and slows the other. */
export const TRACK_HALF_GAUGE = 0.16;

export const MOTOR = {
  /** The wave of a motor: a triangle, round, where a saw buzzed (SONS-2). */
  wave: 'triangle' as OscillatorType,
  /** Pitch at rest and what full speed adds (Hz): the whine of a small toy motor. */
  base: 150,
  span: 230,
  /** Loudness of one motor at full speed (the floor's rub stays under it). */
  gain: 0.045,
  /** Speed of a track (m/s) at which its motor is at its loudest and highest. */
  full: 1.2,
  /** Below this speed (m/s) a motor is silent. */
  quiet: 0.03,
  /** Backwards: the pitch drops by this factor and the filter closes a little. */
  reverse: 0.9,
  /** Filter of the whine: its centre is this many times the pitch, closed further backwards. */
  bright: 3,
  brightReverse: 2.3,
  /** Resonance of the filter: none, so no nasal peak (SONS-2, was 2,2). */
  q: 0.7,
  /** The two motors a hair apart (cents): alive, without the drone's beating (was 7). */
  detune: 2,
  /**
   * The crackle of the brushes and the rub of the gears (SONS-2b, greg: « un petit bruit de
   * grésillement/frottement roulement »): a sparse crackle under each motor, its share of the
   * motor's loudness, and its filter's centre as a multiple of the pitch (and its bounds, Hz).
   */
  grit: 0.55,
  gritBright: 7,
  gritLow: 1200,
  gritHigh: 3200,
  /** Clicks of the crackle per second (the rest a faint hiss). */
  crackles: 900,
} as const;

/** The speeds of the left and right tracks (m/s) from the robot's speed and turn rate (left positive). */
export function trackSpeeds(wheel: number, turn: number, half = TRACK_HALF_GAUGE): [number, number] {
  return [wheel - turn * half, wheel + turn * half];
}

/** What one motor plays at a track speed: loudness, pitch (Hz), filter centre (Hz), backwards or not. */
export function motorLevel(speed: number, boost = false) {
  const pace = Math.abs(speed);
  const reverse = speed < 0;
  if (pace < MOTOR.quiet) return { gain: 0, pitch: MOTOR.base, cutoff: MOTOR.base * MOTOR.bright, reverse, level: 0, grit: 0, gritCentre: MOTOR.gritLow };
  const level = Math.min(1, pace / MOTOR.full);
  // The boost (Maj) pushes the motors a little further: higher, not much louder.
  const pitch = (MOTOR.base + MOTOR.span * Math.sqrt(level) * (boost ? 1.25 : 1)) * (reverse ? MOTOR.reverse : 1);
  const gain = MOTOR.gain * (0.35 + 0.65 * level);
  const gritCentre = Math.min(MOTOR.gritHigh, Math.max(MOTOR.gritLow, pitch * MOTOR.gritBright));
  // The crackle grows a little faster than the whine: barely there when creeping, alive at speed.
  return { gain, pitch, cutoff: pitch * (reverse ? MOTOR.brightReverse : MOTOR.bright), reverse, level, grit: gain * MOTOR.grit * (0.4 + 0.6 * level), gritCentre };
}

/**
 * The crackle under a motor (SONS-2b): sparse clicks of random height over a faint hiss, `seconds`
 * long at `rate`. Deterministic (a fixed seed), made once and shared by the two motors.
 */
export function crackleSamples(rate: number, seconds = 0.5, clicks: number = MOTOR.crackles): Float32Array {
  const frames = Math.ceil(rate * seconds);
  const data = new Float32Array(frames);
  const chance = clicks / rate;
  let seed = 7654321;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < frames; i++) {
    const hiss = (next() * 2 - 1) * 0.12;
    data[i] = next() < chance ? (next() * 2 - 1) * (0.5 + next() * 0.5) : hiss;
  }
  return data;
}
