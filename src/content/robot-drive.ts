import * as z from 'zod/mini';
import type { RobotModeId } from './robot-modes';

/**
 * How R-01 drives in a level (docs/238 § 4, ADR 0310): shares of its usual figures (1: as it always
 * drove), for all its forms, and apart for one of them. A cinematic that drives R-01 keeps the usual ones: it was
 * written with them.
 */
export const DRIVE_RANGE = {
  /** Top speed, and how fast it turns. */
  speed: [0.3, 2], turn: [0.3, 2],
  /** How hard it pulls away, and how hard it brakes once the keys are let go. */
  pull: [0.3, 3], brake: [0.2, 3],
  /** What the boost adds to the top speed (0: it only pulls away harder). */
  boost: [0, 1.5],
  /** Height of a jump. */
  jump: [0.3, 2],
  /** Speed lost going up a slope (0: none). */
  climb: [0, 2],
  /** How well it holds the ground, bare floors included below or above 1. */
  grip: [0.2, 2],
  /** How soon it skids and spins out with the boost (0: never). */
  skid: [0, 3],
  /** What it can push or drag. */
  push: [0.2, 4],
} as const satisfies Record<string, readonly [number, number]>;
export type DriveDial = keyof typeof DRIVE_RANGE;
export type DriveShares = { [dial in DriveDial]?: number };

const share = ([low, high]: readonly [number, number]) => z.optional(z.number().check(z.gte(low), z.lte(high)));
const R = DRIVE_RANGE;
const shares = {
  speed: share(R.speed), turn: share(R.turn), pull: share(R.pull), brake: share(R.brake), boost: share(R.boost), jump: share(R.jump), climb: share(R.climb),
  grip: share(R.grip), skid: share(R.skid), push: share(R.push),
};
const own = z.optional(z.strictObject(shares));
export const robotDriveSchema = z.strictObject({ ...shares, modes: z.optional(z.strictObject({ compact: own, tall: own, humanoid: own })) });
export type RobotDrive = z.infer<typeof robotDriveSchema>;

/** The shares R-01 drives with in this form: its own first, then the ones of all its forms, then 1. */
export function driveShares(drive: RobotDrive | undefined, mode: RobotModeId): Required<DriveShares> {
  const at = (dial: DriveDial) => drive?.modes?.[mode]?.[dial] ?? drive?.[dial] ?? 1;
  return { speed: at('speed'), turn: at('turn'), pull: at('pull'), brake: at('brake'), boost: at('boost'), jump: at('jump'), climb: at('climb'), grip: at('grip'), skid: at('skid'), push: at('push') };
}
