import { aiCast, castOf } from './ai-cast';
import type { Reaction } from './reactions';
import type { Entity, Room } from './room';
import { withReaction, ZIA_GROUP } from './zia-exchanges';

/**
 * « Saluer R-01 à l'approche » (lot ZIA-NOEUDS-8, docs/108 § 5): a screen that shows an AI greets
 * the robot when it comes near. No hidden logic (greg, 2026-12-14): the switch lays an ordinary
 * presence zone around the screen and a reaction of the « ZIA » group — « when R-01 enters the
 * zone, <AI> says hello » — that Orchestrer shows and changes like any other. Taking it off removes
 * both. Ids follow the screen: `<screen>-approche`, `<screen>-salue`.
 */

/** Reach of the greeting around the screen (m): a box of twice this, on the robot's height. */
export const GREET_REACH = 1.5;

export const greetIds = (screen: Pick<Entity, 'id'>) => ({ zone: `${screen.id}-approche`, reaction: `${screen.id}-salue` });

/** Whether the screen already greets (its reaction is there). */
export function screenGreets(room: Pick<Room, 'reactions'>, screen: Pick<Entity, 'id'>) {
  const { reaction } = greetIds(screen);
  return (room.reactions ?? []).some(item => item.id === reaction);
}

/** The room where `screenId` greets R-01 (`on`) or no longer does. Undefined when it is no screen of an AI. */
export function withScreenGreeting(room: Room, screenId: string, on: boolean): Room | undefined {
  const screen = room.entities.find(entity => entity.id === screenId);
  if (!screen?.zia) return undefined;
  const ids = greetIds(screen);
  const entities = room.entities.filter(entity => entity.id !== ids.zone);
  const reactions = (room.reactions ?? []).filter(item => item.id !== ids.reaction);
  const bare: Room = { ...room, entities, ...(reactions.length || room.reactions ? { reactions } : {}) };
  if (!on) return bare;
  const who = castOf(screen.zia);
  const [x, y, z] = screen.position;
  // From 1.8 m under the screen (a wall screen hangs about 1.6 m up, a desk one 1 m) to just above it:
  // R-01 on the floor of the screen's storey is inside, not one under it.
  const zone: Entity = {
    id: ids.zone, label: `Approche de ${screen.label}`, position: [x, y - 0.6, z], size: [2 * GREET_REACH, 2.4, 2 * GREET_REACH],
    color: aiCast[who].ink, solid: false, mechanism: { type: 'zone' },
  } as Entity;
  const reaction: Reaction = {
    id: ids.reaction, label: `${aiCast[who].name} salue R-01 (${screen.label})`, group: ZIA_GROUP,
    when: [{ on: 'turns-on', entity: ids.zone }], rerun: 'ignore', once: true,
    do: [{ do: 'zia', say: 'hello', mood: 'happy', ...(who !== 'zia' ? { who } : {}) }],
  };
  return withReaction({ ...bare, entities: [...entities, zone] }, reaction);
}
