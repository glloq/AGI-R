import { objectActions, objectTerms, objectTriggers, termChoice, actionKey, freshId, triggerChoice, type ReactionRoom } from './reaction-words';
import { freshLabel } from './fresh-label';
import { awaiting, awaitsObjects, commandsObjects, givenTo, groupUsers, readsObjects, type GroupStep, type ObjectTerm, type ObjectTrigger } from './object-groups';
import { REACTION_LIMITS, type ObjectGroup, type Step, type Term, type Trigger } from './reactions';

/* GROUPES-1 (docs/215): what « Orchestrer » offers for a group: its orders, what it may start (GROUPES-2, docs/215), the objects it may take. */

/** A new group of these objects, under a name of its own. */
export function newGroup(room: ReactionRoom, members: readonly string[], label = 'Groupe'): ObjectGroup {
  const groups = room.objectGroups ?? [];
  const name = freshLabel(new Set(groups.map(item => item.label)), label.slice(0, 50));
  return { id: freshId(name, groups.map(item => item.id)), label: name, members: [...members].slice(0, REACTION_LIMITS.also + 1) };
}

const orders = (room: ReactionRoom, id: string) => {
  const entity = room.entities.find(item => item.id === id);
  return entity ? objectActions(room, entity).filter(choice => commandsObjects(choice.make())) : [];
};
/** What the whole group can be told: the orders all its objects know, in the words of the first. */
export function groupActions(room: ReactionRoom, group: ObjectGroup) {
  const [first, ...others] = group.members.map(id => orders(room, id));
  return (first ?? []).filter(choice => others.every(list => list.some(item => item.value === choice.value)))
    .map(choice => ({ value: choice.value, label: choice.label, make: (): Step => givenTo(choice.make() as GroupStep, group.members, group.id) }));
}
const events = (room: ReactionRoom, id: string) => {
  const entity = room.entities.find(item => item.id === id);
  return entity ? objectTriggers(entity, room).filter(choice => awaitsObjects(choice.make())) : [];
};
/** What a group can start a reaction with: the events all its objects know, in the words of the first; from one of them at first. */
export function groupTriggers(room: ReactionRoom, group: Pick<ObjectGroup, 'id' | 'members'>) {
  const [first, ...others] = group.members.map(id => events(room, id));
  return (first ?? []).filter(choice => others.every(list => list.some(item => item.value === choice.value)))
    .map(choice => ({ value: choice.value, label: choice.label, make: (): Trigger => awaiting(choice.make() as ObjectTrigger, group.members, group.id) }));
}
const states = (room: ReactionRoom, id: string) => {
  const entity = room.entities.find(item => item.id === id);
  return entity ? objectTerms(entity).filter(choice => readsObjects(choice.make())) : [];
};
/** What a condition can read on a group (GROUPES-3): the states all its objects know, in the words of the first; on all of them at first. */
export function groupTerms(room: ReactionRoom, group: Pick<ObjectGroup, 'id' | 'members'>) {
  const [first, ...others] = group.members.map(id => states(room, id));
  return (first ?? []).filter(choice => others.every(list => list.some(item => item.value === choice.value)))
    .map(choice => ({ value: choice.value, label: choice.label, make: (): Term => {
      const made = awaiting(choice.make() as ObjectTerm, group.members, group.id || undefined);
      return group.members.length > 1 ? { ...made, all: true } : made;
    } }));
}
/** The objects a group may still take: they know every order it is given, every event awaited from it, every state read on it, and one all its objects know. */
export function groupCandidates(room: ReactionRoom, group: Pick<ObjectGroup, 'id' | 'members'>) {
  const users = groupUsers(room, group.id);
  const asked = [...new Set(users.flatMap(user => user.steps.map(actionKey)))], awaited = [...new Set(users.flatMap(user => user.triggers.map(triggerChoice)))], read = [...new Set(users.flatMap(user => user.terms.map(termChoice)))];
  const shared = new Set([...groupActions(room, { ...group, label: '' }), ...groupTriggers(room, group), ...(read.length ? groupTerms(room, group) : [])].map(choice => choice.value));
  return room.entities.filter(item => {
    if (group.members.includes(item.id)) return false;
    const known = orders(room, item.id).map(choice => choice.value), told = events(room, item.id).map(choice => choice.value), seen = read.length ? states(room, item.id).map(choice => choice.value) : [];
    return asked.every(key => known.includes(key)) && awaited.every(key => told.includes(key)) && read.every(key => seen.includes(key)) && [...known, ...told, ...seen].some(key => !group.members.length || shared.has(key));
  });
}
