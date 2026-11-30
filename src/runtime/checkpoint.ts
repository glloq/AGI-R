import * as z from 'zod/mini';
import { worldSnapshotSchema } from './world-snapshot';
import { notebookSchema } from './notebook';

const coordinate = z.number().check(z.gte(-100), z.lte(100));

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

/** v2: complete logical snapshot of every visited or initial room of the campaign. */
export const checkpointSchema = z.strictObject({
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
  bag: z._default(z.array(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/))).check(z.maxLength(16)), []),
});

export type CheckpointV1 = z.infer<typeof checkpointV1Schema>;
export type Checkpoint = z.infer<typeof checkpointSchema>;
