import { downscaleSteps, gameImageSize, GAME_IMAGE_MAX } from '../content/texture-optimize';
import { sniffImage } from '../content/texture-import';
import { decode } from './texture-store';
import { encodeWebp } from './webp-optimizer';

/** An image as written in a game file: same id and label, bytes reduced if it was too large. */
export interface GameImage {
  readonly id: string;
  readonly label: string;
  readonly bytes: Uint8Array;
  /** Original and written sizes, when reduced. */
  readonly reduced?: { readonly from: readonly [number, number]; readonly to: readonly [number, number] };
}

function blobOf(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Uint8Array | undefined>(resolve => canvas.toBlob(
    blob => blob ? void blob.arrayBuffer().then(buffer => resolve(new Uint8Array(buffer))) : resolve(undefined), type, quality,
  ));
}

/** Downscale by halves, then to the exact size, with the browser's best smoothing. */
export function shrink(source: HTMLCanvasElement, width: number, height: number) {
  let current = source;
  for (const step of downscaleSteps(source.width, source.height, { width, height })) {
    const next = document.createElement('canvas');
    next.width = step.width;
    next.height = step.height;
    const context = next.getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(current, 0, 0, step.width, step.height);
    current = next;
  }
  return current;
}

/**
 * The image for the game file (« Exporter pour le jeu »): an image wider or taller than
 * `GAME_IMAGE_MAX` is reduced, proportions kept, then written in the smallest of lossless WebP and
 * PNG (and, for a photo that came as JPEG, JPEG at high quality). Its id does not change: the room
 * names it, and a game file is never re-imported as the Lab's original.
 */
export async function gameImage(image: { id: string; label: string; bytes: Uint8Array }, max = GAME_IMAGE_MAX): Promise<GameImage> {
  const canvas = await decode(new Blob([image.bytes as Uint8Array<ArrayBuffer>]));
  const size = gameImageSize(canvas.width, canvas.height, max);
  if (!size.reduced) return image;
  const small = shrink(canvas, size.width, size.height);
  const pixels = small.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, size.width, size.height).data;
  const candidates = await Promise.all([
    encodeWebp(pixels, size.width, size.height),
    blobOf(small, 'image/png'),
    sniffImage(image.bytes) === 'jpeg' ? blobOf(small, 'image/jpeg', 0.92) : undefined,
  ]);
  const best = candidates.filter((bytes): bytes is Uint8Array => !!bytes && !!sniffImage(bytes)).sort((a, b) => a.byteLength - b.byteLength)[0];
  if (!best) return image;
  return { ...image, bytes: best, reduced: { from: [canvas.width, canvas.height], to: [size.width, size.height] } };
}
