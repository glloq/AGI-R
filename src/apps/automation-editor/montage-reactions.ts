import { reactionConditions, reactionEntities, walkSteps, stepValues } from '../../content/reactions';
import { retargetReaction } from '../../content/reaction-retarget';
import type { Room } from '../../content/room';
import type { Duplicated } from '../../content/wiring-copy';

/** Offer a single optional batch only for closed, object-local reactions.
 * External commands, shared state and player effects require explicit policies. */
export function localReactions({ room, ids }: Duplicated<Room>) {
  const reactions = [...room.reactions ?? []];
  const included: string[] = [];
  const skipped: string[] = [];
  for (const source of room.reactions ?? []) {
    const references = [...reactionEntities(source)];
    if (!references.some(id => ids.has(id))) continue;
    if (source.lock || references.some(id => !ids.has(id))
      || source.when.some(trigger => !('entity' in trigger))
      || [...reactionConditions(source)].some(condition => condition.terms.some(term => !('entity' in term)))
      || !source.when.length || [...walkSteps(source.do)].some(({ step }) => stepValues(step).some(value => typeof value === 'object' && !('entity' in value)))
      || [...walkSteps(source.do)].some(({ step }) => !['set', 'set-number', 'wait', 'repeat', 'if'].includes(step.do))) {
      skipped.push(source.label);
      continue;
    }
    const swap = new Map(references.map(id => [id, ids.get(id)!]));
    const copy = retargetReaction({ ...room, reactions }, source, swap);
    if ('refusal' in copy) return { refusal: copy.refusal };
    reactions.push(copy.reaction);
    included.push(source.label);
  }
  return { included, skipped, room: { ...room, reactions } };
}
