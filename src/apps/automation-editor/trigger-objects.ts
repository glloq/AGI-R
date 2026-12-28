import { groupTriggers } from '../../content/group-words';
import { awaiting, awaitsObjects, canAwaitAll, type ObjectTrigger } from '../../content/object-groups';
import { objectTriggers, triggerChoice } from '../../content/reaction-words';
import { triggerObjects, type Trigger } from '../../content/reactions';
import type { Room } from '../../content/room';
import type { GroupHost } from './reaction-values';
import { button, el, iconButton, select } from './reaction-dom';

/** GROUPES-2 (docs/215): a trigger that waits for several objects, in a « Quand » line. */

/** Another event of the same objects: the list, its group and « tous les objets » stay when the event allows it. */
export function sameObjects(before: Trigger, next: Trigger): Trigger {
  if (!awaitsObjects(before) || !awaitsObjects(next) || (!before.also && !before.groupId)) return next;
  const made: Trigger = awaiting(next, triggerObjects(before), before.groupId);
  return canAwaitAll(before) && before.all && canAwaitAll(made) ? { ...made, all: true } : made;
}

/** The events all the objects of this trigger know. */
export const sharedEvents = (room: Room, trigger: ObjectTrigger) => groupTriggers(room, { id: trigger.groupId ?? '', members: triggerObjects(trigger) as string[] });

/** « un des objets » or « tous les objets », before the event. */
export function howManyField(key: string, trigger: Trigger, put: (next: Trigger) => void): Node | undefined {
  if (triggerObjects(trigger).length < 2) return undefined;
  if (!canAwaitAll(trigger)) return el('span', { class: 'rx-also-item', title: 'Cet évènement ne dure pas : il arrive à un objet à la fois', text: 'un des objets' });
  const node = select(`${key}.all`, [['one', 'un des objets'], ['all', 'tous les objets']], trigger.all ? 'all' : 'one', value => {
    const next = { ...trigger };
    delete next.all;
    put(value === 'all' ? { ...next, all: true } : next);
  }, 'Combien d’objets');
  node.title = '« Un des objets » : à chaque fois que l’un d’eux le fait. « Tous les objets » : à l’instant où le dernier les rejoint';
  return node;
}

/** The other objects of the trigger: those of its group, or a list to complete and to name. */
export function awaitedField(room: Room, key: string, trigger: Trigger, limit: number, put: (next: Trigger) => void, groups: GroupHost): Node | undefined {
  if (!awaitsObjects(trigger)) return undefined;
  const ids = triggerObjects(trigger);
  const name = (id: string) => room.entities.find(item => item.id === id)?.label ?? id;
  const group = trigger.groupId ? room.objectGroups?.find(item => item.id === trigger.groupId) : undefined;
  if (group) {
    return el('span', { class: 'rx-also', 'data-rx-group-trigger': group.id }, el('span', { class: 'rx-also-item', title: ids.map(name).join(', '), text: `${ids.length} objet${ids.length > 1 ? 's' : ''}` }),
      button('Ouvrir', { class: 'rx-add', 'data-key': `${key}.group.open`, title: 'Ouvrir la fiche du groupe : son nom, ses objets' }, () => groups.open(group.id)),
      button('Détacher', { class: 'rx-add', 'data-key': `${key}.group.detach`, title: 'Ce déclencheur garde les mêmes objets, un par un, et ne suit plus le groupe' }, () => put(awaiting(trigger, ids))));
  }
  const event = triggerChoice(trigger);
  const free = room.entities.filter(item => !ids.includes(item.id) && objectTriggers(item, room).some(choice => choice.value === event));
  if (!free.length && ids.length < 2) return undefined;
  const box = el('span', { class: 'rx-also' });
  ids.slice(1).forEach((id, index) => box.append(el('span', { class: 'rx-also-item', 'data-rx-also': id }, 'et ', name(id),
    iconButton('close', `Ne plus attendre « ${name(id)} »`, { class: 'rx-icon-button rx-remove', 'data-key': `${key}.also.${index}.remove` }, () => put(awaiting(trigger, ids.filter(item => item !== id)))))));
  if (free.length && ids.length <= limit) {
    box.append(select(`${key}.also.add`, [['', '+ objet'], ...free.map(item => [item.id, item.label] as const)], '', id => { if (id) put(awaiting(trigger, [...ids, id])); }, 'Attendre aussi un autre objet : l’un d’eux, ou tous'));
  }
  if (ids.length > 1) box.append(button('Nommer ce groupe', { class: 'rx-add', 'data-key': `${key}.group.make`, title: 'Donne un nom à ces objets : d’autres réactions les attendent ou les commandent alors ensemble' }, () => groups.make(ids)));
  return box;
}
