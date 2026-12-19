/**
 * SONS-7 (greg, 2026-12-19 2 h 04 à 2 h 13) : the head's servos, one per axis (turning, looking up
 * or down), heard like a real hobby servo: no repeated note, but the high continuous whine of its
 * tiny motor and gears, spinning up fast to a plateau as soon as the axis moves, holding there, and
 * winding down when it stops (« ça monte assez vite en tours jusqu'à un palier »).
 * SONS-7c (22 h 30, « trop agressif type perceuse, plus doux/moins aigu ») : a rounder triangle hum,
 * about an octave and a half lower, gently filtered, with little grind. A few numbers and pure
 * functions; the voices are in `sound-player.ts`.
 */

export const SERVO = {
  /** Below this angular speed (rad/s) an axis is still (the damped tail of a move). */
  quiet: 0.12,
  /**
   * The motor's pitch (Hz): where it starts from, then (SONS-7b, greg 2026-12-19 22 h 24 : « modulé
   * en fonction de la vitesse de rotation ») its plateau for the slowest move and for a fast one,
   * and what a long sweep adds once it has run `long` seconds.
   */
  start: 220,
  slow: 380,
  plateau: 950,
  sweep: 0.22,
  long: 0.6,
  /** Angular speed (rad/s) of a fast move. */
  full: 3,
  /** Loudness share of the slowest move (a fast one is at 1). */
  soft: 0.45,
  /** The second axis a little higher. */
  second: 1.12,
  /** Spin-up to the plateau and wind-down (time constants, s); the fade a little slower. */
  spinUp: 0.06,
  spinDown: 0.1,
  fade: 0.12,
  /** Loudness of the whine, and the share of the gears' grind (noise around `grind` × the pitch). */
  gain: 0.02,
  grind: 2,
  grindShare: 0.2,
  grindQ: 1.5,
  /** Low-pass over the whine (Hz): SONS-7c (greg 22 h 30 : « trop agressif type perceuse ») muffled, soft. */
  bright: 2200,
} as const;

export type ServoAxis = 0 | 1;

/**
 * What one axis's servo plays at an angular speed (rad/s) after moving `moving` seconds without a
 * stop: its pitch (Hz, 0 when still) and loudness share. Slow, low and soft; fast, high and loud;
 * a long fast sweep climbs higher still.
 */
export function servoVoice(rate: number, axis: ServoAxis, moving = 0) {
  const speed = Math.abs(rate);
  if (!(speed >= SERVO.quiet)) return { pitch: 0, level: 0 };
  const pace = Math.sqrt(Math.min(1, speed / SERVO.full));
  const sweep = 1 + SERVO.sweep * pace * Math.min(1, Math.max(0, moving) / SERVO.long);
  const pitch = (SERVO.slow + (SERVO.plateau - SERVO.slow) * pace) * sweep * (axis ? SERVO.second : 1);
  return { pitch, level: SERVO.soft + (1 - SERVO.soft) * pace };
}

/** Times how long each axis has been moving without a stop (a long sweep climbs higher). */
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
