import type { Entity, Room } from './room';
import { ports } from './room';
import { inputHeld } from './approach-door';
import { yesNoOf } from './command-from';

/**
 * LIENS-4 (docs/140): « Créer et relier ». The author asked, from a control, for what it commands:
 * the next object placed that a yes/no can command is linked to it in the same step.
 */
export function linkedToNew(before: Pick<Room, 'entities'>, candidate: Room, source: string, value = 1): { readonly room: Room; readonly target: Entity } | undefined {
  if (!candidate.entities.some(entity => entity.id === source)) return undefined;
  const known = new Set(before.entities.map(entity => entity.id));
  const free = (entity: Entity) => entity.mechanism !== undefined && !known.has(entity.id)
    && ports[entity.mechanism.type].inputs?.in === 'boolean' && !inputHeld(candidate, entity.id, 'in');
  const target = candidate.entities.find(free);
  if (!target) return undefined;
  // An exit commanded by something waits for it: open from the start, the link would say nothing.
  const entities = target.mechanism?.type === 'exit'
    ? candidate.entities.map(entity => entity === target ? { ...entity, mechanism: { ...target.mechanism, locked: true } as Entity['mechanism'] } : entity) : candidate.entities;
  // A lever or a selector commands it at one step (LIENS-28).
  const read = yesNoOf({ ...candidate, entities }, source, value);
  return { room: { ...read.room, links: [...read.room.links, { from: read.from, to: target.id, input: 'in' }] }, target };
}
