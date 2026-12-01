import type { Room } from '../content/room';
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

export type BatteryConfig = NonNullable<Room['battery']>;

export interface BodyState {
  head: number;
  lamp: boolean;
  /** Head aim (yaw, pitch, roll); absent in older snapshots (the rest aim). */
  aim?: Aim;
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
    return { head: this.head, lamp: this.lamp, charge: this.charge, aim: [...this.aim] };
  }

  restore(state: BodyState) {
    if (state.head < HEAD.min - 1e-9 || state.head > HEAD.max + 1e-9) return false;
    if ((state.charge === null) !== (this.battery === undefined)) return false;
    if (state.charge !== null && (state.charge < 0 || state.charge > this.battery!.capacity)) return false;
    const aim = state.aim ?? REST_AIM;
    if (clampAim(aim).some((value, axis) => Math.abs(value - aim[axis]!) > 1e-3)) return false;
    this.head = state.head;
    this.lamp = state.lamp;
    this.aim = clampAim(aim);
    this.charge = state.charge;
    return true;
  }
}
