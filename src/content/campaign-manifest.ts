import * as z from 'zod/mini';
import { capabilitySourcesSchema } from './level-settings';

/**
 * The campaign of a game: its rooms are linked by routes (an exit of one room leads to a spawn
 * point of another). Read by the runtime (`Journey`) and written in the game package
 * (`content/game-package.ts`, lot G3).
 */
const coordinate = z.number().check(z.gte(-100), z.lte(100));
const position = z.tuple([coordinate, coordinate, coordinate]);
const campaignId = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
export const campaignManifestSchema = z.strictObject({
  id: z._default(campaignId, 'atelier-annexe-v1'),
  title: z.optional(z.string().check(z.minLength(1), z.maxLength(80))),
  entry: z.string(),
  /** Earlier versions of this campaign (their ids) whose saves it resumes (DP9, ADR 0105). */
  migratesFrom: z._default(z.array(campaignId).check(z.maxLength(8)), []),
  /** Optional end of the campaign: an entity whose active signal means the visit is complete. */
  goal: z.optional(z.strictObject({ room: z.string(), entity: z.string(), message: z.string().check(z.minLength(1), z.maxLength(160)) })),
  /**
   * Robot capabilities for the whole game: `start` (from the beginning), `disk` (after its floppy)
   * or `off`. A room's `settings.capabilities` overrides them (docs/30-parametres-niveau.md § 3 bis).
   */
  capabilities: z.optional(capabilitySourcesSchema),
  routes: z.array(z.strictObject({
    from: z.string(), exit: z.string(), to: z.string(), spawn: position,
  })),
});
export type CampaignManifest = z.infer<typeof campaignManifestSchema>;
