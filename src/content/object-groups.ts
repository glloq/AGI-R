import { commandedObjects, mapSteps, walkSteps, type ObjectGroup, type Reaction, type Step } from './reactions';

/*
 * GROUPES-1 (docs/215, ADR 0287): objects under one name, commanded together by actions. An action
 * keeps the list of its objects (`entity`, `also`) and names the group they come from (`groupId`):
 * the engine and every tool go on reading the list, and changing the group rewrites it everywhere.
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
const inReactions = (reactions: readonly Reaction[], change: (step: GroupStep) => Step): readonly Reaction[] => reactions.map(reaction => {
  const steps = mapSteps(reaction.do, step => (commandsObjects(step) ? change(step) : step));
  return steps === reaction.do ? reaction : { ...reaction, do: steps };
});
const loose = (step: GroupStep) => givenTo(step, commandedObjects(step));

/** The reactions without any group: the same objects, listed. */
export const ungrouped = (reactions: readonly Reaction[]) => inReactions(reactions, step => (step.groupId ? loose(step) : step));

/** An action whose objects are no longer those of its group (another object took a place) is a plain list again. */
export function settled(reactions: readonly Reaction[], groups: readonly ObjectGroup[] = []) {
  const members = new Map(groups.map(group => [group.id, group.members.join()]));
  return inReactions(reactions, step => (step.groupId && members.get(step.groupId) !== commandedObjects(step).join() ? loose(step) : step));
}

/** The room with this group added or changed: every action that commands it follows. */
export function withGroup<R extends GroupRoom>(room: R, group: ObjectGroup): R {
  const groups = room.objectGroups ?? [];
  return {
    ...room,
    objectGroups: groups.some(item => item.id === group.id) ? groups.map(item => (item.id === group.id ? group : item)) : [...groups, group],
    reactions: inReactions(room.reactions ?? [], step => (step.groupId === group.id ? givenTo(step, group.members, group.id) : step)),
  };
}
/** The room without this group: its actions keep their objects, one by one. */
export function withoutGroup<R extends GroupRoom>(room: R, id: string): R {
  const next = { ...room, reactions: inReactions(room.reactions ?? [], step => (step.groupId === id ? loose(step) : step)), objectGroups: (room.objectGroups ?? []).filter(item => item.id !== id) };
  if (!next.objectGroups.length) delete (next as { objectGroups?: unknown }).objectGroups;
  return next;
}
/** The groups without these objects; an empty one goes. */
export const groupsWithout = (groups: readonly ObjectGroup[], ids: ReadonlySet<string>): ObjectGroup[] =>
  groups.map(group => ({ ...group, members: group.members.filter(id => !ids.has(id)) })).filter(group => group.members.length);

/** The reactions that command a group, with the number of their actions that do. */
export const groupUsers = (room: Pick<GroupRoom, 'reactions'>, id: string) => (room.reactions ?? []).flatMap(reaction => {
  const steps = [...walkSteps(reaction.do)].flatMap(({ step }) => (commandsObjects(step) && step.groupId === id ? [step] : []));
  return steps.length ? [{ reaction, steps }] : [];
});
