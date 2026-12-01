import { Spring, suspensionPose, TRACKS, type SuspensionPose } from '../runtime/suspension';
import type { World } from '../runtime/world';

/** Spring tuning: tracks quick and firm, the chassis a little slower with a slight bounce. */
const TRACK_SPRING = { frequency: 24, damping: 0.8 } as const;
const CHASSIS_SPRING = { frequency: 13, damping: 0.5 } as const;
const ANGLE_SPRING = { frequency: 10, damping: 0.75 } as const;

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
  moving = false;

  update(world: World, now = performance.now()): SuspensionPose {
    const y = world.player[1];
    const target = suspensionPose(world.trackSamples(), y, world.airborne);
    const seconds = this.last === undefined ? 0 : Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const s = this.springs;
    // Teleports and room loads: no spring from the old place.
    if (this.y === undefined || Math.abs(y - this.y) > 0.5 || seconds === 0) {
      s.left.reset(y + target.left.lift);
      s.right.reset(y + target.right.lift);
      s.chassis.reset(y + target.chassis.lift);
      s.leftPitch.reset(target.left.pitch);
      s.rightPitch.reset(target.right.pitch);
      s.roll.reset(target.chassis.roll);
      s.pitch.reset(target.chassis.pitch);
    } else {
      s.left.update(y + target.left.lift, seconds);
      s.right.update(y + target.right.lift, seconds);
      s.chassis.update(y + target.chassis.lift, seconds);
      s.leftPitch.update(target.left.pitch, seconds);
      s.rightPitch.update(target.right.pitch, seconds);
      s.roll.update(target.chassis.roll, seconds);
      s.pitch.update(target.chassis.pitch, seconds);
    }
    this.y = y;
    // A track never hangs further than its travel below the chassis, nor goes up into it.
    const chassis = s.chassis.value - y;
    const track = (value: number) => Math.max(chassis - TRACKS.travel - 0.02, Math.min(chassis + 0.04, value - y));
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
