import type { IconName } from '../icons';
import { button, el, glyph, iconButton, iconNode } from './reaction-dom';
import { searchKey, wordFilter } from './search-words';

/** What an item can be told to do or to say: « Ouvrir », « est actionné ». */
export interface PickOption { readonly key: string; readonly label: string; readonly group?: string; act(): void }
/** A thing to choose: an object, a memory, an action without object. */
export interface PickItem {
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  readonly icon: IconName;
  readonly family?: string;
  /** Why it cannot be chosen here: shown in the place of its hint. */
  readonly refusal?: string | undefined;
  /** In another room of the plan: behind « Montrer aussi », found by the search as the others. */
  readonly far?: boolean;
  /** Chosen at once; else `options` are shown beside it. */
  act?(): void;
  options?(): readonly PickOption[];
  /** What the search offers when it is more than `options`. */
  searched?(): readonly PickOption[];
  /** The words before an option in the results of the search (its label by default). */
  readonly short?: string;
}
export interface PickGroup { readonly id: string; readonly label: string; readonly icon: IconName; readonly items: readonly PickItem[] }
export interface PickerView {
  /** The list the choice goes in. */
  readonly key: string;
  readonly title: string;
  /** « Chercher une action ». */
  readonly searchLabel: string;
  readonly placeholder: string;
  readonly nothing: string;
  /** The questions of the two steps. */
  readonly what: string;
  readonly which: string;
  readonly groups: readonly PickGroup[];
  /** First of all: the object selected in the view. */
  readonly first?: PickItem | undefined;
  /** The item already chosen (the picker drawn again, the object shown in the 3D view). */
  readonly chosen?: string | undefined;
  choose(id: string): void;
  close(): void;
  report(text: string): void;
  /** « ⌖ Montrer dans la 3D ». */
  readonly point?: { readonly on: boolean; run(): void };
}

/** Beyond this many results the words are not precise enough to choose from. */
const RESULTS = 60;

/**
 * ORCH-CLAIR (docs/174, greg 2026-12-24: « la difficulté à sélectionner les actions et
 * déclencheurs »): one way to choose a trigger, a condition or an action, in two steps — which
 * thing, then what it does — with the families at the left and one search over both steps.
 */
export function choicePicker(view: PickerView): HTMLElement {
  const menu = el('li', { class: 'rx-picker', role: 'menu', 'aria-label': view.title, 'data-rx-picker': view.key });
  const search = el('input', { type: 'search', placeholder: view.placeholder, 'aria-label': view.searchLabel, 'data-rx-pick-search': '' });
  menu.append(el('div', { class: 'rx-picker-head' }, el('strong', { text: view.title }), search,
    iconButton('close', 'Fermer', { 'data-rx-picker-close': '' }, view.close)));

  const rail = el('nav', { class: 'rx-picker-rail', 'aria-label': 'Familles' });
  const things = el('div', { class: 'rx-picker-things' });
  const side = el('div', { class: 'rx-picker-options', 'data-rx-pick-options': '' });
  const found = el('div', { class: 'rx-picker-found', hidden: '' });
  const message = el('output');

  const row = (item: PickItem) => {
    const node = button('', { role: 'menuitem', class: 'rx-pick', 'data-rx-pick': item.id, ...(item.refusal ? { 'aria-disabled': 'true' } : {}) });
    node.append(glyph(item.icon, item.family), el('span', {}, el('strong', { text: item.label }), el('small', { text: item.refusal ?? item.hint ?? '' })));
    if (!item.act) node.append(el('span', { class: 'rx-pick-more', 'aria-hidden': 'true', text: '›' }));
    node.onclick = () => {
      if (item.refusal) return view.report(`« ${item.label} » : ${item.refusal}.`);
      if (item.act) return item.act();
      view.choose(item.id);
      open(item, true);
    };
    return node;
  };
  /** The second step: what the chosen thing does. */
  function open(item: PickItem | undefined, focus = false) {
    for (const node of menu.querySelectorAll<HTMLElement>('[data-rx-pick]')) node.toggleAttribute('data-picked', !!item && node.dataset.rxPick === item.id);
    side.replaceChildren(el('h6', { text: view.which }));
    if (!item) { side.append(el('p', { class: 'rx-hint', text: 'Choisissez d’abord à gauche.' })); return; }
    side.append(el('p', { class: 'rx-picker-chosen' }, glyph(item.icon, item.family), item.label));
    let group: string | undefined;
    for (const option of item.options?.() ?? []) {
      if (option.group !== group) { group = option.group; if (group) side.append(el('p', { class: 'rx-picker-sub', text: group })); }
      side.append(button(option.label, { role: 'menuitem', class: 'rx-pick-option', 'data-rx-option': option.key }, option.act));
    }
    if (focus) side.querySelector<HTMLElement>('[data-rx-option]')?.focus();
  }

  const sections: { readonly box: HTMLElement; readonly rows: { readonly node: HTMLElement; readonly words: string; readonly item: PickItem }[]; readonly more: HTMLElement | undefined }[] = [];
  things.append(el('h6', { text: view.what }));
  if (view.point) {
    const node = button('Montrer l’objet dans la vue 3D', { class: 'rx-picker-point has-icon', 'aria-pressed': String(view.point.on), 'data-rx-pick-point': '',
      title: 'Cliquez ici, puis sur l’objet dans la vue 3D, le plan ou l’arborescence (Échap annule)' }, view.point.run);
    node.prepend(iconNode('pointer'));
    things.append(node);
  }
  if (view.first) { const node = row(view.first); node.classList.add('rx-pick-selection'); things.append(node); }
  for (const group of view.groups) {
    if (!group.items.length) continue;
    const box = el('section', { class: 'rx-picker-group', 'data-rx-pick-group': group.id }, el('h6', { text: group.label }));
    const rows = group.items.map(item => ({ node: row(item), item, words: searchKey(`${group.label} ${item.label} ${item.hint ?? ''}`) }));
    const near = rows.filter(({ item }) => !item.far), far = rows.filter(({ item }) => item.far);
    let more: HTMLElement | undefined;
    box.append(...near.map(({ node }) => node));
    if (far.length && near.length) {
      const rest = el('div', { class: 'rx-picker-far', hidden: '' }, ...far.map(({ node }) => node));
      more = button(`Montrer aussi les autres pièces (${far.length})`, { class: 'rx-picker-more', 'data-rx-pick-far': '' }, () => { rest.hidden = false; more!.remove(); });
      box.append(rest, more);
    } else box.append(...far.map(({ node }) => node));
    things.append(box);
    sections.push({ box, rows, more });
    const jump = button(group.label, { class: 'rx-picker-family has-icon', 'data-rx-pick-family': group.id }, () => {
      if (search.value) { search.value = ''; filter(); }
      things.scrollTop += box.getBoundingClientRect().top - things.getBoundingClientRect().top - 4;
      box.querySelector<HTMLElement>('[data-rx-pick]')?.focus({ preventScroll: true });
    });
    jump.prepend(iconNode(group.icon));
    rail.append(jump);
  }

  function filter() {
    const words = search.value.trim();
    const match = wordFilter(search.value);
    menu.toggleAttribute('data-searching', !!words);
    found.replaceChildren();
    let shown = 0;
    for (const { box, rows, more } of sections) {
      let any = false;
      for (const { node, words: key, item } of rows) {
        node.hidden = !!words && !match(key);
        if (!node.hidden) { any = true; shown++; }
        // A thing and what it does in one go: « ouvrir porte ».
        if (!words || item.refusal || !item.options || found.childElementCount >= RESULTS) continue;
        for (const option of (item.searched ?? item.options)()) {
          const text = `${item.short ?? item.label} · ${option.label}`;
          if (found.childElementCount < RESULTS && !match(key) && match(searchKey(text))) found.append(button(text, { role: 'menuitem', class: 'rx-pick rx-pick-found', 'data-rx-pick': 'specific' }, option.act));
        }
      }
      box.hidden = !any;
      const rest = box.querySelector<HTMLElement>('.rx-picker-far');
      if (rest && more) { rest.hidden = !words && more.isConnected; more.hidden = !!words; }
    }
    found.hidden = !found.childElementCount;
    message.textContent = words && !shown && found.hidden ? view.nothing : '';
  }
  search.oninput = filter;
  things.append(found, message);
  menu.append(el('div', { class: 'rx-picker-body' }, rail, things, side));

  const all = [...view.first ? [view.first] : [], ...view.groups.flatMap(group => group.items)];
  open(all.find(item => item.id === view.chosen && !item.act && !item.refusal));

  menu.onkeydown = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); view.close(); return; }
    const target = document.activeElement as HTMLElement;
    if (event.key === 'ArrowLeft' && side.contains(target)) { event.preventDefault(); menu.querySelector<HTMLElement>('[data-picked]')?.focus(); return; }
    if (event.key === 'Enter' && target === search) { event.preventDefault(); if (search.value.trim()) visible(things)[0]?.click(); return; }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const items = visible(side.contains(target) ? side : things);
    if (!items.length) return;
    const at = items.indexOf(target as HTMLButtonElement), step = event.key === 'ArrowDown' ? 1 : -1;
    items[at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length]?.focus();
    event.preventDefault();
  };
  return menu;
}
const visible = (box: HTMLElement) => [...box.querySelectorAll<HTMLButtonElement>('[data-rx-pick], [data-rx-option]')].filter(node => node.getClientRects().length);
