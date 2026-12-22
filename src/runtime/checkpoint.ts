import * as z from 'zod/mini';
import { worldSnapshotSchema } from './world-snapshot';
import { photoContentSchema } from './robot-projector';

const coordinate = z.number().check(z.gte(-100), z.lte(100));
const slug = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));

/** Key of a photo floppy in the robot's photo store: its travelling key, or `room.entity`. */
export const photoDiskKey = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}(\.[a-z][a-z0-9-]{0,63})?$/));

/**
 * A photo recorded on a photo floppy, as saved (v3): the floppy, the revision and size of the
 * picture, and what the logic knows of it. The picture itself is a PNG Blob in the IndexedDB
 * store `photos` under `photoBlobKey` (never duplicated inside the JSON).
 */
export const savedPhotoSchema = z.strictObject({
  disk: photoDiskKey,
  revision: z.int().check(z.gte(0)),
  width: z.int().check(z.gte(1), z.lte(4096)),
  height: z.int().check(z.gte(1), z.lte(4096)),
  content: photoContentSchema,
});
export type SavedPhoto = z.infer<typeof savedPhotoSchema>;
export const photoBlobKey = (photo: Pick<SavedPhoto, 'disk' | 'revision'>) => `${photo.disk}#${photo.revision}`;

const room = z.string();
const position = z.tuple([coordinate, coordinate, coordinate]);

/**
 * v3, the save the game writes: a complete logical snapshot of every room of the campaign, and
 * each photo floppy's photo (`photos`, pictures stored as Blobs beside it, same transaction).
 * Older saves (v1, v2) are read by `checkpoint-legacy`, loaded only when one is found (DP9).
 */
export const checkpointSchema = z.strictObject({
  version: z.literal(3),
  /** The campaign id, which names its version (`complexe-r01-v1`): a later one lists it in `migratesFrom`. */
  campaign: slug,
  room,
  worlds: z.array(z.strictObject({ room, snapshot: worldSnapshotSchema })).check(z.maxLength(64)),
  /** Attempts per room (battery rule) and where the robot entered each room last. */
  attempts: z._default(z.record(z.string(), z.int().check(z.gte(1))), {}),
  arrivals: z._default(z.record(z.string(), position), {}),
  /** Read and dropped: the notes of a save older than the removal of the notebook (docs/142). */
  notes: z.optional(z.unknown()),
  /** Travelling objects carried by the robot that the active room does not declare. */
  bag: z._default(z.array(slug).check(z.maxLength(16)), []),
  photos: z._default(z.array(savedPhotoSchema).check(z.maxLength(64)), []),
});

export type Checkpoint = z.infer<typeof checkpointSchema>;
