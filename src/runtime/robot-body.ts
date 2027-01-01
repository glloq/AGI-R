import { BOOST_LAMP_POWER, DEFAULT_LAMP_POWER, LAMP_HEAT, type LampPower } from './lighting';
import type { Room } from '../content/room';
import { ARMS_BATTERY_SHARE, CARRY_BATTERY_SHARE, COMPACT_BATTERY_FACTOR, HUMANOID_BATTERY_FACTOR, DEFAULT_ROBOT_MODE, PUSH_CAPACITY, robotModeIds, type RobotModeId } from '../content/robot-modes';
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
 * The folded head of the compact tank (ADR 0150): the telescopic neck retracted and folded 90°
 * forwards, the head lying on the front of the tank. It looks down to 45° (greg, 2026-12-27), up about 85° and
 * only 12° to either side; it does not lean.
 */
/**
 * The head on its raised neck (tall tank, humanoid; greg, 2026-12-14): ±90° aside, about 50° down,
 * up to 80° to see the ceiling, ±45° of lean.
 */
export const RAISED_AIM = { yaw: Math.PI / 2, pitch: Math.PI * 80 / 180, roll: Math.PI / 4, down: Math.PI * 50 / 180 } as const;

export const FOLDED_AIM = { yaw: Math.PI / 15, pitch: Math.PI * 85 / 180, roll: 0, down: Math.PI / 4 } as const;

/** How far R-01 looks down in a start capsule that opens at the front (ADR 0150), short of the folded head's limit. */
export const CAPSULE_LOOK_DOWN = Math.PI / 6;

/**
 * Neck lift of the humanoid mode (ADR 0092): the eyes at table height (0.34 + 0.42 = 0.76 m), the
 * robot 0.80 m tall. Until the humanoid model exists, the telescopic neck carries the head there.
 */
export const HUMANOID_LIFT = 0.42;
const notches = (count: number) => Math.round((HUMANOID_LIFT + count * HEAD.step) * 1000) / 1000;
/**
 * The humanoid's head lift (greg, 2026-12-22, RIG-15): five notches out at rest, clear of the
 * shoulders however it turns; H and B move it, one notch down (still clear) and seven up, on a
 * telescopic neck.
 */
export const HUMANOID_HEAD = notches(5);
const HUMANOID_NECK_TRAVEL = { min: notches(4), max: notches(12) } as const;

export interface RobotModeProfile {
  /** Neck travel allowed in this mode, and where the neck goes when the robot takes it. */
  readonly neck: { readonly min: number; readonly max: number; readonly rest: number };
  /**
   * Head aim limits (radians); 0: that axis is locked straight. `pitch` bounds looking up, and
   * looking down too unless `down` bounds it apart (the folded head, ADR 0150).
   */
  readonly aim: { readonly yaw: number; readonly pitch: number; readonly roll: number; readonly down?: number };
  /**
   * The head folded down on the front of the tank (compact, ADR 0150): the robot view only, the
   * eye `ahead` metres in front of the centre of the robot (0: the head above the centre).
   */
  readonly folded: boolean;
  readonly ahead: number;
  /** How the mode carries its weight (ADR 0132). None of it changes a drive on level concrete. */
  readonly drive: RobotDriveProfile;
}

/**
 * Mechanics of a robot mode (ADR 0132): a virtual centre of gravity (higher when the robot stands
 * tall) decides how well it holds a slippery floor, a slope and an edge, and what it can push.
 * The tracks are the same in every mode: their footprint and the speed on level concrete are too.
 */
export interface RobotDriveProfile {
  /** Height of the virtual centre of gravity above the feet (m): diagnostics and presentation. */
  readonly cog: number;
  /** Share of a surface's adherence the mode keeps where the floor is not the reference. */
  readonly grip: number;
  /** Top speed lost per unit of slope climbed (sine of the slope). */
  readonly climb: number;
  /** What it can start moving by pushing (kg, on the reference floor). */
  readonly push: number;
  /** Seconds of travel the centre of gravity leads the robot by (it tips sooner at speed). */
  readonly lead: number;
  /** Seconds it teeters over an edge before it tips off. */
  readonly tip: number;
  /** Amplitude of the procedural reactions of the hull (1: the tall tank). */
  readonly lean: number;
  /** Boost (lot ROBOT): top speed as a share of the normal one while Maj is held. */
  readonly boost: number;
  /** Share of the adherence kept above the normal top speed: the robot drifts in bends. */
  readonly drift: number;
  /** Sideways skid (m/s) above the normal top speed past which the robot loses control. */
  readonly spinOut: number;
  /** How it loses control: the tank spins out, the humanoid (on its legs) stumbles. */
  readonly gait: 'tracks' | 'legs';
}

/**
 * What each robot mode changes in the World (ADR 0092). Compact: the head folded down on the front
 * of the tank (lowest neck, fixed, ADR 0150), seen only from the robot view. Tall: the tank as before the
 * modes. Humanoid: the eyes at table height or above. The drive is the same in every mode.
 */
export const ROBOT_MODES: Readonly<Record<RobotModeId, RobotModeProfile>> = {
  compact: { neck: { min: HEAD.min, max: HEAD.min, rest: HEAD.min }, aim: FOLDED_AIM, folded: true, ahead: 0.17,
    drive: { cog: 0.12, grip: 1.15, climb: 0.45, push: PUSH_CAPACITY.compact, lead: 0.03, tip: 0.5, lean: 0.6, boost: 1.6, drift: 0.45, spinOut: 1.6, gait: 'tracks' } },
  // greg (2026-12-15): the tall tank starts one notch up (one H); the humanoid's head
  // moves too since 2026-12-22 (RIG-15).
  tall: { neck: { min: HEAD.min, max: HEAD.max, rest: HEAD.step }, aim: RAISED_AIM, folded: false, ahead: 0,
    drive: { cog: 0.2, grip: 1, climb: 0.6, push: PUSH_CAPACITY.tall, lead: 0.06, tip: 0.35, lean: 1, boost: 1.8, drift: 0.35, spinOut: 1.3, gait: 'tracks' } },
  humanoid: { neck: { ...HUMANOID_NECK_TRAVEL, rest: HUMANOID_HEAD }, aim: RAISED_AIM, folded: false, ahead: 0,
    drive: { cog: 0.38, grip: 0.85, climb: 0.9, push: PUSH_CAPACITY.humanoid, lead: 0.12, tip: 0.22, lean: 1.5, boost: 1.5, drift: 0.4, spinOut: 0.8, gait: 'legs' } },
};

/** Bounds of the head aim of a mode, per axis: [min, max] in radians. */
export function aimRange(mode: RobotModeId) {
  const { yaw, pitch, roll, down = pitch } = ROBOT_MODES[mode].aim;
  return { yaw: [-yaw, yaw], pitch: [-down, pitch], roll: [-roll, roll] } as const;
}

/** An aim within the limits of a mode, rounded to the millirad. */
export function clampAimFor(mode: RobotModeId, aim: readonly number[]): Aim {
  const range = aimRange(mode);
  const limit = (value: number | undefined, [min, max]: readonly [number, number]) =>
    Math.round(Math.max(min, Math.min(max, Number.isFinite(value) ? value! : 0)) * 1000) / 1000;
  return [limit(aim[0], range.yaw), limit(aim[1], range.pitch), limit(aim[2], range.roll)];
}

export type BatteryConfig = NonNullable<Room['battery']>;
/** What R-01 is doing with its body, as the battery counts it. */
export interface Posture { mode: RobotModeId; arms: boolean; held: boolean; /** What the thing held costs, against a light one (MAINS-4). */ load?: number }
/** The share of every cost R-01 pays in this posture (greg, 2026-12-22): its mode, plus the arms out, plus a thing held. */
export const batteryFactor = (battery: BatteryConfig, { mode, arms, held, load = 1 }: Posture) =>
  (mode === 'compact' ? battery.compactFactor ?? COMPACT_BATTERY_FACTOR : mode === 'humanoid' ? battery.humanoidFactor ?? HUMANOID_BATTERY_FACTOR : 1) *
  (1 + (arms ? battery.armsShare ?? ARMS_BATTERY_SHARE : 0) + (held ? (battery.carryShare ?? CARRY_BATTERY_SHARE) * load : 0));

/**
 * Notches of the gauge of what R-01 spends now, in multiples of the tall tank at rest: enough to
 * tell the postures at rest apart. The last three follow the level's price of a metre: the compact
 * tank rolling, the tall tank rolling, then the humanoid or the boost.
 */
const REST_NOTCHES = [0.05, 0.6, 0.9, 1.2, 1.7, 2.1, 2.5, 3, 3.7] as const;
/** The same for rolling, in metres paid per second. */
const ROLL_NOTCHES = [0.4, 1, 1.8] as const;
export const POWER_LEVELS = REST_NOTCHES.length + ROLL_NOTCHES.length;
/** The notch (0 to `POWER_LEVELS`) of a consumption in battery units per second. */
export function powerLevel(battery: BatteryConfig, perSecond: number) {
  // A level where resting is free keeps a scale: its lamp, else its metre.
  const unit = battery.idlePerSecond || battery.lampPerSecond * 2 || battery.perMetre / 5 || 1;
  return REST_NOTCHES.filter(notch => perSecond >= unit * notch).length +
    ROLL_NOTCHES.filter((notch, index) => perSecond >= Math.max(unit * (5 + index), battery.perMetre * notch)).length;
}
/** How long the consumption shown takes to follow the real one, seconds: an action shows as a short peak. */
const POWER_SMOOTHING = 0.3;

export interface BodyState {
  head: number;
  lamp: boolean;
  /** Power of the head lamp (`LAMP_POWERS`); absent: normal. Older saves may hold 2 (the old « forte »): normal. */
  lampPower?: LampPower | 2;
  /** Heat of the boost, seconds (HJ-1); absent: cold. */
  lampHeat?: number;
  /** The lamp overheated and cools down before it can be lit again; absent: no. */
  overheated?: boolean;
  /** Head aim (yaw, pitch, roll); absent in older snapshots (the rest aim). */
  aim?: Aim;
  /** Robot mode (v44, ADR 0092); absent: the tall tank (older snapshots, or that mode now). */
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
  /** Power of the head lamp chosen by the player: normal or boost (HJ-1). */
  lampPower: LampPower = DEFAULT_LAMP_POWER;
  /** Heat of the boost (`LAMP_HEAT`), seconds of boost not yet cooled. */
  lampHeat = 0;
  /** Overheated: the lamp is off and cannot be lit before `lampHeat` is back to 0. */
  overheated = false;
  aim: Aim = [...REST_AIM];
  mode: RobotModeId = DEFAULT_ROBOT_MODE;
  charge: number | null;
  /** Battery units spent per second, smoothed: what the screen shows. Never read by the rules, nor saved. */
  power = 0;
  private spent = 0;
  /** What the blows took since this body was made, in shares of a full battery: the screen shows each. Never saved. */
  blows = 0;

  /** `scale`: R-01's size in the level (robot.ts); `head` stays in metres of the normal size. */
  constructor(readonly battery: BatteryConfig | undefined, private readonly scale = 1) {
    this.charge = battery ? battery.capacity * (battery.startPercent ?? 100) / 100 : null;
  }

  /** Total height used for collisions: the chassis plus the current neck extension. */
  get height() {
    return (robotDimensions.height + this.head) * this.scale;
  }

  get empty() {
    return this.charge !== null && this.charge <= 0;
  }

  /** Fraction of the battery left, 1 without battery rule. */
  get level() {
    return this.battery && this.charge !== null ? Math.max(0, this.charge / this.battery.capacity) : 1;
  }

  /** Spends energy, at the share of the posture; returns false when the battery is already empty. */
  spend(amount: number, posture: Posture) {
    if (this.charge === null || amount <= 0) return !this.empty;
    if (this.empty) return false;
    const cost = amount * batteryFactor(this.battery!, posture);
    this.charge = Math.max(0, this.charge - cost);
    this.spent += cost;
    return true;
  }

  /** A blow takes `share` (0 to 1) of a full battery, whatever the posture; false without battery rule. */
  hurt(share: number) {
    if (this.charge === null || share <= 0) return false;
    this.blows += share;
    this.charge = Math.max(0, this.charge - this.battery!.capacity * share);
    if (this.charge < 1e-6) this.charge = 0;
    return true;
  }

  /** Once per tick: `power` follows what was spent since the last one. */
  powerStep(seconds: number) {
    if (seconds <= 0) return;
    this.power += (this.spent / seconds - this.power) * Math.min(1, seconds / POWER_SMOOTHING);
    if (this.power < 1e-6) this.power = 0;
    this.spent = 0;
  }

  /** Whether the boost is lighting now. */
  get boosting() {
    return this.lamp && this.lampPower === BOOST_LAMP_POWER;
  }

  /**
   * The heat of the lamp after `seconds` (HJ-1): it rises in boost, falls otherwise. Returns
   * `overheat` when the boost just reached the limit (the lamp is switched off, back to normal),
   * `cooled` when an overheated lamp can be lit again, `changed` when the heat moved, or nothing.
   */
  heatStep(seconds: number): 'overheat' | 'cooled' | 'changed' | undefined {
    if (seconds <= 0) return undefined;
    if (this.boosting) {
      this.lampHeat = Math.min(LAMP_HEAT.limit, this.lampHeat + seconds);
      if (this.lampHeat < LAMP_HEAT.limit) return 'changed';
      this.lamp = false;
      this.lampPower = DEFAULT_LAMP_POWER;
      this.overheated = true;
      return 'overheat';
    }
    if (this.lampHeat <= 0) return undefined;
    const rate = this.overheated ? LAMP_HEAT.overheatedCooling : this.lamp ? LAMP_HEAT.litCooling : LAMP_HEAT.cooling;
    this.lampHeat = Math.max(0, this.lampHeat - seconds * rate);
    if (this.lampHeat > 0) return 'changed';
    if (!this.overheated) return 'changed';
    this.overheated = false;
    return 'cooled';
  }

  get state(): BodyState {
    return {
      head: this.head, lamp: this.lamp, charge: this.charge, aim: [...this.aim], ...(this.mode !== DEFAULT_ROBOT_MODE ? { mode: this.mode } : {}),
      ...(this.lampPower !== DEFAULT_LAMP_POWER ? { lampPower: this.lampPower } : {}),
      ...(this.lampHeat > 0 ? { lampHeat: this.lampHeat } : {}), ...(this.overheated ? { overheated: true } : {}),
    };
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
    this.lampPower = state.lampPower === BOOST_LAMP_POWER ? BOOST_LAMP_POWER : DEFAULT_LAMP_POWER;
    this.lampHeat = Math.max(0, Math.min(LAMP_HEAT.limit, state.lampHeat ?? 0));
    this.overheated = (state.overheated ?? false) && this.lampHeat > 0;
    if (this.overheated) this.lamp = false;
    this.aim = clampAimFor(mode, aim);
    this.charge = state.charge;
    return true;
  }
}
