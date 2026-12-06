import encode from '@jsquash/webp/encode';

/** Lossless WebP encoder for imported textures, off the main thread (ADR 0099). */
interface Job {
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
  readonly method: number;
  readonly quality: number;
}

/** The worker scope, typed with the DOM library the project compiles with. */
const scope = self as unknown as { onmessage: ((event: MessageEvent<Job>) => void) | null; postMessage(message: unknown, transfer?: Transferable[]): void };

scope.onmessage = async (event: MessageEvent<Job>) => {
  const { pixels, width, height, method, quality } = event.data;
  try {
    const image = { data: pixels, width, height, colorSpace: 'srgb' } as ImageData;
    // `exact` keeps the colour of fully transparent pixels: the decoded picture is the same.
    const bytes = await encode(image, { lossless: 1, exact: 1, method, quality });
    scope.postMessage({ bytes }, [bytes]);
  } catch (error) {
    scope.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
