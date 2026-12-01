/**
 * The 2D plan view (pure): metres on the ground ↔ pixels of the canvas. `x`, `z` is the ground
 * point at the centre of the canvas, `scale` the pixels per metre.
 */
export interface PlanView {
  readonly x: number;
  readonly z: number;
  readonly scale: number;
}

export interface CanvasSize {
  readonly width: number;
  readonly height: number;
}

/** Zoom limits (pixels per metre): a 100 m plan fits, a 10 cm detail is readable. */
export const MIN_SCALE = 5;
export const MAX_SCALE = 400;

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

export function toScreen(view: PlanView, size: CanvasSize, x: number, z: number): [number, number] {
  return [size.width / 2 + (x - view.x) * view.scale, size.height / 2 + (z - view.z) * view.scale];
}

export function toGround(view: PlanView, size: CanvasSize, px: number, pz: number): [number, number] {
  return [view.x + (px - size.width / 2) / view.scale, view.z + (pz - size.height / 2) / view.scale];
}

/** The view that shows a ground box with `margin` metres around it (at least 8 × 6 m). */
export function fitView(size: CanvasSize, box: { minX: number; maxX: number; minZ: number; maxZ: number }, margin = 1): PlanView {
  const width = Math.max(8, box.maxX - box.minX + 2 * margin);
  const depth = Math.max(6, box.maxZ - box.minZ + 2 * margin);
  return { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2, scale: clampScale(Math.min(size.width / width, size.height / depth)) };
}

/** Zooms by `factor` keeping the ground point under the pixel (px, pz) where it is. */
export function zoomAt(view: PlanView, size: CanvasSize, factor: number, px: number, pz: number): PlanView {
  const [gx, gz] = toGround(view, size, px, pz);
  const scale = clampScale(view.scale * factor);
  return { scale, x: gx - (px - size.width / 2) / scale, z: gz - (pz - size.height / 2) / scale };
}

/** Slides the view by a drag of (dx, dz) pixels: the ground follows the pointer. */
export function panBy(view: PlanView, dx: number, dz: number): PlanView {
  return { ...view, x: view.x - dx / view.scale, z: view.z - dz / view.scale };
}
