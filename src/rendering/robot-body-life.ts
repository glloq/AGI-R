/**
 * RIG-17 (greg 2026-12-24, « déplacements plus vivants en humanoïde »): the standing body lives as it travels.
 * Offsets added to the hull's pose before the legs are solved, to the head's aim and to the arms
 * that are out. Pure numbers, no Three.js (like robot-arm-life.ts): the model adds them.
 *
 * The stride follows the WAY, not the time: no distance run, no phase, and its weight falls to
 * zero with the speed, so a robot that stands still is drawn exactly as it is today (nothing to
 * draw again). At rest, a small gesture of the body now and then, then none (render on demand).
 * While a hand works (`steady`) and under « animations réduites » (`calm`), it all fades out.
 */
import { Spring } from '../runtime/suspension';

export interface BodyMotion { readonly speed: number; readonly turn: number; readonly accel: number }

export interface BodyOffsets {
  /** The hull, about its feet: rad and m. */
  roll: number; twist: number; pitch: number; lift: number;
  /** The head, added to its aim: it leads the turns and stays level above the stride (rad). */
  headYaw: number; headRoll: number;
  /** The arms that are out (degrees): each plate pumps forward in turn, the elbows follow, both open. */
  plate: { L: number; R: number }; elbow: { L: number; R: number }; open: number;
}

/** One stride (left, right, left) is this long (m): longer with the speed, so the cadence stays near 1 Hz. */
const STRIDE = { base: 0.5, perSpeed: 0.7 } as const;
/** Turning on the spot counts as a way run: this many metres per radian (about a track's distance to the axis). */
const PIVOT = 0.2;
/** Speed (m/s) from which the stride is whole; backing up, this share of it. */
const FULL = 0.35;
const BACK = 0.65;
/** The stride at full weight: the body rolls over one track then the other, the shoulders turn against it, the knees give. */
const SWING = { roll: 0.03, twist: 0.04, bob: 0.006, nod: 0.007 } as const;
/** The knees give under an acceleration (m at `accel` m/s²) and with the speed (m at `speed` m/s). */
const SQUAT = { accel: 0.012, fullAccel: 2.5, speed: 0.012, fullSpeed: 2, frequency: 5.5, damping: 0.45 } as const;
/** The head looks into the turn before the body follows (rad at `turn` rad/s), and keeps this share of the stride out of its own roll and twist. */
const LOOK = { yaw: 0.2, fullTurn: 1.6, frequency: 8, damping: 0.8, level: 0.7 } as const;
/** Arms out (degrees). */
const ARMS = { pump: 9, elbow: 6, open: 7 } as const;
/** At rest: a gesture this long (s), a pause between two, the first one sooner, none once still for `asleep` (s). */
/** The clock of the arms' gestures at rest (robot-arm-life.ts), which the body follows while they are out. */
export type RestClock = { readonly count: number; readonly t: number } | 'idle' | undefined;
type Settling = Pick<BodyOffsets, 'roll' | 'twist' | 'lift' | 'pitch'>;
/** A gesture cut short (R-01 leaves, a hand takes) fades at this rate (1/s) instead of jumping back. */
const RELEASE = 9;
export const SETTLE = { seconds: 2.4, first: 3, pause: [7, 11], asleep: 60 } as const;

const smooth = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

export class BodyLife {
  private phase = 0;
  private weight = 0;
  private backing = 0;
  private readonly squat = new Spring(0, SQUAT.frequency, SQUAT.damping);
  private readonly look = new Spring(0, LOOK.frequency, LOOK.damping);
  private movedAt = -Infinity;
  private next = Infinity;
  private gesture: { start: number; kind: number } | undefined;
  private count = 0;
  private readonly out: BodyOffsets = { roll: 0, twist: 0, pitch: 0, lift: 0, headYaw: 0, headRoll: 0, plate: { L: 0, R: 0 }, elbow: { L: 0, R: 0 }, open: 0 };
  /** The gesture at rest as last drawn: it fades from there when it is cut short. */
  private held: Settling | undefined;
  /** Neither stride nor gesture (« animations réduites », the robot's own view). */
  calm = false;
  /** Something still moves: the next image has to be drawn. */
  busy = false;

  /** A gesture at rest is due or under way: the still picture has to be drawn again. */
  restless(now: number) {
    return !this.calm && (this.gesture !== undefined || now >= this.next);
  }

  /**
   * The offsets at `now` (s), `seconds` after the last image. `standing`: 1 on its legs.
   * `ran` and `turned`: the way run and the angle turned since the last image (m, rad).
   * `steady`: a hand takes or puts down, the body holds still. `clock`: the arms' own gestures at
   * rest, if they are out: the body moves with them, one clock for both.
   * Undefined: none (the body as it is posed).
   */
  update(now: number, seconds: number, standing: number, motion: BodyMotion, ran: number, turned: number, steady = false, clock?: RestClock): BodyOffsets | undefined {
    if (!(standing > 0)) {
      this.weight = 0;
      this.squat.reset(0);
      this.look.reset(0);
      this.backing = 0;
      this.gesture = undefined;
      this.held = undefined;
      this.next = Infinity;
      this.busy = false;
      return undefined;
    }
    const speed = Math.abs(motion.speed);
    const travel = speed + Math.abs(motion.turn) * PIVOT;
    const moving = speed > 0.03 || Math.abs(motion.turn) > 0.03;
    if (moving) this.movedAt = now;
    // The stride: its phase follows the way run, its weight the speed.
    this.phase += 2 * Math.PI * (Math.abs(ran) + Math.abs(turned) * PIVOT) / (STRIDE.base + STRIDE.perSpeed * speed);
    const share = 1 - Math.exp(-seconds * 5);
    this.backing += ((motion.speed < -0.05 ? 1 : 0) - this.backing) * share;
    if (this.backing < 0.004 && !moving) this.backing = 0;
    const quiet = steady || this.calm;
    const goal = moving && !quiet ? Math.min(1, travel / FULL) * (1 - (1 - BACK) * this.backing) : 0;
    this.weight += (goal - this.weight) * share;
    if (this.weight < 0.003 && goal === 0) this.weight = 0;
    const w = this.weight;
    const s = this.phase;
    const squatAt = quiet ? 0 : -(SQUAT.accel * Math.min(1, Math.abs(motion.accel) / SQUAT.fullAccel) + SQUAT.speed * Math.min(1, speed / SQUAT.fullSpeed));
    const squat = this.squat.update(squatAt, seconds);
    const lookAt = this.calm ? 0 : LOOK.yaw * Math.max(-1, Math.min(1, motion.turn / LOOK.fullTurn));
    const look = this.look.update(lookAt, seconds);
    const due = this.settle(now, moving || steady, clock);
    if (due) this.held = due;
    else if (this.held) {
      const left = Math.exp(-seconds * RELEASE);
      const { roll, twist, lift, pitch } = this.held;
      this.held = Math.abs(roll) + Math.abs(twist) + Math.abs(pitch) + Math.abs(lift) > 1e-3
        ? { roll: roll * left, twist: twist * left, lift: lift * left, pitch: pitch * left } : undefined;
    }
    const rest = this.held;
    const out = this.out;
    const roll = SWING.roll * w * Math.sin(s);
    const twist = -SWING.twist * w * Math.sin(s + 0.6);
    out.roll = roll + (rest?.roll ?? 0);
    out.twist = twist + (rest?.twist ?? 0);
    // Lowest as the weight goes from one track to the other, highest on one track.
    out.lift = squat - SWING.bob * w * Math.cos(s) ** 2 + (rest?.lift ?? 0);
    out.pitch = SWING.nod * w * Math.cos(2 * s + 0.4) + (rest?.pitch ?? 0);
    out.headYaw = look - LOOK.level * out.twist;
    out.headRoll = -LOOK.level * out.roll;
    // The plates only go forward from their rest (their end stop): each arm pumps in its turn.
    out.plate.L = ARMS.pump * w * (0.5 + 0.5 * Math.sin(s - 0.5));
    out.plate.R = ARMS.pump * w * (0.5 - 0.5 * Math.sin(s - 0.5));
    out.elbow.L = -ARMS.elbow * w * Math.sin(s - 1.1);
    out.elbow.R = ARMS.elbow * w * Math.sin(s - 1.1);
    out.open = ARMS.open * w * this.backing * Math.min(1, speed / FULL);
    this.busy = w > 0 || rest !== undefined || this.backing > 0.004 || !this.squat.settled(squatAt, 2e-4) || !this.look.settled(lookAt, 2e-3);
    if (!this.busy) {
      this.squat.reset(0);
      this.look.reset(0);
      this.backing = 0;
      return undefined;
    }
    return out;
  }

  /**
   * The gesture at rest, with or without arms: the weight goes onto one track and comes back, the
   * knees give twice, the body stretches; one after the other, a few seconds apart (no random
   * draw: nothing depends on it). Undefined between two.
   */
  private settle(now: number, moving: boolean, clock: RestClock): Settling | undefined {
    if (clock !== undefined && !this.calm) {
      // The arms are out: their clock, the body has none of its own.
      this.gesture = undefined;
      this.next = Infinity;
      return moving || clock === 'idle' ? undefined : settling(clock.count % 4, clock.t);
    }
    if (this.calm || moving) {
      this.gesture = undefined;
      this.next = now + SETTLE.first;
      return undefined;
    }
    if (!Number.isFinite(this.next)) this.next = now + SETTLE.first;
    if (this.movedAt === -Infinity) this.movedAt = now;
    if (!this.gesture && now >= this.next) {
      if (now - this.movedAt > SETTLE.asleep) {
        this.next = Infinity;
        return undefined;
      }
      this.gesture = { start: now, kind: this.count++ % 4 };
    }
    if (!this.gesture) return undefined;
    const t = (now - this.gesture.start) / SETTLE.seconds;
    if (t >= 1) {
      this.next = now + SETTLE.pause[this.count % 2]!;
      this.gesture = undefined;
      return undefined;
    }
    return settling(this.gesture.kind, t);
  }
}

/** The body's gesture `kind` at `t` (0 to 1); it starts and ends at nothing. */
function settling(kind: number, t: number): Settling {
  if (kind === 0 || kind === 2) {
    // The weight onto one track, held, then back: the other track comes off the floor a little.
    const hold = smooth(t / 0.3) * (1 - smooth((t - 0.7) / 0.3));
    const side = kind === 0 ? 1 : -1;
    return { roll: 0.035 * side * hold, twist: 0.045 * side * hold, lift: -0.003 * hold, pitch: 0 };
  }
  const bell = Math.sin(Math.PI * t) ** 2;
  // The knees give twice; or the body stretches up, leaning back a little.
  return kind === 1 ? { roll: 0, twist: 0, lift: -0.009 * bell * Math.cos(2 * Math.PI * t) ** 2, pitch: 0.012 * bell }
    : { roll: 0, twist: 0, lift: 0.007 * bell, pitch: 0.03 * bell };
}
