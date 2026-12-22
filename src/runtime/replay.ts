import { TICK_SECONDS } from '../core/clock';
import { fingerprint } from '../content/fingerprint';
import { World, type WorldOptions } from './world';
import type { WorldAction, WorldSnapshot } from './world-snapshot';

/** Everything the player did during one fixed tick: held drive axes and discrete actions. */
export interface TickInput {
  /** `boost` (lot ROBOT): 1 while Maj is held, 2 seen through R-01's eyes (it turns less fast, RIG-16); absent: no boost (older replays). */
  readonly drive?: readonly [throttle: number, steering: number, boost?: number];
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
  const [throttle, steering, boost] = input.drive ?? [0, 0];
  world.drive(throttle, steering, TICK_SECONDS, boost === 1 || boost === 2, boost === 2);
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
  return fingerprint(room);
}
