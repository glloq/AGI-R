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
