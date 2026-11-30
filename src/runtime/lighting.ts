import type { Entity, Mechanism } from '../content/room';

type Vec3 = [number, number, number];
type Light = Extract<Mechanism, { type: 'light' }>;

/** Head lamp of R-01, in the robot frame (forward is -Z): position, aim point, reach and cone. */
export const ROBOT_LAMP = { offset: [0, 0.31, -0.18] as Vec3, target: [0, 0.06, -2] as Vec3, range: 4, angle: Math.PI / 7 };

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
export function robotLampEmitter(player: Vec3, heading: number, head = 0): Emitter {
  const rotate = ([x, y, z]: Vec3): Vec3 => [x * Math.cos(heading) + z * Math.sin(heading), y, -x * Math.sin(heading) + z * Math.cos(heading)];
  const offset = rotate(ROBOT_LAMP.offset);
  const target = rotate(ROBOT_LAMP.target);
  const origin: Vec3 = [player[0] + offset[0], player[1] + offset[1] + head, player[2] + offset[2]];
  const aim: Vec3 = [target[0] - offset[0], target[1] - offset[1], target[2] - offset[2]];
  const length = Math.hypot(...aim);
  return { origin, range: ROBOT_LAMP.range, cone: { direction: aim.map(value => value / length) as Vec3, angle: ROBOT_LAMP.angle } };
}

export function lightEmitter(entity: Entity, position: Vec3): Emitter {
  const light = entity.mechanism as Light;
  return {
    origin: position,
    range: light.range,
    cone: light.kind === 'spot' ? { direction: lightDirection(light), angle: light.angle } : undefined,
    ignore: entity.id,
  };
}

/**
 * Whether `point` receives light from `emitter`: within range, inside the cone for spots and with
 * a clear line of sight. Geometry only, so the result never depends on the graphics profile.
 */
export function illuminates(emitter: Emitter, point: Vec3, obstruction: (start: Vec3, end: Vec3, ignore?: string) => number) {
  const delta: Vec3 = [point[0] - emitter.origin[0], point[1] - emitter.origin[1], point[2] - emitter.origin[2]];
  const distance = Math.hypot(...delta);
  if (distance > emitter.range || distance < 1e-6) return distance < 1e-6;
  if (emitter.cone) {
    const cos = (delta[0] * emitter.cone.direction[0] + delta[1] * emitter.cone.direction[1] + delta[2] * emitter.cone.direction[2]) / distance;
    if (cos < Math.cos(emitter.cone.angle)) return false;
  }
  return obstruction(emitter.origin, point, emitter.ignore) >= 1;
}
