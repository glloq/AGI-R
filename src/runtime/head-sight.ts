import { robotDimensions } from './robot';

type Vec3 = [number, number, number];

/**
 * Near limit of the robot view with the head folded, m at R-01's normal size: its eye comes within
 * 3 cm of a wall it touches, less the slant to the corners of a 21:9 picture.
 */
export const FOLDED_NEAR = 0.015;

/** A look up or down leaning with the slope, short of the vertical (radians). */
export const leanPitch = (pitch: number, tilt: number) => tilt ? Math.max(-1.5, Math.min(1.5, pitch + tilt)) : pitch;

/**
 * The robot's line of sight (pure): eye at the head (neck `head` metres above its rest height),
 * looking along the heading turned by the head aim (yaw left positive, pitch up positive), and the
 * up direction of the head leaning by `roll` (positive: to the right). `ahead`: the eye moved
 * forwards along the heading (the folded head of the compact tank). The camera of the robot
 * view, its head lamp and its projector all use this one axis. `scale`: R-01's size in the level.
 */
export function headSight(player: readonly number[], heading: number, head: number, aim: readonly number[], ahead = 0, scale = 1) {
  const [yaw = 0, pitch = 0, roll = 0] = aim;
  const turn = heading + yaw;
  // A folded head (ADR 0150) sits `ahead` metres in front of the centre, along the heading.
  const eye: Vec3 = [player[0]! - Math.sin(heading) * ahead * scale, player[1]! + (robotDimensions.eyeHeight + head) * scale, player[2]! - Math.cos(heading) * ahead * scale];
  const direction: Vec3 = [-Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), -Math.cos(turn) * Math.cos(pitch)];
  // Up without roll (pitched with the head), and right (forward × up); roll turns up towards right.
  const level: Vec3 = [-Math.sin(turn) * -Math.sin(pitch), Math.cos(pitch), -Math.cos(turn) * -Math.sin(pitch)];
  const right: Vec3 = [Math.cos(turn), 0, -Math.sin(turn)];
  const up: Vec3 = [0, 1, 2].map(axis => level[axis]! * Math.cos(roll) + right[axis]! * Math.sin(roll)) as Vec3;
  return { eye, direction, up };
}

/**
 * The head aim (yaw left positive, pitch up positive, radians) that makes `headSight` look from the
 * eye straight at `target` (pure, the inverse of the line of sight): the yaw relative to the
 * heading, within ±π. No limit applied: the caller bounds it to the neck's travel.
 */
export function aimToward(player: readonly number[], heading: number, head: number, target: readonly number[], scale = 1): [yaw: number, pitch: number] {
  const dx = target[0]! - player[0]!;
  const dy = target[1]! - (player[1]! + (robotDimensions.eyeHeight + head) * scale);
  const dz = target[2]! - player[2]!;
  const flat = Math.hypot(dx, dz);
  // direction = (−sin(turn)·cos(pitch), sin(pitch), −cos(turn)·cos(pitch)).
  const turn = flat < 1e-9 ? heading : Math.atan2(-dx, -dz);
  let yaw = turn - heading;
  while (yaw > Math.PI) yaw -= 2 * Math.PI;
  while (yaw <= -Math.PI) yaw += 2 * Math.PI;
  return [yaw, Math.atan2(dy, flat)];
}
