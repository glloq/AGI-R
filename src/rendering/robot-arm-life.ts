/**
 * RIG-13 (greg 2026-12-22): the arms that are out live. Offsets in degrees added to the pose of
 * each arm when it is drawn: shoulders a little open, arms that balance the turns and lag behind
 * the speed, and small gestures at rest. Pure numbers, no Three.js: the model adds them
 * (robot-beta.ts), the poses its gestures work with stay as they are.
 */
import { Spring } from '../runtime/suspension';
import type { ArmPose } from './robot-beta';

/** What the arms do in a mode, in degrees at full effect; `out`: which way the shoulder's hinge opens. */
interface LifeProfile {
  readonly out: 1 | -1;
  /** The shoulders open at rest; the arm inside a turn lifts, the other one comes in. */
  readonly open: number; readonly raise: number; readonly tuck: number;
  /** Speeding up, the forearms trail; braking, the whole arm swings forward (per m/s²). */
  readonly trail: number; readonly swing: number;
  /** The forearms shake a little with the tracks (at full speed). */
  readonly shake: number;
  /** Dizzy, how wide the arms open (RIG-16). */
  readonly flail: number;
}
const PROFILES: Readonly<Record<'tall' | 'humanoid', LifeProfile>> = {
  tall: { out: 1, open: 14, raise: 12, tuck: 8, trail: 4, swing: 4, shake: 1, flail: 22 },
  humanoid: { out: -1, open: 12, raise: 38, tuck: 9, trail: 9, swing: 9, shake: 1.5, flail: 42 },
};
/** Turn (rad/s) that lifts an arm all the way, and the acceleration (m/s²) that swings it the most. */
const FULL_TURN = 1.6;
const FULL_ACCEL = 2.5;
/** The arms balance a turn only on the way (greg 2026-12-22): fully from this speed (m/s), not at all on the spot. */
const FULL_SPEED = 0.4;
/** Looser than the hull's springs: the arms arrive after it and swing once more. */
const LOOSE = { frequency: 6, damping: 0.38 } as const;
/** At rest: a small gesture this long (s), a pause between two, none once still for `asleep` (s). */
export const FIDGET = { seconds: 1.8, pause: [5, 10], asleep: 60 } as const;

export interface ArmMotion { readonly speed: number; readonly turn: number; readonly accel: number }
type Side = 'L' | 'R';

export class ArmLife {
  private readonly balance = new Spring(0, LOOSE.frequency, LOOSE.damping);
  private readonly lag = new Spring(0, LOOSE.frequency, LOOSE.damping);
  /** 0: arms as posed, 1: all alive; each side on its own (a hand that carries keeps still). */
  private readonly weight: Record<Side, number> = { L: 0, R: 0 };
  private last = 0;
  private movedAt = -Infinity;
  private clock = 0;
  private gesture: { start: number; kind: number; side: Side } | undefined;
  private next = Infinity;
  private count = 0;
  /** No small gestures at rest (« animations réduites », the robot's own view). */
  calm = false;
  busy = false;

  /** How alive an arm is now (0: as posed, 1: wholly), for what the body adds to it (RIG-17). */
  share(side: Side) {
    return this.weight[side];
  }

  /**
   * The one clock of the gestures at rest while an arm is alive (RIG-17): which gesture is under way
   * (`count`) and where it is (0 to 1), `idle` between two; undefined: no arm out, no clock here.
   */
  rest: { readonly count: number; readonly t: number } | 'idle' | undefined;

  /** A gesture at rest is due or under way: the still picture has to be drawn again. */
  restless(now: number) {
    return !this.calm && this.weight.L + this.weight.R > 0 && (this.gesture !== undefined || now >= this.next);
  }

  /** The offsets of both arms at `now` (s); `free`: the sides that nothing else moves; `dizzy`: they flail. Undefined: none. */
  update(now: number, mode: 'compact' | 'tall' | 'humanoid', free: Readonly<Record<Side, boolean>>, motion: ArmMotion, dizzy?: { readonly arms: number; readonly phase: number }): Record<Side, ArmPose> | undefined {
    const seconds = this.last ? Math.min(0.1, Math.max(0, now - this.last)) : 0;
    this.last = now;
    const profile = mode === 'compact' ? undefined : PROFILES[mode];
    const share = 1 - Math.exp(-seconds * 6);
    let settling = false;
    for (const side of ['L', 'R'] as const) {
      const goal = profile && free[side] ? 1 : 0;
      this.weight[side] += (goal - this.weight[side]) * share;
      if (Math.abs(goal - this.weight[side]) < 0.004) this.weight[side] = goal;
      else settling = true;
    }
    if (!profile || (this.weight.L === 0 && this.weight.R === 0)) {
      this.balance.reset(0);
      this.lag.reset(0);
      this.gesture = undefined;
      this.next = Infinity;
      this.rest = undefined;
      this.busy = settling;
      return undefined;
    }
    const clamp = (value: number) => Math.max(-1, Math.min(1, value));
    // Backing up, the turn's inside is on the other side, as for the hull's lean (robot-beta.ts).
    const turning = clamp(motion.turn / FULL_TURN) * clamp(motion.speed / FULL_SPEED);
    const pulling = clamp(motion.accel / FULL_ACCEL);
    const balance = this.balance.update(turning, seconds);
    const lag = this.lag.update(pulling, seconds);
    const flail = dizzy?.arms ?? 0;
    const moving = Math.abs(motion.speed) > 0.03 || Math.abs(motion.turn) > 0.03 || flail > 0;
    if (moving) this.movedAt = now;
    // The shake follows the way, not the time: no speed, no shake.
    this.clock += seconds * 22 * Math.min(1, Math.abs(motion.speed));
    const shake = profile.shake * Math.min(1, Math.abs(motion.speed));
    const flick = this.fidget(now, moving);
    this.rest = flick ? { count: this.count, t: flick.t } : 'idle';
    this.busy = settling || flail > 0 || flick !== undefined || !this.balance.settled(turning, 4e-3) || !this.lag.settled(pulling, 4e-3);
    const arm = (side: Side): ArmPose => {
      const weight = this.weight[side];
      // RIG-16: dizzy, the arms open wide and beat the air in turn to keep the balance.
      const beat = flail * Math.sin((dizzy?.phase ?? 0) + (side === 'L' ? 0 : Math.PI));
      // Turning left (+) on the way, the left arm lifts and the right one comes in.
      const lift = side === 'L' ? balance : -balance;
      const aside = Math.max(0, profile.open + lift * (lift > 0 ? profile.raise : profile.tuck));
      const own = flick?.side === side || flick?.kind === 2 ? flick : undefined;
      const wave = own ? Math.sin(Math.PI * own.t) ** 2 : 0;
      const roll = own ? Math.sin(2 * Math.PI * own.t) * Math.sin(Math.PI * own.t) : 0;
      const spread = 10 * Math.max(0, lift) + (own?.kind === 1 ? 18 * wave : 0) + 20 * flail;
      return {
        shoulder: weight * profile.out * (aside + (own?.kind === 2 ? 6 * wave : 0) + profile.flail * (flail + 0.6 * beat)),
        // Braking swings the arm forward; it hardly goes further back (the plate's end stop).
        plate: weight * profile.swing * Math.max(0, -lag),
        elbow: weight * (profile.trail * lag + shake * Math.sin(this.clock + (side === 'L' ? 0 : 2.1)) - (own?.kind === 0 ? 10 * wave : 0) - 22 * beat),
        wrist: weight * (own?.kind === 0 ? 35 * roll : 0),
        fingerA1: weight * spread,
        fingerB1: -weight * spread,
      };
    };
    return { L: arm('L'), R: arm('R') };
  }

  /**
   * The gesture at rest: a hand that turns, fingers that open, shoulders that settle; one after
   * the other, a few seconds apart (no random draw: nothing depends on it). Undefined between two.
   */
  private fidget(now: number, moving: boolean) {
    if (this.calm || moving) {
      this.gesture = undefined;
      this.next = now + FIDGET.pause[0] / 2;
      return undefined;
    }
    if (!Number.isFinite(this.next)) this.next = now + FIDGET.pause[0] / 2;
    if (this.movedAt === -Infinity) this.movedAt = now;
    if (!this.gesture && now >= this.next) {
      if (now - this.movedAt > FIDGET.asleep) {
        this.next = Infinity;
        return undefined;
      }
      this.count++;
      this.gesture = { start: now, kind: this.count % 3, side: this.count % 2 ? 'L' : 'R' };
    }
    if (!this.gesture) return undefined;
    const t = (now - this.gesture.start) / FIDGET.seconds;
    if (t < 1) return { kind: this.gesture.kind, side: this.gesture.side, t };
    this.gesture = undefined;
    this.next = now + FIDGET.pause[0] + (this.count * 0.37 % 1) * (FIDGET.pause[1] - FIDGET.pause[0]);
    return undefined;
  }
}
