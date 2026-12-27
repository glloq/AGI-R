import { inputHeld } from './approach-door';
import { CLERK_EXITS, clerkExits, isClerk } from './clerk';
import { signalKind, type Entity, type Room } from './room';
import { refusal } from './wiring-graph';

/*
 * The exits of a counter as its sheet edits them (lot CLERK-1, docs/197): each is an ordinary wire
 * to a door, a hatch or the exit of the level, and what it asks for besides the file.
 */

/** What a counter may open. A lift only when it waits for a signal. */
const opens = ({ mechanism }: Entity) => mechanism?.type === 'door' || mechanism?.type === 'exit' || (mechanism?.type === 'elevator' && mechanism.mode === 'signal');

/** The doors nothing holds yet: what « + Sortie » offers. */
export const freeExits = (room: Room, clerk: string) => room.entities.filter(entity => opens(entity) && !inputHeld(room, entity.id, 'in') && !refusal(room, clerk, entity.id, 'in'));
/** What an exit may wait for: a yes or no of the level, other than the counter and the door themselves. */
export const exitConditions = (room: Room, clerk: string, door: string) => room.entities.filter(({ id, mechanism }) => id !== clerk && id !== door && mechanism && signalKind(mechanism) === 'boolean');

/** One more exit; the approach of a door of the plan gives way when the level is committed (approach-door.ts). */
export function addExit(room: Room, clerk: string, door: string): Room {
  if (clerkExits(clerk, room.links).length >= CLERK_EXITS) return room;
  return { ...room, links: [...room.links, { from: clerk, to: door, input: 'in' }] };
}

/** `when` undefined: the file is enough. */
export function setExitCondition(room: Room, clerk: string, door: string, when: string | undefined): Room {
  return {
    ...room, entities: room.entities.map(entity => {
      if (entity.id !== clerk || !isClerk(entity)) return entity;
      const { exits: before, ...rest } = entity.mechanism;
      // Conditions of doors no longer wired go at the same time.
      const wired = clerkExits(clerk, room.links);
      const exits = [...(before ?? []).filter(exit => exit.door !== door && wired.includes(exit.door)), ...(when ? [{ door, when }] : [])];
      return { ...entity, mechanism: exits.length ? { ...rest, exits } : rest };
    }),
  };
}

export function removeExit(room: Room, clerk: string, door: string): Room {
  const next = setExitCondition(room, clerk, door, undefined);
  return { ...next, links: next.links.filter(link => !(link.from === clerk && link.to === door && link.input === 'in')) };
}
