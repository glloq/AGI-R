import type { ImageKind } from './texture-import';

/**
 * Lossless WebP re-encoding of imported PNG textures (ADR 0094). Pure rules only: the encoder
 * lives in a Lab worker (`loading/webp-optimizer`), nothing here reaches the Player.
 */

/** Encoder effort: libwebp `method` (0–6) and `quality` (lossless: effort, not loss). */
export interface WebpSettings {
  readonly method: number;
  readonly quality: number;
}

/** Up to one megapixel (1024²) the strong setting stays under two seconds on an old PC. */
export const STRONG_PIXELS = 1024 * 1024;

/**
 * Measured on the test corpus (tests/fixtures/images): method 5 saves 35 % of PNG bytes;
 * method 2 still saves 28 % at a third of the time, used for larger pictures.
 */
export function webpSettings(width: number, height: number): WebpSettings {
  return width * height <= STRONG_PIXELS ? { method: 5, quality: 75 } : { method: 2, quality: 50 };
}

/** Only PNG is re-encoded: a JPEG grows about four times in lossless WebP, a WebP is kept. */
export const convertible = (kind: ImageKind) => kind === 'png';

/**
 * The bytes to store: the WebP only when it is smaller and decodes to exactly the same pixels
 * (checked in the browser, through the same path as the renderer); otherwise the original.
 */
export function keepSmaller(original: Uint8Array, candidate: Uint8Array | undefined, samePixels: boolean) {
  return candidate && samePixels && candidate.byteLength < original.byteLength ? candidate : original;
}

/**
 * Largest side of an image in a game file (« Exporter pour le jeu »): enough for a wall or a poster
 * in a low-poly room, a quarter of the memory of 2048 (about 5 Mio instead of 21 once uploaded).
 * The Lab keeps the original; the export says which images it reduced so legibility is checked.
 */
export const GAME_IMAGE_MAX = 1024;

/** Above this side, advice at import: the game file will reduce it anyway. */
export const ADVISED_SIZE = GAME_IMAGE_MAX;

/** Size of an image in the game file: proportions kept, longest side at most `max`, never enlarged. */
export function gameImageSize(width: number, height: number, max = GAME_IMAGE_MAX) {
  const scale = Math.min(1, max / Math.max(width, height));
  if (scale === 1) return { width, height, reduced: false };
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), reduced: true };
}

/**
 * Intermediate sizes of a downscale: halving while more than twice the target, so every step
 * averages neighbouring pixels (one big step would skip pixels and alias fine text).
 */
export function downscaleSteps(width: number, height: number, target: { width: number; height: number }) {
  const steps: { width: number; height: number }[] = [];
  let current = { width, height };
  while (current.width / 2 >= target.width && current.height / 2 >= target.height && (current.width / 2 > target.width || current.height / 2 > target.height)) {
    current = { width: Math.round(current.width / 2), height: Math.round(current.height / 2) };
    steps.push(current);
  }
  if (current.width !== target.width || current.height !== target.height) steps.push({ width: target.width, height: target.height });
  return steps;
}
