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
 * RIG-16 (greg 2026-12-22): turning on the spot with the boost starts gently, then speeds up in
 * steps, up to 3.6 times the usual turn: seconds of turning, and the turning speed from there.
 */
export const SPIN_STEPS: readonly (readonly [seconds: number, agility: number])[] = [[0, 1.3], [1.5, 1.8], [3.5, 2.4], [6, 3], [9, 3.6]];
/** Seen through R-01's eyes, no faster than this: the whole picture turns with it. */
const EYES_AGILITY = 1.6;
/** Above the turn's ordinary top speed (rad/s), letting go of the boost brakes this hard (rad/s²): the control is back at once. */
const SPIN_TOP = maxTurnSpeed * 1.2;
const SPIN_BRAKING = 45;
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
/**
 * Boost (Maj, lot ROBOT, greg 2026-12-16): the motor pulls away this many times harder (m/s² ×),
 * the top speed is the mode's `boost` share above the normal one. Above the normal top speed the
 * tracks no longer hold like on concrete: the robot drifts in bends (`drift`) and may lose control.
 */
export const BOOST_PULL = 2;
/** Seconds a loss of control lasts (a spin of the tank, a stumble of the humanoid). */
export const LOST_SECONDS = { tracks: 0.9, legs: 1.1 } as const;
/** Turn rate (rad/s) a shock from outside spins a tank at, and the most a spin turns seen through R-01's eyes. */
const SPIN_OUT = 3.2;
/**
 * A tank that loses control in a bend whirls round into that bend (greg 2026-12-24; it used to turn
 * back outwards): the turn rate it starts at (rad/s), and how fast it dies out while the keys do
 * not fight it (rad/s²). About half a turn in all.
 */
const WHIRL = 5;
const WHIRL_DECAY = 3;
/**
 * Share of the whirl its way takes with it: the speed still throws it outwards, along a curve that
 * goes round the bend instead of straight on.
 */
const WHIRL_CARRY = 0.3;
/**
 * Out of control the player still drives (greg 2026-12-20: the spin must show, never lock the
 * keys): this share of the usual turn and pull answers. Counter-steering stops the spin sooner.
 */
export const LOST_CONTROL = 0.5;
/** Seconds after a loss of control during which another cannot start (no chain of spins). */
export const CALM_SECONDS = 1.2;

export interface DriveState {
  speed: number;
  angularSpeed: number;
  /** Real velocity (x, z, m/s) while it differs from the tracks' (ADR 0132); absent: it follows them. */
  slip?: [number, number];
  /** Seconds left without control after a loss of control (lot ROBOT); absent: in control. */
  lost?: number;
  /** Seconds left before another loss of control can start; absent: none pending. */
  calm?: number;
  /** Seconds turned on the spot with the boost, left positive (RIG-16); absent: none. */
  spun?: number;
}

/**
 * R-01's drive. `advance` is the motor: the speed its tracks run at, as before. `slide` is what
 * the ground gives back (ADR 0132): on a slippery floor, on a slope too steep for the adherence
 * or in the air, the real velocity lags behind the tracks; elsewhere it is theirs and nothing
 * more is computed.
 */
export class TrackedDrive {
  /** Top speed on level concrete (m/s): R-01's at its size in the level. */
  top: number = robotDimensions.speed;
  private speed = 0;
  private angularSpeed = 0;
  /** Real velocity while sliding (world x and z, m/s). */
  private vx = 0;
  private vz = 0;
  /** The real velocity differs from the tracks' this tick. */
  sliding = false;
  /** Track speed before this tick's `advance` (where a slide starts from). */
  private before = 0;
  /** Seconds left without control (a spin, a stumble; lot ROBOT). */
  lost = 0;
  /** Seconds left before another loss of control can start (no chain of spins). */
  calm = 0;
  /** Seconds turned on the spot with the boost, signed (RIG-16). */
  private spun = 0;
  /** Share of the adherence kept this tick (the mode's `drift` above the normal top speed; 1 otherwise). */
  hold = 1;
  /** Share of the friction that still holds it back down a slope (1: all; less: off balance on a deck on jacks). */
  rub = 1;

  get state(): DriveState {
    const state: DriveState = this.sliding ? { speed: this.speed, angularSpeed: this.angularSpeed, slip: [this.vx, this.vz] } : { speed: this.speed, angularSpeed: this.angularSpeed };
    if (this.lost > 0) state.lost = this.lost;
    if (this.calm > 0) state.calm = this.calm;
    if (this.spun !== 0) state.spun = this.spun;
    return state;
  }

  restore({ speed, angularSpeed, slip, lost, calm, spun }: DriveState) {
    this.speed = speed;
    this.angularSpeed = angularSpeed;
    this.sliding = slip !== undefined;
    this.vx = slip?.[0] ?? 0;
    this.vz = slip?.[1] ?? 0;
    this.lost = lost ?? 0;
    this.calm = calm ?? 0;
    this.spun = spun ?? 0;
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
    this.lost = 0;
    this.calm = 0;
    this.spun = 0;
  }

  /** Speed of the tracks (m/s, signed) and real velocity (world x, z) of the last tick. */
  get wheel() {
    return this.speed;
  }

  get velocityX() {
    return this.vx;
  }

  /** The tracks' own speed (m/s, forwards +). */
  get trackSpeed() {
    return this.speed;
  }

  get velocityZ() {
    return this.vz;
  }

  /**
   * RIG-16: one tick more of turning on the spot with the boost (`steering` 0: none, it starts
   * over); returns how much faster than usual it turns. `eyes`: seen through R-01's eyes.
   */
  spinUp(steering: number, seconds: number, eyes = false) {
    if (steering === 0) {
      this.spun = 0;
      return 1;
    }
    const side = -Math.sign(steering);
    this.spun = (this.spun * side > 0 ? this.spun : 0) + side * seconds;
    const agility = SPIN_STEPS.reduce((now, [from, step]) => (Math.abs(this.spun) >= from ? step : now), 1);
    return eyes ? Math.min(EYES_AGILITY, agility) : agility;
  }

  /**
   * The motor. `factor` scales the top speed (1 on level concrete: the resistance of the surface
   * and the slope under the robot, `slopeFactor`); `agility`, the top turning speed; `pull` and `brake`, how hard it pulls away and brakes.
   */
  advance(throttle: number, steering: number, seconds: number, factor = 1, pull = 1, agility = 1, brake = 1) {
    this.before = this.speed;
    if (this.calm > 0) this.calm = Math.max(0, this.calm - seconds);
    // Out of control (lot ROBOT, greg 2026-12-20): the spin goes on and dies out, but the keys
    // still answer at LOST_CONTROL: the player steers out of it and keeps going.
    const share = this.lost > 0 ? LOST_CONTROL : 1;
    if (this.lost > 0) this.lost = Math.max(0, this.lost - seconds);
    const targetTurn = -steering * maxTurnSpeed * agility;
    const braking = Math.abs(targetTurn) < Math.abs(this.angularSpeed);
    let targetSpeed = throttle * this.top * (throttle < 0 ? 0.65 : 1);
    if (factor !== 1) targetSpeed *= factor;
    this.speed = approach(this.speed, targetSpeed, (throttle === 0 ? 5 * brake : 3 * pull) * share * seconds);
    // The spin dies out slowly (it shows) with the hands off or still steering into it; counter-steering
    // brakes it with all the tracks have.
    const against = targetTurn * this.angularSpeed < 0;
    const turnRate = share < 1 && braking && !against ? WHIRL_DECAY
      : share < 1 && against ? angularBraking
        : (braking ? this.lost === 0 && Math.abs(this.angularSpeed) > SPIN_TOP ? SPIN_BRAKING : angularBraking : 6) * share;
    this.angularSpeed = approach(this.angularSpeed, targetTurn, turnRate * seconds);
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
    if (this.lost > 0 && profile.gait === 'tracks') {
      // Whirling: the way it is thrown bends round with it.
      const angle = this.angularSpeed * WHIRL_CARRY * seconds;
      const cos = Math.cos(angle), sin = Math.sin(angle), vx = this.vx;
      this.vx = vx * cos + this.vz * sin;
      this.vz = this.vz * cos - vx * sin;
    }
    const ux = fx * this.speed;
    const uz = fz * this.speed;
    const grip = (neutral ? surface.grip : surface.grip * profile.grip) * this.hold;
    if (!airborne && ny < 1) {
      // Down the slope: what gravity pulls with, less what friction holds back, once adherence gave way.
      const sine = Math.hypot(nx, nz);
      if (sine > grip * ny) {
        const pull = GRAVITY * (sine - surface.friction * this.rub * ny) * seconds;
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
    const rate = TRACTION * (airborne ? AIR_CONTROL : slowing ? Math.min(grip, (neutral ? surface.friction : surface.friction * profile.grip) * this.hold) : grip) * seconds;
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

  /**
   * Loss of control (lot ROBOT): faster than the mode's normal top speed and skidding sideways
   * (`lateral`, m/s, to the right) past what the mode holds, the tank whirls round into its bend
   * (away from the side it skids to, when it no longer turns; slower through R-01's `eyes`), the
   * humanoid stumbles (the tracks stop, no spin). On a slippery floor (`grip` below 1) it
   * goes sooner. The keys still answer, at LOST_CONTROL, and none can follow for CALM_SECONDS
   * after. Returns true when control was lost now.
   */
  loseControl(lateral: number, profile: RobotDriveProfile, grip = 1, eyes = false) {
    if (this.lost > 0 || this.calm > 0 || Math.abs(lateral) <= profile.spinOut * (0.6 + 0.4 * Math.min(1, grip))) return false;
    this.lost = LOST_SECONDS[profile.gait];
    this.calm = LOST_SECONDS[profile.gait] + CALM_SECONDS;
    if (profile.gait === 'tracks') this.angularSpeed = (Math.abs(this.angularSpeed) > 0.3 ? Math.sign(this.angularSpeed) : -Math.sign(lateral)) * (eyes ? SPIN_OUT : WHIRL);
    else this.speed = 0;
    return true;
  }

  /** A shock from outside (the laser of a slime, SLIME-4): the same loss of control, spinning to `side`; false while one lasts or has just ended. */
  jolt(profile: RobotDriveProfile, side: -1 | 1) {
    if (this.lost > 0 || this.calm > 0) return false;
    this.lost = LOST_SECONDS[profile.gait];
    this.calm = LOST_SECONDS[profile.gait] + CALM_SECONDS;
    this.speed = 0;
    if (profile.gait === 'tracks') this.angularSpeed = side * SPIN_OUT;
    return true;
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
