import { DRIVE_RANGE, type DriveDial, type DriveShares, type RobotDrive } from './robot-drive';
import type { RobotModeId } from './robot-modes';

/** Ready ways of driving, to start from. */
export const DRIVE_STYLES: readonly (readonly [id: string, label: string, shares: DriveShares])[] = [
  ['', 'Habituelle', {}],
  ['calm', 'Prudente', { speed: 0.7, turn: 0.8, pull: 0.6, boost: 0.5 }],
  ['lively', 'Vive', { speed: 1.3, turn: 1.3, pull: 1.6, brake: 1.5 }],
  ['heavy', 'Lourde', { speed: 0.8, turn: 0.6, pull: 0.4, brake: 0.4, jump: 0.7, climb: 1.5 }],
  ['sport', 'Sportive', { speed: 1.5, turn: 1.4, pull: 2, brake: 2, boost: 1.2, jump: 1.3, climb: 0.5 }],
];
const dials = Object.keys(DRIVE_RANGE) as DriveDial[];
const clean = (shares: DriveShares, plain: DriveShares = {}) => Object.fromEntries(dials.flatMap(dial => {
  const value = shares[dial];
  return value === undefined || value === (plain[dial] ?? 1) ? [] : [[dial, value]];
})) as DriveShares;
/** What is written for all the forms (`mode` undefined), or for one alone. */
export const writtenShares = (drive: RobotDrive | undefined, mode?: RobotModeId): DriveShares => clean((mode ? drive?.modes?.[mode] : drive) ?? {}, mode ? { ...drive } : {});

/**
 * The driving of a level with these shares for all the forms, or for one. What says nothing new is not written: a share
 * of 1, or a form that repeats the common ones; all usual, nothing is left (undefined).
 */
export function withDrive(drive: RobotDrive | undefined, mode: RobotModeId | undefined, shares: DriveShares): RobotDrive | undefined {
  const common = mode ? clean(drive ?? {}) : clean(shares);
  const modes = Object.fromEntries((['compact', 'tall', 'humanoid'] as const).flatMap(id => {
    const kept = clean((id === mode ? shares : drive?.modes?.[id]) ?? {}, common);
    return Object.keys(kept).length ? [[id, kept]] : [];
  }));
  const next = { ...common, ...(Object.keys(modes).length ? { modes } : {}) };
  return Object.keys(next).length ? next : undefined;
}
/** The ready driving these shares are, or undefined (made by hand). */
export const styleOf = (shares: DriveShares) => DRIVE_STYLES.find(([, , ready]) => dials.every(dial => (ready[dial] ?? 1) === (shares[dial] ?? 1)))?.[0];
