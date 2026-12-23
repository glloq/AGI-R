import type { Entity } from '../content/room';

type Position = [number, number, number];

/** Yaw of an entity's front (+z turned by its quarter turns and free angle), in radians. */
export function frontYaw(entity: Pick<Entity, 'yaw' | 'angle'>) {
  return (entity.yaw ?? 0) * Math.PI / 2 + (entity.angle ?? 0) * Math.PI / 180;
}

/** Unit vector a head looks along: yaw 0 looks along +z, pitch > 0 looks down. */
export function lookDirection(yaw: number, pitch: number): Position {
  return [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
}
