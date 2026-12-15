import type { Entity, Room } from '../../content/room';
import { portDescription } from './port-description';
import { el } from './reaction-dom';

/** Wiring is a command, not proof that the mechanism reached its target. */
export function objectPorts(room: Room, entity: Entity) {
  const panel = el('details', { class: 'logic-ports' });
  if (!entity.mechanism) {
    panel.append(el('summary', { text: 'Aucun mécanisme câblable' }), 'Cet objet ne porte pas de mécanisme.');
    return panel;
  }
  const info = portDescription(entity.mechanism);
  panel.append(el('summary', { text: info.name + ' · Connexions' }));
  if (info.summary) panel.append(el('p', { text: info.summary }));
  const labels = new Map(room.entities.map(item => [item.id, item.label]));
  const outgoing = room.links.filter(link => link.from === entity.id);
  panel.append(el('p', { text: info.output
    ? 'Sortie ' + (info.output === 'number' ? 'nombre' : 'oui/non') + (info.delayed ? ' · différée' : '') + ' · ' + outgoing.length + ' fil(s)'
    : 'Aucune sortie câblable.' }));
  for (const link of outgoing) panel.append(el('p', { text: '→ ' + labels.get(link.to) + ' · ' + link.input }));
  for (const input of info.inputs) {
    const link = room.links.find(item => item.to === entity.id && item.input === input.id);
    const kind = input.type === 'number' ? 'nombre · ' + input.range : 'oui/non';
    panel.append(el('p', { 'data-port-input': input.id },
      el('strong', { text: input.label + (input.optional ? ' (optionnelle)' : '') }),
      ' · ' + kind, el('br'), link ? '← ' + labels.get(link.from) : 'Aucun fil'));
  }
  panel.append(el('small', { text: 'Câblage du niveau. État réel à vérifier en test.' }));
  return panel;
}
