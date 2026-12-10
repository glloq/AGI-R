import type { Room } from '../content/room';
import { ACTION_SOUNDS, resolveCue, type ActionSound } from './cues';
export { ACTION_SOUNDS, actionSoundEvent, type ActionSound } from './cues';

export function resolvedActionSound(room: Room, event: ActionSound) {
  return resolveCue(ACTION_SOUNDS[event], room.settings?.actionSounds?.[event]);
}

