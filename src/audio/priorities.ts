import type { SoundPriority } from '../content/audio-profiles';
import type { Cue } from '../content/sound-cues';
import type { Entity } from '../content/room';

/**
 * The priority of each cue when its source says nothing (A2): confirmations the player waits for
 * (a lock opening, an answer right or wrong, a detection, ZIA's chime) before the robot's own
 * sounds, then the machines.
 */
export const CUE_PRIORITY: Readonly<Record<Cue, SoundPriority>> = {
  unlock: 1, success: 1, error: 1, detect: 1, chime: 1,
  click: 2, insert: 2, hop: 2, shutter: 2, laser: 2,
  'door-open': 3, 'door-close': 3, thud: 3, lift: 3, lamp: 3,
};

/**
 * How long the same sound of the same source is not played again (ms, A1). The former single
 * 120 ms merged everything; an important sound now comes back sooner, a decorative one later.
 */
export const CUE_GAP_MS: Readonly<Record<SoundPriority, number>> = { 0: 30, 1: 40, 2: 60, 3: 90, 4: 120, 5: 160 };

/** The same sound from several sources within its gap: this many at most (a row of doors closing). */
export const SAME_CUE_BURST = 3;

/** The priority of an object's continuous sound: a clue first, a decorative ambience last. */
export function loopPriority(entity: Pick<Entity, 'soundClue' | 'soundDecor'>): SoundPriority {
  return entity.soundClue ? 0 : entity.soundDecor ? 5 : 3;
}
