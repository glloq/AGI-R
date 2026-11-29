import { intersectBox } from '../core/segment';
import { robotDimensions } from './robot';
import type { World } from './world';

type Position = [number, number, number];

export interface PhotoAim {
  height: number;
  yaw: number;
  pitch: number;
}

export function robotSight(world: World, aim: PhotoAim) {
  const [x, y, z] = world.player;
  const eye: Position = [x, y + robotDimensions.eyeHeight, z];
  if (aim.height !== 0) {
    const elevated: Position = [x, eye[1] + aim.height, z];
    const clearance = world.obstruction(eye, elevated, 0.015);
    eye[1] += aim.height * (clearance === 1 ? 1 : Math.max(0, clearance - 0.05));
  }
  const heading = world.heading + aim.yaw;
  const direction: Position = [
    -Math.sin(heading) * Math.cos(aim.pitch), Math.sin(aim.pitch), -Math.cos(heading) * Math.cos(aim.pitch),
  ];
  return { eye, direction };
}

export function firstPhotoSurface(world: World, eye: Position, direction: Position) {
  const end: Position = [eye[0] + direction[0] * 6, eye[1] + direction[1] * 6, eye[2] + direction[2] * 6];
  let fraction = 1;
  let surface;
  for (const entity of world.room.entities) {
    if (!entity.solid) continue;
    const center = world.position(entity);
    const hit = intersectBox(eye, end, center, entity.size);
    if (hit !== null && hit < fraction) {
      fraction = hit;
      surface = { entity, center };
    }
  }
  if (!surface || fraction <= 0.001) return;
  const contact: Position = [
    eye[0] + (end[0] - eye[0]) * fraction,
    eye[1] + (end[1] - eye[1]) * fraction,
    eye[2] + (end[2] - eye[2]) * fraction,
  ];
  return { ...surface, contact };
}
