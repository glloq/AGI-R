import * as z from 'zod/mini';
import { MAX_TEXTURES } from './texture-import';
import { TEXTURE_ID } from './surface-materials';
import { MODEL_ID, MODEL_LIMITS, type ModelManifest } from './model-manifest';
import { checkLevelParts, MAX_BUNDLE_BYTES, modelIdsOf, textureIdsOf, type RoomReader } from './room-bundle';
import type { Room } from './room';

/**
 * The binary level file (`.agir`, ADR 0100): one file, like the JSON bundle (ADR 0096), without
 * base64 (+33 %). Laid out like a GLB: a 12-byte header, a JSON chunk (the room and the list of
 * resources with their place), a binary chunk (the bytes of images and models, 4-byte aligned).
 *
 *   header  : magic "AGIR", version (u32), total length (u32)          little endian
 *   chunk 0 : length (u32), type "JSON", UTF-8 JSON padded with spaces
 *   chunk 1 : length (u32), type "BIN\0", bytes padded with zeros       (absent when empty)
 *
 * Nothing in it is code; every part is checked like the JSON bundle before anything is stored.
 */
export const LEVEL_EXTENSION = '.agir';
export const LEVEL_MIME = 'application/vnd.agi-r.level';
const MAGIC = 0x52494741; // "AGIR"
export const LEVEL_CONTAINER_VERSION = 1;
const JSON_CHUNK = 0x4e4f534a; // "JSON"
const BIN_CHUNK = 0x004e4942; // "BIN\0"

const placeSchema = { offset: z.number().check(z.int(), z.nonnegative()), length: z.number().check(z.int(), z.nonnegative()) };

const contentsSchema = z.strictObject({
  format: z.literal('agi-r-level'),
  room: z.unknown(),
  images: z.array(z.strictObject({ id: z.string().check(z.regex(TEXTURE_ID)), label: z.string().check(z.minLength(1), z.maxLength(40)), ...placeSchema })).check(z.maxLength(MAX_TEXTURES)),
  models: z.array(z.strictObject({ id: z.string().check(z.regex(MODEL_ID)), label: z.string().check(z.minLength(1), z.maxLength(40)), manifest: z.unknown(), ...placeSchema })).check(z.maxLength(MODEL_LIMITS.stored)),
});

const align = (value: number) => Math.ceil(value / 4) * 4;

/** Whether bytes start like a binary level file (the type of a file is never trusted). */
export function isLevelContainer(bytes: Uint8Array) {
  return bytes.byteLength >= 12 && new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) === MAGIC;
}

/** Writes a level and the resources it carries. Same input, same bytes. */
export function packLevelContainer(
  room: Room,
  images: readonly { id: string; label: string; bytes: Uint8Array }[],
  models: readonly { id: string; label: string; manifest: ModelManifest; bytes: Uint8Array }[] = [],
): Uint8Array<ArrayBuffer> {
  let offset = 0;
  const place = (bytes: Uint8Array) => {
    const at = offset;
    offset = align(offset + bytes.byteLength);
    return { offset: at, length: bytes.byteLength };
  };
  const contents = {
    format: 'agi-r-level', room,
    images: images.map(image => ({ id: image.id, label: image.label, ...place(image.bytes) })),
    models: models.map(model => ({ id: model.id, label: model.label, manifest: model.manifest, ...place(model.bytes) })),
  };
  const json = new TextEncoder().encode(JSON.stringify(contents));
  const jsonLength = align(json.byteLength);
  const binLength = offset;
  const total = 12 + 8 + jsonLength + (binLength ? 8 + binLength : 0);
  const output = new Uint8Array(total);
  const view = new DataView(output.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, LEVEL_CONTAINER_VERSION, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, JSON_CHUNK, true);
  output.set(json, 20);
  output.fill(0x20, 20 + json.byteLength, 20 + jsonLength);
  if (binLength) {
    const bin = 20 + jsonLength;
    view.setUint32(bin, binLength, true);
    view.setUint32(bin + 4, BIN_CHUNK, true);
    const start = bin + 8;
    contents.images.forEach((image, index) => output.set(images[index]!.bytes, start + image.offset));
    contents.models.forEach((model, index) => output.set(models[index]!.bytes, start + model.offset));
  }
  return output;
}

/**
 * Reads a binary level file: header, chunk lengths and every resource range are checked against
 * the file before any byte is used, then the level is checked like a JSON bundle.
 */
export function unpackLevelContainer(bytes: Uint8Array, read: RoomReader) {
  if (bytes.byteLength > MAX_BUNDLE_BYTES) throw new Error('Le fichier dépasse 48 Mio.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const invalid = (what: string) => new Error(`Fichier de niveau .agir invalide : ${what}.`);
  if (!isLevelContainer(bytes) || bytes.byteLength < 20) throw invalid('en-tête');
  if (view.getUint32(4, true) !== LEVEL_CONTAINER_VERSION) throw invalid(`version ${view.getUint32(4, true)} inconnue`);
  if (view.getUint32(8, true) !== bytes.byteLength) throw invalid('longueur');
  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== JSON_CHUNK || jsonLength % 4 || 20 + jsonLength > bytes.byteLength) throw invalid('bloc JSON');
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(20, 20 + jsonLength)));
  } catch {
    throw invalid('bloc JSON illisible');
  }
  const contents = contentsSchema.parse(parsed);
  let bin: Uint8Array = new Uint8Array(0);
  const binHeader = 20 + jsonLength;
  if (binHeader < bytes.byteLength) {
    const binLength = view.getUint32(binHeader, true);
    if (binHeader + 8 > bytes.byteLength || view.getUint32(binHeader + 4, true) !== BIN_CHUNK || binHeader + 8 + binLength !== bytes.byteLength) throw invalid('bloc binaire');
    bin = bytes.subarray(binHeader + 8);
  }
  const slice = (place: { offset: number; length: number }, label: string) => {
    if (place.offset + place.length > bin.byteLength) throw invalid(`${label} hors du fichier`);
    return bin.slice(place.offset, place.offset + place.length);
  };
  return checkLevelParts(
    contents.room,
    contents.images.map(image => ({ id: image.id, label: image.label, bytes: slice(image, image.label) })),
    contents.models.map(model => ({ id: model.id, label: model.label, manifest: model.manifest, bytes: slice(model, model.label) })),
    read,
  );
}

/**
 * The one file of a level (ADR 0096, 0100): the room alone (JSON) when it uses no imported texture
 * or model of the browser, otherwise the binary `.agir` file that carries them, without base64.
 * Only what the room uses is written; models shipped with the game (`shipped`) never are: every
 * AGI-R has them. Opening a level asks for this file and nothing else.
 */
export function levelFile(
  room: Room, images: readonly { id: string; label: string; bytes: Uint8Array }[],
  models: readonly { id: string; label: string; bytes: Uint8Array; manifest: ModelManifest }[] = [],
  shipped: (id: string) => boolean = () => false,
) {
  const usedImages = new Set(textureIdsOf(room));
  const usedModels = new Set(modelIdsOf(room).filter(id => !shipped(id)));
  if (!usedImages.size && !usedModels.size) return { content: room as Room | Uint8Array<ArrayBuffer>, images: 0, models: 0, missing: [] as string[], missingModels: [] as string[] };
  const keptImages = images.filter(image => usedImages.has(image.id));
  const keptModels = models.filter(model => usedModels.has(model.id));
  return {
    content: packLevelContainer(room, keptImages, keptModels) as Room | Uint8Array<ArrayBuffer>,
    images: keptImages.length, models: keptModels.length,
    missing: [...usedImages].filter(id => !keptImages.some(image => image.id === id)),
    missingModels: [...usedModels].filter(id => !keptModels.some(model => model.id === id)),
  };
}
