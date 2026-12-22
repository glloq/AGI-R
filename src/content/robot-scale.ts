import type { Entity, Room } from './room';

/** R-01's sizes in a level (`robotScale`). */
export const ROBOT_SCALE = { min: 0.5, max: 2 } as const;

/** The part of `factor` R-01's size can take in this level. */
export function robotFactor(room: Pick<Room, 'robotScale'>, factor: number) {
  const scale = room.robotScale ?? 1;
  return Math.max(ROBOT_SCALE.min / scale, Math.min(ROBOT_SCALE.max / scale, factor));
}

/** The room with R-01 at that size (1: no field). */
export function withRobotScale(room: Room, scale: number): Room {
  const { robotScale: _before, ...rest } = room;
  void _before;
  const tidy = Math.round(Math.max(ROBOT_SCALE.min, Math.min(ROBOT_SCALE.max, scale)) * 100) / 100;
  return tidy === 1 ? rest : { ...rest, robotScale: tidy };
}

/**
 * R-01 `factor` times as big, its proportions kept, standing where it stood; its start capsule
 * grows with it, from the floor (greg 2026-12-22: the robot or its box, the same thing).
 */
export function resizeRobot(room: Room, factor: number): Room {
  const before = room.robotScale ?? 1;
  const next = withRobotScale(room, before * factor);
  const ratio = (next.robotScale ?? 1) / before;
  const capsule = room.entities.find(entity => entity.mechanism?.type === 'capsule' && entity.mechanism.start);
  if (!capsule || ratio === 1) return next;
  const round = (value: number) => Math.round(value * 10000) / 10000;
  const [x, y, z] = capsule.position;
  const [width, height, depth] = capsule.size;
  const size: Entity['size'] = [round(width * ratio), round(height * ratio), round(depth * ratio)];
  return { ...next, entities: next.entities.map(entity => (entity === capsule ? { ...capsule, size, position: [x, round(y - height / 2 + size[1] / 2), z] } as Entity : entity)) };
}
