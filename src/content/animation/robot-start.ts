import type { AnimationClip } from './schema';

/**
 * Where R-01 is supposed to be when a clip starts (docs/39 § 10.3): what the Studio draws and
 * checks its route from — the route in the view, « Actionner » out of reach, « Trajet barré »,
 * « Contourner », « Approcher », a recorded way, the stand-in of the preview. The clip's own
 * `robotFrom` when the author set it, else the room's start, heading 0° (as at the level's start).
 * The game never reads it. Pure.
 */
export interface RobotStart {
  /** x, floor height of the room's start, z. */
  readonly position: readonly [number, number, number];
  /** Degrees, as « Se tourner » (0°: towards −Z, 90°: towards −X). */
  readonly heading: number;
  /** Set by the author on the clip (not the room's start). */
  readonly assumed: boolean;
}

export function robotStartOf(clip: Pick<AnimationClip, 'robotFrom'> | undefined, spawn: readonly number[]): RobotStart {
  const from = clip?.robotFrom;
  if (from) return { position: [from.at[0], spawn[1] ?? 0, from.at[1]], heading: from.heading ?? 0, assumed: true };
  return { position: [spawn[0] ?? 0, spawn[1] ?? 0, spawn[2] ?? 0], heading: 0, assumed: false };
}
