import * as z from 'zod/mini';

/**
 * Boot of R-01 at the start of a level (lot RB-2, greg 2026-12-13), set in the « Chargement » tab of
 * the level settings (`settings.loading.robot`). Every field is optional (no schema version):
 * absent, a line shows with a text drawn at each start. A line set to `false` is hidden; a string
 * fixes its text (one of the lists of `robot-boot-texts`, or the author's own).
 * Presentation only: the boot never changes what the robot can do.
 */
const line = z.optional(z.union([z.literal(false), z.string().check(z.minLength(1), z.maxLength(60))]));

export const robotBootSettingsSchema = z.strictObject({
  /** After the boot: `robot` keeps R-01's eyes, `outside` (absent) the view of the level. */
  view: z.optional(z.enum(['robot', 'outside'])),
  /** `LINK QUALITY ... nn %` and its text. */
  link: line,
  /** The percent of the link line. Absent: 87. */
  linkPercent: z.optional(z.number().check(z.gte(0), z.lte(100))),
  /** `MEMORY ...` and its text. */
  memory: line,
  /** The comic line (`LABEL|ANSWER`). */
  comic: line,
  /** The robot's capabilities in this level. Absent: shown. */
  capabilities: z.optional(z.literal(false)),
  /** `BATTERY LEVEL ... nn %` (top right) and its text; absent: the text follows the charge at the start. */
  battery: line,
});
export type RobotBootSettings = z.infer<typeof robotBootSettingsSchema>;

/** Line ids, in the order of the screen. */
export type RobotBootLine = 'link' | 'memory' | 'comic' | 'battery';

export const DEFAULT_LINK_PERCENT = 87;
