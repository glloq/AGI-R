import { DataTexture, LinearFilter, RGBAFormat } from 'three';

/*
 * The one picture of every particle (docs/175): four drawings side by side, computed in a
 * millisecond instead of downloaded, 16 kB on the graphics card. A drawing of steam or smoke holds
 * a whole tuft of balls: one picture does what five balls did. Its alpha is the distance to the
 * edge, so that the cut stays round and sharp from near although a drawing is 32 pixels wide.
 */

const SIDE = 32;
type Ball = readonly [x: number, y: number, radius: number];
/** The balls of each drawing, from behind to in front, in a square from −1 to 1; none: a full square. */
const DRAWINGS = {
  cloud: [[-0.45, -0.1, 0.42], [0.45, -0.18, 0.4], [0.05, 0.4, 0.46], [-0.1, -0.42, 0.44], [0.12, -0.02, 0.4]],
  tuft: [[0.4, 0.3, 0.44], [-0.38, 0.36, 0.4], [-0.48, -0.32, 0.38], [0.3, -0.4, 0.48], [-0.08, 0.02, 0.42]],
  ball: [[0, 0, 0.88]],
  flake: [],
} as const satisfies Readonly<Record<string, readonly Ball[]>>;
export type PictureCell = keyof typeof DRAWINGS;
const CELLS = Object.keys(DRAWINGS) as PictureCell[];

/** From where to where each drawing goes across the picture, half a pixel inside: none shows its neighbour. */
export const PICTURE_CELLS = Object.fromEntries(CELLS.map((cell, k) => [cell, [(k * SIDE + 0.5) / (CELLS.length * SIDE), ((k + 1) * SIDE - 0.5) / (CELLS.length * SIDE)]])) as unknown as Readonly<Record<PictureCell, readonly [number, number]>>;

/** Two flat tones, as in the rest of the game: the light from above, the shade under each ball. */
const SHADE = 0.78;

export function particlePixels() {
  const width = CELLS.length * SIDE;
  const pixels = new Uint8Array(width * SIDE * 4).fill(255);
  CELLS.forEach((cell, rank) => {
    const balls: readonly Ball[] = DRAWINGS[cell];
    if (!balls.length) return;
    for (let row = 0; row < SIDE; row++) for (let column = 0; column < SIDE; column++) {
      const x = (column + 0.5) / SIDE * 2 - 1, y = (row + 0.5) / SIDE * 2 - 1;
      let inside = -Infinity, tone = 1;
      for (const [bx, by, radius] of balls) {
        const depth = radius - Math.hypot(x - bx, y - by);
        inside = Math.max(inside, depth);
        // The one in front hides those behind.
        if (depth > -0.03) tone = Math.hypot(x - bx + radius * 0.2, y - by - radius * 0.3) < radius * 0.95 ? 1 : SHADE;
      }
      const at = (row * width + rank * SIDE + column) * 4;
      pixels.fill(Math.round(tone * 255), at, at + 3);
      pixels[at + 3] = Math.round(Math.min(1, Math.max(0, 0.5 + inside * 2)) * 255);
    }
  });
  return { pixels, width, height: SIDE };
}

export function particlePicture() {
  const { pixels, width, height } = particlePixels();
  const texture = new DataTexture(pixels, width, height, RGBAFormat);
  texture.name = 'particles';
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
