import { intersectBox } from '../core/segment';
import { robotDimensions } from './robot';
import type { World } from './world';

type Position = [number, number, number];

const photoRange = 6;

/**
 * Throw ratio of the robot projector (distance / picture width). The player widens or narrows
 * the projection angle: a small ratio enlarges the picture at the same distance.
 */
export const PROJECTOR_THROW = { min: 0.6, max: 2.5, default: 1.5, step: 1.15 } as const;

export function clampThrow(ratio: number) {
  return Math.min(PROJECTOR_THROW.max, Math.max(PROJECTOR_THROW.min, ratio));
}

/**
 * Size of the projected picture on a surface at `distance`, like a real projector: twice as far,
 * twice as large; a wider angle (smaller throw ratio) also enlarges it. Never limited by the
 * surface it lands on: what does not fit spills over onto what lies behind.
 */
export function projectedImageSize(distance: number, aspect: number, throwRatio: number = PROJECTOR_THROW.default) {
  const width = distance / throwRatio;
  return { width, height: width / aspect };
}

/** Half-angle of the projector cone that circumscribes the picture rectangle. */
export function projectorConeAngle(aspect: number, throwRatio: number = PROJECTOR_THROW.default) {
  const half = 0.5 / throwRatio;
  return Math.atan(Math.hypot(half, half / aspect));
}

/** Picture width on a photo reader face (the trames stay inside the reader). */
export function projectedPhotoWidth(distance: number, aspect: number, availableWidth: number, availableHeight: number, throwRatio: number = PROJECTOR_THROW.default) {
  return Math.min(distance / throwRatio, availableWidth, availableHeight * aspect);
}

/**
 * The photo frame of the robot camera: the centred 4:3 part of the view, 80 % of its limiting
 * side. The first-person view outlines it and the capture keeps exactly this part.
 */
export const PHOTO_FRAME = { aspect: 4 / 3, fill: 0.8 } as const;

export function photoFrame(width: number, height: number) {
  const w = Math.min(width * PHOTO_FRAME.fill, height * PHOTO_FRAME.fill * PHOTO_FRAME.aspect);
  const h = w / PHOTO_FRAME.aspect;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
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
