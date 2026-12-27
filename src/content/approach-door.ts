import type { Room } from './room';
import { commandedInputs } from './reactions';

/*
 * LIENS-7 (docs/140): a door of the plan opens as R-01 comes, through a wire the plan makes itself.
 * That wire is a default, not the author's: a button, a reaction or a puzzle may take the door, and
 * the opening at the approach then stops on its own (« S’ouvre à l’approche » is unticked).
 */

interface Wire { readonly from: string; readonly to: string; readonly input?: string }

/** The wire a plan makes from the approach volume of a door to its leaf. */
export const isApproachLink = (link: Wire) => link.from.startsWith('plan-zone-') && link.to === `plan-door-${link.from.slice('plan-zone-'.length)}`;

/**
 * The second leaf of a double door of the plan: it follows the first one, by a wire the plan makes.
 * The author has one door: this leaf is no object of its own in lists and links (docs/200).
 */
export const isSecondLeaf = (id: string) => id.startsWith('plan-leaf-');

/** Whether an input is held by a wire the author has to remove first. */
export const inputHeld = (room: { readonly links: readonly Wire[] }, entity: string, input: string) =>
  room.links.some(link => link.to === entity && (link.input ?? 'in') === input && !isApproachLink(link));

/** The room where every door the author commands no longer opens at the approach, and the leaves concerned. */
export function releaseApproach<R extends Pick<Room, 'entities' | 'links' | 'reactions' | 'floorPlan'>>(room: R): { readonly room: R; readonly doors: readonly string[] } {
  const approach = room.links.filter(isApproachLink);
  if (!approach.length) return { room, doors: [] };
  const commanded = commandedInputs(room.reactions ?? []);
  const doors = approach.map(link => link.to).filter(door => inputHeld(room, door, 'in') || commanded.has(`${door}/in`));
  if (!doors.length) return { room, doors };
  const links = room.links.filter(link => !(isApproachLink(link) && doors.includes(link.to)));
  const zones = new Set(doors.map(door => door.replace('plan-door-', 'plan-zone-')));
  // An approach volume the author also uses elsewhere stays: only the plan's own wire goes.
  const named = JSON.stringify([links, room.reactions ?? []]);
  const plan = room.floorPlan;
  return {
    room: {
      ...room, links,
      entities: room.entities.filter(entity => !zones.has(entity.id) || named.includes(`"${entity.id}"`)),
      ...(plan ? { floorPlan: { ...plan, doors: plan.doors.map(door => (doors.includes(`plan-door-${door.id}`) ? { ...door, auto: false } : door)) } } : {}),
    },
    doors,
  };
}

/** The doors an edit took from their approach, for the message that says so. */
export function takenDoors(before: Pick<Room, 'links'>, after: Pick<Room, 'entities' | 'links' | 'reactions'>): Room['entities'] {
  const lost = new Set(before.links.filter(isApproachLink).map(link => link.to));
  for (const link of after.links) if (isApproachLink(link)) lost.delete(link.to);
  if (!lost.size) return [];
  const commanded = commandedInputs(after.reactions ?? []);
  return after.entities.filter(entity => lost.has(entity.id) && (inputHeld(after, entity.id, 'in') || commanded.has(`${entity.id}/in`)));
}
