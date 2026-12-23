import { intersectBox } from '../core/segment';
import { headSight, leanPitch } from './head-sight';
import { ROBOT_MODES } from './robot-body';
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

/**
 * The photo frame of the robot camera: the centred 4:3 part of the view, 80 % of its limiting
 * side. The first-person view outlines it and the capture keeps exactly this part.
 */
export const PHOTO_FRAME = { aspect: 4 / 3, fill: 0.8 } as const;

/** `fill`: a larger share on a phone (`phone-lens.ts`, which keeps the same picture in it). */
export function photoFrame(width: number, height: number, fill: number = PHOTO_FRAME.fill) {
  const w = Math.min(width * fill, height * fill * PHOTO_FRAME.aspect);
  const h = w / PHOTO_FRAME.aspect;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}

export interface PhotoAim {
  height: number;
  yaw: number;
  pitch: number;
  /** Head lean (radians, positive to the right). */
  roll?: number;
}

/**
 * Where the robot looks from and towards (headSight), the neck raise limited by what is above the
 * head. Camera, lamp and projector share it.
 */
export function robotSight(world: World, aim: PhotoAim) {
  const height = aim.height * world.size.scale;
  const sight = headSight(world.player, world.heading, 0, [aim.yaw, leanPitch(aim.pitch, world.headTilt), aim.roll ?? 0], ROBOT_MODES[world.body.mode].ahead, world.size.scale);
  const eye = sight.eye;
  // A lowered neck (the compact tank) always lowers the eye: nothing above can stop it, and the
  // test from the rest height would start inside a low roof (a duct, PL-10) and keep the eye there.
  if (height < 0) eye[1] += height;
  else if (height > 0) {
    const elevated: Position = [eye[0], eye[1] + height, eye[2]];
    const clearance = world.obstruction(eye, elevated, 0.015);
    eye[1] += height * (clearance === 1 ? 1 : Math.max(0, clearance - 0.05));
  }
  // The folded head follows the slope under it: in a duct going down, it stays under the roof.
  eye[1] -= world.headDip;
  return { eye, direction: sight.direction, up: sight.up };
}

export function firstPhotoSurface(world: World, eye: Position, direction: Position) {
  const end: Position = [
    eye[0] + direction[0] * photoRange,
    eye[1] + direction[1] * photoRange,
    eye[2] + direction[2] * photoRange,
  ];
  let fraction = 1;
  let surface;
  for (const entity of world.layers.opaque) {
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
