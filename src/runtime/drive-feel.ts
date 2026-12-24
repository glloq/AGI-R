import type { MoodPose } from './robot-mood';
import { NEUTRAL_MOOD } from './robot-mood';
import { robotDimensions } from './robot';
import { Spring } from './suspension';
import type { RobotMotion } from './world';

/**
 * The hull's procedural reactions to the drive (ADR 0132): it leans back when the robot pulls
 * away and forward when it brakes, rolls out of a bend, hangs towards the void when it teeters on
 * an edge, shakes on rough ground and bounces on landing; the head takes back part of it to keep
 * its look steady. Presentation only, like the moods: it reads `World.motion` and returns offsets
 * for the joints the moods already move — no new mesh, no recorded clip, nothing in the save.
 * At rest it computes nothing and returns undefined.
 */
const LIMITS = { pitch: 0.09, roll: 0.07, whirl: 0.14, teeter: 0.2 } as const;
/** Lean per m/s² along the heading, and per m/s² across it (a bend, a skid). */
const PITCH_PER_ACCEL = 0.014;
const ROLL_PER_ACCEL = 0.022;
/** Share of the hull's lean the head takes back. */
const HEAD_SHARE = 0.6;
/** Roughness under which the ground does not shake the hull (concrete: 0.2). */
const SMOOTH = 0.25;
const REST = 1e-4;

export interface DriveFacts {
  /** Page clock (s). */
  readonly now: number;
  readonly airborne: boolean;
  /** The robot's heading (rad), to tell the void ahead from the void abeam. */
  readonly heading: number;
  /** Amplitude of the mode (ROBOT_MODES[mode].drive.lean). */
  readonly lean: number;
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export class DriveFeel {
  private readonly pitch = new Spring(0, 9, 0.55);
  private readonly roll = new Spring(0, 9, 0.6);
  private readonly lift = new Spring(0, 14, 0.4);
  private last: number | undefined;
  private forward = 0;
  private airborne = false;
  private fallen = 0;
  /** Springs still moving: the session asks for frames until they settle. */
  active = false;

  /** Back to rest at once (a room load, a teleport, the robot view). */
  reset() {
    this.pitch.reset(0);
    this.roll.reset(0);
    this.lift.reset(0);
    this.last = undefined;
    this.forward = 0;
    this.airborne = false;
    this.active = false;
  }

  update(motion: RobotMotion, facts: DriveFacts): MoodPose | undefined {
    const seconds = this.last === undefined ? 0 : Math.min(0.1, Math.max(0, facts.now - this.last));
    const moving = Math.abs(motion.forward) > 1e-3 || Math.abs(motion.lateral) > 1e-3 || Math.abs(motion.wheel) > 1e-3 || Math.abs(motion.turn) > 1e-3;
    if (!moving && !this.active && motion.teeter === 0 && !facts.airborne && !this.airborne) {
      // Nothing to react to: no spring is advanced, no pose is made.
      this.last = facts.now;
      this.forward = 0;
      return undefined;
    }
    this.last = facts.now;
    // Along the heading: what the robot really gained or lost since the last frame.
    const accel = seconds > 0 ? clamp((motion.forward - this.forward) / seconds, 8) : 0;
    this.forward = motion.forward;
    let pitch = clamp(accel * PITCH_PER_ACCEL, LIMITS.pitch);
    // Across it: thrown out of the bend it takes, and towards the side it skids to (the tracks hold
    // back, the hull goes on); further while it whirls out of control.
    let roll = clamp(-(motion.forward * motion.turn + motion.lateral * 4) * ROLL_PER_ACCEL, motion.lost ? LIMITS.whirl : LIMITS.roll);
    if (motion.teeter > 0) {
      // Towards the void: the nose dips when it is ahead, the side sinks when it is abeam.
      const fx = -Math.sin(facts.heading);
      const fz = -Math.cos(facts.heading);
      const ahead = motion.lean[0] * fx + motion.lean[1] * fz;
      const abeam = motion.lean[0] * -fz + motion.lean[1] * fx;
      pitch -= motion.teeter * LIMITS.teeter * ahead;
      roll -= motion.teeter * LIMITS.teeter * abeam;
    }
    // Rough ground: a small shake added to the pose itself (the springs would smooth it away), a
    // function of time only, so that 20 and 30 images a second show the same one.
    let shakeLift = 0;
    let shakeRoll = 0;
    let shakePitch = 0;
    const speed = Math.min(1, Math.abs(motion.forward) / robotDimensions.speed);
    if (motion.rough > SMOOTH && speed > 0.05 && !facts.airborne) {
      const shake = (motion.rough - SMOOTH) * speed * (1 - motion.damping / 2);
      shakeLift = Math.sin(facts.now * 41) * 0.006 * shake;
      shakeRoll = Math.sin(facts.now * 33 + 1.3) * 0.03 * shake;
      shakePitch = Math.sin(facts.now * 27 + 0.6) * 0.02 * shake;
    }
    // A landing presses the hull down, less on a ground that damps it.
    if (facts.airborne) this.fallen += seconds;
    else if (this.airborne) {
      this.lift.kick(-Math.min(0.5, this.fallen * 1.6) * (1.2 - motion.damping));
      this.fallen = 0;
    }
    this.airborne = facts.airborne;
    const amplitude = facts.lean;
    this.pitch.update(pitch * amplitude, seconds);
    this.roll.update(roll * amplitude, seconds);
    this.lift.update(0, seconds);
    this.active = moving || motion.teeter > 0 || facts.airborne ||
      !this.pitch.settled(0, REST) || !this.roll.settled(0, REST) || !this.lift.settled(0, REST);
    if (!this.active) {
      this.pitch.reset(0);
      this.roll.reset(0);
      this.lift.reset(0);
      return undefined;
    }
    return {
      ...NEUTRAL_MOOD,
      lift: clamp(this.lift.value, 0.03) + shakeLift, pitch: this.pitch.value + shakePitch, roll: this.roll.value + shakeRoll,
      headPitch: -this.pitch.value * HEAD_SHARE, headRoll: -this.roll.value * HEAD_SHARE,
    };
  }
}

/** A mood with the drive's reactions added (the head's share only where the mood leaves the head free). */
export function withFeel(mood: MoodPose, feel: MoodPose | undefined): MoodPose {
  if (!feel) return mood;
  return {
    ...mood,
    lift: mood.lift + feel.lift, pitch: mood.pitch + feel.pitch, roll: mood.roll + feel.roll,
    headPitch: mood.headPitch + feel.headPitch, headRoll: mood.headRoll + feel.headRoll,
  };
}
