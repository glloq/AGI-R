import { hangarRoom } from './fixtures/scenes/demos/hangar';
import type { Room } from '../src/content/room';

/** The Hangar demo with its jump installed from the start (the floppy is tested in capabilities.test.ts). */
export function hangarWithJump(): Room {
  const room = hangarRoom();
  return { ...room, settings: { ...room.settings!, capabilities: { ...room.settings!.capabilities, jump: 'start' } } };
}
