/**
 * One command for a whole belt line (lot TAPIS-4, docs/132): its pieces name the first one
 * (`mechanism.lead`) and take their run, way and speed from the commands of that one. A piece
 * that a wire or a reaction already commands keeps its own command. Pure (tested in Node).
 */
import type { Entity, Room } from './room';
import type { ReactionRoom } from './reaction-words';
import { commandedInputs } from './reactions';

type Conveyor = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;

/** The belt that commands `entity` in its place; undefined when it takes its own commands. */
export function leadOfBelt(room: ReactionRoom, entity: Pick<Entity, 'id' | 'mechanism'>): Entity | undefined {
  if (entity.mechanism?.type !== 'conveyor' || entity.mechanism.lead === undefined) return undefined;
  const id = entity.mechanism.lead;
  const lead = id === entity.id ? undefined : room.entities.find(item => item.id === id && item.mechanism?.type === 'conveyor');
  if (!lead || room.links.some(link => link.to === entity.id)) return undefined;
  return [...commandedInputs(room.reactions ?? []).keys()].some(key => key.startsWith(`${entity.id}/`)) ? undefined : lead;
}

/** The belts `ids` (first one first) commanded by the first, or each on its own. */
export function withBeltLead(room: Room, ids: readonly string[], together: boolean): Room {
  const [first, ...others] = ids;
  const led = new Set(others);
  return {
    ...room, entities: room.entities.map(entity => {
      if ((!led.has(entity.id) && entity.id !== first) || entity.mechanism?.type !== 'conveyor') return entity;
      const { lead: _lead, ...own } = entity.mechanism as Conveyor;
      void _lead;
      return { ...entity, mechanism: together && entity.id !== first ? { ...own, lead: first } : own } as Entity;
    }),
  };
}
