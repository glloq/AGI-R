import type { Room } from '../content/room';
import { DEFAULT_ROBOT_MODE, robotModeIds, type RobotModeId } from '../content/robot-modes';
import { robotDimensions } from './robot';

/** Neck travel relative to the rest pose, in metres (lowering the head lets R-01 pass under). */
export const HEAD = { min: -0.1, max: 0.12, step: 0.02 } as const;
/**
 * Head aim limits (radians): turn left or right (yaw), look up or down (pitch), lean to a side
 * (roll). The camera, the head lamp and the projector share this one aim.
 */
export const AIM = { yaw: Math.PI / 2, pitch: Math.PI / 4, roll: Math.PI / 4 } as const;
export type Aim = [yaw: number, pitch: number, roll: number];
/** At rest the head looks straight ahead (the lamp's wide cone still lights the floor from 60 cm). */
export const REST_AIM: Aim = [0, 0, 0];

/** An aim within the limits, rounded to the millirad (what the replay stores). */
export function clampAim([yaw, pitch, roll]: readonly number[]): Aim {
  const limit = (value: number | undefined, max: number) => Math.round(Math.max(-max, Math.min(max, Number.isFinite(value) ? value! : 0)) * 1000) / 1000;
  return [limit(yaw, AIM.yaw), limit(pitch, AIM.pitch), limit(roll, AIM.roll)];
}

/**
 * Neck lift of the humanoid mode (ADR 0091): the eyes at table height (0.34 + 0.42 = 0.76 m), the
 * robot 0.80 m tall. Until the humanoid model exists, the telescopic neck carries the head there.
 */
export const HUMANOID_LIFT = 0.42;

export interface RobotModeProfile {
  /** Neck travel allowed in this mode, and where the neck goes when the robot takes it. */
  readonly neck: { readonly min: number; readonly max: number; readonly rest: number };
  /** Head aim limits (radians); 0: that axis is locked straight. */
  readonly aim: { readonly yaw: number; readonly pitch: number; readonly roll: number };
}

/**
 * What each robot mode changes in the World (ADR 0091). Compact: the head sunk into the chassis
 * (lowest neck, fixed), in the robot view the camera only tilts. Tall: the tank as before the
 * modes. Humanoid: the eyes at table height (fixed neck). The drive is the same in every mode.
 */
export const ROBOT_MODES: Readonly<Record<RobotModeId, RobotModeProfile>> = {
  compact: { neck: { min: HEAD.min, max: HEAD.min, rest: HEAD.min }, aim: { yaw: 0, pitch: AIM.pitch, roll: 0 } },
  tall: { neck: { min: HEAD.min, max: HEAD.max, rest: 0 }, aim: AIM },
  humanoid: { neck: { min: HUMANOID_LIFT, max: HUMANOID_LIFT, rest: HUMANOID_LIFT }, aim: AIM },
};

/** An aim within the limits of a mode, rounded to the millirad. */
export function clampAimFor(mode: RobotModeId, aim: readonly number[]): Aim {
  const limits = ROBOT_MODES[mode].aim;
  const [yaw, pitch, roll] = clampAim(aim);
  const limit = (value: number, max: number) => Math.round(Math.max(-max, Math.min(max, value)) * 1000) / 1000;
  return [limit(yaw, limits.yaw), limit(pitch, limits.pitch), limit(roll, limits.roll)];
}

export type BatteryConfig = NonNullable<Room['battery']>;

export interface BodyState {
  head: number;
  lamp: boolean;
  /** Head aim (yaw, pitch, roll); absent in older snapshots (the rest aim). */
  aim?: Aim;
  /** Robot mode (v44, ADR 0091); absent: the tall tank (older snapshots, or that mode now). */
  mode?: RobotModeId;
  /** Remaining charge, or null when the room has no battery rule. */
  charge: number | null;
}

/**
 * Parts of R-01 that change how it fits and acts in the room: neck height (collision height),
 * the head lamp and the optional battery. Pure state, owned by World and replayable.
 */
export class RobotBody {
  head = 0;
  lamp = false;
  aim: Aim = [...REST_AIM];
  mode: RobotModeId = DEFAULT_ROBOT_MODE;
  charge: number | null;

  constructor(readonly battery: BatteryConfig | undefined) {
    this.charge = battery ? battery.capacity : null;
  }

  /** Total height used for collisions: the chassis plus the current neck extension. */
  get height() {
    return robotDimensions.height + this.head;
  }

  get empty() {
    return this.charge !== null && this.charge <= 0;
  }

  /** Fraction of the battery left, 1 without battery rule. */
  get level() {
    return this.battery && this.charge !== null ? Math.max(0, this.charge / this.battery.capacity) : 1;
  }

  /** Spends energy; returns false when the battery is already empty. */
  spend(amount: number) {
    if (this.charge === null || amount <= 0) return !this.empty;
    if (this.empty) return false;
    this.charge = Math.max(0, this.charge - amount);
    return true;
  }

  get state(): BodyState {
    return { head: this.head, lamp: this.lamp, charge: this.charge, aim: [...this.aim], ...(this.mode !== DEFAULT_ROBOT_MODE ? { mode: this.mode } : {}) };
  }

  restore(state: BodyState) {
    const mode = state.mode ?? DEFAULT_ROBOT_MODE;
    if (!robotModeIds.includes(mode)) return false;
    const { neck } = ROBOT_MODES[mode];
    if (state.head < neck.min - 1e-9 || state.head > neck.max + 1e-9) return false;
    if ((state.charge === null) !== (this.battery === undefined)) return false;
    if (state.charge !== null && (state.charge < 0 || state.charge > this.battery!.capacity)) return false;
    const aim = state.aim ?? REST_AIM;
    if (clampAimFor(mode, aim).some((value, axis) => Math.abs(value - aim[axis]!) > 1e-3)) return false;
    this.mode = mode;
    this.head = state.head;
    this.lamp = state.lamp;
    this.aim = clampAimFor(mode, aim);
    this.charge = state.charge;
    return true;
  }
}
