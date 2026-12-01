import * as z from 'zod/mini';
import { clampThrow, PROJECTOR_THROW } from './photo-sight';

const slug = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
const fraction = z.number().check(z.gte(-1), z.lte(2));
const ratio = z.number().check(z.gte(0.1), z.lte(10));

/**
 * What the logic knows of a photo: never its pixels, only what geometry decided when it was
 * taken (ADR 0007, 0010): the clue code aimed at, the image markings caught and where they lie
 * in the frame (0..1, y down), the 1:1 throw ratio and the picture proportions.
 */
export const photoContentSchema = z.strictObject({
  code: z.optional(slug),
  images: z.array(z.strictObject({ image: slug, entity: slug, rect: z.tuple([fraction, fraction, fraction, fraction]) })).check(z.maxLength(16)),
  throwRatio: ratio,
  aspect: z._default(z.number().check(z.gte(0.25), z.lte(4)), 4 / 3),
});
export type PhotoContent = z.infer<typeof photoContentSchema>;

/** Corrections of the projected picture (docs/26 § 4): keystone −0.4..0.4 by 0.05, mirrors. */
export const KEYSTONE = { max: 0.4, step: 0.05 } as const;

export type PhotoSlotName = 'last' | 'memory';

export const projectorSchema = z.strictObject({
  on: z.boolean(),
  throwRatio: ratio,
  keystone: z.tuple([z.number().check(z.gte(-KEYSTONE.max), z.lte(KEYSTONE.max)), z.number().check(z.gte(-KEYSTONE.max), z.lte(KEYSTONE.max))]),
  flip: z.tuple([z.boolean(), z.boolean()]),
  slot: z.enum(['last', 'memory']),
  last: z.optional(z.strictObject({ revision: z.int().check(z.gte(1)), content: photoContentSchema })),
  memory: z.optional(z.strictObject({ revision: z.int().check(z.gte(1)), content: photoContentSchema })),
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
}

const keystoneValue = (value: number) => Math.round(Math.max(-KEYSTONE.max, Math.min(KEYSTONE.max, Number.isFinite(value) ? value : 0)) * 100) / 100;

/**
 * The robot projector as game state: whether it projects, its throw ratio and corrections, and
 * the two photo slots (last photo, photo memory) as logical contents. Owned by World, part of
 * the snapshot and of the replay; the view only paints the pixels of the chosen slot.
 */
export class RobotProjector {
  on = false;
  throwRatio: number = PROJECTOR_THROW.default;
  keystone: [number, number] = [0, 0];
  flip: [boolean, boolean] = [false, false];
  slot: PhotoSlotName = 'last';
  last?: { revision: number; content: PhotoContent };
  memory?: { revision: number; content: PhotoContent };

  /** The slot projected: the chosen one, or the other one when it is empty (like the view). */
  get projectedSlot(): PhotoSlotName | undefined {
    if (this.memory && (this.slot === 'memory' || !this.last)) return 'memory';
    return this.last ? 'last' : undefined;
  }

  /** The content projected, if any. */
  get projected(): PhotoContent | undefined {
    const slot = this.projectedSlot;
    return slot ? this[slot]!.content : undefined;
  }

  /** A new photo in the last slot: it becomes the projected one, at its 1:1 throw. */
  takePhoto(content: PhotoContent) {
    const parsed = photoContentSchema.safeParse(content);
    if (!parsed.success) return false;
    this.last = { revision: (this.last?.revision ?? 0) + 1, content: parsed.data };
    this.slot = 'last';
    this.throwRatio = clampThrow(parsed.data.throwRatio);
    return true;
  }

  /** Copies the last photo into the memory slot, which is then projected. */
  memorize() {
    if (!this.last) return false;
    this.memory = { revision: (this.memory?.revision ?? 0) + 1, content: this.last.content };
    this.slot = 'memory';
    this.throwRatio = clampThrow(this.last.content.throwRatio);
    return true;
  }

  /** Applies a change; false when nothing could change (no photo to project, empty slot…). */
  change(change: ProjectorChange) {
    const before = JSON.stringify(this.state);
    if (change.slot !== undefined) {
      if (!this[change.slot]) return false;
      this.slot = change.slot;
      // Each photo is projected at its real size from where it was taken.
      this.throwRatio = clampThrow(this[change.slot]!.content.throwRatio);
    }
    const on = change.toggle ? !this.on : change.on;
    if (on !== undefined) {
      if (on && !this.projected) return false;
      this.on = on;
    }
    if (change.throwRatio !== undefined && Number.isFinite(change.throwRatio)) this.throwRatio = clampThrow(change.throwRatio);
    if (change.throwStep) this.throwRatio = clampThrow(change.throwStep < 0 ? this.throwRatio / PROJECTOR_THROW.step : this.throwRatio * PROJECTOR_THROW.step);
    if (change.reset) {
      this.keystone = [0, 0];
      this.flip = [false, false];
    }
    if (change.keystone) this.keystone = [keystoneValue(change.keystone[0]), keystoneValue(change.keystone[1])];
    if (change.keystoneStep) {
      const [axis, direction] = change.keystoneStep;
      this.keystone[axis] = keystoneValue(this.keystone[axis] + direction * KEYSTONE.step);
    }
    if (change.flip) this.flip = [change.flip[0] === true, change.flip[1] === true];
    if (change.flipAxis !== undefined) this.flip[change.flipAxis] = !this.flip[change.flipAxis];
    return JSON.stringify(this.state) !== before;
  }

  /**
   * Photos the robot brings into a room (they belong to the robot, not to the room): set before
   * the session takes its initial snapshot, so replays start with them.
   */
  adopt(slots: { last?: PhotoContent; memory?: PhotoContent; slot?: PhotoSlotName }) {
    if (slots.last && photoContentSchema.safeParse(slots.last).success) this.last = { revision: 1, content: slots.last };
    if (slots.memory && photoContentSchema.safeParse(slots.memory).success) this.memory = { revision: 1, content: slots.memory };
    if (slots.slot && this[slots.slot]) this.slot = slots.slot;
    const projected = this.projected;
    if (projected) this.throwRatio = clampThrow(projected.throwRatio);
  }

  get state(): ProjectorSnapshot {
    return {
      on: this.on, throwRatio: this.throwRatio, keystone: [...this.keystone], flip: [...this.flip], slot: this.slot,
      ...(this.last ? { last: this.last } : {}),
      ...(this.memory ? { memory: this.memory } : {}),
    };
  }

  restore(state: ProjectorSnapshot) {
    if (state.on && !(state.slot === 'memory' ? state.memory ?? state.last : state.last ?? state.memory)) return false;
    this.on = state.on;
    this.throwRatio = state.throwRatio;
    this.keystone = [...state.keystone];
    this.flip = [...state.flip];
    this.slot = state.slot;
    this.last = state.last;
    this.memory = state.memory;
    return true;
  }
}
