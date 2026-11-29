import { z } from 'zod';

const coordinate = z.number().min(-100).max(100);

export const checkpointSchema = z.strictObject({
  version: z.literal(1),
  campaign: z.literal('atelier-annexe-v1'),
  room: z.string(),
  position: z.tuple([coordinate, coordinate, coordinate]),
  switches: z.array(z.strictObject({
    room: z.string(),
    values: z.record(z.string(), z.boolean()),
  })),
});

export type Checkpoint = z.infer<typeof checkpointSchema>;
