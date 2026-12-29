import { commandedObjects, conditionTerms, mapSteps, reactionConditions, termObjects, triggerObjects, walkSteps, type Condition, type ObjectGroup, type Reaction, type Step, type Term, type Trigger } from './reactions';

/*
 * GROUPES-1 (docs/215, ADR 0287): objects under one name, commanded together by actions. An action
 * keeps the list of its objects (`entity`, `also`) and names the group they come from (`groupId`):
 * the engine and every tool go on reading the list, and changing the group rewrites it everywhere.
 * GROUPES-2 (docs/215, ADR 0287): a trigger does the same: « one of the objects », or `all` of them.
 * GROUPES-3 (docs/215): so does a state read by a condition.
 */

interface GroupRoom { readonly reactions?: readonly Reaction[] | undefined; readonly objectGroups?: readonly ObjectGroup[] | undefined }

/** The actions a group can be told: an input held, given a short yes, or a number. */
export type GroupStep = Extract<Step, { also?: unknown }>;
export const commandsObjects = (step: Step): step is GroupStep => step.do === 'set' || step.do === 'toggle' || step.do === 'pulse' || step.do === 'set-number';

/** The action given to these objects, from the group `groupId` or a plain list. */
export function givenTo(step: GroupStep, members: readonly string[], groupId?: string): GroupStep {
  const [entity = step.entity, ...also] = members;
  const next: GroupStep = { ...step, entity };
  delete next.also;
  delete next.groupId;
  return { ...next, ...(also.length ? { also } : {}), ...(groupId ? { groupId } : {}) };
}
/** A trigger that waits for objects: one, a list, or a group. */
export type ObjectTrigger = Extract<Trigger, { entity: string }>;
export const awaitsObjects = (trigger: Trigger): trigger is ObjectTrigger => 'entity' in trigger;
/** Only a state lasts long enough for every object to be in it: on, off, on for a while, a number reached. */
export const canAwaitAll = (trigger: Trigger): trigger is Extract<Trigger, { all?: unknown }> => ['turns-on', 'turns-off', 'held', 'reaches'].includes(trigger.on);
/** A state read by a condition on one object, a list, or a group. */
export type ObjectTerm = Extract<Term, { entity: string }>;
export const readsObjects = (term: Term): term is ObjectTerm => 'entity' in term;
/** What waits for several objects, or reads them. */
export type ObjectsItem = ObjectTrigger | ObjectTerm;
export const itemObjects = (item: ObjectsItem): readonly string[] => ('on' in item ? triggerObjects(item) : termObjects(item));
/** The trigger (or the state read) on these objects, from the group `groupId` or a plain list. */
export function awaiting<T extends ObjectsItem>(trigger: T, members: readonly string[], groupId?: string): T {
  const [entity = trigger.entity, ...also] = members;
  const next: ObjectsItem = { ...trigger, entity };
  delete next.also;
  delete next.groupId;
  if ('all' in next && !also.length && !groupId) delete next.all;
  return { ...next, ...(also.length ? { also } : {}), ...(groupId ? { groupId } : {}) } as T;
}

/** What names objects, and may name their group: an action that commands them, a trigger that waits for them, a condition that reads them. */
type Naming = GroupStep | ObjectsItem;
const namedBy = (item: Naming): readonly string[] => ('do' in item ? commandedObjects(item) : itemObjects(item));
const naming = <T extends Naming>(item: T, members: readonly string[], groupId?: string) => ('do' in item ? givenTo(item, members, groupId) : awaiting(item, members, groupId)) as T;
type Change = <T extends Naming>(item: T) => T;
function inCondition<C extends Pick<Condition, 'terms'>>(condition: C, change: Change): C {
  const terms = condition.terms.map((term): Term => {
    if (!('group' in term)) return readsObjects(term) ? change(term) : term;
    const group = inCondition(term.group, change);
    return group === term.group ? term : { ...term, group };
  });
  return terms.every((term, index) => term === condition.terms[index]) ? condition : { ...condition, terms };
}
/** The action with what its own conditions read changed. */
function inStep(step: Step, change: Change): Step {
  if (commandsObjects(step)) return change(step);
  if (step.do === 'if') { const next = inCondition(step.if, change); return next === step.if ? step : { ...step, if: next }; }
  if (step.do === 'wait-until') { const until = inCondition(step.until, change); return until === step.until ? step : { ...step, until }; }
  if (step.do === 'repeat' && step.until) { const until = inCondition(step.until, change); return until === step.until ? step : { ...step, until }; }
  if (step.do !== 'choose') return step;
  const cases = step.cases.map(item => { const next = item.if && inCondition(item.if, change); return next === item.if ? item : { ...item, if: next }; });
  return cases.every((item, index) => item === step.cases[index]) ? step : { ...step, cases };
}
const inReactions = (reactions: readonly Reaction[], change: Change): readonly Reaction[] => reactions.map(reaction => {
  const steps = mapSteps(reaction.do, step => inStep(step, change));
  const when = reaction.when.map((trigger): Trigger => {
    if (trigger.on !== 'becomes-true') return awaitsObjects(trigger) ? change(trigger) : trigger;
    const next = inCondition(trigger.if, change);
    return next === trigger.if ? trigger : { ...trigger, if: next };
  });
  const only = reaction.if && inCondition(reaction.if, change);
  const same = when.every((trigger, index) => trigger === reaction.when[index]);
  return steps === reaction.do && same && only === reaction.if ? reaction : { ...reaction, do: steps, ...(same ? {} : { when }), ...(only ? { if: only } : {}) };
});
/** The reaction with one state read (this very term) replaced: a list just given a name. */
export const namedInCondition = (reaction: Reaction, from: ObjectTerm, to: ObjectTerm): Reaction => inReactions([reaction], item => (item === (from as unknown) ? to as unknown as typeof item : item))[0]!;
const loose = <T extends Naming>(item: T) => naming(item, namedBy(item));

/** The reactions without any group: the same objects, listed. */
export const ungrouped = (reactions: readonly Reaction[]) => inReactions(reactions, item => (item.groupId ? loose(item) : item));

/** An action or a trigger whose objects are no longer those of its group (another object took a place) is a plain list again. */
export function settled(reactions: readonly Reaction[], groups: readonly ObjectGroup[] = []) {
  const members = new Map(groups.map(group => [group.id, group.members.join()]));
  return inReactions(reactions, item => (item.groupId && members.get(item.groupId) !== namedBy(item).join() ? loose(item) : item));
}

/** The room with this group added or changed: every action and trigger that names it follows. */
export function withGroup<R extends GroupRoom>(room: R, group: ObjectGroup): R {
  const groups = room.objectGroups ?? [];
  return {
    ...room,
    objectGroups: groups.some(item => item.id === group.id) ? groups.map(item => (item.id === group.id ? group : item)) : [...groups, group],
    reactions: inReactions(room.reactions ?? [], item => (item.groupId === group.id ? naming(item, group.members, group.id) : item)),
  };
}
/** The room without this group: its actions and triggers keep their objects, one by one. */
export function withoutGroup<R extends GroupRoom>(room: R, id: string): R {
  const next = { ...room, reactions: inReactions(room.reactions ?? [], item => (item.groupId === id ? loose(item) : item)), objectGroups: (room.objectGroups ?? []).filter(item => item.id !== id) };
  if (!next.objectGroups.length) delete (next as { objectGroups?: unknown }).objectGroups;
  return next;
}
/** The groups without these objects; an empty one goes. */
export const groupsWithout = (groups: readonly ObjectGroup[], ids: ReadonlySet<string>): ObjectGroup[] =>
  groups.map(group => ({ ...group, members: group.members.filter(id => !ids.has(id)) })).filter(group => group.members.length);

/** The reactions that name a group: their actions that command it, their triggers that wait for it, their conditions that read it. */
export const groupUsers = (room: Pick<GroupRoom, 'reactions'>, id: string) => (room.reactions ?? []).flatMap(reaction => {
  const steps = [...walkSteps(reaction.do)].flatMap(({ step }) => (commandsObjects(step) && step.groupId === id ? [step] : []));
  const triggers = reaction.when.flatMap(trigger => (awaitsObjects(trigger) && trigger.groupId === id ? [trigger] : []));
  const terms = [...reactionConditions(reaction)].flatMap(condition => [...conditionTerms(condition)]).filter(readsObjects).filter(term => term.groupId === id);
  return steps.length || triggers.length || terms.length ? [{ reaction, steps, triggers, terms }] : [];
});
