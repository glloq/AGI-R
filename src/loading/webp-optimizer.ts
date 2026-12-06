import { convertible, keepSmaller, webpSettings } from '../content/texture-optimize';
import type { ImageKind } from '../content/texture-import';

/** Encoding past this delay is given up: the original is kept, the import goes on. */
const TIMEOUT_MS = 60_000;

let worker: Worker | undefined;

/** Lossless WebP of RGBA pixels (transferred), or undefined when the encoder fails or times out. */
export function encodeWebp(pixels: Uint8ClampedArray, width: number, height: number) {
  const { method, quality } = webpSettings(width, height);
  worker ??= new Worker(new URL('./webp-worker.ts', import.meta.url), { type: 'module' });
  const current = worker;
  return new Promise<Uint8Array | undefined>(resolve => {
    const finish = (bytes: Uint8Array | undefined) => {
      clearTimeout(timer);
      current.onmessage = current.onerror = null;
      resolve(bytes);
    };
    const timer = setTimeout(() => {
      // A stuck encoder is dropped; the next import starts a fresh one.
      current.terminate();
      if (worker === current) worker = undefined;
      finish(undefined);
    }, TIMEOUT_MS);
    current.onmessage = (event: MessageEvent<{ bytes?: ArrayBuffer }>) => finish(event.data.bytes ? new Uint8Array(event.data.bytes) : undefined);
    current.onerror = () => finish(undefined);
    current.postMessage({ pixels, width, height, method, quality }, [pixels.buffer]);
  });
}

function pixelsOf(canvas: HTMLCanvasElement) {
  return canvas.getContext('2d', { willReadFrequently: true })?.getImageData(0, 0, canvas.width, canvas.height).data;
}

function same(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * Smaller lossless bytes for an imported texture (ADR 0094): a PNG becomes a WebP only if the
 * WebP, decoded like the renderer decodes it, gives exactly the same pixels. Any failure keeps
 * the original: the optimisation never blocks an import.
 */
export async function optimizeTexture(
  bytes: Uint8Array, kind: ImageKind, canvas: HTMLCanvasElement, decode: (blob: Blob) => Promise<HTMLCanvasElement>,
): Promise<Uint8Array> {
  if (!convertible(kind) || typeof Worker === 'undefined') return bytes;
  try {
    const original = pixelsOf(canvas);
    if (!original) return bytes;
    const candidate = await encodeWebp(original.slice(), canvas.width, canvas.height);
    if (!candidate || candidate.byteLength >= bytes.byteLength) return bytes;
    const decoded = pixelsOf(await decode(new Blob([candidate as Uint8Array<ArrayBuffer>], { type: 'image/webp' })));
    return keepSmaller(bytes, candidate, !!decoded && same(original, decoded));
  } catch {
    return bytes;
  }
}
