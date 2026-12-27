import { turnedAbout } from './facing';
import { headSight } from './head-sight';
import type { Entity, Mechanism } from '../content/room';

type Vec3 = [number, number, number];
type Light = Extract<Mechanism, { type: 'light' }>;

/** Head lamp of R-01, in the robot frame (forward is -Z): position, aim point, reach and cone. */
/**
 * R-01 head lamp: in the visor, on the axis of the camera and the projector (`ahead` metres in
 * front of the eye along the aim), with its reach and half-angle (30°: looking straight ahead,
 * it lights the floor from about 60 cm in front of the robot).
 */
/** The head lamp: it really lights far (8 m, greg 2026-12-10, lot GR-9); the LED of the head lights about 1 m. */
export const ROBOT_LAMP = { ahead: 0.08, foldedAhead: 0.02, range: 8, angle: Math.PI / 6 };

/**
 * The two powers of the head lamp (lot HJ-1, greg 2026-12-11, replaces the three of GR-10): a
 * normal beam of 4 m, and a boost of 8 m that lasts 10 s at most (L, or the button next to the
 * lamp). `use` is the share of the level's `lampPerSecond` it draws: 10 s of boost cost as much as
 * one minute of normal lamp. `intensity` is how bright it is drawn.
 */
export const LAMP_POWERS = [
  { id: 'normal', label: 'normale', range: 4, intensity: 4, use: 1 },
  { id: 'boost', label: 'boost', range: ROBOT_LAMP.range, intensity: 7, use: 6 },
] as const;
export type LampPower = 0 | 1;
export const DEFAULT_LAMP_POWER: LampPower = 0;
export const BOOST_LAMP_POWER: LampPower = 1;

/**
 * Heat of the boost (HJ-1): it rises one second per second of boost; at `limit` the lamp
 * overheats, switches itself off and cannot be lit again before it has cooled down completely
 * (`overheatedCooling` per second, 15 s from the limit). Out of boost it cools at `cooling` per
 * second when the lamp is off, and 2.5 times slower when it stays lit at 4 m (`litCooling`,
 * greg 2026-12-11): a boost run again soon is shorter, less so after switching the lamp off.
 */
export const LAMP_HEAT = { limit: 10, cooling: 1, litCooling: 0.4, overheatedCooling: 10 / 15 } as const;

/** A power by its number; an unknown one (the « forte » of older saves) is the normal beam. */
export const lampPower = (power: number | undefined) => LAMP_POWERS[power ?? DEFAULT_LAMP_POWER] ?? LAMP_POWERS[DEFAULT_LAMP_POWER];

/** Beam direction of a spot from its yaw and pitch (same convention as projectors). */
export function lightDirection(light: Pick<Light, 'yaw' | 'pitch'>): Vec3 {
  const horizontal = Math.cos(light.pitch);
  return [Math.sin(light.yaw) * horizontal, Math.sin(light.pitch), -Math.cos(light.yaw) * horizontal];
}

export interface Emitter {
  readonly origin: Vec3;
  readonly range: number;
  /** Spot direction and half-angle; undefined for an omnidirectional light. */
  readonly cone?: { direction: Vec3; angle: number };
  /** Entity to ignore when testing occlusion (the fixture itself). */
  readonly ignore?: string;
}

/**
 * Robot head lamp as an emitter, from the robot pose. The lamp sits on the head: it rises and
 * lowers with the neck (`head`, metres from the rest pose) and keeps its aim.
 */
export function robotLampEmitter(player: Vec3, heading: number, head = 0, aim: readonly number[] = [0, 0, 0], ahead = 0, power: LampPower = DEFAULT_LAMP_POWER, scale = 1): Emitter {
  const { eye, direction } = headSight(player, heading, head, aim, ahead, scale);
  // The folded head is already at the front of the tank: 8 cm further, its lamp went through the wall it touches.
  const reach = ahead ? ROBOT_LAMP.foldedAhead : ROBOT_LAMP.ahead;
  const origin = eye.map((value, axis) => value + direction[axis]! * reach * scale) as Vec3;
  return { origin, range: lampPower(power).range, cone: { direction, angle: ROBOT_LAMP.angle } };
}

/** `turn`: how far what the lamp stands on has turned about the vertical (PORTER-2). */
export function lightEmitter(entity: Entity, position: Vec3, turn = 0): Emitter {
  const light = entity.mechanism as Light;
  return {
    origin: position,
    range: light.range,
    cone: light.kind === 'spot' ? { direction: turnedAbout(lightDirection(light), turn), angle: light.angle } : undefined,
    ignore: entity.id,
  };
}

/** What `illumination` answers: lit, or the first test that fails (range, then cone, then sight). */
export type Illumination = 'lit' | 'range' | 'cone' | 'blocked';

/**
 * Whether `point` receives light from `emitter`, and if not why: within range, inside the cone
 * for spots and with a clear line of sight. Geometry only, so the result never depends on the
 * graphics profile.
 */
export function illumination(emitter: Emitter, point: Vec3, obstruction: (start: Vec3, end: Vec3, ignore?: string) => number): Illumination {
  const delta: Vec3 = [point[0] - emitter.origin[0], point[1] - emitter.origin[1], point[2] - emitter.origin[2]];
  const distance = Math.hypot(...delta);
  if (distance < 1e-6) return 'lit';
  if (distance > emitter.range) return 'range';
  if (emitter.cone) {
    const cos = (delta[0] * emitter.cone.direction[0] + delta[1] * emitter.cone.direction[1] + delta[2] * emitter.cone.direction[2]) / distance;
    if (cos < Math.cos(emitter.cone.angle)) return 'cone';
  }
  return obstruction(emitter.origin, point, emitter.ignore) >= 1 ? 'lit' : 'blocked';
}

/** Whether `point` receives light from `emitter` (see `illumination`). */
export function illuminates(emitter: Emitter, point: Vec3, obstruction: (start: Vec3, end: Vec3, ignore?: string) => number) {
  return illumination(emitter, point, obstruction) === 'lit';
}
