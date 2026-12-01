import type { Face } from './surface-materials';

/**
 * Placement of a texture on a face (IA-5, docs/25 § 4), pure: shared by the face geometry and by
 * the « Placement de la texture » window, so the preview is exactly what the game draws.
 *
 * - `tile`: the pattern repeats in metres along the world axes of the face, continuous from one
 *   face to the next (as before); `offset` is in metres.
 * - `fit`: the picture covers the face once, upright and read from outside the face; `offset`
 *   is a fraction of the face.
 * `scale` stretches the picture (2 = twice as big), `angle` turns it (degrees, counter-clockwise
 * as seen), `flip` mirrors it.
 */
export interface UvPlacement {
  readonly mode?: 'tile' | 'fit';
  readonly offset?: [number, number];
  readonly scale?: [number, number];
  readonly angle?: number;
  readonly flip?: [boolean, boolean];
}

/** Whether the world axes of a face run to the left or downwards as seen from outside. */
export const mirrored: Record<Face, readonly [boolean, boolean]> = {
  south: [false, false], north: [true, false], west: [false, false], east: [true, false],
  // Seen from above, north (−Z) is up; from below too.
  top: [false, true], bottom: [true, true],
};

export interface FacePoint {
  /** Position on the face from its centre along its two in-plane axes (m, world directions). */
  readonly local: readonly [number, number];
  /** Same point in world coordinates along those axes (m). */
  readonly world: readonly [number, number];
}

/**
 * Texture coordinates (in repeats) of a point of a face. `size` is the face's width and height
 * along its axes, `tile` the pattern size in metres (`scale` of the surface), `rotation` the
 * legacy quarter turn of the pattern.
 */
export function faceUv(face: Face, point: FacePoint, size: readonly [number, number], tile: number, rotation: number, placement?: UvPlacement): [number, number] {
  const uv = placement ?? {};
  const [su, sv] = uv.scale ?? [1, 1];
  const [ou, ov] = uv.offset ?? [0, 0];
  const radians = -(uv.angle ?? 0) * Math.PI / 180;
  const turn = ([x, y]: [number, number]): [number, number] => [x * Math.cos(radians) - y * Math.sin(radians), x * Math.sin(radians) + y * Math.cos(radians)];
  let s: number;
  let t: number;
  if (uv.mode === 'fit') {
    // From the face centre, as seen from outside: −0.5…0.5 across, then the placement.
    const [mu, mv] = mirrored[face];
    let a = point.local[0] / size[0] * (mu ? -1 : 1);
    let b = point.local[1] / size[1] * (mv ? -1 : 1);
    [a, b] = turn([(a - ou) / su, (b - ov) / sv]);
    s = a + 0.5;
    t = b + 0.5;
  } else {
    [s, t] = turn([(point.world[0] - ou) / (tile * su), (point.world[1] - ov) / (tile * sv)]);
    for (let k = 0; k < rotation / 90; k++) [s, t] = [-t, s];
  }
  const [fu, fv] = uv.flip ?? [false, false];
  if (fu) s = (uv.mode === 'fit' ? 1 : 0) - s;
  if (fv) t = (uv.mode === 'fit' ? 1 : 0) - t;
  return [s, t];
}

/** Placement that fills the face with the whole picture. */
export const FILL: UvPlacement = { mode: 'fit' };

/**
 * Placement that shows the whole picture without stretching it: as large as the face allows,
 * centred (the picture repeats around it, like any texture).
 */
export function fitWithoutStretch(face: readonly [number, number], picture: readonly [number, number]): UvPlacement {
  const faceRatio = face[0] / face[1];
  const pictureRatio = picture[0] / picture[1];
  return faceRatio > pictureRatio
    ? { mode: 'fit', scale: [pictureRatio / faceRatio, 1] }
    : { mode: 'fit', scale: [1, faceRatio / pictureRatio] };
}

/** A placement without its default values (what is saved in the room). */
export function compactPlacement(placement: UvPlacement): UvPlacement | undefined {
  const result: { -readonly [K in keyof UvPlacement]: UvPlacement[K] } = {};
  if (placement.mode === 'fit') result.mode = 'fit';
  if (placement.offset && (placement.offset[0] || placement.offset[1])) result.offset = [round(placement.offset[0]), round(placement.offset[1])];
  if (placement.scale && (placement.scale[0] !== 1 || placement.scale[1] !== 1)) result.scale = [round(placement.scale[0]), round(placement.scale[1])];
  if (placement.angle) result.angle = round(placement.angle);
  if (placement.flip && (placement.flip[0] || placement.flip[1])) result.flip = [placement.flip[0], placement.flip[1]];
  return Object.keys(result).length ? result : undefined;
}

const round = (value: number) => Math.round(value * 1000) / 1000;
