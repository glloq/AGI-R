import { z } from 'zod';
import { worldSnapshotSchema } from './world-snapshot';

const coordinate = z.number().min(-100).max(100);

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
  campaign: z.string().regex(/^[a-z][a-z0-9-]{0,63}$/),
  room: z.string(),
  worlds: z.array(z.strictObject({ room: z.string(), snapshot: worldSnapshotSchema })).max(64),
});

export type CheckpointV1 = z.infer<typeof checkpointV1Schema>;
export type Checkpoint = z.infer<typeof checkpointSchema>;
