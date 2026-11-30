import { intersectBox } from '../core/segment';
import { robotDimensions } from './robot';
import type { World } from './world';

type Position = [number, number, number];

const photoRange = 6;
const photoThrowRatio = 1.5;

/**
 * Size of the projected picture on a surface at `distance`, like a real projector with a fixed
 * throw ratio: twice as far, twice as large. Never limited by the surface it lands on: what does
 * not fit spills over onto what lies behind.
 */
export function projectedImageSize(distance: number, aspect: number) {
  const width = distance / photoThrowRatio;
  return { width, height: width / aspect };
}

/** Half-angle of the projector cone that circumscribes the picture rectangle. */
export function projectorConeAngle(aspect: number) {
  const half = 0.5 / photoThrowRatio;
  return Math.atan(Math.hypot(half, half / aspect));
}

/** Picture width on a photo reader face (the trames stay inside the reader). */
export function projectedPhotoWidth(distance: number, aspect: number, availableWidth: number, availableHeight: number) {
  return Math.min(distance / photoThrowRatio, availableWidth, availableHeight * aspect);
}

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
  const end: Position = [
    eye[0] + direction[0] * photoRange,
    eye[1] + direction[1] * photoRange,
    eye[2] + direction[2] * photoRange,
  ];
  let fraction = 1;
  let surface;
  for (const entity of world.bodies) {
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
  return { ...surface, contact, distance: fraction * photoRange };
}
