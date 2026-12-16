import { ports, type Entity, type Room } from '../../content/room';
import { portDescription } from './port-description';
import { refusal } from '../../content/wiring-graph';
import { button, el } from './reaction-dom';

/** Wiring is a command, not proof that the mechanism reached its target. */
export function objectPorts(room: Room, entity: Entity, wire: (from: string, to: string, input: string) => void) {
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
  panel.append(el('p', { 'data-port-kind': info.output, text: info.output
    ? 'Sortie ' + (info.output === 'number' ? 'nombre' : 'oui/non') + (info.delayed ? ' · différée' : '') + ' · ' + outgoing.length + ' fil(s)'
    : 'Aucune sortie câblable.' }));
  for (const link of outgoing) panel.append(el('p', { text: '→ ' + labels.get(link.to) + ' · ' + link.input }));
  for (const input of info.inputs) {
    const link = room.links.find(item => item.to === entity.id && item.input === input.id);
    const kind = input.type === 'number' ? 'nombre · ' + input.range : 'oui/non';
    panel.append(el('p', { 'data-port-input': input.id, 'data-port-kind': input.type },
      el('strong', { text: input.label + (input.optional ? ' (optionnelle)' : '') }),
      ' · ' + kind, el('br'), link ? '← ' + labels.get(link.from) : 'Aucun fil'));
  }
  // One picker per object, populated only on request, even with 500 entities.
  if (info.inputs.length) {
    const target = el('select', { 'aria-label': 'Entrée à relier' });
    for (const input of info.inputs) target.add(new Option(input.label, input.id));
    const source = el('select', { 'aria-label': 'Source du fil' });
    const hint = el('output');
    const connect = button('Relier', {}, () => wire(source.value, entity.id, target.value));
    const configure = () => {
      const current = room.links.find(link => link.to === entity.id && link.input === target.value);
      const input = info.inputs.find(item => item.id === target.value)!;
      source.replaceChildren(new Option('Choisir une source…', ''));
      for (const item of room.entities) {
        if (item.id === entity.id || item.id === current?.from || !item.mechanism || ports[item.mechanism.type].output !== input.type) continue;
        source.add(new Option(item.label + ' · ' + item.id, item.id));
      }
      connect.textContent = current ? 'Remplacer…' : 'Relier';
      connect.disabled = true;
      hint.textContent = source.options.length === 1 ? 'Aucune autre sortie du même type.' : '';
    };
    source.onchange = () => {
      const why = source.value ? refusal(room, source.value, entity.id, target.value) : undefined;
      hint.textContent = why ?? '';
      connect.disabled = !source.value || !!why;
    };
    target.onchange = configure;
    panel.ontoggle = () => { if (panel.open && !source.options.length) configure(); };
    panel.append(el('div', { class: 'port-picker' }, target, source, hint, connect));
  }
  panel.append(el('small', { text: 'Câblage du niveau. État réel à vérifier en test.' }));
  return panel;
}
