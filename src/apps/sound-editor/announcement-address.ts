import { commandedInputs, type Reaction } from '../../content/reactions';
import type { Entity, Room } from '../../content/room';
import { button, el, field } from '../dom';

const group = 'Annonces du Plan sonore';

export function announcementAddress(room: Room, source: Entity, commit: (candidate: Room) => boolean) {
  const reactions = room.reactions ?? [];
  const existing = reactions.find(reaction => {
    const trigger = reaction.when[0];
    const step = reaction.do[0];
    return reaction.group === group && !reaction.if && !reaction.lock && !reaction.once && reaction.enabled !== false &&
      reaction.rerun === 'ignore' && reaction.when.length === 1 && trigger?.on === 'message' &&
      reaction.do.length === 1 && step?.do === 'pulse' && step.entity === source.id && step.input === 'in';
  });
  const trigger = existing?.when[0];
  const saved = trigger?.on === 'message' ? trigger.message : '';
  const section = el('details', {}, el('summary', {}, 'Adresse de l’annonce'));
  const info = el('p', { className: 'sound-source-type', role: 'status' });
  const linked = room.links.some(link => link.to === source.id && link.input === 'in');
  const commanded = commandedInputs(reactions.filter(reaction => reaction !== existing)).has(`${source.id}/in`);
  if (linked || commanded) {
    info.textContent = 'L’entrée suit déjà un fil ou une réaction. Modifiez son déclencheur dans Automatiser.';
    section.append(info);
    return section;
  }

  const address = el('input', { value: saved || `annonce-${source.id}`.slice(0, 64),
    maxLength: 64, pattern: '[a-z](?:[a-z0-9]|-){0,63}', required: true });
  const save = button('Enregistrer l’adresse', () => {
    const message = address.value.trim();
    address.value = message;
    if (!address.reportValidity() || !message) {
      info.textContent = 'Saisissez une adresse avec des lettres minuscules, des chiffres ou des tirets.';
      return;
    }
    if (reactions.some(reaction => reaction !== existing && reaction.when.some(item => item.on === 'message' && item.message === message))) {
      info.textContent = 'Ce message déclenche déjà une autre réaction. Choisissez une adresse distincte.';
      return;
    }
    const route: Reaction = {
      id: existing?.id ?? `annonce-${crypto.randomUUID()}`,
      label: `Annonce · ${source.label ?? source.id}`.slice(0, 80),
      group,
      when: [{ on: 'message', message }],
      do: [{ do: 'pulse', entity: source.id, input: 'in' }],
      rerun: 'ignore',
    };
    const next = existing ? reactions.map(reaction => reaction === existing ? route : reaction) : [...reactions, route];
    if (commit({ ...room, reactions: next })) {
      info.textContent = 'Adresse enregistrée.';
    }
  });
  const remove = button('Retirer l’adresse', () => {
    if (existing) commit({ ...room, reactions: reactions.filter(reaction => reaction !== existing) });
  });
  remove.hidden = !existing;
  const copy = button('Copier l’adresse', () => {
    void navigator.clipboard.writeText(saved).then(
      () => { info.textContent = 'Adresse copiée.'; },
      () => { address.focus(); address.select(); },
    );
  });
  copy.hidden = !saved;
  section.open = !!existing;
  section.append(el('p', { className: 'sound-source-type' }, 'Envoyez ce message depuis un terminal programmable ou une réaction pour déclencher ce haut-parleur.'),
    field('Message à envoyer', address), el('div', { className: 'sound-recipe-actions' }, save, copy, remove), info);
  return section;
}
