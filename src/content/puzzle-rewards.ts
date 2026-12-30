/*
 * Lot E-8 (docs/73, greg answer 217): what a puzzle, or any control, sets going, chosen in « Liens »
 * (docs/246). A puzzle solved always changes something: it drives an actuator (open a door, light a lamp, start or show a
 * platform) and, if the author wants, notes its success as a state of the level's logic (a
 * memory, read by reactions and the « Logique » tab). Pure functions on the room: the sheet and the
 * tests share them; the game only sees ordinary links, routes, traps, memories and reactions.
 */
import { supplied, withoutSupply, withSupply } from './fitting-supply';
import type { Memory, Reaction } from './reactions';
import type { Entity, Room } from './room';

export type RewardKind = 'door' | 'light' | 'machine' | 'platform';

export interface RewardTarget {
  readonly id: string;
  readonly kind: RewardKind;
  /** What the puzzle does to it, in words: « Ouvrir « Porte du sas » ». */
  readonly words: string;
}

/** The mechanisms whose yes/no output is a puzzle solved (the « Énigmes » family): their success may be noted. */
export const REWARDED = ['terminal', 'sequence', 'weight-plate', 'light-sensor'] as const;
export const rewardable = (entity: Pick<Entity, 'mechanism'>) => (REWARDED as readonly string[]).includes(entity.mechanism?.type ?? '');

const quoted = (entity: Entity) => `« ${entity.label} »`;

/** A machine, an arrival or an arm of a production line (lot TABLES-2): it waits for the puzzle, and for what commanded it already. */
const isMachine = ({ mechanism }: Entity) => mechanism?.type === 'part-station' || mechanism?.type === 'part-source' || mechanism?.type === 'part-arm';

/** What a target becomes when the puzzle is solved, or undefined when it is no target. */
function targetOf(entity: Entity): RewardTarget | undefined {
  const type = entity.mechanism?.type;
  if (type === 'door' || type === 'exit' || type === 'elevator') return { id: entity.id, kind: 'door', words: `Ouvrir ${quoted(entity)}` };
  if (type === 'lamp' || type === 'light') return { id: entity.id, kind: 'light', words: `Allumer ${quoted(entity)}` };
  if (isMachine(entity)) return { id: entity.id, kind: 'machine', words: `Mettre en marche ${quoted(entity)}` };
  if (entity.trap?.kind === 'appear') return { id: entity.id, kind: 'platform', words: `Faire apparaître ${quoted(entity)}` };
  if (entity.trap?.kind === 'signal') return { id: entity.id, kind: 'platform', words: `Faire tomber ${quoted(entity)}` };
  if (entity.route) return { id: entity.id, kind: 'platform', words: `Mettre en marche ${quoted(entity)}` };
  return undefined;
}

/** How a target listens to the puzzle: a wire to its input, or the signal its trap or route follows. */
function drive(entity: Entity): 'link' | 'trap' | 'route' {
  const type = entity.mechanism?.type;
  if (type === 'door' || type === 'exit' || type === 'elevator' || type === 'lamp' || type === 'light') return 'link';
  return entity.trap && entity.trap.kind !== 'collapse' ? 'trap' : 'route';
}

/** Whether a target follows a wire of the level (the others: the signal its trap or its trip follows). */
export const wiredTarget = (entity: Entity) => isMachine(entity) || drive(entity) === 'link';

/** What the puzzle may reward in this room: doors first, then lights, machines and platforms. */
export function rewardTargets(room: Pick<Room, 'entities'>, puzzle: string): RewardTarget[] {
  const order: Record<RewardKind, number> = { door: 0, light: 1, machine: 2, platform: 3 };
  return room.entities.flatMap(entity => {
    const target = entity.id === puzzle ? undefined : targetOf(entity);
    return target ? [target] : [];
  }).sort((a, b) => order[a.kind] - order[b.kind]);
}

/** Whether `entity` is driven by `puzzle` as its reward. */
function rewardedBy(room: Pick<Room, 'entities' | 'links'>, entity: Entity, puzzle: string) {
  if (isMachine(entity)) return supplied(room, entity.id, puzzle);
  const how = drive(entity);
  if (how === 'trap') return entity.trap?.on === puzzle;
  if (how === 'route') return entity.route?.on === puzzle;
  return room.links.some(link => link.from === puzzle && link.to === entity.id && link.input === 'in');
}

/** The targets the puzzle drives now (usually one). */
export function rewardsOf(room: Pick<Room, 'entities' | 'links'>, puzzle: string): string[] {
  return rewardTargets(room, puzzle).filter(target => rewardedBy(room, room.entities.find(entity => entity.id === target.id)!, puzzle)).map(target => target.id);
}

/** The room with `puzzle` driving `target` as well: what it already drives, and what other objects drive, are kept. */
export function withReward(room: Room, puzzle: string, target: string): Room {
  const chosen = rewardTargets(room, puzzle).some(item => item.id === target) ? room.entities.find(entity => entity.id === target) : undefined;
  if (!chosen || rewardedBy(room, chosen, puzzle)) return room;
  // A machine goes by its own command, straight or through a gate « ET ».
  if (isMachine(chosen)) {
    const started = withSupply(room, target, puzzle);
    return typeof started === 'string' ? room : started;
  }
  const how = drive(chosen);
  if (how === 'link') return { ...room, links: [...room.links, { from: puzzle, to: target, input: 'in' }] };
  return { ...room, entities: room.entities.map(entity => {
    if (entity.id !== target) return entity;
    if (how === 'trap') return { ...entity, trap: { ...entity.trap!, on: puzzle } };
    // A platform started by the puzzle moves on its signal.
    return { ...entity, route: { ...entity.route!, mode: 'signal' as const, on: puzzle } };
  }) };
}

/** The room with `puzzle` no longer driving `target`. */
export function withoutReward(room: Room, puzzle: string, target: string): Room {
  const chosen = room.entities.find(entity => entity.id === target);
  if (!chosen || !rewardedBy(room, chosen, puzzle)) return room;
  if (isMachine(chosen)) {
    const freed = withoutSupply(room, target, puzzle);
    return typeof freed === 'string' ? room : freed;
  }
  if (drive(chosen) === 'link') return { ...room, links: room.links.filter(link => !(link.from === puzzle && link.to === target && link.input === 'in')) };
  return { ...room, entities: room.entities.map(entity => {
    if (entity.id !== target) return entity;
    if (drive(entity) === 'trap') {
      // A trap on a signal needs one: no longer driven, it stays in place, fixed.
      const fixed = { ...entity };
      delete fixed.trap;
      return fixed;
    }
    // No longer started by the puzzle: it goes back and forth by itself.
    const route = { ...entity.route!, mode: 'cycle' as const };
    delete route.on;
    return { ...entity, route };
  }) };
}

/** The memory that notes the success of `puzzle`, and the reaction that writes it. */
export const successMemory = (puzzle: string) => `reussi-${puzzle}`.slice(0, 64);

export function notesSuccess(room: Pick<Room, 'reactions'>, puzzle: string): boolean {
  return (room.reactions ?? []).some(reaction => reaction.id === successMemory(puzzle));
}

/**
 * The room noting (or no longer) the success of `puzzle` as a state of the logic: a memory
 * « Réussi : … », off at the start, turned on once by a reaction when the puzzle sends yes.
 */
export function withSuccessNote<R extends Pick<Room, 'entities' | 'reactions' | 'memories'>>(room: R, puzzle: string, on: boolean): R {
  const id = successMemory(puzzle);
  const reactions = (room.reactions ?? []).filter(reaction => reaction.id !== id);
  const memories = (room.memories ?? []).filter(memory => memory.id !== id);
  if (!on) return { ...room, reactions, memories };
  const label = room.entities.find(entity => entity.id === puzzle)?.label ?? puzzle;
  const memory: Memory = { id, label: `Réussi : ${label}`.slice(0, 60), kind: 'flag', initial: false };
  const reaction = {
    id, label: `Quand « ${label} » est réussi`.slice(0, 80), group: 'Énigmes',
    when: [{ on: 'turns-on', entity: puzzle }],
    do: [{ do: 'set-memory', memory: id, value: true }],
    rerun: 'ignore', once: true,
  } as unknown as Reaction;
  return { ...room, reactions: [...reactions, reaction], memories: [...memories, memory] };
}
