import type { Entity, Mechanism } from '../content/room';
import { sourceDirection } from './optics/elements';
import { PHOTO_LIMITS, projectorFrame, type ProjectorFrame } from './optics/photo-path';

type Config = Extract<Mechanism, { type: 'photo-projector' }>;
type Position = readonly [number, number, number];

/**
 * Floppy slot of every fixed photo projector (docs/engine/20). One photo floppy per slot; a
 * floppy is in the inventory, in one slot (console or projector) or in the room, never in two
 * places (World moves it atomically). The sources are kept in identifier order: the share of the
 * room's projections between them never depends on the order of the room document.
 */
export class PhotoProjectors {
  readonly entities: readonly Entity[];
  private readonly slots = new Map<string, string | null>();

  constructor(entities: readonly Entity[]) {
    this.entities = entities.filter(entity => entity.mechanism?.type === 'photo-projector').sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    for (const entity of this.entities) this.slots.set(entity.id, null);
  }

  /** The floppy in the slot of this projector (null: empty; undefined: not a projector). */
  disk(id: string) {
    return this.slots.get(id);
  }

  /** The projector holding this floppy, if any. */
  holding(disk: string) {
    for (const [id, inside] of this.slots) if (inside === disk) return id;
    return undefined;
  }

  set(id: string, disk: string | null) {
    if (this.slots.has(id)) this.slots.set(id, disk);
  }

  get state(): Record<string, string | null> {
    return Object.fromEntries(this.slots);
  }

  /** Restores every slot; rejects unknown projectors, missing ones and a floppy in two slots. */
  restore(state: Record<string, string | null>, isFreePhotoDisk: (id: string) => boolean) {
    const disks = Object.values(state).flatMap(disk => disk ? [disk] : []);
    if (Object.keys(state).length !== this.slots.size || !Object.keys(state).every(id => this.slots.has(id)) ||
        !disks.every(isFreePhotoDisk) || new Set(disks).size !== disks.length) return false;
    for (const [id, disk] of Object.entries(state)) this.slots.set(id, disk);
    return true;
  }
}

/**
 * Where a fixed projector projects from: its lens, on the face of its box it aims through (so a
 * solid projector never stands in its own light), level with the horizon.
 */
export function fixedProjectorFrame(entity: Entity, centre: Position, aspect: number): ProjectorFrame {
  const mechanism = entity.mechanism as Config;
  const forward = sourceDirection(mechanism.radians, mechanism.elevation ?? 0);
  // Distance from the centre of the box to its surface along the aim.
  const reach = Math.min(...forward.map((value, axis) => Math.abs(value) > 1e-9 ? entity.size[axis]! / 2 / Math.abs(value) : Infinity));
  const origin = centre.map((value, axis) => value + forward[axis]! * (reach + 0.01)) as [number, number, number];
  // Aimed straight up or down, the picture keeps its top towards the north.
  const up: Position = Math.abs(forward[1]) > 0.999 ? [0, 0, -1] : [0, 1, 0];
  return projectorFrame(origin, forward, up, mechanism.throwRatio, aspect);
}

/**
 * Shares the projections of a room between its sources, within the cap that every graphics
 * profile obeys (PHOTO_LIMITS.reflections + 1, docs/27 § 3): the direct picture of each source
 * first, in source order, then their first images in the optics, then the second ones. A source
 * never loses its direct picture to the mirror image of another one. Pure and deterministic:
 * the view draws exactly these and the sensors read exactly these.
 */
export function shareProjections<T>(sources: readonly (readonly T[])[], limit: number = PHOTO_LIMITS.reflections + 1): { source: number; item: T }[] {
  const shared: { source: number; item: T }[] = [];
  for (let rank = 0; shared.length < limit && sources.some(list => list.length > rank); rank++) {
    for (const [source, list] of sources.entries()) {
      if (shared.length >= limit) break;
      const item = list[rank];
      if (item !== undefined) shared.push({ source, item });
    }
  }
  return shared;
}
