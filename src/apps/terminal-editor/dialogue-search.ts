import type { Dialogue, DialogueNode } from '../../content/dialogues';
import type { Room } from '../../content/room';
import { normalizeWords } from '../../content/zia-answers';
import { nodeText } from './dialogue-node-view';
import { badge, calledNode, lookOf } from './dialogue-shapes';
import { button, h, keyed } from './dom';

/**
 * ZIA-CHERCHE-1 (docs/226, greg 2026-12-28): find a node of a conversation by a word, and the panel
 * of several nodes chosen together. The graph gives the gestures; nothing here changes the level.
 */

/** Everything written on a node: its name, its words, its answers and what they listen for or send. */
const written = (room: Room, dialogue: Dialogue, node: DialogueNode) => {
  const { full, rows } = nodeText(room, dialogue, node);
  return normalizeWords([calledNode(dialogue, node.id), node.id, full, ...rows.flatMap(({ out, detail }) => [out.label, detail ?? '', out.send ?? ''])].join(' '));
};

/** The nodes that hold every word of `query` (small letters, no accents; the start of a word is enough). */
export function findNodes(room: Room, dialogue: Dialogue, query: string): string[] {
  const words = normalizeWords(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  return dialogue.nodes.filter(node => {
    const text = ` ${written(room, dialogue, node)}`;
    return words.every(word => text.includes(` ${word}`));
  }).map(node => node.id);
}

export interface SearchHost {
  readonly words: string;
  /** The node chosen now: « suivant » goes on from it. */
  readonly chosen: string | undefined;
  order(a: string, b: string): number;
  typed(words: string): void;
  /** Lights the nodes found, dims the others (undefined: no search). */
  mark(found: readonly string[] | undefined): void;
  reveal(id: string): void;
  choose(id: string): void;
  pick(ids: readonly string[]): void;
  open(dialogue: string, node: string): void;
  /** Gives the keyboard back to the graph. */
  leave(): void;
}

/** The other dialogues of the level offered under the search, at most. */
const ELSEWHERE = 4;

export function searchBar(room: Room, dialogue: Dialogue, host: SearchHost) {
  const field = keyed(h('input', { type: 'search', value: host.words, placeholder: 'Chercher un mot…', title: 'Chercher un nœud par un mot (Ctrl+F sur le graphe). Entrée : le suivant ; Maj + Entrée : celui d’avant ; Échap : fermer' }), 'dlg-search');
  field.setAttribute('aria-label', 'Chercher un nœud par un mot');
  field.dataset.dlgSearch = '';
  const count = h('span', { className: 'dlg-search-count' });
  count.dataset.dlgSearchCount = '';
  count.setAttribute('role', 'status');
  let found: string[] = [];
  const go = (step: 1 | -1) => {
    if (!found.length) return;
    const at = host.chosen === undefined ? -1 : found.indexOf(host.chosen);
    host.choose(found[at < 0 ? (step > 0 ? 0 : found.length - 1) : (at + step + found.length) % found.length]!);
  };
  const before = button('◀', () => go(-1), 'Celui d’avant (Maj + Entrée)', { dlgSearchBefore: '', termKey: 'dlg-search-before' });
  const next = button('▶', () => go(1), 'Le suivant (Entrée)', { dlgSearchNext: '', termKey: 'dlg-search-next' });
  const all = button('', () => host.pick(found), 'Choisir ensemble tous les nœuds trouvés, pour les déplacer ou les retirer', { dlgSearchPick: '' });
  const more = h('div', { className: 'dlg-search-more' });
  const element = h('div', { className: 'dlg-search', role: 'search' }, h('div', { className: 'dlg-search-row' }, field, count, before, next), more);

  const show = () => {
    const searching = Boolean(normalizeWords(field.value));
    found = findNodes(room, dialogue, field.value).sort(host.order);
    host.mark(searching ? found : undefined);
    const at = host.chosen === undefined ? -1 : found.indexOf(host.chosen);
    count.textContent = at < 0 ? String(found.length) : `${at + 1}/${found.length}`;
    count.title = `${found.length} nœud${found.length > 1 ? 's' : ''} trouvé${found.length > 1 ? 's' : ''}`;
    for (const part of [count, before, next]) part.hidden = !searching;
    before.disabled = next.disabled = !found.length;
    all.textContent = `Choisir les ${found.length}`;
    const others = searching
      ? (room.dialogues ?? []).filter(item => item.id !== dialogue.id).map(item => ({ item, nodes: findNodes(room, item, field.value) })).filter(({ nodes }) => nodes.length)
      : [];
    more.replaceChildren(
      ...(found.length > 1 ? [all] : []),
      ...(others.length ? ['Ailleurs :', ...others.slice(0, ELSEWHERE).map(({ item, nodes }) =>
        button(`${item.label} (${nodes.length})`, () => host.open(item.id, nodes[0]!), `Ouvrir « ${item.label} » sur le nœud trouvé`, { dlgSearchElsewhere: item.id }))] : []),
      ...(others.length > ELSEWHERE ? [`et ${others.length - ELSEWHERE} autres`] : []));
    more.hidden = !more.childNodes.length;
  };
  field.oninput = () => {
    host.typed(field.value);
    show();
    if (found[0]) host.reveal(found[0]);
  };
  field.onkeydown = event => {
    if (event.key === 'Enter') { event.preventDefault(); go(event.shiftKey ? -1 : 1); }
    if (event.key === 'Escape') {
      event.preventDefault();
      field.value = '';
      host.typed('');
      show();
      host.leave();
    }
  };
  show();
  return { element, focus: () => { field.focus(); field.select(); } };
}

/** Right column: the nodes chosen together, one click to keep only one, and what can be done with them. */
export function renderPicked(room: Room, dialogue: Dialogue, ids: readonly string[], host: { choose(ids: readonly string[]): void; remove(): void }) {
  const box = h('section', { className: 'dlg-inspector' });
  box.dataset.dlgPicked = String(ids.length);
  const list = h('ul', { className: 'dlg-picked-list' });
  for (const id of ids) {
    const node = dialogue.nodes.find(item => item.id === id)!;
    const words = nodeText(room, dialogue, node).full;
    const row = button('', () => host.choose([id]), `Ne garder que ce nœud\n${words}`, { dlgPickedNode: id });
    row.append(badge(lookOf(node)), h('span', { textContent: `${calledNode(dialogue, id)} · ${words}` }));
    list.append(h('li', {}, row));
  }
  box.append(
    h('h3', { textContent: `${ids.length} nœuds choisis` }),
    h('p', { className: 'term-hint', textContent: 'Glissez l’un d’eux dans le graphe : tous suivent. Maj + clic en ajoute ou en retire un.' }),
    h('div', { className: 'dlg-tool-group' },
      button(`🗑 Retirer les ${ids.length}`, host.remove, 'Retirer ces nœuds (Suppr) ; Annuler les remet. Le départ reste toujours', { dlgPickedRemove: '' }),
      button('Ne plus rien choisir', () => host.choose([]), 'Lâcher ces nœuds (Échap)', { dlgPickedNone: '' })),
    list);
  return box;
}
