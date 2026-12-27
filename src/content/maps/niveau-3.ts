import { roomSchema } from '../room-migrations';
import type { Room } from '../room';
import hangar from './niveau-3.json';

/** Independent Lab scene. Keep the three inspection windows in the authored duct shell. */
export function niveau3Room(): Room {
  return roomSchema.parse(hangar);
}
