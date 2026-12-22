import type { MoodPose } from './robot-mood';
import type { RobotMotion } from './world';

/**
 * RIG-16 (greg, 2026-12-22): R-01 gets dizzy after a while spent turning round. While it spins, the
 * head lags behind and leans outwards, the eyes half shut, the hull wobbles more and more; once it
 * stops, the head and the body go on circling, slower and slower, the arms that are out flail for
 * balance, then it shakes its head and is fine again. Turning back the other way unwinds it.
 * Presentation only, on top of the moods: it reads `World.motion`, never holds a key back, never
 * touches the replay or the save. At rest it computes nothing.
 */
const TURN = 2 * Math.PI;
/** Slower than this (rad/s), a turn does not wind it up: an ordinary bend. */
const FAST = 0.8;
/** Dizzy from this many turns, the most dizzy at that many. */
export const DIZZY_TURNS = { from: 1, full: 3 } as const;
/** Not turning, it forgets the turns in about this long (s). */
const FORGET = 2.5;
/** Length of the staggering once stopped (s), a little to very dizzy; the shake of the head at its end. */
export const STAGGER = { least: 1.8, more: 2.2, shake: 0.6 } as const;
/** Driving again, it comes round this many times faster. */
const DRIVING = 3;
/** Own view: the picture leans by this much at most (rad, about 2°): no more, not to make the player sick. */
const EYE_ROLL = 0.035;

const smooth = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

export class Dizziness {
  private last: number | undefined;
  /** Angle turned in a row, left positive (rad). */
  private wound = 0;
  /** How dizzy the spin under way shows, 0 to 1, smoothed. */
  private spin = 0;
  private side = 1;
  private phase = 0;
  private stagger: { at: number; strength: number; seconds: number } | undefined;
  /** Times it staggered hard enough to see birds (their sound, once each). */
  birds = 0;

  get active() {
    return this.spin > 0 || this.stagger !== undefined;
  }

  reset() {
    this.last = this.stagger = undefined;
    this.wound = this.spin = 0;
  }

  update(motion: Pick<RobotMotion, 'turn' | 'forward'>, now: number) {
    const seconds = this.last === undefined ? 0 : Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    const turning = Math.abs(motion.turn) > FAST;
    if (!turning && this.wound === 0 && !this.active) return;
    if (turning) this.wound = Math.max(-DIZZY_TURNS.full * TURN, Math.min(DIZZY_TURNS.full * TURN, this.wound + motion.turn * seconds));
    const turns = Math.abs(this.wound) / TURN;
    const level = smooth((turns - DIZZY_TURNS.from) / (DIZZY_TURNS.full - DIZZY_TURNS.from));
    if (!turning) {
      if (turns > DIZZY_TURNS.from) {
        const strength = Math.max(0.35, level, this.stagger?.strength ?? 0);
        this.stagger = { at: 0, strength, seconds: STAGGER.least + STAGGER.more * strength };
        if (strength > 0.5) this.birds++;
        this.wound = 0;
      } else this.wound = Math.abs(this.wound) < 0.05 ? 0 : this.wound * Math.exp(-seconds / FORGET);
    } else this.side = Math.sign(motion.turn);
    const goal = turning ? level : 0;
    this.spin += (goal - this.spin) * (1 - Math.exp(-seconds * 5));
    if (goal === 0 && this.spin < 0.005) this.spin = 0;
    const stagger = this.stagger;
    if (stagger) {
      stagger.at += seconds * (turning || Math.abs(motion.forward) > 0.1 ? DRIVING : 1);
      if (stagger.at >= stagger.seconds) this.stagger = undefined;
    }
    // Round and round, slower as it comes round.
    this.phase += this.side * seconds * TURN * (stagger ? 1.15 - 0.6 * stagger.at / stagger.seconds : 1.3);
  }

  /** How much it staggers now, 0 to 1, and the shake of the head that ends it. */
  private staggering() {
    const { at, strength, seconds } = this.stagger ?? { at: 0, strength: 0, seconds: 1 };
    const until = seconds - STAGGER.shake;
    const t = (at - until) / STAGGER.shake;
    return { sway: strength * smooth(at / 0.3) * (1 - smooth(at / until) ** 2), shake: t > 0 && t < 1 ? Math.sin(3 * TURN * t) * Math.sin(Math.PI * t) : 0 };
  }

  /** `mood` with the dizziness on top. */
  pose(mood: MoodPose): MoodPose {
    if (!this.active) return mood;
    const { sway, shake } = this.staggering();
    const { spin, side, phase } = this;
    const c = Math.cos(phase), s = Math.sin(phase);
    const roll = 0.03 * spin * s + 0.1 * sway * c;
    const pitch = 0.02 * spin * c + 0.08 * sway * s;
    // The tracks rise in turn under the tottering hull.
    const track = (up: number) => ({ lift: 0.012 * sway * Math.max(0, up), pitch: 0.07 * sway * Math.max(0, up) });
    const [left, right] = [track(c), track(-c)];
    const add = (a: MoodPose['tracks'][number], b: MoodPose['tracks'][number]) => ({ lift: a.lift + b.lift, pitch: a.pitch + b.pitch });
    return {
      ...mood,
      tracks: [add(mood.tracks[0], left), add(mood.tracks[1], right)],
      roll: mood.roll + roll, pitch: mood.pitch + pitch,
      yaw: mood.yaw - side * 0.4 * spin + 0.35 * sway * s + 0.35 * shake,
      headPitch: mood.headPitch - 0.1 * spin + 0.16 * sway * s,
      // Turning left, the head is thrown to the right.
      headRoll: mood.headRoll + side * 0.25 * spin + 0.38 * sway * Math.cos(phase - 0.7),
      eyes: Math.max(mood.eyes, 0.45 * spin, sway * (0.4 + 0.25 * Math.sin(phase * 1.7))),
      stagger: { roll, pitch, arms: sway, phase },
    };
  }

  /** In its own eyes: a slight lean of the picture (rad), the aim untouched. */
  eyeRoll() {
    return this.active ? EYE_ROLL * this.staggering().sway * Math.cos(this.phase) : 0;
  }
}
