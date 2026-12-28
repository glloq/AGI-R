/**
 * PM-5 (docs/62 § 3): the same logic on another object. A reaction written for one door is copied
 * for the next door: every object it names may be swapped for an object of the same kind (same
 * mechanism, so the same inputs and signal), and its name follows. Pure: the panel shows the choices
 * and saves the copy, which the room's own checks validate like any other reaction.
 */
import { reactionEntities, REACTION_LIMITS, triggerObjects, walkSteps, type Reaction, type ReactionRoom, type Step } from './reactions';
import { settled } from './object-groups';
import { commandableInputs, detects, freshId, isInteractive, reactionObjects, type ReactionRoom as LevelRoom } from './reaction-words';

export interface RetargetChoice {
  /** An object the reaction names. */
  readonly id: string;
  readonly label: string;
  /** The objects it may become (itself first), of the same kind. */
  readonly options: readonly { readonly id: string; readonly label: string }[];
}

const kindOf = (entity: ReactionRoom['entities'][number] | undefined) => entity?.mechanism?.type ?? (entity?.courier ? 'courier' : '');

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
  // The mark a crate goes back to, the board of the scores: objects too.
  const marks = 'do' in value ? value.do === 'place-block' ? ['at'] : value.do === 'scores' ? ['board'] : value.do === 'courier' ? ['load', 'to'] : [] : [];
  return Object.fromEntries(Object.entries(value).map(([key, inner]) =>
    [key, (key === 'entity' || marks.includes(key)) && typeof inner === 'string' ? (swap.get(inner) ?? inner) : key === 'also' ? (inner as string[]).map(id => swap.get(id) ?? id) : swapped(inner, swap)])) as T;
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
    ...(reaction.params ? { params: swapped(reaction.params, map) } : {}),
  };
  const words = changes.map(([from, to]) => `« ${byId.get(from)!.label} » → « ${byId.get(to)!.label} »`).join(', ');
  // GROUPES-1: with another object in it, the list is no longer its group.
  return { reaction: settled([copy], room.objectGroups)[0]!, text: `Réaction copiée pour d’autres objets : « ${label} » (${words}).` };
}

export interface PuzzleObject extends RetargetChoice {
  /** What the puzzle uses it as, in the author's words. */
  readonly role: string;
}

/**
 * The objects of a puzzle (the reactions of one « Énigme »), each with those that can take its
 * place: same kind, or used the same way (a lever for a button, a plate for a zone). docs/200.
 */
export function puzzleObjects(room: LevelRoom, group: string): PuzzleObject[] {
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const uses = {
    'est actionné': isInteractive,
    'détecte': detects,
    'est commandé': (entity: LevelRoom['entities'][number]) => commandableInputs(room, entity).some(([input, type]) => input === 'in' && type === 'boolean'),
    'sert de repère': () => true,
  };
  const mine = (room.reactions ?? []).filter(item => item.group === group);
  /** What the puzzle asks of each object, first what starts it. */
  const asked = new Map<string, Set<keyof typeof uses>>();
  const note = (id: string, use: keyof typeof uses) => asked.set(id, (asked.get(id) ?? new Set()).add(use));
  for (const item of mine) {
    for (const trigger of item.when) for (const entity of triggerObjects(trigger)) note(entity, trigger.on === 'activated' ? 'est actionné' : 'détecte');
    for (const { step } of walkSteps(item.do)) {
      if ('entity' in step && typeof step.entity === 'string') note(step.entity, 'est commandé');
      if (step.do === 'courier') for (const mark of [step.load, step.to]) if (mark) note(mark, 'sert de repère');
      if (step.do === 'place-block' && step.at) note(step.at, 'sert de repère');
    }
  }
  const named = new Set(mine.flatMap(item => [...reactionEntities(item)]));
  const all = reactionObjects(room);
  return [...named].flatMap(id => {
    const entity = byId.get(id);
    if (!entity) return [];
    const roles = [...asked.get(id) ?? []];
    // The parts of the plan (its ceiling lamps first of all) after what the author placed.
    const others = all.filter(other => other.id !== id && (kindOf(other) === kindOf(entity) || (roles.length > 0 && roles.every(use => uses[use](other)))))
      .sort((a, b) => Number(a.id.startsWith('plan-')) - Number(b.id.startsWith('plan-')));
    return [{ id, label: entity.label, role: roles.join(', '), options: [entity, ...others].map(item => ({ id: item.id, label: item.label })) }];
  });
}

/** `from` becomes `to` in every reaction of the puzzle; `to` was already in it: the two trade places. */
export function swapInPuzzle<R extends LevelRoom>(room: R, group: string, from: string, to: string): R {
  const swap = new Map([[from, to], [to, from]]);
  return { ...room, reactions: settled((room.reactions ?? []).map(item => (item.group !== group ? item : {
    ...item, when: swapped(item.when, swap), ...(item.if ? { if: swapped(item.if, swap) } : {}), do: swapped<Step[]>(item.do as Step[], swap), ...(item.params ? { params: swapped(item.params, swap) } : {}),
  })), room.objectGroups) };
}

/**
 * The room without a whole puzzle: its reactions, and the memories only they used. A model writes
 * a dozen of them at once; they leave at once too. Refused while another reaction calls one of them.
 */
export function withoutPuzzle<R extends LevelRoom>(room: R, group: string): { readonly room: R; readonly text: string } | { readonly refusal: string } {
  const gone = (room.reactions ?? []).filter(item => item.group === group), rest = (room.reactions ?? []).filter(item => item.group !== group);
  const ids = new Set(gone.map(item => item.id));
  const callers = rest.filter(item => [...walkSteps(item.do)].some(({ step }) => (step.do === 'call' || step.do === 'stop-reaction') && !!step.reaction && ids.has(step.reaction)));
  if (callers.length) return { refusal: `L’énigme « ${group} » est lancée ou arrêtée par ${callers.map(item => `« ${item.label} »`).join(', ')} : retirez d’abord cette action.` };
  const memories = room.memories ?? [], inside = JSON.stringify(gone);
  const outside = JSON.stringify({ ...room, reactions: rest, memories: [] });
  const kept = memories.filter(item => !inside.includes(`"${item.id}"`) || outside.includes(`"${item.id}"`));
  const lost = memories.length - kept.length;
  return {
    room: { ...room, reactions: rest, ...(room.memories ? { memories: kept } : {}) },
    text: `Énigme « ${group} » supprimée : ${gone.length} réaction${gone.length > 1 ? 's' : ''}${lost ? `, ${lost} mémoire${lost > 1 ? 's' : ''}` : ''} (Ctrl+Z pour revenir).`,
  };
}
