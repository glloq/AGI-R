import * as z from 'zod/mini';
import type { Checkpoint, checkpointSchema as CurrentSchema } from './checkpoint';
import type { World } from './world';

/**
 * Saves written before v3 (DP9, lot G8): read only when one is found, so the game's first
 * download carries the current save format alone. Each becomes a v3 checkpoint, then restored
 * like any other.
 */

// Built here, not imported: this module stays a small chunk of its own (the game's first download
// does not split around it). Same rules as `checkpoint.ts`.
const fraction = z.number().check(z.gte(-1), z.lte(2));
const coordinate = z.number().check(z.gte(-100), z.lte(100));
const position = z.tuple([coordinate, coordinate, coordinate]);
const slug = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));

/** A kept photo of the v2 red photo memory: a JPEG data URL (at most about 375 kB) and the images it caught. */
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
  position,
  switches: z.array(z.strictObject({
    room: z.string(),
    values: z.record(z.string(), z.boolean()),
  })),
});

/** v2: v3 without `photos`, and the photo of the red photo memory inline (built from the v3 schema given). */
function checkpointV2Schema(current: typeof CurrentSchema) {
  const { photos: _photos, version: _version, ...common } = current.shape;
  void _photos;
  void _version;
  return z.strictObject({ ...common, version: z.literal(2), photoMemory: z.optional(keptPhotoSchema) });
}

export type CheckpointV1 = z.infer<typeof checkpointV1Schema>;
export type CheckpointV2 = z.infer<ReturnType<typeof checkpointV2Schema>>;

/** A legacy save as v3, with the red photo memory of a v2 save to put on a photo floppy. */
export interface UpgradedCheckpoint { readonly checkpoint: Checkpoint; readonly legacyPhoto?: KeptPhotoData }

/**
 * Upgrades a v1 or v2 save (`current`: the v3 schema). `fresh` gives a room of the campaign as authored (a v1 save only
 * knows switches: they are set on it, then it is snapshotted). `unreadable`: not a legacy save;
 * `changed`: its rooms no longer fit the campaign.
 */
export function upgradeCheckpoint(input: unknown, current: typeof CurrentSchema, fresh: (room: string) => World | undefined): UpgradedCheckpoint | 'unreadable' | 'changed' {
  const v2 = checkpointV2Schema(current).safeParse(input);
  if (v2.success) {
    const { photoMemory, version: _from, ...rest } = v2.data;
    void _from;
    return { checkpoint: { ...rest, version: 3, photos: [] }, ...(photoMemory ? { legacyPhoto: photoMemory } : {}) };
  }
  const v1 = checkpointV1Schema.safeParse(input);
  if (!v1.success) return 'unreadable';
  const saved = v1.data;
  const records = new Map(saved.switches.map(record => [record.room, record.values]));
  if (records.size !== saved.switches.length) return 'changed';
  if (!records.has(saved.room)) records.set(saved.room, {});
  const worlds: Checkpoint['worlds'] = [];
  for (const [room, values] of records) {
    const world = fresh(room);
    if (!world?.restoreSwitches(values)) return 'changed';
    if (room === saved.room) {
      if (!world.canSpawn(saved.position)) return 'changed';
      world.player.splice(0, 3, ...saved.position);
    }
    worlds.push({ room, snapshot: world.snapshot() });
  }
  return { checkpoint: { version: 3, campaign: saved.campaign, room: saved.room, worlds, attempts: {}, arrivals: {}, notes: [], bag: [], photos: [] } };
}
