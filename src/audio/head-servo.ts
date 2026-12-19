/**
 * SONS-7 (greg, 2026-12-19 2 h 04 : « des clacs haute fréquence d'une note relativement aiguë, qui
 * accélèrent/ralentissent avec la rotation de la tête sur un axe ; 2 axes pour la tête ; comme le
 * bruit actuel » — the track clatter he kept ; 2 h 07 : « fréquence beaucoup plus élevée, comme un
 * vrai servo ») : each axis of the head (turn, look up or down) has its servo rattling over its gear
 * teeth, a fast train of tiny high pings, as fast as the head turns on that axis. Like the tracks'
 * clatter, one looped sample per axis whose rate follows the speed (a real servo's whine rises with
 * it too). A few numbers and pure functions; the voices are in `sound-player.ts`.
 */

export const SERVO = {
  /** Teeth per radian: clicks heard for each radian the head turns on an axis. */
  teeth: 90,
  /** Below this angular speed (rad/s) an axis is still (the damped tail of a move). */
  quiet: 0.12,
  /** Clicks per second at the slowest audible move, and at most. */
  fewest: 40,
  most: 320,
  /** Clicks in the shared sample (one second long at rate 1), and their note (Hz). */
  clicks: 120,
  note: 2600,
  /** The second axis a little higher. */
  second: 1.18,
  /** One click's length (s). */
  seconds: 0.005,
  /** Loudness of an axis at full speed, and at the slowest move. */
  gain: 0.05,
  low: 0.45,
  /**
   * Spin-up and spin-down (greg 2 h 08 : « un effet montée/descente en vitesse avec la fréquence ») :
   * the rattle's speed climbs and falls in these times (s), and when the head stops it winds down
   * to `idle` while fading a little slower, so the descent is heard.
   */
  spinUp: 0.09,
  spinDown: 0.12,
  fade: 0.11,
  idle: 0.25,
} as const;

export type ServoAxis = 0 | 1;

/** What one axis plays at an angular speed (rad/s): clicks per second and loudness (0 when still). */
export function servoAxis(rate: number) {
  const speed = Math.abs(rate);
  if (!(speed >= SERVO.quiet)) return { clicks: 0, gain: 0 };
  const clicks = Math.min(SERVO.most, Math.max(SERVO.fewest, speed * SERVO.teeth));
  const level = (clicks - SERVO.fewest) / (SERVO.most - SERVO.fewest);
  return { clicks, gain: SERVO.gain * (SERVO.low + (1 - SERVO.low) * level) };
}

/** The playback rate of the shared click sample for `clicks` per second (the second axis a little higher). */
export function servoRate(clicks: number, axis: ServoAxis) {
  return Math.max(0.2, clicks / SERVO.clicks) * (axis ? SERVO.second : 1);
}

/** The angular speed (rad/s) of an axis from its change over a tick. */
export function axisRate(delta: number, seconds: number) {
  return seconds > 0 ? Math.abs(delta) / seconds : 0;
}

/**
 * The shared click train (SONS-7): `SERVO.clicks` tiny pings over one second at `rate`, each a few
 * milliseconds of a high note decaying, a little uneven in time and height. Deterministic, made once.
 */
export function servoSamples(rate: number): Float32Array {
  const frames = Math.ceil(rate);
  const data = new Float32Array(frames);
  let seed = 97531;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const length = Math.ceil(rate * SERVO.seconds);
  for (let click = 0; click < SERVO.clicks; click++) {
    const at = Math.floor((click + (next() - 0.5) * 0.3) / SERVO.clicks * frames + frames) % frames;
    const height = 0.6 + 0.4 * next();
    for (let i = 0; i < length; i++) {
      data[(at + i) % frames]! += Math.sin(2 * Math.PI * SERVO.note * i / rate) * height * Math.exp(-i / (length / 4));
    }
  }
  return data;
}
