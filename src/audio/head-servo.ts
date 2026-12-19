/**
 * SONS-7 (greg, 2026-12-19 2 h 04 : « des clacs haute fréquence d'une note relativement aiguë, qui
 * accélèrent/ralentissent avec la rotation de la tête sur un axe ; 2 axes pour la tête ; comme le
 * bruit actuel » — the track clatter he kept) : each axis of the head (turn, look up or down) has
 * its servo ticking over its gear teeth, one short high ping per tooth, as fast as the head turns
 * on that axis. Each axis its own note. A few numbers and pure functions; the pings are played by
 * `sound-player.ts`.
 */

export const SERVO = {
  /** Teeth per radian: clicks heard for each radian the head turns on an axis. */
  teeth: 14,
  /** Below this angular speed (rad/s) an axis is still (the damped tail of a move): no click. */
  quiet: 0.12,
  /** Most clicks per second on one axis (a fast flick stays a rattle, not a buzz). */
  most: 45,
  /** The note of each axis (Hz): turning (yaw), looking up or down (pitch). */
  notes: [1900, 2350] as readonly [number, number],
  /** One click: length (s), loudness, the share of a short noise tick at its start. */
  seconds: 0.018,
  gain: 0.035,
  tick: 0.35,
} as const;

export type ServoAxis = 0 | 1;

/**
 * Counts the teeth passing on one axis of the head: `step` returns the moments (s from the start
 * of the tick) of the clicks heard during a tick, as many as teeth went by.
 */
export class ServoTeeth {
  private phase = 0.999;

  step(delta: number, seconds: number): number[] {
    if (!(seconds > 0)) return [];
    const rate = Math.abs(delta) / seconds;
    if (rate < SERVO.quiet) {
      // At rest the next move clicks at once.
      this.phase = 0.999;
      return [];
    }
    const per = Math.min(SERVO.most, rate * SERVO.teeth);
    const start = this.phase;
    this.phase += per * seconds;
    const clicks: number[] = [];
    for (let tooth = Math.floor(start) + 1; tooth <= Math.floor(this.phase); tooth++) clicks.push((tooth - start) / per);
    this.phase %= 1;
    return clicks;
  }
}
