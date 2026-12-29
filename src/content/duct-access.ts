// Lot CONDUITS-23 (docs/117 § 24, greg 2026-12-29 « des trappes avec des niveaux d'accès dans les
// conduits ») : the access level of R-01 is a memory of the level, and each hatch that asks for one is
// opened by a reaction. Nothing is hidden: the tool writes them, « Orchestrer » shows and changes them,
// and the level a hatch asks for is read back from its reaction. Pure (tested in Node).
import { gateId } from './floor-plan-ducts';
import { conditionTerms, walkSteps, type Memory, type Reaction, type Step, type Trigger } from './reactions';
import { freshId, objectTriggers, roomIds, startsReactions } from './reaction-words';
import type { Entity, Room } from './room';

/** The memory that holds R-01's access level. */
export const ACCESS_MEMORY = 'niveau-acces';
/** The levels a hatch may ask for. */
export const ACCESS_LEVELS = [1, 2, 3, 4, 5] as const;
const GROUP = 'Niveaux d’accès';

const memoriesWithAccess = (memories: readonly Memory[] = []): Memory[] => (memories.some(item => item.id === ACCESS_MEMORY) ? [...memories]
  : [...memories, { id: ACCESS_MEMORY, label: 'Niveau d’accès de R-01', kind: 'counter', min: 0, max: 9, initial: 0 }]);

/** The reaction that opens a hatch by access level, and the step that asks for it. */
function found(room: Pick<Room, 'reactions'>, gate: string): { reaction: Reaction; level: number } | undefined {
  for (const reaction of room.reactions ?? []) for (const { step } of walkSteps(reaction.do)) {
    if (step.do !== 'if' || ![...walkSteps(step.then)].some(({ step: inner }) => inner.do === 'set' && inner.value && inner.entity === gate)) continue;
    for (const term of conditionTerms(step.if)) if ('memory' in term && term.memory === ACCESS_MEMORY && 'compare' in term && term.compare === 'at-least') return { reaction, level: term.value };
  }
  return undefined;
}
/** The access level a hatch inside a duct asks for; undefined when no reaction opens it so. */
export const gateAccess = (room: Pick<Room, 'reactions'>, duct: string, n: number) => found(room, gateId(duct, n))?.level;

const refusal = (level: number) => `Accès refusé : niveau ${level} demandé.`;
const asks = (level: number) => ({ mode: 'all' as const, terms: [{ memory: ACCESS_MEMORY, compare: 'at-least' as const, value: level }] });

/** The room where that hatch asks for `level`: its reaction changed, or written; `undefined`: no longer by level. */
export function withGateAccess(room: Room, duct: string, n: number, level: number | undefined): Room {
  const gate = gateId(duct, n);
  const zone = gateId(duct, n, 'gatezone');
  const now = found(room, gate);
  if (level === undefined) return now ? { ...room, reactions: room.reactions!.filter(item => item !== now.reaction) } : room;
  const label = `Trappe de niveau ${level} · conduit ${duct.replace(/^conduit-/, '')}`;
  const memories = memoriesWithAccess(room.memories);
  if (now) {
    // What the author changed around it stays: only the level asked for, and what the tool wrote about it.
    const change = (steps: readonly Step[]): Step[] => steps.map(step => (step.do === 'if' && [...conditionTerms(step.if)].some(term => 'memory' in term && term.memory === ACCESS_MEMORY)
      ? { ...step, if: { ...step.if, terms: step.if.terms.map(term => ('memory' in term && term.memory === ACCESS_MEMORY && 'compare' in term ? { ...term, value: level } : term)) },
        ...(step.else ? { else: step.else.map(item => (item.do === 'say' && item.text === refusal(now.level) ? { ...item, text: refusal(level) } : item)) } : {}) }
      : step));
    const written = now.reaction.label === label.replace(`niveau ${level}`, `niveau ${now.level}`);
    return { ...room, memories, reactions: room.reactions!.map(item => (item === now.reaction ? { ...item, ...(written ? { label } : {}), do: change(item.do) } : item)) };
  }
  const reaction: Reaction = {
    id: freshId(`acces-${duct}-${n}`, roomIds(room)), label, group: GROUP, rerun: 'ignore',
    // R-01 comes, or its level changes while it stands there.
    when: [{ on: 'turns-on', entity: zone }, { on: 'memory-changes', memory: ACCESS_MEMORY }],
    if: { mode: 'all', terms: [{ entity: zone, is: true }] },
    do: [{
      do: 'if', if: asks(level),
      then: [
        { do: 'set', entity: gate, input: 'in', value: true },
        { do: 'wait-until', until: { mode: 'all', terms: [{ entity: zone, is: false }] } },
        { do: 'set', entity: gate, input: 'in', value: false },
      ],
      else: [{ do: 'say', text: refusal(level), seconds: 2.5, style: 'note' }],
    }],
  };
  return { ...room, memories, reactions: [...(room.reactions ?? []), reaction] };
}

/** The reactions of this kind whose hatch is gone (its duct or its side taken away) go with it. */
export function withoutLostGates(room: Room): Room {
  const ids = new Set(room.entities.map(item => item.id));
  const lost = (reaction: Reaction) => reaction.when.some(item => 'entity' in item && /-gatezone-\d+$/.test(item.entity) && !ids.has(item.entity));
  return room.reactions?.some(lost) ? { ...room, reactions: room.reactions.filter(item => !lost(item)) } : room;
}

/** The level R-01 starts with. */
export const accessAtStart = (room: Pick<Room, 'memories'>) => {
  const memory = room.memories?.find(item => item.id === ACCESS_MEMORY);
  return memory?.kind === 'counter' ? memory.initial : 0;
};
export const withAccessAtStart = (room: Room, level: number): Room => ({
  ...room, memories: memoriesWithAccess(room.memories).map(item => (item.id === ACCESS_MEMORY && item.kind === 'counter' ? { ...item, initial: level } : item)),
});

/** The reaction that gives a level to R-01, whatever starts it. */
const giver = (room: Pick<Room, 'reactions'>, level: number) => room.reactions?.find(item => item.do.some(step => step.do === 'calc' && step.memory === ACCESS_MEMORY && step.op === 'max' && step.b === level));
/** The object that gives a level (its first trigger), `''` for another kind of trigger, or undefined for none. */
export function accessGiver(room: Pick<Room, 'reactions'>, level: number): string | undefined {
  const reaction = giver(room, level);
  if (!reaction) return undefined;
  const first = reaction.when[0];
  return first && 'entity' in first ? first.entity : '';
}
/** The objects that may give a level: a badge picked up, a reader, a button, a terminal solved… */
export const accessGivers = (room: Room): Entity[] => room.entities.filter(item => startsReactions(item) && !item.structure);
/** An object that gives R-01 `level` (never less than it has), or none any more. */
export function withAccessGiver(room: Room, level: number, object: string | undefined): Room {
  const now = giver(room, level);
  const entity = object ? room.entities.find(item => item.id === object) : undefined;
  if (!entity) return now ? { ...room, reactions: room.reactions!.filter(item => item !== now) } : room;
  const trigger: Trigger | undefined = objectTriggers(entity, room)[0]?.make();
  if (!trigger) return room;
  if (now) return { ...room, reactions: room.reactions!.map(item => (item === now ? { ...item, when: [trigger] } : item)) };
  const reaction: Reaction = {
    id: freshId(`acces-niveau-${level}`, roomIds(room)), label: `R-01 obtient le niveau d’accès ${level}`, group: GROUP, rerun: 'ignore', when: [trigger],
    do: [{ do: 'calc', memory: ACCESS_MEMORY, a: { memory: ACCESS_MEMORY }, op: 'max', b: level }, { do: 'say', text: `Niveau d’accès ${level} obtenu.`, seconds: 2.5, style: 'note' }],
  };
  return { ...room, memories: memoriesWithAccess(room.memories), reactions: [...(room.reactions ?? []), reaction] };
}
