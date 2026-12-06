import { runAssets } from './asset-db';
import { checkTexture, MAX_TEXTURES, sniffImage, textureId, textureLabel } from '../content/texture-import';
import { TEXTURE_ID } from '../content/surface-materials';

/** An imported texture kept in the browser: original bytes, revalidated whenever decoded. */
export interface StoredTexture {
  readonly id: string;
  readonly label: string;
  readonly bytes: Blob;
  readonly width: number;
  readonly height: number;
  readonly importedAt: string;
  /** Already through the lossless WebP pass (ADR 0094): never tried again. */
  readonly optimized?: boolean;
}

const run = <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) => runAssets('textures', mode, action);

function valid(value: unknown): value is StoredTexture {
  const record = value as Partial<StoredTexture> | undefined;
  return typeof record?.id === 'string' && TEXTURE_ID.test(record.id) && record.bytes instanceof Blob && typeof record.label === 'string';
}

export async function listTextures(): Promise<StoredTexture[]> {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const values: unknown[] = await run('readonly', store => store.getAll());
    return values.filter(valid).sort((a, b) => a.label.localeCompare(b.label));
  } catch {
    return [];
  }
}

export async function readTexture(id: string): Promise<StoredTexture | undefined> {
  if (typeof indexedDB === 'undefined' || !TEXTURE_ID.test(id)) return undefined;
  try {
    const value: unknown = await run('readonly', store => store.get(id));
    return valid(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function deleteTexture(id: string) {
  return run('readwrite', store => store.delete(id));
}

/** Decodes a picture the way the renderer uploads it (2D canvas). */
export async function decode(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  // Drawn into a canvas so imported pictures follow the same upload path (and flip) as generated ones.
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

/**
 * Validates and stores an image. `id` is the content hash unless given (a texture pack keeps the
 * ids of the textures it replaces, so rooms that use them stay valid).
 */
export async function storeTexture(blob: Blob, name: string, id?: string): Promise<StoredTexture> {
  const original = new Uint8Array(await blob.arrayBuffer());
  const canvas = await decode(blob).catch(() => { throw new Error('Image illisible.'); });
  // A PNG is kept as lossless WebP when that is smaller and gives the same pixels (ADR 0094).
  const { optimizeTexture } = await import('./webp-optimizer');
  const bytes = await optimizeTexture(original, checkTexture(original, canvas.width, canvas.height), canvas, decode);
  const kind = checkTexture(bytes, canvas.width, canvas.height);
  // The id is the hash of the bytes the author imported: the same picture imported again (before or
  // after the WebP pass existed) is the same texture.
  const finalId = id ?? await textureId(original);
  if (!TEXTURE_ID.test(finalId)) throw new Error('Identifiant de texture invalide.');
  const existing = await listTextures();
  if (!existing.some(item => item.id === finalId) && existing.length >= MAX_TEXTURES) {
    throw new Error(`Au plus ${MAX_TEXTURES} textures importées.`);
  }
  const record: StoredTexture = {
    id: finalId, label: textureLabel(name), bytes: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: `image/${kind}` }),
    width: canvas.width, height: canvas.height, importedAt: new Date().toISOString(), optimized: true,
  };
  await run('readwrite', store => store.put(record, finalId));
  return record;
}

/** Stored textures that predate the lossless WebP pass (ADR 0094): PNG, not yet tried. */
export const awaitingOptimization = (textures: readonly StoredTexture[]) =>
  textures.filter(texture => !texture.optimized && texture.bytes.type === 'image/png');

/**
 * Brings the textures imported before ADR 0094 to the same state as new ones: each PNG is kept as
 * lossless WebP when smaller with the same decoded pixels. Id, label, size and import date do not
 * change, so every room that names them is untouched. A texture removed or replaced meanwhile is
 * left alone; a failure keeps the original and marks it tried. Returns the bytes before and after.
 */
export async function optimizeStoredTextures(progress: (done: number, total: number) => void = () => undefined) {
  const pending = awaitingOptimization(await listTextures());
  const { optimizeTexture } = await import('./webp-optimizer');
  let before = 0;
  let after = 0;
  for (const [index, texture] of pending.entries()) {
    progress(index, pending.length);
    const original = new Uint8Array(await texture.bytes.arrayBuffer());
    let bytes: Uint8Array = original;
    try {
      const canvas = await decode(texture.bytes);
      bytes = await optimizeTexture(original, checkTexture(original, canvas.width, canvas.height), canvas, decode);
      checkTexture(bytes, canvas.width, canvas.height);
    } catch {
      bytes = original;
    }
    // Encoding takes time: the texture may have been removed or imported again meanwhile.
    const current = await readTexture(texture.id);
    if (!current || current.optimized || current.importedAt !== texture.importedAt || current.bytes.size !== texture.bytes.size) continue;
    const kind = sniffImage(bytes)!;
    const record: StoredTexture = { ...current, bytes: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: `image/${kind}` }), optimized: true };
    await run('readwrite', store => store.put(record, texture.id));
    before += original.byteLength;
    after += bytes.byteLength;
  }
  progress(pending.length, pending.length);
  return { count: pending.length, before, after };
}

/** Decoded picture of a stored texture, or undefined (the view keeps its visible fallback). */
export async function textureImage(id: string) {
  const stored = await readTexture(id);
  if (!stored) return undefined;
  const canvas = await decode(stored.bytes);
  checkTexture(new Uint8Array(await stored.bytes.arrayBuffer()), canvas.width, canvas.height);
  return canvas;
}
