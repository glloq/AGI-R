import { isLevelContainer, unpackLevelContainer } from './level-container';
import { isRoomBundle, MAX_BUNDLE_BYTES, unpackRoomBundle, type RoomReader } from './room-bundle';

/** Largest level file read at all (checked on the file size, before its bytes are read). */
export const MAX_LEVEL_FILE_BYTES = MAX_BUNDLE_BYTES;

/** A plain room file (JSON without images nor models) is 8 Mio at most: the sounds an author imports are inside it. */
export const MAX_ROOM_JSON_BYTES = 8 * 1024 * 1024;

export type OpenedLevel = ReturnType<typeof unpackLevelContainer> & {
  /** How the level was written: binary `.agir`, JSON bundle (older exports) or plain room. */
  readonly format: 'agir' | 'bundle' | 'room';
};

/**
 * The one way to open a level file (lot G1, C4; ADR 0102), in the Studio and later in the game.
 * The kind of file is read from its first bytes (ADR 0100): binary `.agir`, JSON bundle, or a
 * plain room. Sizes are checked before anything is decoded; the room, every image and every model
 * are checked before the result is returned, nothing is stored. `read` validates the room:
 * `readRoom` (any supported version, upgraded) in the Studio, `readCurrentRoom` in the game.
 * Throws with a readable message otherwise.
 */
export function openLevel(bytes: Uint8Array, read: RoomReader): OpenedLevel {
  if (bytes.byteLength > MAX_LEVEL_FILE_BYTES) throw new Error('Le fichier dépasse 48 Mio.');
  if (isLevelContainer(bytes)) return { ...unpackLevelContainer(bytes, read), format: 'agir' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new Error('Fichier illisible : ni niveau .agir ni JSON.');
  }
  if (isRoomBundle(parsed)) return { ...unpackRoomBundle(parsed, read), format: 'bundle' };
  if (bytes.byteLength > MAX_ROOM_JSON_BYTES) throw new Error('Le JSON dépasse 8 Mio.');
  return { room: read(parsed), images: [], models: [], missing: [], missingModels: [], format: 'room' };
}
