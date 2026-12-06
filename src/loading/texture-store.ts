import { runAssets } from './asset-db';
import { checkTexture, MAX_TEXTURES, textureId, textureLabel } from '../content/texture-import';
import { TEXTURE_ID } from '../content/surface-materials';

/** An imported texture kept in the browser: original bytes, revalidated whenever decoded. */
export interface StoredTexture {
  readonly id: string;
  readonly label: string;
  readonly bytes: Blob;
  readonly width: number;
  readonly height: number;
  readonly importedAt: string;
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
  const finalId = id ?? await textureId(bytes);
  if (!TEXTURE_ID.test(finalId)) throw new Error('Identifiant de texture invalide.');
  const existing = await listTextures();
  if (!existing.some(item => item.id === finalId) && existing.length >= MAX_TEXTURES) {
    throw new Error(`Au plus ${MAX_TEXTURES} textures importées.`);
  }
  const record: StoredTexture = {
    id: finalId, label: textureLabel(name), bytes: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: `image/${kind}` }),
    width: canvas.width, height: canvas.height, importedAt: new Date().toISOString(),
  };
  await run('readwrite', store => store.put(record, finalId));
  return record;
}

/** Decoded picture of a stored texture, or undefined (the view keeps its visible fallback). */
export async function textureImage(id: string) {
  const stored = await readTexture(id);
  if (!stored) return undefined;
  const canvas = await decode(stored.bytes);
  checkTexture(new Uint8Array(await stored.bytes.arrayBuffer()), canvas.width, canvas.height);
  return canvas;
}
