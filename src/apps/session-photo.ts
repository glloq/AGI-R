import { Vector3, type PerspectiveCamera } from 'three';
import type { RobotPhoto } from '../rendering/robot-photo';
import { family } from '../runtime/families';
import { clampThrow, firstPhotoSurface, photoFrame, PHOTO_FRAME } from '../runtime/photo-sight';
import { projectedInFrame, type PhotoContent } from '../runtime/robot-projector';
import type { World } from '../runtime/world';

type Vec3 = [number, number, number];

/**
 * Takes the robot's photo from the frame just drawn: the pixels inside the photo frame, the image
 * markings it caught (a visual secret knows where its image A is) and the throw ratio that projects
 * it back at its real size. While the projector is on, the projected photo is part of the new one
 * (photo of a projection): its images and its code carry over, placed where the projection lies
 * in the frame. Returns undefined when the capture failed (context lost, empty frame).
 */
export function capturePhoto(world: World, gl: WebGLRenderingContext | WebGL2RenderingContext, camera: PerspectiveCamera, photo: RobotPhoto, code?: string, fill?: number) {
  const crop = photoFrame(gl.drawingBufferWidth, gl.drawingBufferHeight, fill);
  const point = new Vector3();
  // A world point in photo coordinates (0..1 across the frame), or undefined behind the camera.
  const project = (position: Vec3): [number, number] | undefined => {
    point.set(...position).project(camera);
    if (point.z > 1) return undefined;
    return [((point.x + 1) / 2 * gl.drawingBufferWidth - crop.x) / crop.width, ((1 - point.y) / 2 * gl.drawingBufferHeight - crop.y) / crop.height];
  };
  const eye = camera.position.toArray() as Vec3;
  const images = family('photo').photographedImages(world, eye, project);
  const shotThrow = clampThrow(family('photo').frameThrow(camera.fov, crop.width, gl.drawingBufferHeight));
  const projector = world.projector;
  const projected = projector.on ? projector.projected : undefined;
  // The projection lands on a surface in front of the robot: it is in the photo.
  const lands = projected !== undefined && firstPhotoSurface(world, eye, camera.getWorldDirection(new Vector3()).toArray() as Vec3) !== undefined;
  const carried = lands ? projectedInFrame(projected, projector.throwRatio, shotThrow, PHOTO_FRAME.aspect, projector.flip) : [];
  const content: Omit<PhotoContent, 'aspect' | 'exposure'> = {
    ...(code ?? (lands ? projected.code : undefined) ? { code: code ?? projected!.code } : {}),
    images: [...images, ...carried].slice(0, 16).map(image => ({ ...image, rect: [...image.rect] as [number, number, number, number] })),
    throwRatio: shotThrow,
  };
  const taken = photo.capture(gl, content, fill);
  if (!taken) return undefined;
  // The notebook keeps the text of the clues the photo shows (revealed markings, panels).
  const clues = family('photo').photographedClues(world, eye, project);
  // Where each clue lies in the photo (0..1, its box corners projected): readability checks
  // measure the contrast of the captured pixels inside it.
  const boxes = clues.flatMap(clue => {
    const [x, y, z] = world.position(clue);
    const [w, h, d] = clue.size;
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(i => project([x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : -h) / 2, z + (i & 4 ? d : -d) / 2]));
    if (corners.some(corner => !corner)) return [];
    const us = corners.map(corner => corner![0]);
    const vs = corners.map(corner => corner![1]);
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    return [{ id: clue.id, box: [clamp(Math.min(...us)), clamp(Math.min(...vs)), clamp(Math.max(...us)), clamp(Math.max(...vs))] as const }];
  });
  return { images, shotThrow, clues, boxes, content: taken };
}
