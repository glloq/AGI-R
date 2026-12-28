import { objectActions, objectTerms, actionKey, freshId, type ReactionRoom } from './reaction-words';
import { paramKind } from './reaction-blocks';
import { commandedObjects, reactionEntities, reactionMemories, readNames, walkSteps, type BlockParam, type Reaction } from './reactions';

/* BLOCS-1 (docs/216): what « Orchestrer » offers for the parameters of a block. */

/** The objects and memories a block names that are not a parameter yet: each may become one. */
export function paramSources(room: ReactionRoom, block: Reaction): { readonly key: string; readonly label: string }[] {
  const taken = new Set((block.params ?? []).map(param => ('entity' in param ? param.entity : 'memory' in param ? param.memory : '')));
  const named = <T extends { readonly id: string; readonly label: string }>(items: readonly T[], ids: ReadonlySet<string>, kind: string) =>
    items.filter(item => ids.has(item.id) && !taken.has(item.id)).map(item => ({ key: `${kind}:${item.id}`, label: item.label }));
  return [...named(room.entities, reactionEntities(block), 'entity'), ...named(room.memories ?? [], reactionMemories(block), 'memory')];
}
/** A new parameter, from an object or a memory the block names, or a number (`value`). */
export function newParam(room: ReactionRoom, block: Reaction, source: string): BlockParam | undefined {
  const [kind, id = ''] = source.split(/:(.*)/s) as [string, string?];
  const label = (kind === 'entity' ? room.entities.find(item => item.id === id)?.label : kind === 'memory' ? room.memories?.find(item => item.id === id)?.label : 'Nombre')?.slice(0, 40);
  if (!label) return undefined;
  const own = freshId(label, (room.reactions ?? []).flatMap(item => (item.params ?? []).map(param => param.id)).concat((block.params ?? []).map(param => param.id)));
  return kind === 'entity' ? { id: own, label, entity: id } : kind === 'memory' ? { id: own, label, memory: id } : { id: own, label, value: 1 };
}

/** What may take the place of a parameter: a memory of the same sort, an object that knows what the block asks of its own. */
export function paramChoices(room: ReactionRoom, block: Reaction, param: BlockParam): readonly { readonly id: string; readonly label: string }[] {
  if (paramKind(param) === 'value') return [];
  if ('memory' in param) {
    const kind = room.memories?.find(item => item.id === param.memory)?.kind;
    return (room.memories ?? []).filter(item => item.kind === kind);
  }
  if (!('entity' in param)) return [];
  const own = room.entities.find(item => item.id === param.entity);
  if (!own) return room.entities;
  const steps = [...walkSteps(block.do)].map(({ step }) => step);
  const orders = new Set(steps.filter(step => commandedObjects(step).includes(own.id) || (['slime', 'companion', 'courier', 'clerk', 'z-pet'].includes(step.do) && 'entity' in step && step.entity === own.id)).map(actionKey));
  const placed = steps.some(step => step.do === 'place-block' && step.entity === own.id);
  const terms = readNames(block).some(name => name.entity === own.id) ? objectTerms(own).map(choice => choice.value) : [];
  return room.entities.filter(item => {
    if (item.id === own.id) return true;
    if (placed && item.mechanism?.type !== 'push-block') return false;
    if (terms.length && !objectTerms(item).some(choice => terms.includes(choice.value))) return false;
    if (!orders.size) return true;
    const known = objectActions(room, item).map(choice => choice.value);
    return [...orders].every(key => known.includes(key));
  }).sort((a, b) => Number(b.mechanism?.type === own.mechanism?.type && b.model === own.model) - Number(a.mechanism?.type === own.mechanism?.type && a.model === own.model));
}
