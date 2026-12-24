import type { Room } from './room';

/**
 * What a level made from nothing starts with (OPTIM-8, docs/153): R-01 without its camera nor its
 * projector, so that a level that needs neither does not download them (15 kB). Written in the
 * level, never in the engine's defaults: a level made before keeps what it had. The robot's
 * settings, or « À vérifier » once an object waits for them, give them back.
 */
export function asNewLevel(room: Room): Room {
  return { ...room, settings: { ...room.settings, capabilities: { camera: 'off', projector: 'off', ...room.settings?.capabilities } } };
}
