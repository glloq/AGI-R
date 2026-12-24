import { offeredCapabilityIds } from './level-settings';
import type { Room } from './room';

/** Every capability switched off: what a level that uses none of them says. */
const NONE = Object.fromEntries(offeredCapabilityIds.map(id => [id, 'off'] as const));

/**
 * What a level made from nothing starts with (OPTIM-8, docs/153; greg 2026-12-24: « désactiver tout
 * ce qui n'est pas utilisé dans un niveau »): R-01 moves, and has no capability until its author
 * gives one. The camera and the projector are then not downloaded (15 kB). Written in the level,
 * never in the engine's defaults: a level made before keeps what it had. One click in the robot's
 * settings gives a capability, or in « À vérifier » once an object waits for it.
 */
export function asNewLevel(room: Room): Room {
  return { ...room, settings: { ...room.settings, capabilities: { ...NONE, ...room.settings?.capabilities } } };
}
