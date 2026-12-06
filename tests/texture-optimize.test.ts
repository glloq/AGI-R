import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { beforeAll, describe, expect, it } from 'vitest';
import encode, { init as initEncoder } from '@jsquash/webp/encode';
import decode, { init as initDecoder } from '@jsquash/webp/decode';
import { sniffImage } from '../src/content/texture-import';
import { ADVISED_SIZE, convertible, keepSmaller, STRONG_PIXELS, webpSettings } from '../src/content/texture-optimize';

const require = createRequire(import.meta.url);
const wasm = (path: string) => WebAssembly.compile(readFileSync(require.resolve(`@jsquash/webp/${path}`)));

beforeAll(async () => {
  await initEncoder(await wasm('codec/enc/webp_enc.wasm'));
  await initDecoder(await wasm('codec/dec/webp_dec.wasm'));
});

/** Pictures of the kinds a level uses: flat poster, noisy material, transparent sign. */
function picture(width: number, height: number, pixel: (x: number, y: number) => readonly number[]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * 4);
  return { data, width, height, colorSpace: 'srgb' } as ImageData;
}

let seed = 7;
const noise = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % 256;

const corpus = {
  affiche: picture(128, 128, (x, y) => (x > 20 && x < 108 && y > 40 && y < 60 ? [20, 20, 20, 255] : [230, 220, 190, 255])),
  matiere: picture(96, 64, (x, y) => [120 + (noise() % 40), 80 + ((x * y) % 30), 60, 255]),
  panneau: picture(64, 64, (x, y) => ((x - 32) ** 2 + (y - 32) ** 2 < 600 ? [200, 30, 30, 128 + (x % 64)] : [17, 99, 3, 0])),
};

describe('textures importées en WebP sans perte (ADR 0094)', () => {
  it('choisit l’effort selon la taille et ne convertit que le PNG', () => {
    expect(webpSettings(1024, 1024)).toEqual({ method: 5, quality: 75 });
    expect(webpSettings(1024, 1025)).toEqual({ method: 2, quality: 50 });
    expect(webpSettings(2048, 2048).method).toBeLessThan(webpSettings(512, 512).method);
    expect(STRONG_PIXELS).toBe(ADVISED_SIZE * ADVISED_SIZE);
    expect(convertible('png')).toBe(true);
    expect(convertible('jpeg')).toBe(false);
    expect(convertible('webp')).toBe(false);
  });

  it('garde l’original sauf si le WebP est plus petit et identique au pixel près', () => {
    const original = new Uint8Array(100);
    const smaller = new Uint8Array(60);
    expect(keepSmaller(original, smaller, true)).toBe(smaller);
    expect(keepSmaller(original, smaller, false)).toBe(original);
    expect(keepSmaller(original, new Uint8Array(100), true)).toBe(original);
    expect(keepSmaller(original, undefined, true)).toBe(original);
  });

  it.each(Object.entries(corpus))('%s : l’encodage retenu redonne exactement les mêmes pixels', async (_name, image) => {
    const settings = webpSettings(image.width, image.height);
    const bytes = new Uint8Array(await encode(image, { lossless: 1, exact: 1, ...settings }));
    expect(sniffImage(bytes)).toBe('webp');
    const back = await decode(bytes.buffer as ArrayBuffer);
    expect([back.width, back.height]).toEqual([image.width, image.height]);
    expect(Buffer.from(back.data).equals(Buffer.from(image.data))).toBe(true);
  });

  it('est déterministe : le même PNG donne le même identifiant de texture', async () => {
    const options = { lossless: 1, exact: 1, ...webpSettings(96, 64) };
    const first = Buffer.from(await encode(corpus.matiere, options));
    const second = Buffer.from(await encode(corpus.matiere, options));
    expect(first.equals(second)).toBe(true);
  });
});

describe('taille maximale des images pour le jeu', () => {
  it('réduit le plus grand côté à la limite en gardant les proportions, sans jamais agrandir', async () => {
    const { GAME_IMAGE_MAX, gameImageSize } = await import('../src/content/texture-optimize');
    expect(GAME_IMAGE_MAX).toBe(1024);
    expect(gameImageSize(2048, 2048)).toEqual({ width: 1024, height: 1024, reduced: true });
    expect(gameImageSize(2048, 1365)).toEqual({ width: 1024, height: 683, reduced: true });
    expect(gameImageSize(600, 1800)).toEqual({ width: 341, height: 1024, reduced: true });
    expect(gameImageSize(1024, 300)).toEqual({ width: 1024, height: 300, reduced: false });
    expect(gameImageSize(64, 64)).toEqual({ width: 64, height: 64, reduced: false });
    expect(gameImageSize(2048, 1)).toEqual({ width: 1024, height: 1, reduced: true });
  });

  it('descend par moitiés puis à la taille exacte', async () => {
    const { downscaleSteps } = await import('../src/content/texture-optimize');
    expect(downscaleSteps(2048, 2048, { width: 1024, height: 1024 })).toEqual([{ width: 1024, height: 1024 }]);
    expect(downscaleSteps(2000, 1500, { width: 1024, height: 768 })).toEqual([{ width: 1024, height: 768 }]);
    expect(downscaleSteps(2048, 2048, { width: 500, height: 500 })).toEqual([{ width: 1024, height: 1024 }, { width: 512, height: 512 }, { width: 500, height: 500 }]);
  });
});

describe('textures importées avant le WebP', () => {
  it('seuls les PNG jamais passés sont repris', async () => {
    const { awaitingOptimization } = await import('../src/loading/texture-store');
    const texture = (id: string, type: string, optimized?: boolean) => ({
      id, label: id, bytes: new Blob([new Uint8Array(4)], { type }), width: 1, height: 1, importedAt: '2026-01-01T00:00:00.000Z', ...(optimized === undefined ? {} : { optimized }),
    });
    const all = [texture('tex-0000000000000001', 'image/png'), texture('tex-0000000000000002', 'image/png', true), texture('tex-0000000000000003', 'image/jpeg'), texture('tex-0000000000000004', 'image/webp')];
    expect(awaitingOptimization(all).map(item => item.id)).toEqual(['tex-0000000000000001']);
  });
});
