import { bundledImage, bundledImages } from '../content/image-library';
import { IMAGE_ID } from '../content/surface-materials';

/** URLs of the bundled images (hashed by Vite, fetched only when a room shows one). */
const files = import.meta.glob<string>('../content/images/*.png', { query: '?url', import: 'default', eager: true });
const loaded = new Map<string, Promise<HTMLCanvasElement | undefined>>();

async function loadBundled(id: string) {
  const image = bundledImage(id);
  const url = image && files[`../content/images/${image.file}`];
  if (!image || !url) return undefined;
  const response = await fetch(url);
  if (!response.ok) return undefined;
  const bitmap = await createImageBitmap(await response.blob());
  // The manifest is the contract: a file of another size is refused (never stretched silently).
  if (bitmap.width !== image.width || bitmap.height !== image.height) {
    bitmap.close();
    throw new Error(`Image ${id} : ${bitmap.width}×${bitmap.height}, attendu ${image.width}×${image.height}.`);
  }
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

/**
 * The picture of an id used by rooms: a bundled image (`img-…`, shipped with the game) or an
 * imported texture (`tex-…`, kept in this browser). Undefined keeps the visible fallback.
 */
export function pictureImage(id: string): Promise<HTMLCanvasElement | undefined> {
  if (!IMAGE_ID.test(id)) return import('./texture-store').then(store => store.textureImage(id));
  let pending = loaded.get(id);
  if (!pending) {
    pending = loadBundled(id).catch(() => undefined);
    loaded.set(id, pending);
  }
  // Each caller gets its own canvas (textures may be disposed independently).
  return pending.then(canvas => {
    if (!canvas) return undefined;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d')?.drawImage(canvas, 0, 0);
    return copy;
  });
}

/** Pictures to choose from in the Studio: the bundled library first, then imported textures. */
export async function listPictures(): Promise<{ id: string; label: string }[]> {
  const { listTextures } = await import('./texture-store');
  const stored = (await listTextures()).map(texture => ({ id: texture.id, label: texture.label }));
  return [...bundledImages.map(image => ({ id: image.id, label: image.label })), ...stored];
}
