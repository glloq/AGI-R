import type { Entity } from '../content/room';
import { soundPath, type DoorOpenness } from './occlusion';

type Point = [number, number, number];

/** R-01 moves less than this (m) between two updates: the paths of the sounds are kept. */
export const HEARING_MOVE = 0.25;
/** Steps of a door's opening that change what R-01 hears (SONS-1). */
export const DOOR_STEPS = 8;

/**
 * What R-01 hears of the continuous sounds of a level (chantier audio v2, A7): the path of each
 * source (its loudness and whether a wall muffles it), worked out again only when R-01 has moved
 * more than `HEARING_MOVE` or a door opened or closed since the last time. Standing still in a
 * room full of machines costs nothing; no allocation per update (typed arrays, kept).
 */
export class LoopHearing {
  /** Loudness of each source, in the order of `sources` (0 to 1, its own gain included). */
  readonly gains: Float32Array;
  readonly muffled: Uint8Array;
  private readonly doorStates: Uint8Array;
  private readonly at: [number, number, number] = [Number.NaN, Number.NaN, Number.NaN];
  /** Updates that worked the paths out, and those that kept them (diagnostics and bench). */
  computed = 0;
  kept = 0;

  constructor(
    readonly sources: readonly Entity[],
    private readonly barriers: readonly Entity[],
    private readonly isOpen: DoorOpenness,
    /** The doors among the barriers (their state changes the paths). */
    private readonly doors: readonly Entity[] = barriers.filter(barrier => barrier.mechanism?.type === 'door'),
    /** Where a source is now, when R-01 may move what it stands on (PORTER-2). */
    private readonly place: (source: Entity) => Point = source => source.position,
  ) {
    this.gains = new Float32Array(sources.length);
    this.muffled = new Uint8Array(sources.length);
    this.doorStates = new Uint8Array(this.doors.length).fill(255);
  }

  /** The paths at `listener`, worked out again when needed; whether they were. */
  update(listener: Point): boolean {
    let changed = !(Math.hypot(listener[0] - this.at[0], listener[1] - this.at[1], listener[2] - this.at[2]) < HEARING_MOVE);
    for (let index = 0; index < this.doors.length; index++) {
      // A moving leaf (SONS-1, note 61): its opening in eighths, so the paths follow it as it goes.
      const state = Math.round(Math.max(0, Math.min(1, Number(this.isOpen(this.doors[index]!)))) * DOOR_STEPS);
      if (state !== this.doorStates[index]) { this.doorStates[index] = state; changed = true; }
    }
    if (!changed) { this.kept++; return false; }
    this.at[0] = listener[0]; this.at[1] = listener[1]; this.at[2] = listener[2];
    for (let index = 0; index < this.sources.length; index++) {
      const { gain, muffled } = soundPath(this.sources[index]!, listener, this.barriers, this.isOpen, this.place(this.sources[index]!));
      this.gains[index] = gain;
      this.muffled[index] = muffled ? 1 : 0;
    }
    this.computed++;
    return true;
  }

  /** Forgets the paths (the level changed): the next update works them out. */
  reset() { this.at[0] = Number.NaN; }
}
