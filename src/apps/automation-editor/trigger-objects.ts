import { groupTerms, groupTriggers } from '../../content/group-words';
import { awaiting, awaitsObjects, canAwaitAll, itemObjects, readsObjects, type ObjectTerm, type ObjectTrigger } from '../../content/object-groups';
import { objectTerms, objectTriggers, termChoice, triggerChoice } from '../../content/reaction-words';
import { triggerObjects, type Term, type Trigger } from '../../content/reactions';
import type { Room } from '../../content/room';
import type { GroupHost } from './reaction-values';
import { button, el, iconButton, select } from './reaction-dom';

/** GROUPES-2 (docs/215): a trigger that waits for several objects, in a « Quand » line; GROUPES-3: a condition that reads them. */

/** Something that lasts, so that every object may be in it at once: a state read, or some triggers. */
const lasts = (item: Trigger | Term): item is Extract<Trigger | Term, { all?: unknown }> => ('on' in item ? canAwaitAll(item) : readsObjects(item));

/** Another event of the same objects: the list, its group and « tous les objets » stay when the event allows it. */
export function sameObjects(before: Trigger, next: Trigger): Trigger {
  if (!awaitsObjects(before) || !awaitsObjects(next) || (!before.also && !before.groupId)) return next;
  const made: Trigger = awaiting(next, triggerObjects(before), before.groupId);
  return canAwaitAll(before) && before.all && canAwaitAll(made) ? { ...made, all: true } : made;
}

/** The events all the objects of this trigger know. */
export const sharedEvents = (room: Room, trigger: ObjectTrigger) => groupTriggers(room, { id: trigger.groupId ?? '', members: triggerObjects(trigger) as string[] });

/** Another state of the same objects: the list, its group and « tous les objets » stay (GROUPES-3). */
export function sameRead(before: Term, next: Term): Term {
  if (!readsObjects(before) || !readsObjects(next) || (!before.also && !before.groupId)) return next;
  const made = awaiting(next, itemObjects(before), before.groupId);
  delete made.all;
  return before.all ? { ...made, all: true } : made;
}
/** The states all the objects of this condition know. */
export const sharedStates = (room: Room, term: ObjectTerm) => groupTerms(room, { id: term.groupId ?? '', members: itemObjects(term) as string[] });

/** « un des objets » or « tous les objets », before the event. */
export function howManyField<T extends Trigger | Term>(key: string, trigger: T, put: (next: T) => void): Node | undefined {
  if (!('entity' in trigger) || itemObjects(trigger).length < 2) return undefined;
  if (!lasts(trigger)) return el('span', { class: 'rx-also-item', title: 'Cet évènement ne dure pas : il arrive à un objet à la fois', text: 'un des objets' });
  const node = select(`${key}.all`, [['one', 'un des objets'], ['all', 'tous les objets']], trigger.all ? 'all' : 'one', value => {
    const next = { ...trigger };
    delete next.all;
    put((value === 'all' ? { ...next, all: true } : next) as T);
  }, 'Combien d’objets');
  node.title = !('on' in trigger) ? '« Un des objets » : il suffit que l’un d’eux soit dans cet état. « Tous les objets » : chacun doit y être' : '« Un des objets » : à chaque fois que l’un d’eux le fait. « Tous les objets » : à l’instant où le dernier les rejoint';
  return node;
}

/** The other objects of the trigger: those of its group, or a list to complete and to name. */
export function awaitedField<T extends Trigger | Term>(room: Room, key: string, trigger: T, limit: number, put: (next: T) => void, groups: GroupHost): Node | undefined {
  if (!('entity' in trigger)) return undefined;
  /** The same trigger or condition on these objects. */
  const on = (list: readonly string[]) => awaiting(trigger as ObjectTrigger | ObjectTerm, list) as T;
  const reads = !('on' in trigger), who = reads ? 'Cette condition' : 'Ce déclencheur';
  const ids = itemObjects(trigger);
  const name = (id: string) => room.entities.find(item => item.id === id)?.label ?? id;
  const group = trigger.groupId ? room.objectGroups?.find(item => item.id === trigger.groupId) : undefined;
  if (group) {
    return el('span', { class: 'rx-also', 'data-rx-group-trigger': group.id }, el('span', { class: 'rx-also-item', title: ids.map(name).join(', '), text: `${ids.length} objet${ids.length > 1 ? 's' : ''}` }),
      button('Ouvrir', { class: 'rx-add', 'data-key': `${key}.group.open`, title: 'Ouvrir la fiche du groupe : son nom, ses objets' }, () => groups.open(group.id)),
      button('Détacher', { class: 'rx-add', 'data-key': `${key}.group.detach`, title: `${who} garde les mêmes objets, un par un, et ne suit plus le groupe` }, () => put(on(ids))));
  }
  const event = 'on' in trigger ? triggerChoice(trigger) : termChoice(trigger);
  const known = (item: Room['entities'][number]): readonly { readonly value: string }[] => (reads ? objectTerms(item) : objectTriggers(item, room));
  const free = room.entities.filter(item => !ids.includes(item.id) && known(item).some(choice => choice.value === event));
  if (!free.length && ids.length < 2) return undefined;
  // A second object in a condition: both must be so, as two conditions would ask.
  const added = (list: readonly string[]): T => ({ ...on(list), ...(reads && ids.length === 1 ? { all: true } : {}) });
  const box = el('span', { class: 'rx-also' });
  ids.slice(1).forEach((id, index) => box.append(el('span', { class: 'rx-also-item', 'data-rx-also': id }, 'et ', name(id),
    iconButton('close', `Ne plus ${reads ? 'lire' : 'attendre'} « ${name(id)} »`, { class: 'rx-icon-button rx-remove', 'data-key': `${key}.also.${index}.remove` }, () => put(on(ids.filter(item => item !== id)))))));
  if (free.length && ids.length <= limit) {
    box.append(select(`${key}.also.add`, [['', '+ objet'], ...free.map(item => [item.id, item.label] as const)], '', id => { if (id) put(added([...ids, id])); }, `${reads ? 'Lire' : 'Attendre'} aussi un autre objet : l’un d’eux, ou tous`));
  }
  if (ids.length > 1) box.append(button('Nommer ce groupe', { class: 'rx-add', 'data-key': `${key}.group.make`, title: 'Donne un nom à ces objets : d’autres réactions les attendent ou les commandent alors ensemble' }, () => groups.make(ids)));
  return box;
}
