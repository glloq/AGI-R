import { Vector3, type PerspectiveCamera } from 'three';
import type { RobotPhoto } from '../rendering/robot-photo';
import { frameThrow, photographedClues, photographedImages } from '../runtime/photo-match';
import { photoFrame } from '../runtime/photo-sight';
import type { World } from '../runtime/world';

type Vec3 = [number, number, number];

/**
 * Takes the robot's photo from the frame just drawn: the pixels inside the photo frame, the image
 * markings it caught (a visual secret knows where its image A is) and the throw ratio that projects
 * it back at its real size. Returns undefined when the capture failed (context lost, empty frame).
 */
export function capturePhoto(world: World, gl: WebGLRenderingContext | WebGL2RenderingContext, camera: PerspectiveCamera, photo: RobotPhoto, code?: string) {
  const crop = photoFrame(gl.drawingBufferWidth, gl.drawingBufferHeight);
  const point = new Vector3();
  // A world point in photo coordinates (0..1 across the frame), or undefined behind the camera.
  const project = (position: Vec3): [number, number] | undefined => {
    point.set(...position).project(camera);
    if (point.z > 1) return undefined;
    return [((point.x + 1) / 2 * gl.drawingBufferWidth - crop.x) / crop.width, ((1 - point.y) / 2 * gl.drawingBufferHeight - crop.y) / crop.height];
  };
  const eye = camera.position.toArray() as Vec3;
  const images = photographedImages(world, eye, project);
  const shotThrow = frameThrow(camera.fov, crop.width, gl.drawingBufferHeight);
  if (!photo.capture(gl, code, images, shotThrow)) return undefined;
  // The notebook keeps the text of the clues the photo shows (revealed markings, panels).
  const clues = photographedClues(world, eye, project);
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
  return { images, shotThrow, clues, boxes };
}
