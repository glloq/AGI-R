import * as z from 'zod/mini';
import { worldSnapshotSchema } from './world-snapshot';
import { notebookSchema } from './notebook';
import { photoContentSchema } from '../runtime/robot-projector';

const coordinate = z.number().check(z.gte(-100), z.lte(100));
const fraction = z.number().check(z.gte(-1), z.lte(2));
const slug = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));

/** A kept photo as saved: a JPEG data URL (at most about 375 kB) and the images it caught. */
export const keptPhotoSchema = z.strictObject({
  image: z.string().check(z.regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/), z.maxLength(500_000)),
  code: z.optional(slug),
  images: z.array(z.strictObject({ image: slug, entity: slug, rect: z.tuple([fraction, fraction, fraction, fraction]) })).check(z.maxLength(16)),
  throwRatio: z.number().check(z.gte(0.1), z.lte(10)),
});
export type KeptPhotoData = z.infer<typeof keptPhotoSchema>;

/** v1: active room, robot position and switch values only (atelier/annexe prototype). */
export const checkpointV1Schema = z.strictObject({
  version: z.literal(1),
  campaign: z.literal('atelier-annexe-v1'),
  room: z.string(),
  position: z.tuple([coordinate, coordinate, coordinate]),
  switches: z.array(z.strictObject({
    room: z.string(),
    values: z.record(z.string(), z.boolean()),
  })),
});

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

/** v2: complete logical snapshot of every visited or initial room of the campaign. */
export const checkpointV2Schema = z.strictObject({
  version: z.literal(2),
  campaign: z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/)),
  room: z.string(),
  worlds: z.array(z.strictObject({ room: z.string(), snapshot: worldSnapshotSchema })).check(z.maxLength(64)),
  /** Attempts per room (battery rule) and where the robot entered each room last. */
  attempts: z._default(z.record(z.string(), z.int().check(z.gte(1))), {}),
  arrivals: z._default(z.record(z.string(), z.tuple([coordinate, coordinate, coordinate])), {}),
  /** Travelling objects carried by the robot that the active room does not declare. */
  /** The robot's notebook (absent in older saves). */
  notes: z._default(notebookSchema, []),
  /** The photo kept in the red photo memory: a small JPEG and what the projector needs. */
  photoMemory: z.optional(keptPhotoSchema),
  bag: z._default(z.array(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/))).check(z.maxLength(16)), []),
});

/**
 * v3: v2 without the inline JPEG of the red photo memory. Each photo floppy keeps its own photo,
 * listed in `photos` (pictures stored as Blobs beside the checkpoint, same transaction).
 */
export const checkpointSchema = z.strictObject({
  version: z.literal(3),
  campaign: checkpointV2Schema.shape.campaign,
  room: z.string(),
  worlds: checkpointV2Schema.shape.worlds,
  attempts: checkpointV2Schema.shape.attempts,
  arrivals: checkpointV2Schema.shape.arrivals,
  notes: checkpointV2Schema.shape.notes,
  bag: checkpointV2Schema.shape.bag,
  photos: z._default(z.array(savedPhotoSchema).check(z.maxLength(64)), []),
});

export type CheckpointV1 = z.infer<typeof checkpointV1Schema>;
export type CheckpointV2 = z.infer<typeof checkpointV2Schema>;
export type Checkpoint = z.infer<typeof checkpointSchema>;
