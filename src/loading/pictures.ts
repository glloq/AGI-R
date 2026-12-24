import { bundledImage } from '../content/image-library';
import { IMAGE_ID, POSTER_ID } from '../content/surface-materials';
import { authorTextures } from './author-textures';

/** URLs of the bundled images (hashed by Vite, fetched only when a room shows one). */
const files = import.meta.glob<string>('../content/images/*.png', { query: '?url', import: 'default', eager: true });
const loaded = new Map<string, Promise<HTMLCanvasElement | undefined>>();

/** False once this browser failed to read an AVIF: the next small posters come in WebP at once. */
let avif = true;

async function download(url: string) {
  const response = await fetch(url);
  return response.ok ? response.blob() : undefined;
}

/** The small copy of a poster: AVIF, or WebP where the browser cannot read it. */
async function smallPoster(id: string, url: string) {
  if (avif) {
    const blob = await download(url);
    if (!blob) return undefined;
    try {
      return await createImageBitmap(blob);
    } catch {
      avif = false;
    }
  }
  const webp = (await import('../content/poster-webp')).posterWebpUrl(id);
  const blob = webp && await download(webp);
  return blob ? createImageBitmap(blob) : undefined;
}

async function loadBundled(id: string, small: boolean) {
  // Affiches: their list and files load with them, never with the game (docs/59 § 7 ter).
  const image = bundledImage(id) ?? (POSTER_ID.test(id) ? (await import('../content/poster-library')).poster(id, small) : undefined);
  const url = image && (files[`../content/images/${image.file}`] ?? (POSTER_ID.test(id) ? (await import('../content/poster-library')).posterUrl(id, small) : undefined));
  if (!image || !url) return undefined;
  const blob = small ? undefined : await download(url);
  const bitmap = small ? await smallPoster(id, url) : blob && await createImageBitmap(blob);
  if (!bitmap) return undefined;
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
 * The picture of an id used by rooms: a bundled image (`img-…`, shipped with the game) or, in the
 * Studio, an imported texture (`tex-…`, kept in this browser). Undefined keeps the visible fallback.
 * `small`: enough for a poster on a wall, the only place that asks for it (a third of the download).
 */
export function pictureImage(id: string, small = false): Promise<HTMLCanvasElement | undefined> {
  if (!IMAGE_ID.test(id)) return authorTextures()?.(id) ?? Promise.resolve(undefined);
  const key = small && POSTER_ID.test(id) ? `${id}|small` : id;
  let pending = loaded.get(key);
  if (!pending) {
    pending = loadBundled(id, small).catch(() => undefined);
    loaded.set(key, pending);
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
