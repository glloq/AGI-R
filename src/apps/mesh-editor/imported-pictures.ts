import type { GlbPicture, PictureKeeper } from '../../rendering/mesh-asset/glb-pictures';
import { MAX_TEXTURE_BYTES, MAX_TEXTURE_SIZE } from '../../content/texture-import';
import { decode, readTexture, storeTexture } from '../../loading/texture-store';
import { shrink } from '../../loading/game-images';
import { srgbColor } from '../../geometry/soup';

/**
 * The images of a GLB opened in Meshs (docs/225) join the Lab's images, like a file imported by
 * hand: same store, same checks, same id for the same picture. Too large, one is reduced to the
 * store's limit; the file's colour factor is painted into it.
 */
const blobOf = (bytes: Uint8Array) => new Blob([bytes as Uint8Array<ArrayBuffer>]);

const pngOf = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => canvas.toBlob(
  blob => (blob ? resolve(blob) : reject(new Error('Image impossible à écrire.'))), 'image/png'));

function redrawn(source: HTMLCanvasElement, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  draw(canvas.getContext('2d', { willReadFrequently: true })!);
  return canvas;
}

/** Colour × image. The product is taken on sRGB values, within a few levels of the linear one. */
const tinted = (source: HTMLCanvasElement, color: number) => redrawn(source, context => {
  context.drawImage(source, 0, 0);
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  context.fillRect(0, 0, source.width, source.height);
  context.globalCompositeOperation = 'destination-in';
  context.drawImage(source, 0, 0);
});

/** Mean colour of the pixels one sees, and the share of them, on at most 64 × 64 samples. */
function sample(canvas: HTMLCanvasElement) {
  const width = Math.min(64, canvas.width);
  const height = Math.min(64, canvas.height);
  const small = shrink(canvas, width, height);
  const { data } = small.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height);
  const sum = [0, 0, 0];
  let seen = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    seen++;
    for (let k = 0; k < 3; k++) sum[k]! += data[i + k]!;
  }
  return { mean: sum.map(value => value / Math.max(1, seen) / 255) as [number, number, number], seen: seen / (width * height) };
}

export const pictureKeeper: PictureKeeper = {
  async keep(picture: GlbPicture) {
    let canvas = await decode(blobOf(picture.bytes));
    const largest = Math.max(canvas.width, canvas.height);
    const tint = srgbColor(...picture.tint);
    let changed = picture.bytes.byteLength > MAX_TEXTURE_BYTES;
    if (largest > MAX_TEXTURE_SIZE) {
      const scale = MAX_TEXTURE_SIZE / largest;
      canvas = shrink(canvas, Math.max(1, Math.round(canvas.width * scale)), Math.max(1, Math.round(canvas.height * scale)));
      changed = true;
    }
    if (tint !== 0xffffff) { canvas = tinted(canvas, tint); changed = true; }
    const { mean, seen } = sample(canvas);
    const stored = await storeTexture(changed ? await pngOf(canvas) : blobOf(picture.bytes), picture.label);
    return {
      texture: stored.id, color: mean.reduce((value, channel) => value * 256 + Math.round(channel * 255), 0),
      // An image faint everywhere (glass) would vanish if cut out: it stays whole.
      cutout: picture.alpha !== undefined && seen < 0.999 && seen > 0.02,
    };
  },
  async mean(bytes) {
    return sample(await decode(blobOf(bytes))).mean;
  },
  async has(texture) {
    return !!await readTexture(texture);
  },
  async restore(texture, bytes, label, relief = false) {
    const source = await decode(blobOf(bytes));
    const upright = redrawn(source, context => { context.translate(0, source.height); context.scale(1, -1); context.drawImage(source, 0, 0); });
    if (relief) {
      const context = upright.getContext('2d', { willReadFrequently: true })!;
      const image = context.getImageData(0, 0, upright.width, upright.height);
      for (let i = 1; i < image.data.length; i += 4) image.data[i] = 255 - image.data[i]!;
      context.putImageData(image, 0, 0);
    }
    await storeTexture(await pngOf(upright), label, texture);
  },
};
