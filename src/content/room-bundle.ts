import * as z from 'zod/mini';
import { roomSchema, type Room } from './room';
import { TEXTURE_ID } from './surface-materials';
import { MAX_TEXTURE_BYTES, MAX_TEXTURES, sniffImage } from './texture-import';

/**
 * A room with the images it uses, in one JSON file (E7): what a creator sends to someone else.
 * Bundled images (`img-…`) ship with the game and are not copied; imported textures (`tex-…`)
 * travel as base64 bytes and are checked again (type, size, dimensions) when stored.
 */
export const ROOM_BUNDLE_FORMAT = 'agi-r-room-bundle';
export const ROOM_BUNDLE_VERSION = 1;
/** Largest bundle read (base64 grows images by a third). */
export const MAX_BUNDLE_BYTES = 48 * 1024 * 1024;

const imageSchema = z.strictObject({
  id: z.string().check(z.regex(TEXTURE_ID)),
  label: z.string().check(z.minLength(1), z.maxLength(40)),
  data: z.string().check(z.maxLength(Math.ceil(MAX_TEXTURE_BYTES / 3) * 4 + 4)),
});

export const roomBundleSchema = z.strictObject({
  format: z.literal(ROOM_BUNDLE_FORMAT),
  version: z.literal(ROOM_BUNDLE_VERSION),
  room: z.unknown(),
  images: z.array(imageSchema).check(z.maxLength(MAX_TEXTURES)),
});

export type RoomBundle = z.infer<typeof roomBundleSchema>;

/** Imported texture ids a room uses: face materials, picture markings and screens. */
export function textureIdsOf(room: Pick<Room, 'entities'>): string[] {
  const ids = new Set<string>();
  const add = (id: string | undefined) => { if (id && TEXTURE_ID.test(id)) ids.add(id); };
  for (const entity of room.entities) {
    add(entity.surface?.material);
    for (const face of Object.values(entity.surface?.faces ?? {})) add(face?.material);
    if (entity.mechanism?.type === 'decal') {
      add(entity.mechanism.texture);
      add(entity.mechanism.match?.image);
    }
  }
  return [...ids].sort();
}

export function toBase64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function fromBase64(text: string) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Builds a bundle; `missing` lists the textures the room uses but the browser no longer has. */
export function packRoomBundle(room: Room, images: readonly { id: string; label: string; bytes: Uint8Array }[]) {
  const used = new Set(textureIdsOf(room));
  const kept = images.filter(image => used.has(image.id));
  const bundle: RoomBundle = {
    format: ROOM_BUNDLE_FORMAT, version: ROOM_BUNDLE_VERSION, room,
    images: kept.map(image => ({ id: image.id, label: image.label, data: toBase64(image.bytes) })),
  };
  return { bundle, missing: [...used].filter(id => !kept.some(image => image.id === id)) };
}

/**
 * Reads a bundle: the room is validated like any room, each image must be a PNG, JPEG or WebP
 * of 8 Mio at most and be used by the room. Throws with a readable message otherwise.
 */
export function unpackRoomBundle(input: unknown) {
  const bundle = roomBundleSchema.parse(input);
  const room = roomSchema.parse(bundle.room);
  const used = new Set(textureIdsOf(room));
  const images = bundle.images.map(image => {
    if (!used.has(image.id)) throw new Error(`Image ${image.id} jointe mais pas utilisée par la salle.`);
    const bytes = fromBase64(image.data);
    if (bytes.byteLength > MAX_TEXTURE_BYTES) throw new Error(`Image ${image.label} : plus de 8 Mio.`);
    if (!sniffImage(bytes)) throw new Error(`Image ${image.label} : PNG, JPEG ou WebP attendu.`);
    return { id: image.id, label: image.label, bytes };
  });
  return { room, images, missing: [...used].filter(id => !images.some(image => image.id === id)) };
}

/** Whether parsed JSON looks like a bundle (rather than a plain room). */
export const isRoomBundle = (value: unknown) => typeof value === 'object' && value !== null && (value as { format?: unknown }).format === ROOM_BUNDLE_FORMAT;
