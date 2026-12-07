import * as z from 'zod/mini';

/**
 * Design resource profile of a level (`room.settings.resources`, schema v47, docs/51): the only
 * part of the Resource Monitor the room schema (and so the Player) knows. Its budgets live in
 * budgets.ts, loaded by the Lab only.
 */
export const designProfiles = ['ultra-low', 'low-spec', 'balanced', 'standard', 'free'] as const;
export type DesignProfile = typeof designProfiles[number];

export const DEFAULT_DESIGN_PROFILE: DesignProfile = 'low-spec';

/** Level data: `room.settings.resources` (schema v47). */
export const resourceSettingsSchema = z.strictObject({
  target: z.optional(z.enum(designProfiles)),
});
export type ResourceSettings = z.infer<typeof resourceSettingsSchema>;

export function designProfileOf(settings: { readonly resources?: ResourceSettings | undefined } | undefined): DesignProfile {
  return settings?.resources?.target ?? DEFAULT_DESIGN_PROFILE;
}
