import type { Entity } from '../content/room';
import { groundAt, rampTop, STEP_HEIGHT } from './terrain';

type Vec3 = readonly [number, number, number];
type Locate = (entity: Entity) => [number, number, number];

/**
 * R-01's running gear: the two tracks (centres 33 cm apart, 29 cm long) hang from the chassis
 * on a suspension that lets each one drop 5 cm or rise a step. Visual only: the game logic keeps
 * one position and one ground height for the robot (terrain.ts), the tracks follow the ground.
 */
export const TRACKS = {
  /** Distance between the track centres (m). */
  span: 0.33,
  /** Distance between the front and rear contact points of a track (m). */
  length: 0.26,
  /** How far a track hangs below the robot when its ground drops away (ledge, hop) (m). */
  travel: 0.05,
  /**
   * On a ramp or stairs the logic puts the robot at the highest point under its footprint: the
   * lower contacts can be well below it. Within this depth, tracks rest on the real slope.
   */
  slopeReach: 0.2,
} as const;

/**
 * Chassis kept « relatively level »: it follows a fraction of the ground angle, up to a limit.
 * The tracks take the rest of the slope.
 */
export const CHASSIS = { rollShare: 0.3, maxRoll: 0.12, pitchShare: 0.45, maxPitch: 0.18 } as const;

/** Ground heights under the front and rear contact points of one track. */
export interface TrackGround {
  readonly front: number;
  readonly rear: number;
}

export interface TrackSamples {
  readonly left: TrackGround;
  readonly right: TrackGround;
}

/**
 * How far from the robot's centre a body can be and still lie under a contact point or under the
 * slope test: half the span and half the length of the tracks (whatever the heading), plus the
 * radius of a contact test (at R-01's normal size). The slope test (span / 2 + 0.05) reaches less far.
 */
const SAMPLE_REACH = TRACKS.span / 2 + TRACKS.length / 2 + 0.02;
/** From the highest point under the robot to the lower contacts, along a ramp (m, a little more than a radius and half a track). */
const RAMP_REACH = 0.36;
/** Bodies near the robot, refilled at each sampling (no array made per image). */
const near: Entity[] = [];

/**
 * Samples the ground under both tracks, front and rear, for a robot at `position` (feet height)
 * facing `heading`. Each height is the highest support a track can rest on (at most a step above
 * the robot), and never more than the suspension travel below it.
 *
 * One pass over the room keeps the few bodies within reach of the tracks; the five ground tests
 * (the slope, then the four contacts) only read those. A body left out could not have been under
 * any of them, so the heights are the ones five full passes gave. `ramp`: the one it stands on.
 */
export function sampleTracks(entities: readonly Entity[], locate: Locate, position: Vec3, heading: number, scale = 1, ramp?: Entity): TrackSamples {
  const around = SAMPLE_REACH * scale;
  const x = position[0];
  const y = position[1];
  const z = position[2];
  near.length = 0;
  for (let index = 0; index < entities.length; index++) {
    const entity = entities[index]!;
    const at = locate(entity);
    if (Math.abs(x - at[0]) < entity.size[0] / 2 + around && Math.abs(z - at[2]) < entity.size[2] / 2 + around) near.push(entity);
  }
  const forwardX = -Math.sin(heading);
  const forwardZ = -Math.cos(heading);
  const rightX = Math.cos(heading);
  const rightZ = -Math.sin(heading);
  // On a slope the contacts follow it; elsewhere a track over a drop hangs at full travel.
  const onSlope = rampTop(near, locate, x, z, (TRACKS.span / 2 + 0.05) * scale, y) > -Infinity;
  let reach: number = onSlope ? TRACKS.slopeReach : TRACKS.travel;
  // A steep ramp (down a duct, CONDUITS-25) falls away further than that under the lower contacts.
  if (onSlope && ramp?.slope) reach = Math.max(reach, RAMP_REACH * ramp.size[1] / ramp.size[ramp.slope[1] === 'x' ? 0 : 2]);
  const floor = y - reach * scale;
  const ceiling = y + STEP_HEIGHT;
  const halfSpan = TRACKS.span / 2 * scale;
  const halfLength = TRACKS.length / 2 * scale;
  const height = (side: number, along: number) => Math.min(ceiling, Math.max(floor,
    groundAt(near, locate, x + rightX * side * halfSpan + forwardX * along * halfLength, z + rightZ * side * halfSpan + forwardZ * along * halfLength, 0.02, y)));
  const samples = { left: { front: height(-1, 1), rear: height(-1, -1) }, right: { front: height(1, 1), rear: height(1, -1) } };
  // No body is kept alive by the list between two samplings.
  near.length = 0;
  return samples;
}

export interface TrackPose {
  /** Height of the track centre above the robot's feet (m, negative when it hangs lower). */
  readonly lift: number;
  /** Nose-up angle of the track (rad): it lies along its ground. */
  readonly pitch: number;
}

export interface SuspensionPose {
  readonly left: TrackPose;
  readonly right: TrackPose;
  /** The chassis: height above the robot's feet, roll (right side up, rad), pitch (nose up, rad). */
  readonly chassis: { readonly lift: number; readonly roll: number; readonly pitch: number };
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/**
 * The pose the running gear tends to: each track along its own ground; the chassis between the
 * two tracks, turned by a share of the ground's roll and pitch, within its limits. `airborne`
 * (a hop, a fall): the tracks hang at full travel, the chassis keeps its height. `scale`: R-01's size
 * in the level; the pose is that of its model, drawn at that size. `lying`: folded on a ramp, the
 * hull leans as much as its tracks (CONDUITS-25: kept level, it came out of a sloping duct).
 */
export function suspensionPose(samples: TrackSamples, y: number, airborne = false, scale = 1, lying = false): SuspensionPose {
  const track = (ground: TrackGround): TrackPose => ({
    lift: ((ground.front + ground.rear) / 2 - y) / scale,
    pitch: Math.atan2(ground.front - ground.rear, TRACKS.length * scale),
  });
  const left = track(samples.left);
  const right = track(samples.right);
  const roll = Math.atan2(right.lift - left.lift, TRACKS.span);
  const front = (samples.left.front + samples.right.front) / 2;
  const rear = (samples.left.rear + samples.right.rear) / 2;
  const pitch = Math.atan2(front - rear, TRACKS.length * scale);
  return {
    left, right,
    chassis: {
      // The chassis sits on its two tracks; in the air it stays put while the tracks hang down.
      lift: airborne ? 0 : (left.lift + right.lift) / 2,
      roll: clamp(roll * CHASSIS.rollShare, CHASSIS.maxRoll),
      pitch: lying ? pitch : clamp(pitch * CHASSIS.pitchShare, CHASSIS.maxPitch),
    },
  };
}

/** A damped spring (semi-implicit, sub-stepped): suspension travel and landing bounce. */
export class Spring {
  value: number;
  private velocity = 0;

  constructor(value: number, private readonly frequency: number, private readonly damping: number) {
    this.value = value;
  }

  /** Moves towards `target` for `seconds` (frames of 20–30 FPS are split into 1/120 s steps). */
  update(target: number, seconds: number) {
    const steps = Math.max(1, Math.ceil(seconds * 120));
    const dt = seconds / steps;
    const k = this.frequency * this.frequency;
    const c = 2 * this.damping * this.frequency;
    for (let i = 0; i < steps; i++) {
      this.velocity += (k * (target - this.value) - c * this.velocity) * dt;
      this.value += this.velocity * dt;
    }
    return this.value;
  }

  /** An impulse (a landing, a shock): the spring is given that speed and swings back by itself. */
  kick(speed: number) {
    this.velocity += speed;
  }

  /** Whether it has come to rest at `target`, within `tolerance`. */
  settled(target: number, tolerance: number) {
    return Math.abs(this.value - target) < tolerance && Math.abs(this.velocity) < tolerance * this.frequency;
  }

  /** Jumps to `value` at rest (room load, teleport). */
  reset(value: number) {
    this.value = value;
    this.velocity = 0;
  }
}
