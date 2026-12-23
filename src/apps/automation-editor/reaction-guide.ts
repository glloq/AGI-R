import { commandableInputs, freshId, objectActions, objectTriggers, laserTargets, reactionObjects, reactionSentence, roomIds } from '../../content/reaction-words';
import { REACTION_LIMITS, type Reaction } from '../../content/reactions';
import { planRoomGroups } from '../../content/room-groups';
import type { Entity, Room } from '../../content/room';
import { button, el } from './reaction-dom';
import { searchKey, wordFilter } from './search-words';

/** A single object event and action. The existing card handles conditions and further steps. */
export function reactionGuide(room: Room, selected: Entity, role: 'source' | 'target', create: (reaction: Reaction) => void) {
  const reverse = role === 'target';
  const title = el('summary', { text: reverse ? 'Choisir un déclencheur' : 'Choisir une cible' });
  const panel = el('details', { class: 'logic-guide', name: 'logic-creation' }, title);
  const close = () => { panel.open = false; title.focus(); };
  panel.onkeydown = event => {
    if (event.key !== 'Escape' || !panel.open) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  panel.ontoggle = () => {
    while (title.nextSibling) title.nextSibling.remove();
    if (!panel.open) return;
    if ((room.reactions?.length ?? 0) >= REACTION_LIMITS.reactions) {
      panel.append(el('p', { text: 'Limite de réactions atteinte pour ce niveau.' }));
      return;
    }
    const event = el('select', { 'aria-label': 'Événement' });
    const other = el('select', { 'aria-label': reverse ? 'Objet déclencheur' : 'Objet à commander' });
    other.add(new Option('Choisir un objet…', ''));
    const candidates = [...reactionObjects(room), ...reverse ? laserTargets(room) : []].filter(item =>
      reverse ? objectTriggers(item, room).length : commandableInputs(room, item).length);
    if (!candidates.length) {
      panel.append(el('p', { text: reverse ? 'Aucun objet déclencheur dans ce niveau.' : 'Aucun objet avec une entrée libre. Dans Réactions, vous pouvez aussi ajouter une attente ou un message.' }));
      return;
    }
    const groups = planRoomGroups(room)?.groups;
    const remaining = new Map(candidates.map(item => [item.id, item]));
    const option = (item: Entity) => new Option(item.label + ' · ' + item.id, item.id);
    for (const group of groups ?? []) {
      const area = el('optgroup', { label: group.label });
      for (const key of group.members) {
        const item = remaining.get(key);
        if (!item) continue;
        area.append(option(item));
        remaining.delete(key);
      }
      if (area.childElementCount) other.append(area);
    }
    for (const item of remaining.values()) other.add(option(item));
    const action = el('select', { 'aria-label': 'Action sur la cible' });
    const sentence = el('p', { role: 'status' });
    const submit = button('Créer la réaction', {});
    const cancel = button('Annuler', {}, close);
    const ids = roomIds(room);
    let source = reverse ? undefined : selected;
    let target = reverse ? selected : undefined;
    let events = source ? objectTriggers(source, room) : [];
    let choices = target ? objectActions(room, target) : [];
    function fill(field: HTMLSelectElement, options: { label: string; value: string }[]) {
      field.replaceChildren(...options.map(choice => new Option(choice.label, choice.value)));
      field.disabled = !options.length;
    }
    function update() {
      const trigger = events[event.selectedIndex];
      const step = choices[action.selectedIndex];
      submit.disabled = !trigger || !step || !source || !target;
      if (!trigger || !step || !source || !target) {
        sentence.textContent = reverse ? 'Choisissez un déclencheur dans tout le niveau.'
          : 'Les objets avec une entrée libre sont proposés dans tout le niveau.';
        submit.onclick = null;
        return;
      }
      const reaction: Reaction = {
        id: freshId('quand-' + source.label, ids), label: (source.label + ' → ' + target.label).slice(0, 80),
        when: [trigger.make()], do: [step.make()], rerun: 'ignore',
      };
      sentence.textContent = reactionSentence(room, reaction);
      submit.onclick = () => create(reaction);
    }
    fill(event, events);
    fill(action, choices);
    const detail = el('small', { id: 'logic-selection-' + role, hidden: '' });
    other.setAttribute('aria-describedby', detail.id);
    other.onchange = () => {
      const item = candidates.find(candidate => candidate.id === other.value);
      detail.hidden = !item;
      const area = other.selectedOptions[0]?.closest('optgroup')?.label;
      detail.textContent = item ? [area, item.id].filter(Boolean).join(' · ') : '';
      if (reverse) {
        source = item;
        events = source ? objectTriggers(source, room) : [];
        fill(event, events);
      } else {
        target = item;
        choices = target ? objectActions(room, target) : [];
        fill(action, choices);
      }
      update();
    };
    event.onchange = action.onchange = update;
    const when = el('label', {}, 'Quand', event);
    const object = el('label', {}, reverse ? 'Déclencheur' : 'Cible', other);
    if (!reverse) panel.append(when);
    if (candidates.length > 6) panel.append(objectSearch(other));
    panel.append(object, detail);
    if (reverse) panel.append(when);
    panel.append(el('label', {}, 'Faire', action), sentence, el('div', { class: 'logic-new' }, submit, cancel));
    update();
    panel.scrollIntoView({ block: 'nearest' });
  };
  return panel;
}

/** Keep the native selector and its groups. Index only when a long list is opened. */
function objectSearch(select: HTMLSelectElement) {
  const field = el('input', { type: 'search', placeholder: 'Nom, pièce ou identifiant', 'aria-label': 'Filtrer les objets' });
  const count = el('span', { 'aria-live': 'polite' });
  const groups = [...select.querySelectorAll('optgroup')];
  const rows = [...select.options].slice(1).map(option => ({
    option, key: searchKey((option.closest('optgroup')?.label ?? '') + ' ' + option.text),
  }));
  function filter() {
    const matches = wordFilter(field.value);
    let total = 0;
    for (const { option, key } of rows) {
      const hidden = !matches(key);
      if (hidden !== option.hidden) option.hidden = option.disabled = hidden;
      if (!hidden) total++;
    }
    for (const group of groups) group.hidden = !group.querySelector('option:not([hidden])');
    if (select.selectedOptions[0]?.hidden) choose('');
    select.disabled = !total;
    count.textContent = !total ? 'Aucun objet trouvé' : total === 1 ? '1 objet · Entrée pour choisir' : 'Filtrer · ' + total + ' objets';
  }
  function choose(id: string) {
    select.value = id;
    select.dispatchEvent(new Event('change'));
  }
  field.oninput = filter;
  field.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === 'Escape' && field.value) {
      field.value = '';
      filter();
    } else if (event.key === 'Enter') {
      const options = select.querySelectorAll<HTMLOptionElement>('option:not([hidden])');
      if (options.length === 2 && !select.value) choose(options[1]!.value);
      if (!select.disabled) select.focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };
  filter();
  return el('label', {}, count, field);
}
