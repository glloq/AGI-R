import { TICK_SECONDS } from '../core/clock';
import { World, type WorldOptions } from './world';
import type { WorldAction, WorldSnapshot } from './world-snapshot';

/** Everything the player did during one fixed tick: held drive axes and discrete actions. */
export interface TickInput {
  readonly drive?: readonly [throttle: number, steering: number];
  readonly actions?: readonly WorldAction[];
}

export interface ReplayEntry extends TickInput {
  readonly tick: number;
}

/** Order inside a tick is part of the contract: actions first, then traction and clocked logic. */
export function simulateTick(world: World, input: TickInput = {}, onAction?: (action: WorldAction, result: ReturnType<World['apply']>) => void) {
  for (const action of input.actions ?? []) {
    const result = world.apply(action);
    onAction?.(action, result);
  }
  const [throttle, steering] = input.drive ?? [0, 0];
  world.drive(throttle, steering, TICK_SECONDS);
}

/** Runs `ticks` ticks from a room (or a snapshot of it), feeding sparse inputs by tick index. */
export function replay(room: unknown, entries: readonly ReplayEntry[], ticks: number, from?: WorldSnapshot, options: WorldOptions = {}) {
  // `options`: campaign capabilities and installed modules, for a room replayed in its campaign.
  const world = from ? World.restore(room, from, options) : new World(room, options);
  if (!world) throw new Error('Instantané incompatible avec la salle.');
  const byTick = new Map<number, ReplayEntry>();
  for (const entry of entries) {
    if (byTick.has(entry.tick)) throw new Error(`Tick ${entry.tick} dupliqué dans le rejeu.`);
    byTick.set(entry.tick, entry);
  }
  for (let tick = 0; tick < ticks; tick++) simulateTick(world, byTick.get(tick));
  return world;
}

/** Stable, dependency-free fingerprint of a room document (FNV-1a over its canonical JSON). */
export function roomFingerprint(room: unknown) {
  let hash = 0x811c9dc5;
  for (const char of JSON.stringify(room)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
