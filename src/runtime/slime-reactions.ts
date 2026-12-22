/**
 * Reference adapter for level-triggered commands and edge-triggered actions.
 * World will own actual actions, signal graph commits and all contact/visibility tests.
 * No timers, queues or per-tick event objects.
 */
export const SLIME_COMMAND = {
  smallJump: 1,
  bigJump: 2,
  returnHome: 4,
} as const;
export type SlimeCommand = 0 | typeof SLIME_COMMAND[keyof typeof SLIME_COMMAND];

export const SLIME_STATUS = {
  detected: 1,
  near: 2,
  blocked: 4,
  jumping: 8,
  contact: 16,
} as const;

export interface SlimeReactionState {
  /** Persist levels across disable and save/load, not just the last accepted command. */
  levels: number;
  status: number;
}

export function createSlimeReactions(initialLevels = 0, initialStatus = 0): SlimeReactionState {
  return {levels:initialLevels&7,status:initialStatus&31};
}

/** Host samples inputs once (previous committed signal graph) before motion.
 * Enable is a level, actions are rising edges. Return > big > small on the same tick.
 * A held button never retriggers a refused action and commands cannot queue.
 * Caller checks grounded/allowed/clearance/cooldown and routes accepted commands
 * to the single authoritative movement owner. No jump physics here.
 */
export function sampleSlimeCommand(state: SlimeReactionState, levels: number, enabled: boolean): SlimeCommand {
  const clean=levels&7;
  const rising=clean&~state.levels;
  state.levels=clean;
  if (!enabled) return 0;
  if (rising&SLIME_COMMAND.returnHome) return SLIME_COMMAND.returnHome;
  if (rising&SLIME_COMMAND.bigJump) return SLIME_COMMAND.bigJump;
  if (rising&SLIME_COMMAND.smallJump) return SLIME_COMMAND.smallJump;
  return 0;
}

/** Host computes flags after resolved motion. Contact uses the confirmed world
 * collision/near-contact, never an eye shader or the visual squash. The returned
 * mask tells the host which individual boolean sensor outputs changed.
 */
export function updateSlimeStatus(state: SlimeReactionState, next: number): number {
  const clean=next&31;
  const changed=state.status^clean;
  state.status=clean;
  return changed;
}
