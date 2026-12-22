import type { AnimationClip } from './schema';

/**
 * Where R-01 is supposed to be when a clip starts (docs/39 § 10.3): what the Studio draws and
 * checks its route from — the route in the view, « Actionner » out of reach, « Trajet barré »,
 * « Contourner », « Approcher », a recorded way, the stand-in of the preview. The clip's own
 * `robotFrom` when the author set it, else the room's start and its heading (0° unless the author turned R-01).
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

export function robotStartOf(clip: Pick<AnimationClip, 'robotFrom'> | undefined, spawn: readonly number[], spawnHeading = 0): RobotStart {
  const from = clip?.robotFrom;
  if (from) return { position: [from.at[0], spawn[1] ?? 0, from.at[1]], heading: from.heading ?? 0, assumed: true };
  return { position: [spawn[0] ?? 0, spawn[1] ?? 0, spawn[2] ?? 0], heading: spawnHeading, assumed: false };
}

/** Space between R-01's centre and the side of the object it stands in front of (m). */
export const FRONT_GAP = 0.35;

/**
 * Where R-01 stands to press a button: in front of the object, on the side of `from` (the room's
 * start), facing it, as « Devant l'objet » writes it. Heading in degrees, as « Se tourner ».
 */
export function frontOf(object: { readonly position: readonly number[]; readonly size: readonly number[] }, from: readonly number[]): NonNullable<AnimationClip['robotFrom']> {
  const away = [(from[0] ?? 0) - object.position[0]!, (from[2] ?? 0) - object.position[2]!] as const;
  const length = Math.hypot(away[0], away[1]);
  // From the object's very centre: in front of it towards +Z (facing −Z, the heading 0°).
  const [dx, dz] = length > 1e-6 ? [away[0] / length, away[1] / length] : [0, 1];
  const gap = Math.max(object.size[0]!, object.size[2]!) / 2 + FRONT_GAP;
  const at: [number, number] = [round(object.position[0]! + dx * gap), round(object.position[2]! + dz * gap)];
  const heading = Math.round(Math.atan2(dx, dz) * 180 / Math.PI);
  return { at, heading: heading === -180 ? 180 : heading };
}

const round = (value: number) => Math.round(value * 100) / 100;
