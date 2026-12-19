/**
 * SONS-7 (greg, 2026-12-19 2 h 04 à 2 h 13) : the head's servos, one per axis (turning, looking up
 * or down), heard like a real hobby servo: no repeated note, but the high continuous whine of its
 * tiny motor and gears, spinning up fast to a plateau as soon as the axis moves, holding there, and
 * winding down when it stops (« ça monte assez vite en tours jusqu'à un palier »). A few numbers and
 * pure functions; the voices are in `sound-player.ts`.
 */

export const SERVO = {
  /** Below this angular speed (rad/s) an axis is still (the damped tail of a move). */
  quiet: 0.12,
  /** The motor's pitch (Hz): where it starts from, its plateau, and how much a fast move adds. */
  start: 380,
  plateau: 1500,
  fast: 0.12,
  /** Angular speed (rad/s) of a fast move. */
  full: 2.5,
  /** The second axis a little higher. */
  second: 1.12,
  /** Spin-up to the plateau and wind-down (time constants, s); the fade a little slower. */
  spinUp: 0.035,
  spinDown: 0.07,
  fade: 0.09,
  /** Loudness of the whine, and the share of the gears' grind (noise around `grind` × the pitch). */
  gain: 0.014,
  grind: 3,
  grindShare: 0.8,
  grindQ: 3,
  /** Low-pass over the whine (Hz): bright but not piercing. */
  bright: 7000,
} as const;

export type ServoAxis = 0 | 1;

/** The pitch (Hz) of one axis's servo at an angular speed; 0 when the axis is still. */
export function servoPitch(rate: number, axis: ServoAxis) {
  const speed = Math.abs(rate);
  if (!(speed >= SERVO.quiet)) return 0;
  return SERVO.plateau * (1 + SERVO.fast * Math.min(1, speed / SERVO.full)) * (axis ? SERVO.second : 1);
}

/** The angular speed (rad/s) of an axis from its change over a tick. */
export function axisRate(delta: number, seconds: number) {
  return seconds > 0 ? Math.abs(delta) / seconds : 0;
}
