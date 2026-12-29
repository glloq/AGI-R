import type { BlockParam, CallArg, Reaction, Step } from './reactions';

/*
 * BLOCS-1 (docs/216, ADR 0288): a block with parameters. It is written with real objects and numbers,
 * that are its parameters' own values: it reads, plays and is checked like any other reaction. A call
 * that gives others plays a copy of the block where they took their place. The copies are made when
 * the level opens; nothing of them is stored, and the engine only sees plain reactions.
 */

/** Copies a level may make, all blocks together. */
export const BLOCK_COPIES = 256;
/** The block a copy comes from (ids never hold « ~ »); any other reaction is its own. */
export const blockId = (reaction: string) => reaction.split('~', 1)[0]!;

type Json = Record<string, unknown>;
/** The action as the author wrote it, from the one that plays. */
const origins = new WeakMap<object, Step>();
export function writtenStep(step: Step): Step {
  let written = step;
  for (let from = origins.get(written); from; from = origins.get(written)) written = from;
  return written;
}
/** `value` rebuilt where `change` gives something else, the untouched parts kept as they are; inner parts first. */
function rewritten<T>(value: T, change: (item: Json) => unknown): T {
  if (!value || typeof value !== 'object') return value;
  let same = true;
  const inner = (item: unknown) => { const next = rewritten(item, change); if (next !== item) same = false; return next; };
  const next = Array.isArray(value) ? value.map(inner) : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, inner(item)]));
  const kept = same ? value : next;
  if (Array.isArray(value)) return kept as T;
  const changed = change(kept as Json);
  if (changed !== value && 'do' in value && typeof changed === 'object') origins.set(changed as object, value as unknown as Step);
  return changed as T;
}

type Kind = 'entity' | 'memory' | 'value';
export const paramKind = (param: object): Kind => ('entity' in param ? 'entity' : 'memory' in param ? 'memory' : 'value');
/** What a parameter is worth: an object, a memory, a number. */
const worth = (item: BlockParam | CallArg): unknown => ('entity' in item ? item.entity : 'memory' in item ? item.memory : item.value);
/** The keys of an action or of a condition that name an object. */
const OBJECT_KEYS = ['entity', 'at', 'of', 'board', 'load', 'to'] as const;

/** The block with `values` in place of its parameters' own. */
function filled(block: Reaction, values: readonly unknown[]): Reaction {
  const objects = new Map<string, string>(), memories = new Map<string, string>(), numbers = new Map<string, unknown>();
  (block.params ?? []).forEach((param, index) => {
    if ('entity' in param) objects.set(param.entity, values[index] as string);
    else if ('memory' in param) memories.set(param.memory, values[index] as string);
    else numbers.set(param.id, values[index]);
  });
  const change = (item: Json): unknown => {
    if (typeof item.param === 'string' && Object.keys(item).length === 1) return numbers.get(item.param) ?? item;
    const next: Json = {};
    for (const key of OBJECT_KEYS) { const other = typeof item[key] === 'string' ? objects.get(item[key]) : undefined; if (other !== undefined && other !== item[key]) next[key] = other; }
    if (Array.isArray(item.also) && item.also.some(id => (objects.get(id as string) ?? id) !== id)) next.also = item.also.map(id => objects.get(id as string) ?? id);
    const memory = typeof item.memory === 'string' ? memories.get(item.memory) : undefined;
    if (memory !== undefined && memory !== item.memory) next.memory = memory;
    // VALEURS-1: a message, or an AI, shows the value of the memory given.
    if ((item.do === 'say' || item.do === 'lose' || item.do === 'zia') && typeof item.text === 'string') {
      const text = item.text.replace(/\{([a-z0-9-]+)\}/g, (whole, id: string) => (memories.has(id) ? `{${memories.get(id)}}` : whole));
      if (text !== item.text) next.text = text;
    }
    if (!Object.keys(next).length) return item;
    const made: Json = { ...item, ...next };
    // GROUPES-1: with another object in it, the list is no longer its group.
    if ('entity' in next || 'also' in next) delete made.groupId;
    return made;
  };
  return { ...block, do: rewritten(block.do, change), ...(block.if ? { if: rewritten(block.if, change) } : {}) };
}

export interface PlayedReactions {
  /** The reactions as they play: those of the level in their order, then the copies. */
  readonly reactions: readonly Reaction[];
  /** The copies, with the reaction of the level whose call asked for each first. */
  readonly copies: readonly { readonly reaction: Reaction; readonly caller: number }[];
  /** More different calls than `BLOCK_COPIES`: the rest plays the block as written. */
  readonly full: boolean;
}
const known = new WeakMap<readonly Reaction[], PlayedReactions>();

/** The reactions of a level with their blocks' copies; the same list when no block has parameters. */
export function playedReactions(reactions: readonly Reaction[]): PlayedReactions {
  const found = known.get(reactions);
  if (found) return found;
  const blocks = new Map(reactions.filter(item => item.params?.length).map(item => [item.id, item]));
  const made = new Map<string, string>();
  const copies: { reaction: Reaction; caller: number }[] = [];
  const counts = new Map<string, number>();
  let full = false;
  /** Every call of a block sent to the copy that has its values. */
  const linked = (reaction: Reaction, caller: number): Reaction => {
    const steps = rewritten(reaction.do, item => {
      const block = item.do === 'call' ? blocks.get(item.reaction as string) : undefined;
      if (!block || !item.with) return item;
      const { with: given, ...call } = item as { with: readonly CallArg[] } & Json;
      const own = block.params!.map(worth);
      const values = block.params!.map((param, index) => {
        const arg = given.find(value => value.param === param.id && paramKind(value) === paramKind(param));
        return arg ? worth(arg) : own[index];
      });
      const key = JSON.stringify([block.id, values]);
      if (key === JSON.stringify([block.id, own])) return call;
      let id = made.get(key);
      if (id === undefined) {
        if (copies.length >= BLOCK_COPIES) { full = true; return call; }
        const count = (counts.get(block.id) ?? 0) + 1;
        counts.set(block.id, count);
        id = `${block.id}~${count}`;
        made.set(key, id);
        copies.push({ reaction: { ...filled(block, values), id }, caller });
      }
      return { ...call, reaction: id };
    });
    return steps === reaction.do ? reaction : { ...reaction, do: steps };
  };
  let result: PlayedReactions = { reactions, copies: [], full: false };
  if (blocks.size) {
    const list = reactions.map((item, index) => linked(item.params?.length ? filled(item, item.params.map(worth)) : item, index));
    // A copy may call blocks too: the list grows while it is read.
    for (let index = 0; index < copies.length; index++) copies[index] = { ...copies[index]!, reaction: linked(copies[index]!.reaction, copies[index]!.caller) };
    result = { reactions: [...list, ...copies.map(item => item.reaction)], copies, full };
  }
  known.set(reactions, result);
  return result;
}

/** The reactions whose calls only give what their block still asks for. */
export function settledCalls(reactions: readonly Reaction[]): readonly Reaction[] {
  const asked = new Map(reactions.map(item => [item.id, new Map((item.params ?? []).map(param => [param.id, paramKind(param)]))]));
  return reactions.map(reaction => {
    const steps = rewritten(reaction.do, item => {
      if (item.do !== 'call' || !item.with) return item;
      const given = item.with as readonly CallArg[];
      const kept = given.filter(arg => asked.get(item.reaction as string)?.get(arg.param) === paramKind(arg));
      if (kept.length === given.length) return item;
      const call = { ...item, with: kept };
      if (!kept.length) delete (call as { with?: unknown }).with;
      return call;
    });
    return steps === reaction.do ? reaction : { ...reaction, do: steps };
  });
}

/** The block without one of its parameters: it keeps what it is written with. */
export function withoutParam(block: Reaction, id: string): Reaction {
  const { params = [], ...rest } = block;
  const gone = params.find(param => param.id === id);
  const kept = params.filter(param => param !== gone);
  const next = gone && 'value' in gone ? structuredClone(filled({ ...rest, params: [gone] }, [gone.value])) : rest;
  return kept.length ? { ...next, params: kept } : (delete (next as { params?: unknown }).params, next as Reaction);
}
/** The block written with another object, memory or number for one of its parameters. */
export function withDefault(block: Reaction, param: BlockParam): Reaction {
  const before = (block.params ?? []).find(item => item.id === param.id);
  const params = (block.params ?? []).map(item => (item === before ? param : item));
  if (!before || 'value' in param) return { ...block, params };
  return structuredClone({ ...filled({ ...block, params: [before] }, [worth(param)]), params });
}

/** The numbers of its block an action or a condition reads (`{ param }`). */
export function numbersRead(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value) numbersRead(item, into);
  else if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === 'param') into.add((value as { param: string }).param);
    else for (const item of Object.values(value)) numbersRead(item, into);
  }
  return into;
}
