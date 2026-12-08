import type { SurfacePhysics } from '../content/physics-materials';
import type { RobotDriveProfile } from './robot-body';
import { robotDimensions } from './robot';
import { GRAVITY } from './terrain';

function approach(value: number, target: number, step: number) {
  return value + Math.max(-step, Math.min(step, target - value));
}

const maxTurnSpeed = 1.8;
const angularBraking = 10;
/**
 * How fast the real velocity catches up with the tracks where the ground is not the reference
 * (m/s², × the surface's adherence): the motor asks 3 m/s² pulling away, 5 braking, and 2.3 m/s²
 * across in a full-speed turn. Metal or wood follow almost at once; polished metal slides when
 * braking; oil and ice let go in turns too. On concrete nothing of this runs (ADR 0132).
 */
export const TRACTION = 6;
/**
 * Share of TRACTION left in the air (a hop, a fall): enough to pull away as on the ground (a hop
 * onto a ledge from rest still works), not to brake or turn back at once.
 */
export const AIR_CONTROL = 0.6;
/** Top speed gained per unit of slope going down (sine of the slope). */
const DESCENT = 0.5;
/** Below this the residual slide is over (m/s). */
const SLIP_END = 1e-4;

export interface DriveState {
  speed: number;
  angularSpeed: number;
  /** Real velocity (x, z, m/s) while it differs from the tracks' (ADR 0132); absent: it follows them. */
  slip?: [number, number];
}

/**
 * R-01's drive. `advance` is the motor: the speed its tracks run at, as before. `slide` is what
 * the ground gives back (ADR 0132): on a slippery floor, on a slope too steep for the adherence
 * or in the air, the real velocity lags behind the tracks; elsewhere it is theirs and nothing
 * more is computed.
 */
export class TrackedDrive {
  private speed = 0;
  private angularSpeed = 0;
  /** Real velocity while sliding (world x and z, m/s). */
  private vx = 0;
  private vz = 0;
  /** The real velocity differs from the tracks' this tick. */
  sliding = false;
  /** Track speed before this tick's `advance` (where a slide starts from). */
  private before = 0;

  get state(): DriveState {
    return this.sliding ? { speed: this.speed, angularSpeed: this.angularSpeed, slip: [this.vx, this.vz] } : { speed: this.speed, angularSpeed: this.angularSpeed };
  }

  restore({ speed, angularSpeed, slip }: DriveState) {
    this.speed = speed;
    this.angularSpeed = angularSpeed;
    this.sliding = slip !== undefined;
    this.vx = slip?.[0] ?? 0;
    this.vz = slip?.[1] ?? 0;
  }

  /** Caps the forward or backward speed (pushing a block, ADR 0086): it picks up again from there. */
  limit(max: number) {
    if (Math.abs(this.speed) > max) this.speed = Math.sign(this.speed) * max;
  }

  stop() {
    this.speed = 0;
    this.angularSpeed = 0;
    this.vx = this.vz = 0;
    this.sliding = false;
  }

  /** Speed of the tracks (m/s, signed) and real velocity (world x, z) of the last tick. */
  get wheel() {
    return this.speed;
  }

  get velocityX() {
    return this.vx;
  }

  get velocityZ() {
    return this.vz;
  }

  /**
   * The motor. `factor` scales the top speed (1 on level concrete: the resistance of the surface
   * and the slope under the robot, `slopeFactor`).
   */
  advance(throttle: number, steering: number, seconds: number, factor = 1) {
    const targetTurn = -steering * maxTurnSpeed;
    const braking = Math.abs(targetTurn) < Math.abs(this.angularSpeed);
    let targetSpeed = throttle * robotDimensions.speed * (throttle < 0 ? 0.65 : 1);
    if (factor !== 1) targetSpeed *= factor;
    this.before = this.speed;
    this.speed = approach(this.speed, targetSpeed, (throttle === 0 ? 5 : 3) * seconds);
    this.angularSpeed = approach(this.angularSpeed, targetTurn, (braking ? angularBraking : 6) * seconds);
    return { speed: this.speed, turn: this.angularSpeed * seconds };
  }

  /**
   * What the ground gives back for tracks pointing along (`fx`, `fz`, unit; (`bx`, `bz`) a tick
   * ago, taken from the turn rate so that a restored world slides alike): the real velocity
   * moves towards the tracks' at TRACTION × adherence (× friction when it must slow down, a share
   * in the air), and gravity pulls it down a slope steeper than the adherence holds (`nx`, `ny`,
   * `nz`: the ground normal, absent on level ground). Returns true while the two differ — the
   * robot then moves by `velocity`; false: it follows its tracks exactly, as on concrete.
   */
  slide(fx: number, fz: number, bx: number, bz: number, seconds: number, surface: SurfacePhysics, profile: RobotDriveProfile, neutral: boolean, airborne: boolean, nx = 0, ny = 1, nz = 0) {
    if (!this.sliding) {
      // Until now the robot went where its tracks pointed: (`bx`, `bz`), their way a tick ago.
      this.vx = bx * this.before;
      this.vz = bz * this.before;
    }
    const ux = fx * this.speed;
    const uz = fz * this.speed;
    const grip = neutral ? surface.grip : surface.grip * profile.grip;
    if (!airborne && ny < 1) {
      // Down the slope: what gravity pulls with, less what friction holds back, once adherence gave way.
      const sine = Math.hypot(nx, nz);
      if (sine > grip * ny) {
        const pull = GRAVITY * (sine - surface.friction * ny) * seconds;
        if (pull > 0) {
          this.vx += nx / sine * pull;
          this.vz += nz / sine * pull;
        }
      }
    }
    const dx = ux - this.vx;
    const dz = uz - this.vz;
    const gap = Math.hypot(dx, dz);
    const slowing = ux * ux + uz * uz < this.vx * this.vx + this.vz * this.vz - 1e-9;
    const rate = TRACTION * (airborne ? AIR_CONTROL : slowing ? Math.min(grip, neutral ? surface.friction : surface.friction * profile.grip) : grip) * seconds;
    if (gap <= rate || gap < SLIP_END) {
      this.vx = ux;
      this.vz = uz;
      this.sliding = false;
    } else {
      this.vx += dx / gap * rate;
      this.vz += dz / gap * rate;
      this.sliding = true;
    }
    return this.sliding;
  }

  /** The robot covered (`vx`, `vz`) instead (a wall, a block pushed): the slide goes on from there. */
  covered(vx: number, vz: number) {
    if (!this.sliding) return;
    this.vx = vx;
    this.vz = vz;
  }
}

/**
 * Top speed on a slope: `climb` is the sine of the slope along the way driven (positive going up).
 * Slower uphill by the mode's `climb`, a little faster downhill; exactly 1 on level ground.
 */
export function slopeFactor(climb: number, profile: RobotDriveProfile) {
  if (climb === 0) return 1;
  return climb > 0 ? Math.max(0.2, 1 - profile.climb * climb) : Math.min(1.3, 1 - DESCENT * climb);
}
