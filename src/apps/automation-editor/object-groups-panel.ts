import { groupActions, groupCandidates, groupTerms, groupTriggers } from '../../content/group-words';
import { groupUsers } from '../../content/object-groups';
import { REACTION_LIMITS, type ObjectGroup } from '../../content/reactions';
import type { Room } from '../../content/room';
import { button, el, glyph, iconButton, select, textField } from './reaction-dom';

/** GROUPES-1 (docs/215): the tab « Groupes » of the reactions panel, its rows and the card of a group. */

const labelOf = (room: Room, id: string) => room.entities.find(item => item.id === id)?.label ?? id;
const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

export function groupRows(room: Room, current: string | undefined, find: string, open: (id: string) => void): HTMLElement[] {
  const text = find.trim().toLowerCase();
  const groups = room.objectGroups ?? [];
  if (!groups.length) return [el('p', { class: 'rx-hint', text: 'Un groupe donne un nom à plusieurs objets : une action les commande ensemble, une réaction attend l’un d’eux ou tous, « Seulement si » les lit, et changer le groupe change toutes ces réactions. « + Groupe » part de l’objet sélectionné ; ou, sur une action ou un déclencheur à plusieurs objets, « Nommer ce groupe ».' })];
  return groups.filter(group => !text || [group.label, ...group.members.map(id => labelOf(room, id))].some(item => item.toLowerCase().includes(text))).map(group => {
    const users = groupUsers(room, group.id).length;
    const row = button('', { class: 'rx-open', 'data-rx-group': group.id, 'aria-current': String(current === group.id) }, () => open(group.id));
    row.append(glyph('group', 'object'), el('span', { class: 'rx-text' }, el('strong', { text: group.label }), el('span', { text: `${plural(group.members.length, 'objet')} · ${users ? plural(users, 'réaction') : 'inutilisé'}` })));
    return el('div', { class: 'rx-item', role: 'listitem' }, row);
  });
}

export interface GroupCardHost {
  readonly editing: boolean;
  readonly selected: string | undefined;
  readonly issue: string;
  readonly pipette: (key: string, apply: (id: string) => boolean) => Node;
  readonly report: (text: string) => void;
  change(next: ObjectGroup, what: string): void;
  remove(): void;
  open(reaction: string): void;
}

export function groupCard(room: Room, group: ObjectGroup, host: GroupCardHost): HTMLElement {
  const box = el('div', { class: 'rx-reaction', 'data-rx-card-of': group.id });
  const fieldset = el('fieldset', { class: 'rx-fields' });
  fieldset.disabled = !host.editing;
  const name = textField('label', group.label, text => { if (text) host.change({ ...group, label: text.slice(0, 60) }, 'Groupe renommé.'); }, { label: 'Nom du groupe', max: 60 });
  name.classList.add('rx-title');
  fieldset.append(el('div', { class: 'rx-head' }, glyph('group', 'object'), name, iconButton('trash', 'Supprimer le groupe : ses réactions gardent leurs objets, un par un', { 'data-key': 'delete', class: 'rx-icon-button rx-danger' }, () => host.remove())));
  if (host.issue) fieldset.append(el('p', { class: 'rx-issue', role: 'alert', text: host.issue }));

  const limit = REACTION_LIMITS.also + 1;
  const users = groupUsers(room, group.id);
  const members = el('section', { class: 'rx-block', 'data-block': 'do' }, el('h5', {}, el('span', { text: 'Ses objets' }), el('small', { text: `${group.members.length} sur ${limit} au plus` })));
  const line = el('div', { class: 'rx-row' });
  for (const [index, id] of group.members.entries()) {
    line.append(el('span', { class: 'rx-also-item', 'data-rx-member': id }, labelOf(room, id),
      iconButton('close', group.members.length > 1 ? `Retirer « ${labelOf(room, id)} » du groupe` : 'Un groupe garde au moins un objet', { class: 'rx-icon-button rx-remove', 'data-key': `member.${index}.remove`, ...(group.members.length > 1 ? {} : { disabled: '' }) },
        () => host.change({ ...group, members: group.members.filter(item => item !== id) }, `« ${labelOf(room, id)} » a quitté le groupe${followed(users.length)}.`))));
  }
  const free = groupCandidates(room, group);
  const add = (id: string) => {
    if (!free.some(item => item.id === id)) {
      host.report(group.members.includes(id) ? `« ${labelOf(room, id)} » est déjà dans ce groupe.` : `« ${labelOf(room, id)} » ne sait pas faire ce que ce groupe fait déjà (ses ordres, ce qu’on attend de lui).`);
      return false;
    }
    host.change({ ...group, members: [...group.members, id] }, `« ${labelOf(room, id)} » a rejoint le groupe${followed(users.length)}.`);
    return true;
  };
  if (free.length && group.members.length < limit) {
    const first = free.find(item => item.id === host.selected);
    line.append(select('member.add', [['', '+ objet'], ...[...(first ? [first] : []), ...free.filter(item => item !== first)].map(item => [item.id, item.label] as const)], '', id => { if (id) add(id); }, 'Ajouter un objet au groupe'),
      host.pipette('member.add', add));
  }
  members.append(line);
  const known = groupActions(room, group), told = groupTriggers(room, group), states = groupTerms(room, group);
  members.append(el('p', { class: 'rx-hint', 'data-rx-group-orders': '', text: known.length ? `On peut lui dire : ${known.map(item => item.label.toLowerCase()).join(', ')}.` : 'Ces objets n’ont aucun ordre en commun : le groupe ne se commande pas.' }));
  members.append(el('p', { class: 'rx-hint', 'data-rx-group-events': '', text: told.length ? `Une réaction peut attendre que l’un d’eux, ou tous : ${told.map(item => item.label.replace(/…$/, '')).join(', ')}.` : 'Ces objets n’ont aucun évènement en commun : le groupe ne déclenche rien.' }));
  if (states.length) members.append(el('p', { class: 'rx-hint', 'data-rx-group-states': '', text: `« Seulement si » peut lire que tous, ou l’un d’eux : ${states.map(item => item.label.replace(/…$/, '')).join(', ')}.` }));
  fieldset.append(members);

  const used = el('section', { class: 'rx-block', 'data-block': 'memory' }, el('h5', {}, el('span', { text: 'Utilisé par' }), el('small', { text: users.length ? `${plural(users.length, 'réaction')} — le modifier les change toutes` : 'aucune réaction' })));
  const links = el('div', { class: 'rx-links' });
  for (const { reaction, steps, triggers, terms } of users) links.append(button(`${reaction.label}${triggers.length ? ' · déclenchée par lui' : ''}${terms.length ? ' · le lit' : ''}${steps.length > 1 ? ` (×${steps.length})` : ''}`, { class: 'rx-link' }, () => host.open(reaction.id)));
  used.append(links);
  if (!users.length) used.append(el('p', { class: 'rx-hint', text: 'Dans une fiche : « + quand… », « + seulement si… » ou « + action », « Groupes d’objets », puis ce groupe.' }));
  fieldset.append(used);
  box.append(fieldset);
  return box;
}
const followed = (users: number) => (users ? ` : ${plural(users, 'réaction')} sui${users > 1 ? 'vent' : 't'} (Ctrl+Z pour revenir)` : '');
