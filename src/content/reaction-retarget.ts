/**
 * PM-5 (docs/62 § 3): the same logic on another object. A reaction written for one door is copied
 * for the next door: every object it names may be swapped for an object of the same kind (same
 * mechanism, so the same inputs and signal), and its name follows. Pure: the panel shows the choices
 * and saves the copy, which the room's own checks validate like any other reaction.
 */
import { reactionEntities, REACTION_LIMITS, type Reaction, type ReactionRoom, type Step } from './reactions';
import { freshId } from './reaction-words';

export interface RetargetChoice {
  /** An object the reaction names. */
  readonly id: string;
  readonly label: string;
  /** The objects it may become (itself first), of the same kind. */
  readonly options: readonly { readonly id: string; readonly label: string }[];
}

const kindOf = (entity: ReactionRoom['entities'][number] | undefined) => entity?.mechanism?.type ?? '';

/** The objects a reaction names, each with the objects of the same kind it may be swapped for. */
export function retargetChoices(room: ReactionRoom, reaction: Reaction): RetargetChoice[] {
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  return [...reactionEntities(reaction)].flatMap(id => {
    const entity = byId.get(id);
    if (!entity) return [];
    const kind = kindOf(entity);
    const others = room.entities.filter(other => other.id !== id && kindOf(other) === kind);
    return [{ id, label: entity.label, options: [entity, ...others].map(item => ({ id: item.id, label: item.label })) }];
  });
}

/** `value` with every `entity` named in `swap` replaced (triggers, conditions, nested steps). */
function swapped<T>(value: T, swap: ReadonlyMap<string, string>): T {
  if (Array.isArray(value)) return value.map(item => swapped(item, swap)) as T;
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, inner]) =>
    [key, key === 'entity' && typeof inner === 'string' ? (swap.get(inner) ?? inner) : key === 'also' ? (inner as string[]).map(id => swap.get(id) ?? id) : swapped(inner, swap)])) as T;
}

/**
 * A copy of `reaction` where each object in `swap` (from → to) is replaced, under a fresh id and a
 * name that follows the objects (« Ouvrir Porte A » → « Ouvrir Porte B »), or a refusal.
 */
export function retargetReaction(room: ReactionRoom, reaction: Reaction, swap: ReadonlyMap<string, string>):
  { readonly reaction: Reaction; readonly text: string } | { readonly refusal: string } {
  if ((room.reactions ?? []).length >= REACTION_LIMITS.reactions) return { refusal: `un niveau compte au plus ${REACTION_LIMITS.reactions} réactions` };
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const changes = [...swap].filter(([from, to]) => from !== to);
  if (!changes.length) return { refusal: 'choisissez au moins un autre objet' };
  for (const [from, to] of changes) {
    const a = byId.get(from), b = byId.get(to);
    if (!a || !b) return { refusal: 'un objet choisi n’est plus dans le niveau' };
    if (kindOf(a) !== kindOf(b)) return { refusal: `« ${b.label} » n’est pas du même genre que « ${a.label} »` };
  }
  let label = reaction.label;
  for (const [from, to] of changes) label = label.split(byId.get(from)!.label).join(byId.get(to)!.label);
  if (label === reaction.label) label = `${reaction.label} (${changes.map(([, to]) => byId.get(to)!.label).join(', ')})`;
  label = label.slice(0, 80);
  const map = new Map(changes);
  const copy: Reaction = {
    ...structuredClone(reaction),
    id: freshId(label, [...room.entities.map(item => item.id), ...(room.memories ?? []).map(item => item.id), ...(room.reactions ?? []).map(item => item.id)]),
    label,
    when: swapped(reaction.when, map),
    ...(reaction.if ? { if: swapped(reaction.if, map) } : {}),
    do: swapped<Step[]>(reaction.do as Step[], map),
  };
  const words = changes.map(([from, to]) => `« ${byId.get(from)!.label} » → « ${byId.get(to)!.label} »`).join(', ');
  return { reaction: copy, text: `Réaction copiée pour d’autres objets : « ${label} » (${words}).` };
}
