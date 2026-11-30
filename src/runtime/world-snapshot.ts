import { z } from 'zod';

const coordinate = z.number().min(-100).max(100);
const position = z.tuple([coordinate, coordinate, coordinate]);
const finite = z.number().refine(Number.isFinite);
const id = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);

/**
 * Complete logical state of one room, JSON-safe and versioned. Derived values (signals, optical
 * paths, visuals) are recomputed on restore, never stored.
 */
export const worldSnapshotSchema = z.strictObject({
  version: z.literal(1),
  room: id,
  time: finite.min(0),
  player: position,
  heading: finite,
  drive: z.strictObject({ speed: finite, angularSpeed: finite }),
  outputs: z.record(id, z.union([z.boolean(), finite])),
  counts: z.record(id, z.int().min(0)),
  levers: z.record(id, z.int().min(0)),
  timers: z.record(id, finite),
  elapsed: z.record(id, finite.min(0)),
  sequences: z.record(id, z.strictObject({ previous: z.array(z.enum(['a', 'b', 'c'])), progress: z.int().min(0) })),
  inventory: z.array(id).max(16),
  gripper: z.strictObject({
    held: id.nullable(),
    pickupHeading: finite,
    placements: z.record(id, position),
    angles: z.record(id, finite),
  }),
  blocks: z.record(id, position),
});

export type WorldSnapshot = z.infer<typeof worldSnapshotSchema>;

/** Player-issued actions, validated by World and consumed at the start of a simulation tick. */
export type WorldAction =
  | { readonly type: 'interact'; readonly entity: string }
  | { readonly type: 'grip' }
  | { readonly type: 'rotate-grip'; readonly direction: -1 | 1 }
  /** A projected photo reaching a reader this tick (the view decides where the photo lands). */
  | { readonly type: 'read-photo'; readonly entity: string; readonly code: string }
  /** Terminal answers resolve immediately for the dialog and are logged before the next tick. */
  | { readonly type: 'answer'; readonly entity: string; readonly text: string };
