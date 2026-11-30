import { TEXTURE_ID } from './surface-materials';

/** Limits of an imported texture: small enough for old PCs, large enough for a wall. */
export const MAX_TEXTURE_BYTES = 8 * 1024 * 1024;
export const MAX_TEXTURE_SIZE = 2048;
export const MAX_TEXTURES = 64;

export type ImageKind = 'png' | 'jpeg' | 'webp';
export const imageMime: Record<ImageKind, string> = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };

/** Image type from its magic bytes: the file name and declared MIME type are never trusted. */
export function sniffImage(bytes: Uint8Array): ImageKind | undefined {
  const starts = (signature: readonly number[], offset = 0) => signature.every((value, i) => bytes[offset + i] === value);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (starts([0xff, 0xd8, 0xff])) return 'jpeg';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'webp';
  return undefined;
}

/** Stable id of a texture: `tex-` and the first 16 hex digits of the SHA-256 of its bytes. */
export async function textureId(bytes: Uint8Array) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>));
  const id = `tex-${[...digest.slice(0, 8)].map(value => value.toString(16).padStart(2, '0')).join('')}`;
  if (!TEXTURE_ID.test(id)) throw new Error('Identifiant de texture invalide.');
  return id;
}

/** A readable label from a file or node name: no path, no control characters, 40 characters. */
export function textureLabel(name: string) {
  const base = name.replace(/^.*[\\/]/, '').replace(/\.(png|jpe?g|webp)$/i, '');
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40);
  return clean || 'Texture';
}

/** Checks bytes and decoded dimensions before anything is stored. */
export function checkTexture(bytes: Uint8Array, width: number, height: number): ImageKind {
  if (bytes.byteLength > MAX_TEXTURE_BYTES) throw new Error('La texture dépasse 8 Mio.');
  const kind = sniffImage(bytes);
  if (!kind) throw new Error('Format de texture non reconnu : PNG, JPEG ou WebP attendu.');
  if (!(width > 0 && height > 0)) throw new Error('Image vide ou illisible.');
  if (width > MAX_TEXTURE_SIZE || height > MAX_TEXTURE_SIZE) throw new Error(`Texture supérieure à ${MAX_TEXTURE_SIZE} pixels de côté.`);
  return kind;
}
