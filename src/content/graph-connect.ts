import { leadOfBelt } from './belt-lead';
import { ports } from './room';
import { inputName, refusal } from './wiring-graph';
import { objectActions, objectTriggers, type Choice, type ReactionRoom } from './reaction-words';
import type { Step, Trigger } from './reactions';

/**
 * What a wire pulled in the graph from `from` to `to` can be (AUTO-4c, docs/97): a « tant que »
 * wire into one of the inputs `to` accepts from `from` (the rules of the wiring), or a « quand »
 * reaction (the first event of `from`, the first verb of `to`, both changed in its card later).
 * `refused` says why no wire is offered, when none is.
 */
export interface GraphConnection {
  readonly wires: readonly { readonly input: string; readonly label: string }[];
  readonly refused?: string | undefined;
  readonly when?: Choice<Trigger> | undefined;
  readonly does?: Choice<Step> | undefined;
}

export function graphConnection(room: ReactionRoom & Parameters<typeof refusal>[0], from: string, to: string): GraphConnection {
  const source = room.entities.find(entity => entity.id === from);
  const target = room.entities.find(entity => entity.id === to);
  if (!source || !target || from === to) return { wires: [] };
  const inputs = Object.keys((target.mechanism && ports[target.mechanism.type].inputs) ?? {});
  const wires: { input: string; label: string }[] = [];
  let refused: string | undefined;
  const held = commandedByReactions(room, to);
  for (const input of inputs) {
    const why = held.has(input) ? `« ${target.label} » est déjà commandé par une réaction : une entrée a un seul maître.` : refusal(room, from, to, input);
    if (why) refused ??= why;
    else wires.push({ input, label: inputName(input) });
  }
  return {
    wires, refused: wires.length ? undefined : refused ?? 'Cet objet n’a pas d’entrée.',
    when: objectTriggers(source, room)[0], does: objectActions(room, leadOfBelt(room, target) ?? target)[0],
  };
}

/** The inputs of `id` a reaction sets: a wire there would give the input two masters. */
function commandedByReactions(room: ReactionRoom, id: string): Set<string> {
  const held = new Set<string>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) { for (const item of value) walk(item); return; }
    if (!value || typeof value !== 'object') return;
    const o = value as Record<string, unknown>;
    if (typeof o.do === 'string' && o.entity === id) held.add(typeof o.input === 'string' ? o.input : 'in');
    for (const inner of Object.values(o)) if (inner && typeof inner === 'object') walk(inner);
  };
  for (const reaction of room.reactions ?? []) walk(reaction.do);
  return held;
}
