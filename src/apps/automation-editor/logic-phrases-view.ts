import { logicSystemTitles, type LevelLogic, type LogicLine, type LogicSystem } from '../../content/level-logic';
import { openKey, phraseGroups, phraseWarnings, type LogicPhrase } from '../../content/logic-phrases';
import { sentenceParts } from '../../content/reaction-words';
import type { Room } from '../../content/room';
import { button, el } from './reaction-dom';
import { searchKey, wordFilter } from './search-words';

export interface PhrasesHost {
  open(line: LogicLine): void;
  /** The card shown goes away. */
  close(): void;
  /** Called when a filter changes: the list is drawn again. */
  redraw(): void;
  /** The line under the pointer or the keyboard; none: no longer any. */
  light(line?: LogicLine): void;
}
export interface PhrasesView {
  readonly room: Room;
  readonly logic: LevelLogic;
  /** The lines of the part of the level shown. */
  readonly lines: readonly LogicLine[];
  readonly pieces: readonly { readonly id: string; readonly label: string }[];
  pieceOf(entity: string): string | undefined;
  /** One room, puzzle or sheet: every section open. */
  readonly narrow: boolean;
  readonly selected?: { readonly id: string; readonly label: string } | undefined;
  readonly card?: { readonly slot: HTMLElement; readonly key: string | undefined } | undefined;
}

/** On arrival, the rooms open until this many sentences are shown; the others wait under their count. */
const OPEN_ROWS = 14;
/** What does not start by « Quand »: the values, messages and movements the chains share. */
const PARTS: readonly LogicSystem[] = ['memory', 'message', 'dialogue', 'terminal', 'animation', 'objective', 'builtin'];

/** Puts `wanted` in `host` in that order, without touching a node already at its place (the card keeps its focus). */
function arrange(host: HTMLElement, wanted: readonly HTMLElement[]) {
  const keep = new Set<Node>(wanted);
  for (const node of [...host.childNodes]) if (!keep.has(node)) node.remove();
  let next = host.firstChild;
  for (const node of wanted) {
    if (node === next) next = next.nextSibling;
    else host.insertBefore(node, next);
  }
}
const named = (text: string) => sentenceParts(text).map(part => part.name === undefined ? part.text : el('b', { text: part.name }));

/**
 * ORCH-CLAIR (docs/174, greg 2026-12-24): what « Orchestrer » shows on arrival. One sentence per
 * chain, « Quand … → … », by room of the plan; the one clicked opens its settings under it.
 */
export function mountPhrases(root: HTMLElement, host: PhrasesHost) {
  const search = el('input', { type: 'search', placeholder: 'Chercher un objet, une action, un texte…', 'aria-label': 'Chercher dans les phrases', 'data-phrase-search': '' });
  const all = button('', { 'data-phrase-filter': 'all' }, () => { check = near = false; host.redraw(); });
  const checks = button('', { 'data-phrase-filter': 'check', title: 'Ce qui semble inachevé ou contradictoire' }, () => { check = !check; host.redraw(); });
  const object = button('', { 'data-phrase-filter': 'object', title: 'Seulement ce qui nomme l’objet choisi dans la vue 3D' }, () => { near = !near; host.redraw(); });
  const list = el('div', { class: 'phrase-list', 'data-phrase-list': '' });
  const element = el('section', { class: 'phrases', 'data-phrases': '', 'aria-label': 'La logique du niveau, en phrases', hidden: '' }, el('div', { class: 'phrase-bar' }, all, checks, object, search), list);
  root.append(element);
  let check = false, near = false;
  const folded = new Map<string, boolean>();
  const sections = new Map<string, HTMLDetailsElement>();
  const rows = new Map<string, HTMLButtonElement>();
  /** The line whose card has been brought in sight. */
  let written: string | undefined;
  search.oninput = () => host.redraw();

  function fillRow(row: HTMLButtonElement, phrase: LogicPhrase, open: boolean, mine: boolean) {
    const { line } = phrase;
    row.setAttribute('aria-expanded', String(open));
    row.toggleAttribute('data-off', !!line.off);
    row.toggleAttribute('data-near', mine);
    row.dataset.lead = phrase.lead === 'Quand' ? 'when' : 'while';
    row.onclick = () => (row.getAttribute('aria-expanded') === 'true' ? host.close() : host.open(line));
    const name = line.system === 'reaction' ? (line.group ? `${line.group} · ` : '') + line.label : 'Lien d’état';
    const does = el('span', { class: 'phrase-do' }, el('i', { text: '→ ' }));
    phrase.does.forEach((text, index) => does.append(index ? ', puis ' : '', ...named(text)));
    if (phrase.more) does.append(` … et ${phrase.more} autre${phrase.more > 1 ? 's' : ''}`);
    row.replaceChildren(el('small', { class: 'phrase-name', text: name }),
      el('span', { class: 'phrase-when' }, el('i', { text: phrase.lead + ' ' }), ...named(phrase.when),
        phrase.only ? el('span', { class: 'phrase-only' }, el('i', { text: ', seulement si ' }), ...named(phrase.only)) : undefined),
      does,
      el('span', { class: 'phrase-tags' }, phrase.once ? el('em', { text: '1 fois', title: 'Une seule fois par partie' }) : undefined, line.off ? el('em', { text: 'Désactivée' }) : undefined));
    for (const text of phrase.warnings) row.append(el('span', { class: 'phrase-warning', text: '⚠ ' + text }));
  }
  function section(id: string, title: string, count: string, warned: number, open: boolean, fixed: boolean) {
    let box = sections.get(id);
    if (!box) {
      box = el('details', { class: 'phrase-section', 'data-phrase-section': id }, el('summary'), el('div', { class: 'phrase-rows' }));
      sections.set(id, box);
    }
    const summary = box.querySelector('summary')!;
    summary.replaceChildren(el('strong', { text: title }), el('small', { text: count }), warned ? el('small', { class: 'phrase-warned', text: `⚠ ${warned}` }) : '');
    // A click comes before the fold turns: what is remembered is the state it goes to.
    // Only a click of the author is remembered, not what a search or a card opens.
    summary.onclick = () => { if (!fixed) folded.set(id, !box!.open); };
    box.open = open;
    return box;
  }
  const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

  /** What each row on screen says, to light its objects in the 3D view (ORCH-ÉCLAIR). */
  let said = new Map<string, LogicLine>();
  const rowOf = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('[data-phrase], [data-phrase-part]') ?? undefined : undefined);
  const lineOf = (row?: HTMLElement) => row && said.get(row.dataset.phrase ?? row.dataset.phrasePart!);
  // A finger has no hover: it opens the line, nothing else.
  list.addEventListener('pointerover', event => { if (event.pointerType !== 'touch') host.light(lineOf(rowOf(event.target))); });
  list.addEventListener('pointerleave', () => host.light());
  list.addEventListener('focusin', event => { if (event.target instanceof Element && event.target.matches(':focus-visible')) host.light(lineOf(rowOf(event.target))); });
  list.addEventListener('focusout', () => { if (!list.matches(':hover')) host.light(); });

  list.addEventListener('keydown', event => {
    if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || !(event.target instanceof HTMLElement) || !event.target.matches('[data-phrase], [data-phrase-part]')) return;
    const shown = [...list.querySelectorAll<HTMLElement>('[data-phrase], [data-phrase-part]')].filter(node => node.getClientRects().length);
    const next = shown[shown.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
  });

  return {
    element,
    search,
    /** Another part of the level: the filters of the last one would hide it. */
    clear() { search.value = ''; check = near = false; },
    /** Only what names the object chosen in the view. */
    about() { search.value = ''; check = false; near = true; host.redraw(); },
    draw(view: PhrasesView) {
      const { room, logic, selected, card } = view;
      said = new Map(view.lines.map(line => [`${line.system}:${line.key}`, line]));
      const typing = card && document.activeElement instanceof HTMLElement && card.slot.contains(document.activeElement) ? document.activeElement : undefined;
      const found = phraseWarnings(room, logic);
      const chains = view.lines.filter(line => line.system === 'reaction' || line.system === 'rule');
      const about = selected ? view.lines.filter(line => line.objects.has(selected.id)) : [];
      const orphans = view.narrow ? [] : logic.warnings.filter(item => { const key = openKey(item.open); return !key || !(key.startsWith('reaction:') || key.startsWith('rule:')); });
      const warned = chains.filter(line => found.has(`${line.system}:${line.key}`)).length + orphans.length;
      if (!warned) check = false;
      if (!about.length) near = false;
      const words = search.value.trim();
      const match = wordFilter(words);
      const names = new Map(room.entities.map(item => [item.id, item.label]));
      const matches = (line: LogicLine) => match(searchKey([line.label, line.detail, line.group ?? '', ...[...line.objects.keys()].map(id => names.get(id) ?? '')].join(' ')));
      const shown = (line: LogicLine) => (!near || line.objects.has(selected!.id)) && (!words || matches(line));
      const filtering = !!words || check || near;
      all.textContent = `Toutes ${chains.length}`;
      checks.textContent = `⚠ À vérifier ${warned}`;
      checks.hidden = !warned;
      object.textContent = selected ? `« ${selected.label} » ${about.length}` : '';
      object.hidden = !about.length;
      all.setAttribute('aria-pressed', String(!check && !near));
      checks.setAttribute('aria-pressed', String(check));
      object.setAttribute('aria-pressed', String(near));

      const wanted: HTMLElement[] = [];
      let placed = false;
      const groups = phraseGroups(room, chains.filter(line => shown(line) && (!check || found.has(`${line.system}:${line.key}`))), view.pieces, view.pieceOf, found);
      let count = 0;
      const alive = new Set<string>();
      for (const group of groups) {
        const holds = !!card && group.phrases.some(phrase => phrase.key === card.key);
        const fits = !count || count + group.phrases.length <= OPEN_ROWS;
        if (fits) count += group.phrases.length;
        const fixed = filtering || view.narrow || holds;
        const box = section('piece:' + group.id, group.label, plural(group.phrases.length, 'réaction'), group.phrases.filter(phrase => phrase.warnings.length).length, fixed || (folded.get('piece:' + group.id) ?? fits), fixed);
        const inside: HTMLElement[] = [];
        for (const phrase of group.phrases) {
          let row = rows.get(phrase.key);
          if (!row) rows.set(phrase.key, row = button('', { class: 'phrase', 'data-phrase': phrase.key }));
          alive.add(phrase.key);
          const open = card?.key === phrase.key;
          fillRow(row, phrase, open, !!selected && phrase.line.objects.has(selected.id));
          inside.push(row);
          if (open) { inside.push(card.slot); placed = true; }
        }
        arrange(box.querySelector<HTMLElement>('.phrase-rows')!, inside);
        wanted.push(box);
      }
      for (const key of [...rows.keys()]) if (!alive.has(key)) rows.delete(key);
      if (check && orphans.length) {
        const box = section('orphans', 'Ailleurs dans le niveau', String(orphans.length), 0, true, true);
        arrange(box.querySelector<HTMLElement>('.phrase-rows')!, orphans.map(item => button('⚠ ' + item.text, { class: 'phrase-part', 'data-phrase-check': '' }, item.open ? () => {
          const key = openKey(item.open);
          const line = logic.sections.flatMap(part => part.lines).find(part => `${part.system}:${part.key}` === key);
          host.open(line ?? { system: 'objective', key: '', label: '', detail: '', objects: new Map(), memories: new Set(), messages: new Set(), open: item.open! });
        } : undefined)));
        wanted.push(box);
      }
      // Nothing hidden (greg 2026-12-14): the rest of the logic, one line per family.
      if (!check) for (const system of PARTS) {
        const lines = view.lines.filter(line => line.system === system && shown(line));
        if (!lines.length) continue;
        const holds = !!card && lines.some(line => `${line.system}:${line.key}` === card.key);
        const id = 'part:' + system;
        const fixed = !!words || near || holds;
        const box = section(id, system === 'builtin' ? 'Mécanismes automatiques des objets' : logicSystemTitles[system], String(lines.length), 0, fixed || (folded.get(id) ?? (system === 'builtin' && !chains.length)), fixed);
        box.dataset.part = system;
        const inside: HTMLElement[] = [];
        for (const line of lines) {
          const key = `${line.system}:${line.key}`;
          const open = card?.key === key;
          const node = button('', { class: 'phrase-part', 'data-phrase-part': key, 'aria-expanded': String(open) }, () => (open ? host.close() : host.open(line)));
          node.append(el('strong', { text: line.label }), el('span', { text: line.detail }));
          inside.push(node);
          if (open) { inside.push(card.slot); placed = true; }
        }
        arrange(box.querySelector<HTMLElement>('.phrase-rows')!, inside);
        wanted.push(box);
      }
      // A card no sentence stands for (a new state link, a filter that hides its line): above the list.
      if (card && !placed) wanted.unshift(card.slot);
      if (!wanted.length) wanted.push(el('p', { class: 'phrase-empty', text: words ? 'Aucune phrase ne correspond à la recherche.' : 'Aucune réaction ici. « + Quand… faire… » en écrit une.' }));
      arrange(list, wanted);
      // The card changed place (its line has just been written): the field being filled keeps the keyboard.
      if (typing && document.activeElement !== typing && typing.isConnected) typing.focus({ preventScroll: true });
      if (!card) written = undefined;
      else if (placed && card.key !== written) {
        const row = rows.get(card.key!) ?? card.slot;
        // Under the bar of the filters; a card that is already in sight does not jump.
        const box = card.slot.getBoundingClientRect();
        if (box.bottom > root.getBoundingClientRect().bottom || row.getBoundingClientRect().top < root.getBoundingClientRect().top) row.scrollIntoView({ block: 'start' });
        written = card.key;
      }
    },
  };
}
