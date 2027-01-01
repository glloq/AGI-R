import { textMemories } from './live-text';
import { freshLabel } from './fresh-label';
import { groupUsers } from './object-groups';
import { REACTION_LIMITS, reactionMemories, type ObjectGroup, type Reaction } from './reactions';
import { freshId, roomIds } from './reaction-words';
import type { Room } from './room';

/*
 * LIENS-18 (docs/140): « Copier / Coller » in « Construire » takes the logic of what it copies, as
 * « Orchestrer » already did for wires: a button and its door pasted together work at once.
 */

/** The logic of the level as it was when objects were copied. */
export type LogicSource = Pick<Room, 'links' | 'reactions' | 'memories' | 'entities' | 'objectGroups'>;

/** The keys of a reaction that name an object of the room. */
const OBJECT_KEYS = new Set(['entity', 'terminal', 'of', 'board', 'also']);

/** Every string of a reaction with its key; `action` is a command of R-01, whose fields name objects freely. */
function eachName(value: unknown, visit: (key: string, text: string) => void, key = '') {
  if (typeof value === 'string') visit(key, value);
  else if (Array.isArray(value)) for (const item of value) eachName(item, visit, key);
  else if (value && typeof value === 'object') for (const [name, item] of Object.entries(value)) eachName(item, visit, key === 'action' ? key : name);
}
function renamed<T>(value: T, swap: (key: string, text: string) => string, key = ''): T {
  if (typeof value === 'string') return swap(key, value) as T;
  if (Array.isArray(value)) return value.map(item => renamed(item, swap, key)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, renamed(item, swap, key === 'action' ? key : name)])) as T;
  return value;
}

export interface CopiedLogic {
  readonly links: Room['links'];
  readonly reactions: readonly Reaction[];
  readonly memories: NonNullable<Room['memories']>;
  /** GROUPES-1: the groups those reactions command, of the copies. */
  readonly groups: readonly ObjectGroup[];
  /** Reactions that also concern something left out (another object, an animation): not copied. */
  readonly skipped: readonly string[];
  /** The copy of each memory, by its own id. */
  readonly memoryIds: ReadonlyMap<string, string>;
}

/** PERS (docs/238 § 2): what belongs to one character besides the objects: the copies of its animations, the memory of its moods. */
export interface OwnLogic {
  readonly clips: ReadonlyMap<string, string>;
  readonly memories: readonly string[];
}

/**
 * The wires, reactions and memories of the copies `ids` (source → copy), to add to `room`.
 * - A wire between two copied objects joins their copies; one that comes from an object left out is
 *   kept (the copy obeys the same button), except those the plan makes itself; one that goes out is not.
 * - A reaction follows when every object it names was copied and it plays no animation.
 * - A memory only those reactions use gets a copy too: two puzzles do not count together.
 * With `own`, a whole character is copied: what plays its animations or changes its mood follows too, and obeys
 * the same button or door as the first one; what commands another object does not.
 */
export function copiedLogic(source: LogicSource, room: Room, ids: ReadonlyMap<string, string>, own?: OwnLogic): CopiedLogic {
  const present = new Set(room.entities.map(entity => entity.id));
  const links = source.links.flatMap(link => {
    const to = ids.get(link.to);
    const from = ids.get(link.from) ?? (present.has(link.from) && !link.from.startsWith('plan-') ? link.from : undefined);
    return to && from ? [{ ...link, from, to }] : [];
  });
  const objects = new Set(source.entities.map(entity => entity.id));
  const chosen: Reaction[] = [];
  const skipped: string[] = [];
  for (const reaction of source.reactions ?? []) {
    const names = new Set<string>(), commanded = new Set<string>();
    let clip = false, mine = false;
    eachName({ when: reaction.when, if: reaction.if, do: reaction.do, params: reaction.params }, (key, text) => {
      if (key === 'clip' && own?.clips.has(text)) mine = true;
      else if (key === 'clip' || key === 'camera') clip = true;
      if (key === 'memory' && own?.memories.includes(text)) mine = true;
      if (OBJECT_KEYS.has(key) || key === 'action') { if (objects.has(text)) names.add(text); }
    });
    if (own) eachName({ do: reaction.do, params: reaction.params }, (key, text) => { if ((OBJECT_KEYS.has(key) || key === 'action') && objects.has(text)) commanded.add(text); });
    if (!mine && ![...names].some(id => ids.has(id))) continue;
    if (clip || [...(own ? commanded : names)].some(id => !ids.has(id))) skipped.push(reaction.label);
    else chosen.push(reaction);
  }
  const none = { links, reactions: [], memories: [], groups: [], skipped: [...skipped, ...chosen.map(item => item.label)], memoryIds: new Map<string, string>() };
  const before = room.reactions ?? [];
  const known = room.memories ?? [];
  if (before.length + chosen.length > REACTION_LIMITS.reactions) return none;

  const used = new Set([...chosen.flatMap(reaction => [...reactionMemories(reaction)]), ...own?.memories ?? []]);
  const kept = new Set([
    ...(source.reactions ?? []).filter(reaction => !chosen.includes(reaction)).flatMap(reaction => [...reactionMemories(reaction)]),
    ...(room.objectives?.steps ?? []).map(step => step.signal),
  ]);
  const taken = new Set([...roomIds(room), ...ids.values()]);
  const fresh = (base: string) => { const id = freshId(base, taken); taken.add(id); return id; };
  const memoryLabels = new Set(known.map(item => item.label));
  const memoryIds = new Map<string, string>();
  const memories = (source.memories ?? []).filter(memory => used.has(memory.id) && (own?.memories.includes(memory.id) || !kept.has(memory.id) || !known.some(item => item.id === memory.id))).map(memory => {
    const label = freshLabel(memoryLabels, memory.label);
    memoryLabels.add(label);
    memoryIds.set(memory.id, fresh(memory.id));
    return { ...memory, id: memoryIds.get(memory.id)!, label };
  });
  if (known.length + memories.length > REACTION_LIMITS.memories) return none;

  const knownGroups = room.objectGroups ?? [];
  const groupIds = new Map<string, string>();
  const objectGroups = (source.objectGroups ?? []).filter(group => groupUsers({ reactions: chosen }, group.id).length).map((group): ObjectGroup => {
    const id = freshId(group.id, [...knownGroups.map(item => item.id), ...groupIds.values()]);
    groupIds.set(group.id, id);
    return { id, label: freshLabel(new Set(knownGroups.map(item => item.label)), group.label), members: group.members.map(member => ids.get(member) ?? member) };
  });
  if (knownGroups.length + objectGroups.length > REACTION_LIMITS.groups) return none;

  const reactionIds = new Map(chosen.map(reaction => [reaction.id, fresh(reaction.id)]));
  const labels = new Set(before.map(item => item.label));
  const groups = new Set(before.flatMap(item => item.group ?? []));
  const groupNames = new Map<string, string>();
  const swap = (key: string, text: string) => (key === 'memory' ? memoryIds.get(text) : key === 'reaction' ? reactionIds.get(text) : key === 'groupId' ? groupIds.get(text) : key === 'clip' ? own?.clips.get(text)
    // VALEURS-1: the values a message shows are those of the copy.
    : key === 'text' ? textMemories(text).reduce((words, id) => words.replaceAll(`{${id}}`, `{${memoryIds.get(id) ?? id}}`), text)
    : OBJECT_KEYS.has(key) || key === 'action' ? ids.get(text) : undefined) ?? text;
  const reactions = chosen.map(reaction => {
    const label = freshLabel(labels, reaction.label);
    labels.add(label);
    const copy: Reaction = { ...renamed(reaction, swap), id: reactionIds.get(reaction.id)!, label };
    // The copy is a puzzle of its own in « Orchestrer », beside its model.
    if (reaction.group) {
      if (!groupNames.has(reaction.group)) groupNames.set(reaction.group, freshLabel(groups, reaction.group));
      copy.group = groupNames.get(reaction.group)!;
    }
    return copy;
  });
  return { links, reactions, memories, groups: objectGroups, skipped, memoryIds };
}

/** The room with the copied objects' logic added. */
export const withCopiedLogic = (room: Room, logic: CopiedLogic): Room => ({
  ...room, links: [...room.links, ...logic.links],
  ...(logic.reactions.length ? { reactions: [...room.reactions ?? [], ...logic.reactions] } : {}),
  ...(logic.groups.length ? { objectGroups: [...room.objectGroups ?? [], ...logic.groups] } : {}),
  ...(logic.memories.length ? { memories: [...room.memories ?? [], ...logic.memories] } : {}),
});

/** What « Coller » says of the logic it took and left. */
export function copiedLogicText(logic: CopiedLogic): string {
  const count = (value: number, one: string, many: string) => `${value} ${value > 1 ? many : one}`;
  const took = [...(logic.links.length ? [count(logic.links.length, 'fil', 'fils')] : []), ...(logic.reactions.length ? [count(logic.reactions.length, 'réaction', 'réactions')] : [])];
  return `${took.length ? ` avec ${took.join(' et ')}` : ''}.${logic.skipped.length ? ` Pas copié, car autre chose y sert aussi : ${logic.skipped.map(label => `« ${label} »`).join(', ')}.` : ''}`;
}
