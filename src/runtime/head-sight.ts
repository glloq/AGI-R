import { robotDimensions } from './robot';

type Vec3 = [number, number, number];

/**
 * The robot's line of sight (pure): eye at the head (neck `head` metres above its rest height),
 * looking along the heading turned by the head aim (yaw left positive, pitch up positive), and the
 * up direction of the head leaning by `roll` (positive: to the right). The camera of the robot
 * view, its head lamp and its projector all use this one axis.
 */
export function headSight(player: readonly number[], heading: number, head: number, aim: readonly number[]) {
  const [yaw = 0, pitch = 0, roll = 0] = aim;
  const turn = heading + yaw;
  const eye: Vec3 = [player[0]!, player[1]! + robotDimensions.eyeHeight + head, player[2]!];
  const direction: Vec3 = [-Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), -Math.cos(turn) * Math.cos(pitch)];
  // Up without roll (pitched with the head), and right (forward × up); roll turns up towards right.
  const level: Vec3 = [-Math.sin(turn) * -Math.sin(pitch), Math.cos(pitch), -Math.cos(turn) * -Math.sin(pitch)];
  const right: Vec3 = [Math.cos(turn), 0, -Math.sin(turn)];
  const up: Vec3 = [0, 1, 2].map(axis => level[axis]! * Math.cos(roll) + right[axis]! * Math.sin(roll)) as Vec3;
  return { eye, direction, up };
}
