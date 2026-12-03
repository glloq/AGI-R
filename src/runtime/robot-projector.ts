import * as z from 'zod/mini';
import { clampThrow, PROJECTOR_THROW } from './photo-sight';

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
type Stored = z.infer<typeof stored>;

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

const keystoneValue = (value: number) => Math.round(Math.max(-KEYSTONE.max, Math.min(KEYSTONE.max, Number.isFinite(value) ? value : 0)) * 100) / 100;

/** What World tells the projector about the photo floppies: carried ones, write protection. */
export interface DiskAccess {
  /** Photo floppies the robot carries, in inventory order (only these can be read or written). */
  carried(): readonly string[];
  writeProtected(disk: string): boolean;
}

/**
 * The robot projector as game state: whether it projects, its throw ratio and corrections, the
 * camera's last photo and the photo of each photo floppy, as logical contents. Owned by World,
 * part of the snapshot and of the replay; the view only paints the pixels of the chosen photo.
 *
 * A photo floppy keeps one photo. It is read and written only while the robot carries it: once
 * put down or inserted in a console, its photo stays on it but the robot cannot project it (a
 * fixed projector reads it from its own slot, photo-projectors.ts).
 */
export class RobotProjector {
  on = false;
  throwRatio: number = PROJECTOR_THROW.default;
  keystone: [number, number] = [0, 0];
  flip: [boolean, boolean] = [false, false];
  slot: PhotoSlotName = 'last';
  /** Chosen photo floppy (entity), when several are carried. */
  disk?: string;
  last?: Stored;
  readonly disks = new Map<string, Stored>();

  constructor(private readonly access: DiskAccess = { carried: () => [], writeProtected: () => false }) {}

  /** Photo floppies the robot carries (entities), in inventory order. */
  get carriedDisks(): readonly string[] {
    return this.access.carried();
  }

  /** The photo floppy the robot works with: the chosen one if carried, else the first carried. */
  get activeDisk(): string | undefined {
    const carried = this.access.carried();
    return this.disk && carried.includes(this.disk) ? this.disk : carried[0];
  }

  /** Photo of the active floppy, if it has one. */
  get memory(): Stored | undefined {
    const disk = this.activeDisk;
    return disk ? this.disks.get(disk) : undefined;
  }

  /** The slot projected: the chosen one, or the other one when it is empty (like the view). */
  get projectedSlot(): PhotoSlotName | undefined {
    if (this.memory && (this.slot === 'memory' || !this.last)) return 'memory';
    return this.last ? 'last' : undefined;
  }

  /** The content projected, if any (a floppy no longer carried projects nothing). */
  get projected(): PhotoContent | undefined {
    const slot = this.projectedSlot;
    return slot === 'memory' ? this.memory!.content : slot === 'last' ? this.last!.content : undefined;
  }

  /** Whether the robot may record on its active floppy. */
  get canMemorize() {
    const disk = this.activeDisk;
    return disk !== undefined && !this.access.writeProtected(disk);
  }

  /** A new photo in the last slot (the previous one is kept for an undo), projected at 1:1. */
  takePhoto(content: PhotoContent) {
    const parsed = photoContentSchema.safeParse(content);
    if (!parsed.success) return false;
    this.last = { revision: (this.last?.revision ?? 0) + 1, content: parsed.data, ...(this.last ? { previous: this.last.content } : {}) };
    this.slot = 'last';
    this.throwRatio = clampThrow(parsed.data.throwRatio);
    this.settle();
    return true;
  }

  /**
   * Records the last photo on the active photo floppy (one photo per floppy: it replaces the
   * one before, kept for an undo). Refused without a carried floppy or on a protected one.
   */
  memorize() {
    const disk = this.activeDisk;
    if (!this.last || !disk || this.access.writeProtected(disk)) return false;
    const before = this.disks.get(disk);
    this.disks.set(disk, { revision: (before?.revision ?? 0) + 1, content: this.last.content, ...(before ? { previous: before.content } : {}) });
    this.slot = 'memory';
    this.throwRatio = clampThrow(this.last.content.throwRatio);
    return true;
  }

  /**
   * Undoes the last photo, or the last recording on the active floppy: the content before comes
   * back (once). Never on a protected floppy.
   */
  undo(slot: PhotoSlotName) {
    const disk = this.activeDisk;
    const entry = slot === 'last' ? this.last : disk ? this.disks.get(disk) : undefined;
    if (!entry?.previous || (slot === 'memory' && this.access.writeProtected(disk!))) return false;
    const restored: Stored = { revision: entry.revision + 1, content: entry.previous };
    if (slot === 'last') this.last = restored;
    else this.disks.set(disk!, restored);
    if (this.projectedSlot === slot) this.throwRatio = clampThrow(restored.content.throwRatio);
    return true;
  }

  /** Applies a change; false when nothing could change (no photo to project, empty slot…). */
  change(change: ProjectorChange) {
    // All or nothing: a refused part leaves the projector as it was.
    const saved = this.state;
    const done = this.apply(change);
    if (!done) this.restore(saved);
    return done;
  }

  private apply(change: ProjectorChange) {
    const before = JSON.stringify(this.state);
    if (change.disk !== undefined) {
      if (!this.access.carried().includes(change.disk)) return false;
      this.disk = change.disk;
    }
    if (change.slot !== undefined) {
      const entry = change.slot === 'memory' ? this.memory : this.last;
      if (!entry) return false;
      this.slot = change.slot;
      // Each photo is projected at its real size from where it was taken.
      this.throwRatio = clampThrow(entry.content.throwRatio);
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
   * After the robot gave up a floppy (put down, inserted): nothing left to project switches the
   * projector off. Returns whether the state changed.
   */
  settle() {
    if (this.on && !this.projected) {
      this.on = false;
      return true;
    }
    return false;
  }

  /**
   * Photos the robot brings into a room (they belong to the robot, not to the room): set before
   * the session takes its initial snapshot, so replays start with them. `disks` maps floppy
   * entities of this room to their photo.
   */
  adopt(slots: { last?: PhotoContent; disks?: ReadonlyMap<string, PhotoContent>; slot?: PhotoSlotName }, authored: ReadonlyMap<string, PhotoContent> = new Map()) {
    // The robot's pictures are the authority: no picture, no logical photo (a reload keeps the
    // floppies' pictures, not the camera's last photo), so logic and view never disagree.
    this.last = slots.last && photoContentSchema.safeParse(slots.last).success ? { revision: 1, content: slots.last } : undefined;
    for (const disk of new Set([...this.disks.keys(), ...authored.keys(), ...(slots.disks?.keys() ?? [])])) {
      const content = slots.disks?.get(disk) ?? authored.get(disk);
      if (content && photoContentSchema.safeParse(content).success) this.disks.set(disk, { revision: slots.disks?.has(disk) ? 1 : 0, content });
      else this.disks.delete(disk);
    }
    if (slots.slot) this.slot = slots.slot;
    this.settle();
    const projected = this.projected;
    if (projected) this.throwRatio = clampThrow(projected.throwRatio);
  }

  get state(): ProjectorSnapshot {
    return {
      on: this.on, throwRatio: this.throwRatio, keystone: [...this.keystone], flip: [...this.flip], slot: this.slot,
      ...(this.disk ? { disk: this.disk } : {}),
      ...(this.last ? { last: this.last } : {}),
      disks: Object.fromEntries(this.disks),
    };
  }

  restore(state: ProjectorSnapshot) {
    this.disks.clear();
    for (const [disk, entry] of Object.entries(state.disks)) this.disks.set(disk, entry);
    this.on = state.on;
    this.throwRatio = state.throwRatio;
    this.keystone = [...state.keystone];
    this.flip = [...state.flip];
    this.slot = state.slot;
    this.disk = state.disk;
    this.last = state.last;
    return !(this.on && !this.projected);
  }
}

type ImageRect = PhotoContent['images'][number];

/**
 * The projected photo as seen in a new photo taken while projecting (photo of a projection,
 * docs/27 § O1). Camera and projector share the head axis, so the projected picture lies centred
 * in the new frame, scaled by `shotThrow / projectorThrow` and mirrored like the slide; the head
 * lean turns both the same way. Only images entirely inside the new frame are kept. Keystone
 * corrections are ignored (they never change what a reader reads, docs/26 § 5).
 */
export function projectedInFrame(projected: PhotoContent, projectorThrow: number, shotThrow: number, shotAspect: number, flip: readonly [boolean, boolean]): ImageRect[] {
  const across = shotThrow / projectorThrow;
  const down = across * shotAspect / projected.aspect;
  const map = (value: number, scale: number, mirrored: boolean) => 0.5 + ((mirrored ? 1 - value : value) - 0.5) * scale;
  return projected.images.flatMap(image => {
    const xs = [map(image.rect[0], across, flip[0]), map(image.rect[2], across, flip[0])];
    const ys = [map(image.rect[1], down, flip[1]), map(image.rect[3], down, flip[1])];
    const rect: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return rect[0] >= 0 && rect[1] >= 0 && rect[2] <= 1 && rect[3] <= 1 ? [{ ...image, rect }] : [];
  });
}
