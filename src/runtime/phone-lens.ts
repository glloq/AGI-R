import { PHOTO_FRAME, photoFrame } from './photo-sight';

/** Share of the view's limiting side the photo frame takes on a phone (greg, 2026-12-22: as large as can be). */
export const PHONE_FRAME_FILL = 0.92;

/**
 * Vertical field of view (degrees) of the robot view when the photo frame takes `fill` of the view:
 * the frame then holds exactly what it holds on a PC at the same zoom (docs/142). A puzzle solved
 * by a photo must not depend on the screen it is played on.
 */
export function lensFor(zoom: number, width: number, height: number, fill: number) {
  if (fill === PHOTO_FRAME.fill || !width || !height) return zoom;
  const share = photoFrame(width, height, fill).height / height;
  return 2 * Math.atan(Math.tan(zoom * Math.PI / 360) * PHOTO_FRAME.fill / share) * 180 / Math.PI;
}
