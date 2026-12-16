import { localReactions } from './montage-reactions';
import type { Room } from '../../content/room';
import type { Duplicated } from '../../content/wiring-copy';
import { inputName, type WiringGraph, type WiringEdge } from '../../content/wiring-graph';
import { boundary } from './boundary';
import { el, button } from './reaction-dom';

/** Read the complete graph, even when the canvas is filtered to one puzzle. */
export function showBoundary(root: HTMLElement, graph: WiringGraph, selected: readonly string[]) {
  const { incoming, internal, outgoing } = boundary(graph.edges, selected);
  const names = new Map(graph.nodes.map(node => [node.id, node.label]));
  const dialog = el('dialog', { 'aria-label': 'Connexions du montage' });
  const title = (text: string) => el('h4', { text });
  const endpoint = (id: string) => names.get(id) + ' (' + id + ')';
  const describe = (edge: WiringEdge) => el('li', {
    text: endpoint(edge.from) + ' → ' + endpoint(edge.to) + ' · ' + inputName(edge.input) + ' · ' + (edge.type === 'number' ? 'nombre' : 'oui/non'),
  });
  const close = button('Fermer', {}, () => dialog.close());
  dialog.append(el('h3', { text: 'Connexions du montage · ' + selected.length + ' nœuds' }),
    title('Entrées reliées · ' + incoming.length), el('ul', {}, ...incoming.map(describe)),
    title('Sorties reliées · ' + outgoing.size));
  for (const [from, branches] of outgoing) dialog.append(el('strong', { text: endpoint(from) + ' · ' + branches.length + ' destination(s)' }),
    el('ul', {}, ...branches.map(describe)));
  dialog.append(el('details', {}, el('summary', { text: 'Fils internes · ' + internal.length }), el('ul', {}, ...internal.map(describe))), close);
  root.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}

/** Review the actual native candidate, including attached descendants. */
export function reviewCopy(root: HTMLElement, result: Duplicated<Room>, apply: (candidate: Duplicated<Room>) => void) {
  const dialog = el('dialog', { 'aria-label': 'Aperçu de la copie' });
  const names = new Map(result.room.entities.map(item => [item.id, item.label]));
  const { inside, kept, dropped } = result.wires;
  const local = localReactions(result);
  const include = el('input', { type: 'checkbox' });
  dialog.append(el('h3', { text: 'Copier le câblage et les objets' }),
    el('p', { text: 'Fils internes copiés · ' + inside + ' · Entrées conservées · ' + kept + ' · Sorties non copiées · ' + dropped }),
    el('ul', {}, ...Array.from(result.ids, ([from, to]) => el('li', { text: names.get(from) + ' → ' + names.get(to) }))),
    el('p', { text: 'Décalage de 25 cm sur X et Z. Les ressources du niveau restent partagées.' }),
    local.refusal ? el('p', { text: 'Copie des réactions impossible · ' + local.refusal }) : '',
    local.included?.length ? el('label', {}, include, ' Copier les réactions locales · ' + local.included.join(', ')) : '',
    local.skipped?.length ? el('p', { text: 'Réactions hors périmètre, non copiées · ' + local.skipped.join(', ') }) : '',
    button('Annuler', {}, () => dialog.close()),
    button('Confirmer la copie', {}, () => { dialog.close(); apply(include.checked && local.room ? { ...result, room: local.room } : result); }));
  root.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
