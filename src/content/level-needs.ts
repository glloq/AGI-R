import type { Room } from './room';

/**
 * What a validated room actually uses, so that the engine prepares, compiles and loads only that
 * (docs/32 § 9). Pure data: no DOM, no rendering. The logic of every mechanism stays loaded
 * (validation, snapshots and replay need it); these needs only steer optional work.
 */
export interface LevelNeeds {
  /**
   * Photo puzzles: a photo clue, a photo reader (codes, moiré, visual secrets), a photosensitive
   * matrix, a light sensor that reads the projector, a photo floppy or a fixed projector that
   * takes one. Without them the robot's
   * camera and projector still work, but nothing in the room depends on them.
   */
  readonly photo: boolean;
  /** Optics that form images of the projector: plane or curved mirror, lens, splitter, prism, filter. */
  readonly opticImages: boolean;
  /** Laser emitters (`projector` mechanism) and their receivers. */
  readonly lasers: boolean;
  /** AGI-R consoles (screen, faces, floppies). */
  readonly consoles: boolean;
  /** Rooms drawn on a floor plan (lamps lighting only their own room). */
  readonly floorPlan: boolean;
  /** A spot light whose shadow is the room's clue: the only shadow every profile must keep. */
  readonly shadowClue: boolean;
}

const IMAGING = new Set(['mirror', 'lens', 'splitter', 'prism', 'optical-filter']);

export function levelNeeds(room: Pick<Room, 'entities' | 'floorPlan'>): LevelNeeds {
  let photo = false;
  let opticImages = false;
  let lasers = false;
  let consoles = false;
  let shadowClue = false;
  for (const { mechanism } of room.entities) {
    if (!mechanism) continue;
    switch (mechanism.type) {
      case 'photo-clue':
      case 'photo-reader':
      case 'photo-matrix':
      case 'photo-projector':
        photo = true;
        break;
      case 'light-sensor':
        if (mechanism.projector) photo = true;
        break;
      case 'item':
        if (mechanism.disk?.kind === 'photo') photo = true;
        break;
      case 'projector':
      case 'receiver':
        lasers = true;
        break;
      case 'ai-console':
        consoles = true;
        break;
      case 'light':
        if (mechanism.kind === 'spot' && mechanism.shadows) shadowClue = true;
        break;
      default:
        if (IMAGING.has(mechanism.type)) opticImages = true;
    }
  }
  return { photo, opticImages, lasers, consoles, floorPlan: Boolean(room.floorPlan?.rooms.length), shadowClue };
}
