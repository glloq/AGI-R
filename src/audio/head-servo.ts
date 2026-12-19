/**
 * SONS-7 (greg, 2026-12-19) : the head's servos, one per axis (turning, looking up or down).
 * SONS-7d (22 h 59, « un son plus sourd […] comme un petit choc mécanique qui se répète en fonction
 * de la vitesse de rotation de la tête ; éviter les bruits aigus ») : no whine any more, but a train
 * of small, low, muffled mechanical knocks, repeated faster as the head turns faster (SONS-7b), and
 * faster still on a long fast sweep. A few numbers and pure functions; the knocks are played in
 * `sound-player.ts`.
 */

export const SERVO = {
  /** Below this angular speed (rad/s) an axis is still (the damped tail of a move). */
  quiet: 0.12,
  /** Knocks per second for the slowest move and for a fast one; a long sweep adds `sweep` after `long` s. */
  slow: 5,
  fast: 24,
  sweep: 0.25,
  long: 0.6,
  /** Angular speed (rad/s) of a fast move. */
  full: 3,
  /** Loudness share of the slowest move (a fast one is at 1). */
  soft: 0.55,
  /** Pitch of a knock's body (Hz) on a slow move and on a fast one (SONS-7e : « pas aussi grave »); the second axis a little lower. */
  body: 230,
  bodyFast: 310,
  second: 0.82,
  /** How far the body's pitch drops during a knock, and how long a knock lasts (s). */
  drop: 0.6,
  seconds: 0.055,
  /** Loudness of a knock, and of its noise (the gears' contact), muffled under `muffle` Hz. */
  gain: 0.06,
  contact: 0.35,
  muffle: 1200,
} as const;

export type ServoAxis = 0 | 1;

/**
 * What one axis's servo plays at an angular speed (rad/s) after moving `moving` seconds without a
 * stop: its knocks per second (0 when still), their pitch (Hz) and loudness share. Slow: sparse,
 * soft knocks; fast: a quick, louder train; a long fast sweep quicker still.
 */
export function servoVoice(rate: number, axis: ServoAxis, moving = 0) {
  const speed = Math.abs(rate);
  if (!(speed >= SERVO.quiet)) return { ticks: 0, pitch: 0, level: 0 };
  const pace = Math.sqrt(Math.min(1, speed / SERVO.full));
  const sweep = 1 + SERVO.sweep * pace * Math.min(1, Math.max(0, moving) / SERVO.long);
  const ticks = (SERVO.slow + (SERVO.fast - SERVO.slow) * pace) * sweep;
  const pitch = (SERVO.body + (SERVO.bodyFast - SERVO.body) * pace) * (axis ? SERVO.second : 1);
  return { ticks, pitch, level: SERVO.soft + (1 - SERVO.soft) * pace };
}

/** Times how long each axis has been moving without a stop (a long sweep knocks faster). */
export class ServoSweep {
  private readonly moving: [number, number] = [0, 0];

  step(rates: readonly [number, number], seconds: number) {
    return ([0, 1] as const).map(axis => {
      this.moving[axis] = Math.abs(rates[axis]) >= SERVO.quiet ? this.moving[axis] + seconds : 0;
      return servoVoice(rates[axis], axis, this.moving[axis]);
    }) as [ReturnType<typeof servoVoice>, ReturnType<typeof servoVoice>];
  }
}

/** The angular speed (rad/s) of an axis from its change over a tick. */
export function axisRate(delta: number, seconds: number) {
  return seconds > 0 ? Math.abs(delta) / seconds : 0;
}

/**
 * Advances an axis's knock phase by `seconds` at `ticks` per second: the knocks due in that time,
 * as offsets (s) from its start, and the phase left. A new move knocks at once.
 */
export function servoKnocks(phase: number, ticks: number, seconds: number) {
  if (!(ticks > 0) || !(seconds > 0)) return { at: [] as number[], phase: 1 };
  const at: number[] = [];
  let next = (1 - Math.min(1, Math.max(0, phase))) / ticks;
  while (next <= seconds && at.length < 8) {
    at.push(next);
    next += 1 / ticks;
  }
  const left = 1 - (next - seconds) * ticks;
  return { at, phase: Math.max(0, left) };
}
