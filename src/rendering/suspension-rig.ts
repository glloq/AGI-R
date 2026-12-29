import { Spring, suspensionPose, TRACKS, type SuspensionPose } from '../runtime/suspension';
import type { World } from '../runtime/world';

/** Spring tuning: tracks quick and firm, the chassis a little slower with a slight bounce. */
const TRACK_SPRING = { frequency: 24, damping: 0.8 } as const;
const CHASSIS_SPRING = { frequency: 13, damping: 0.5 } as const;
const ANGLE_SPRING = { frequency: 10, damping: 0.75 } as const;
/**
 * RIG-1 (greg 2026-12-20): the springs hold the heights *relative to the robot*. In the air the
 * whole robot falls with the world (no hull left behind above the tracks); at a landing the hull
 * is pressed down by a share of the fall's speed, within its travel; a step up or down on the
 * ground is still taken by the springs (the hull lags it a moment, as before).
 */
const LANDING_SHARE = 0.35;
/** The hull never goes further than this from its place over the tracks (m). */
const CHASSIS_TRAVEL = { down: 0.06, up: 0.05 } as const;
/** A change of height bigger than this in one image is a teleport, a jump or a fall: not a step (m). */
const STEP_JUMP = 0.16;

/**
 * The robot's suspension as drawn: springs on the absolute height of each track and of the
 * chassis (a landing presses the chassis down, a bump lifts one track), and on the angles. Pure
 * presentation: it reads the world, never changes it. `moving` asks for frames until it settles.
 */
export class SuspensionRig {
  private readonly springs = {
    left: new Spring(0, TRACK_SPRING.frequency, TRACK_SPRING.damping),
    right: new Spring(0, TRACK_SPRING.frequency, TRACK_SPRING.damping),
    chassis: new Spring(0, CHASSIS_SPRING.frequency, CHASSIS_SPRING.damping),
    leftPitch: new Spring(0, ANGLE_SPRING.frequency, ANGLE_SPRING.damping),
    rightPitch: new Spring(0, ANGLE_SPRING.frequency, ANGLE_SPRING.damping),
    roll: new Spring(0, ANGLE_SPRING.frequency, ANGLE_SPRING.damping),
    pitch: new Spring(0, ANGLE_SPRING.frequency, ANGLE_SPRING.damping),
  };
  private last: number | undefined;
  private y: number | undefined;
  private falling = 0;
  private wasAirborne = false;
  moving = false;

  update(world: World, now = performance.now()): SuspensionPose {
    // In the frame of the model, which the view draws at R-01's size in the level.
    const { scale } = world.size;
    const y = world.player[1] / scale;
    const target = suspensionPose(world.trackSamples(), world.player[1], world.airborne, scale, world.lying);
    const seconds = this.last === undefined ? 0 : Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const s = this.springs;
    const dy = this.y === undefined ? 0 : y - this.y;
    const airborne = world.airborne;
    if (this.y === undefined || Math.abs(dy) > 0.5 || seconds === 0) {
      // Teleports and room loads: no spring from the old place.
      s.left.reset(target.left.lift);
      s.right.reset(target.right.lift);
      s.chassis.reset(target.chassis.lift);
      s.leftPitch.reset(target.left.pitch);
      s.rightPitch.reset(target.right.pitch);
      s.roll.reset(target.chassis.roll);
      s.pitch.reset(target.chassis.pitch);
      this.falling = 0;
    } else {
      if (!airborne && !this.wasAirborne && Math.abs(dy) < STEP_JUMP) {
        // A step on the ground: the parts keep their height a moment and the springs catch up.
        s.left.value -= dy;
        s.right.value -= dy;
        s.chassis.value -= dy;
      }
      if (this.wasAirborne && !airborne && this.falling < 0) {
        // A landing: the hull is pressed down by the speed of the fall, the tracks a little.
        s.chassis.kick(this.falling * LANDING_SHARE);
        s.left.kick(this.falling * LANDING_SHARE * 0.3);
        s.right.kick(this.falling * LANDING_SHARE * 0.3);
      }
      s.left.update(target.left.lift, seconds);
      s.right.update(target.right.lift, seconds);
      s.chassis.update(target.chassis.lift, seconds);
      s.chassis.value = Math.max(target.chassis.lift - CHASSIS_TRAVEL.down, Math.min(target.chassis.lift + CHASSIS_TRAVEL.up, s.chassis.value));
      s.leftPitch.update(target.left.pitch, seconds);
      s.rightPitch.update(target.right.pitch, seconds);
      s.roll.update(target.chassis.roll, seconds);
      s.pitch.update(target.chassis.pitch, seconds);
      this.falling = airborne ? dy / seconds : 0;
    }
    this.wasAirborne = airborne;
    this.y = y;
    // A track never hangs further than its travel below the chassis, nor goes up into it.
    const chassis = s.chassis.value;
    const track = (value: number) => Math.max(chassis - TRACKS.travel - 0.02, Math.min(chassis + 0.04, value));
    const pose: SuspensionPose = {
      left: { lift: track(s.left.value), pitch: s.leftPitch.value },
      right: { lift: track(s.right.value), pitch: s.rightPitch.value },
      chassis: { lift: chassis, roll: s.roll.value, pitch: s.pitch.value },
    };
    const off = Math.abs(pose.left.lift - target.left.lift) + Math.abs(pose.right.lift - target.right.lift) +
      Math.abs(pose.chassis.lift - target.chassis.lift) + Math.abs(pose.chassis.roll - target.chassis.roll) +
      Math.abs(pose.chassis.pitch - target.chassis.pitch) + Math.abs(pose.left.pitch - target.left.pitch);
    this.moving = off > 2e-4;
    return pose;
  }
}
