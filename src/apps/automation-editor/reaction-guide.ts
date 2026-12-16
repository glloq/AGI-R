import { commandableInputs, freshId, objectActions, objectTriggers, reactionObjects, reactionSentence, roomIds } from '../../content/reaction-words';
import { REACTION_LIMITS, type Reaction } from '../../content/reactions';
import { planRoomGroups } from '../../content/room-groups';
import type { Entity, Room } from '../../content/room';
import { button, el } from './reaction-dom';

/** A single object event and action. The existing card handles conditions and further steps. */
export function reactionGuide(room: Room, source: Entity, create: (reaction: Reaction) => void) {
  const events = objectTriggers(source);
  if (!events.length) return;
  const title = el('summary', { text: 'Créer pas à pas' });
  const panel = el('details', { class: 'logic-guide' }, title);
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
    for (const choice of events) event.add(new Option(choice.label, choice.value));
    const target = el('select', { 'aria-label': 'Objet à commander' });
    target.add(new Option('Choisir un objet…', ''));
    const candidates = reactionObjects(room).filter(item => commandableInputs(room, item).length);
    if (!candidates.length) {
      panel.append(el('p', { text: 'Aucun objet avec une entrée libre. Dans Réactions, vous pouvez aussi ajouter une attente ou un message.' }));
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
      if (area.childElementCount) target.append(area);
    }
    for (const item of remaining.values()) target.add(option(item));
    const action = el('select', { 'aria-label': 'Action sur la cible' });
    const sentence = el('p', { role: 'status' });
    const submit = button('Créer la réaction', {});
    const cancel = button('Annuler', {}, close);
    const id = freshId('quand-' + source.label, roomIds(room));
    let item: Entity | undefined;
    let choices: ReturnType<typeof objectActions> = [];
    function update() {
      const trigger = events[event.selectedIndex];
      const step = choices[action.selectedIndex];
      submit.disabled = !trigger || !step || !item;
      if (!trigger || !step || !item) {
        sentence.textContent = 'Les objets avec une entrée libre sont proposés dans tout le niveau.';
        submit.onclick = null;
        return;
      }
      const reaction: Reaction = {
        id, label: (source.label + ' → ' + item.label).slice(0, 80),
        when: [trigger.make()], do: [step.make()], rerun: 'ignore',
      };
      sentence.textContent = reactionSentence(room, reaction);
      submit.onclick = () => create(reaction);
    }
    target.onchange = () => {
      item = candidates.find(candidate => candidate.id === target.value);
      choices = item ? objectActions(room, item) : [];
      action.replaceChildren(...choices.map(choice => new Option(choice.label, choice.value)));
      action.disabled = !choices.length;
      update();
    };
    action.disabled = true;
    event.onchange = action.onchange = update;
    panel.append(el('label', {}, 'Quand', event), el('label', {}, 'Cible', target),
      el('label', {}, 'Faire', action), sentence, el('div', { class: 'logic-new' }, submit, cancel));
    update();
  };
  return panel;
}
