import * as z from 'zod/mini';

const slug = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
const fraction = z.number().check(z.gte(-1), z.lte(2));
const ratio = z.number().check(z.gte(0.1), z.lte(10));

/**
 * What the logic knows of a photo: never its pixels, only what geometry decided when it was
 * taken (ADR 0007, 0010): the clue code aimed at, the image markings caught and where they lie
 * in the frame (0..1, y down), the 1:1 throw ratio, the picture proportions and the exposure.
 */
export const photoContentSchema = z.strictObject({
  code: z.optional(slug),
  images: z.array(z.strictObject({ image: slug, entity: slug, rect: z.tuple([fraction, fraction, fraction, fraction]) })).check(z.maxLength(16)),
  throwRatio: ratio,
  aspect: z._default(z.number().check(z.gte(0.25), z.lte(4)), 4 / 3),
  /** `fixed`: taken without automatic exposure (successive photos keep their levels). */
  exposure: z.optional(z.enum(['auto', 'fixed'])),
});
export type PhotoContent = z.infer<typeof photoContentSchema>;

/** Corrections of the projected picture (docs/26 § 4): keystone −0.4..0.4 by 0.05, mirrors. */
export const KEYSTONE = { max: 0.4, step: 0.05 } as const;

/** `last`: the camera's last photo; `memory`: the photo of the active photo floppy. */
export type PhotoSlotName = 'last' | 'memory';

const stored = z.strictObject({
  revision: z.int().check(z.gte(0)),
  content: photoContentSchema,
  /** The content before the last write, kept for one undo (no dead end after a bad photo). */
  previous: z.optional(photoContentSchema),
});
export type StoredContent = z.infer<typeof stored>;

export const projectorSchema = z.strictObject({
  on: z.boolean(),
  throwRatio: ratio,
  keystone: z.tuple([z.number().check(z.gte(-KEYSTONE.max), z.lte(KEYSTONE.max)), z.number().check(z.gte(-KEYSTONE.max), z.lte(KEYSTONE.max))]),
  flip: z.tuple([z.boolean(), z.boolean()]),
  slot: z.enum(['last', 'memory']),
  /** The photo floppy chosen among those carried (its entity), if any. */
  disk: z.optional(slug),
  last: z.optional(stored),
  /** Photo of each photo floppy of the room, by entity. */
  disks: z._default(z.record(slug, stored), {}),
});
export type ProjectorSnapshot = z.infer<typeof projectorSchema>;

/**
 * A change of the projector asked by the player; absent fields stay as they are. Relative fields
 * (`toggle`, `throwStep`, `keystoneStep`, `flipAxis`) apply to the state at the tick, so two key
 * presses in the same tick make two steps.
 */
export interface ProjectorChange {
  readonly on?: boolean;
  readonly toggle?: true;
  readonly throwRatio?: number;
  /** −1 widens the picture (smaller throw ratio), +1 narrows it, by PROJECTOR_THROW.step. */
  readonly throwStep?: -1 | 1;
  readonly keystone?: readonly [number, number];
  readonly keystoneStep?: readonly [axis: 0 | 1, direction: -1 | 1];
  readonly flip?: readonly [boolean, boolean];
  readonly flipAxis?: 0 | 1;
  /** Back to the original picture: no keystone, no mirror. */
  readonly reset?: true;
  readonly slot?: PhotoSlotName;
  /** Chooses the active photo floppy among those carried. */
  readonly disk?: string;
}
