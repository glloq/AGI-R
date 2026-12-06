import * as z from 'zod/mini';
import { roomSchema, type Room } from './room';
import { TEXTURE_ID } from './surface-materials';
import { MAX_TEXTURE_BYTES, MAX_TEXTURES, sniffImage } from './texture-import';
import { MODEL_ID, MODEL_LIMITS, modelManifestSchema, type ModelManifest } from './model-manifest';
import { readGlbJson } from './glb-json';
import { modelIdsOf } from './model-pieces';
export { modelIdsOf };

/**
 * A room with the images it uses, in one JSON file (E7): what a creator sends to someone else.
 * Bundled images (`img-…`) ship with the game and are not copied; imported textures (`tex-…`)
 * travel as base64 bytes and are checked again (type, size, dimensions) when stored.
 * Version 2 (docs/37) adds the imported models the room names: GLB bytes and manifest, checked
 * again (header, size, manifest) here and fully (budgets) when they are drawn.
 */
export const ROOM_BUNDLE_FORMAT = 'agi-r-room-bundle';
export const ROOM_BUNDLE_VERSION = 2;
/** Largest bundle read (base64 grows images by a third). */
export const MAX_BUNDLE_BYTES = 48 * 1024 * 1024;

const imageSchema = z.strictObject({
  id: z.string().check(z.regex(TEXTURE_ID)),
  label: z.string().check(z.minLength(1), z.maxLength(40)),
  data: z.string().check(z.maxLength(Math.ceil(MAX_TEXTURE_BYTES / 3) * 4 + 4)),
});

const modelSchema = z.strictObject({
  id: z.string().check(z.regex(MODEL_ID)),
  label: z.string().check(z.minLength(1), z.maxLength(40)),
  manifest: z.unknown(),
  data: z.string().check(z.maxLength(Math.ceil(MODEL_LIMITS.bytes / 3) * 4 + 4)),
});

export const roomBundleSchema = z.strictObject({
  format: z.literal(ROOM_BUNDLE_FORMAT),
  /** 1: images only (still read); 2: images and imported models. */
  version: z.union([z.literal(1), z.literal(ROOM_BUNDLE_VERSION)]),
  room: z.unknown(),
  images: z.array(imageSchema).check(z.maxLength(MAX_TEXTURES)),
  models: z.optional(z.array(modelSchema).check(z.maxLength(MODEL_LIMITS.stored))),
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
export function packRoomBundle(
  room: Room, images: readonly { id: string; label: string; bytes: Uint8Array }[],
  models: readonly { id: string; label: string; bytes: Uint8Array; manifest: ModelManifest }[] = [],
) {
  const used = new Set(textureIdsOf(room));
  const kept = images.filter(image => used.has(image.id));
  const usedModels = new Set(modelIdsOf(room));
  const keptModels = models.filter(model => usedModels.has(model.id));
  const bundle: RoomBundle = {
    format: ROOM_BUNDLE_FORMAT, version: ROOM_BUNDLE_VERSION, room,
    images: kept.map(image => ({ id: image.id, label: image.label, data: toBase64(image.bytes) })),
    models: keptModels.map(model => ({ id: model.id, label: model.label, manifest: model.manifest, data: toBase64(model.bytes) })),
  };
  return {
    bundle,
    missing: [...used].filter(id => !kept.some(image => image.id === id)),
    missingModels: [...usedModels].filter(id => !keptModels.some(model => model.id === id)),
  };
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
  const usedModels = new Set(modelIdsOf(room));
  const models = (bundle.models ?? []).map(model => {
    if (!usedModels.has(model.id)) throw new Error(`Modèle ${model.id} joint mais pas utilisé par la salle.`);
    const bytes = fromBase64(model.data);
    if (bytes.byteLength > MODEL_LIMITS.bytes) throw new Error(`Modèle ${model.label} : plus de 25 Mio.`);
    readGlbJson(bytes);
    return { id: model.id, label: model.label, bytes, manifest: modelManifestSchema.parse(model.manifest) };
  });
  return {
    room, images, models,
    missing: [...used].filter(id => !images.some(image => image.id === id)),
    missingModels: [...usedModels].filter(id => !models.some(model => model.id === id)),
  };
}

/** Whether parsed JSON looks like a bundle (rather than a plain room). */
export const isRoomBundle = (value: unknown) => typeof value === 'object' && value !== null && (value as { format?: unknown }).format === ROOM_BUNDLE_FORMAT;

/**
 * The one file of a level (ADR 0091): the room alone when it uses no imported texture or model
 * of the browser, otherwise the bundle that carries them. Models shipped with the game (`shipped`)
 * are never copied in: every AGI-R has them. Opening a level asks for this file and nothing else.
 */
export function levelFile(
  room: Room, images: readonly { id: string; label: string; bytes: Uint8Array }[],
  models: readonly { id: string; label: string; bytes: Uint8Array; manifest: ModelManifest }[] = [],
  shipped: (id: string) => boolean = () => false,
) {
  const own = models.filter(model => !shipped(model.id));
  const usesOwn = textureIdsOf(room).length > 0 || modelIdsOf(room).some(id => !shipped(id));
  if (!usesOwn) return { content: room as Room | RoomBundle, images: 0, models: 0, missing: [] as string[], missingModels: [] as string[] };
  const { bundle, missing, missingModels } = packRoomBundle(room, images, own);
  return {
    content: bundle as Room | RoomBundle, images: bundle.images.length, models: bundle.models?.length ?? 0,
    missing, missingModels: missingModels.filter(id => !shipped(id)),
  };
}
