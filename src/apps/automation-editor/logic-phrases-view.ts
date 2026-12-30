import { logicSystemTitles, type LevelLogic, type LogicLine, type LogicRole, type LogicSystem } from '../../content/level-logic';
import { capital, LONE_STORY, openKey, phraseGroups, phraseStories, phraseWarnings, type LogicPhrase, type PhraseStory, type SpokenLine } from '../../content/logic-phrases';
import { sentenceParts } from '../../content/reaction-words';
import type { Room } from '../../content/room';
import { onNodeHover } from './node-hover';
import { button, el } from './reaction-dom';
import { searchKey, wordFilter } from './search-words';

export interface PhrasesHost {
  open(line: LogicLine): void;
  /** The card shown goes away. */
  close(): void;
  /** Called when a filter changes: the list is drawn again. */
  redraw(): void;
  /** The line under the pointer or the keyboard; none: no longer any. */
  light(line?: SpokenLine): void;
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
  /** The whole level or one room: its sentences may be shown as cards (ORCH-GLOBAL). */
  readonly cards: boolean;
  readonly selected?: { readonly id: string; readonly label: string } | undefined;
  readonly card?: { readonly slot: HTMLElement; readonly key: string | undefined } | undefined;
}

/** On arrival, the rooms open until this many sentences are shown; the others wait under their count. */
const OPEN_ROWS = 14;
/** Up to this many sentences, they are all shown: cards would only add a click. */
const FEW = 8;
/** Names said on each side of a card; the others are counted. */
const SAID_NAMES = 2;
/** Up to this many sentences that stand alone: shown as they are, a card « Autres » would only hide them. */
const FEW_ALONE = 3;
const direct = (item: PhraseStory) => item.id === LONE_STORY && item.phrases.length <= FEW_ALONE;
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
  const grouped = button('Par groupe', { 'data-phrase-filter': 'stories', title: 'Une carte par énigme, personnage ou objet : ce qui la lance → ce qui se passe' }, () => { flat = check = near = false; story = undefined; search.value = ''; host.redraw(); });
  const all = button('', { 'data-phrase-filter': 'all', title: 'Toutes les phrases, les unes sous les autres' }, () => { flat = true; check = near = false; story = undefined; host.redraw(); });
  const checks = button('', { 'data-phrase-filter': 'check', title: 'Ce qui semble inachevé ou contradictoire' }, () => { check = !check; host.redraw(); });
  const object = button('', { 'data-phrase-filter': 'object', title: 'Seulement ce qui nomme l’objet choisi dans la vue 3D' }, () => { near = !near; host.redraw(); });
  const list = el('div', { class: 'phrase-list', 'data-phrase-list': '' });
  const element = el('section', { class: 'phrases', 'data-phrases': '', 'aria-label': 'La logique du niveau, en phrases', hidden: '' }, el('div', { class: 'phrase-bar' }, grouped, all, checks, object, search), list);
  root.append(element);
  let check = false, near = false, flat = false;
  /** The card opened: its room and its story. */
  let story: { readonly piece: string; readonly id: string } | undefined;
  /** The card opened is on screen: a filter shows the sentences of all of them. */
  let seen = false;
  /** What the cards now show, for the summary. */
  let told: readonly { readonly piece: string; readonly stories: readonly PhraseStory[] }[] = [];
  const back = button('', { class: 'story-back', 'data-story-back': '' }, () => { host.close(); story = undefined; host.redraw(); });
  const storyTitle = el('strong');
  const storyHead = el('div', { class: 'story-head', 'data-story-head': '' }, back, storyTitle);
  const folded = new Map<string, boolean>();
  const sections = new Map<string, HTMLDetailsElement>();
  const rows = new Map<string, HTMLButtonElement>();
  /** The line whose card has been brought in sight. */
  let written: string | undefined;
  search.oninput = () => host.redraw();

  function fillRow(row: HTMLButtonElement, phrase: LogicPhrase, open: boolean, mine: boolean, title?: string) {
    const { line } = phrase;
    row.setAttribute('aria-expanded', String(open));
    row.toggleAttribute('data-off', !!line.off);
    row.toggleAttribute('data-near', mine);
    row.dataset.lead = phrase.lead === 'Quand' ? 'when' : 'while';
    row.onclick = () => (row.getAttribute('aria-expanded') === 'true' ? host.close() : host.open(line));
    // Its group is said once: by the title of the card opened, by the name itself (« ZIA : … »), or in front.
    const own = line.group && line.label.toLowerCase().startsWith(line.group.toLowerCase() + ' : ') ? line.label.slice(line.group.length + 3) : line.label;
    const name = line.system !== 'reaction' ? 'Lien d’état' : line.group && line.group === title ? capital(own) : (line.group ? `${line.group} · ` : '') + capital(own);
    const does = el('span', { class: 'phrase-do' }, el('i', { text: '→ ' }));
    phrase.does.forEach((text, index) => does.append(index ? ', puis ' : '', ...named(text)));
    if (phrase.more) does.append(` … et ${phrase.more} autre${phrase.more > 1 ? 's' : ''}`);
    row.replaceChildren(phrase.unnamed ? '' : el('small', { class: 'phrase-name', text: name }),
      el('span', { class: 'phrase-when' }, el('i', { text: phrase.lead + ' ' }), ...named(phrase.when),
        phrase.only ? el('span', { class: 'phrase-only' }, el('i', { text: ', seulement si ' }), ...named(phrase.only)) : undefined),
      does,
      el('span', { class: 'phrase-tags' }, phrase.once ? el('em', { text: '1 fois', title: 'Une seule fois par partie' }) : undefined, line.off ? el('em', { text: 'Désactivée' }) : undefined));
    // Under its own sentence, a check does not say its name again.
    const subject = `« ${line.label} »`;
    for (const text of phrase.warnings) row.append(el('span', { class: 'phrase-warning', text: '⚠ ' + (text.startsWith(subject) ? capital(text.slice(subject.length).replace(/^\s*:?\s*/, '')) : text) }));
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

  function names(list: readonly string[], kind: string) {
    const said = list.slice(0, SAID_NAMES).join(', ') + (list.length > SAID_NAMES ? ` +${list.length - SAID_NAMES}` : '');
    return el('span', { class: kind, title: list.join(', '), text: said });
  }
  function storyCard(piece: string, item: PhraseStory) {
    const warned = item.phrases.filter(phrase => phrase.warnings.length).length;
    const node = button('', { class: 'story', 'data-story': `${piece}/${item.id}` }, () => { story = { piece, id: item.id }; host.redraw(); root.scrollTop = 0; back.focus({ preventScroll: true }); });
    node.append(el('span', { class: 'story-name' }, el('strong', { text: item.label }), warned ? el('small', { class: 'phrase-warned', text: `⚠ ${warned}` }) : undefined, el('small', { text: plural(item.phrases.length, 'phrase') })),
      el('span', { class: 'story-flow' }, names(item.starts, 'story-when'), el('i', { text: '→' }), names(item.effects, 'story-do')));
    return node;
  }

  /** What each row on screen says, to light its objects in the 3D view (ORCH-ÉCLAIR). */
  let said = new Map<string, LogicLine>();
  const rowOf = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('[data-phrase], [data-phrase-part]') ?? undefined : undefined);
  const lineOf = (row?: HTMLElement) => row && said.get(row.dataset.phrase ?? row.dataset.phrasePart!);
  /** A card lights the objects of all its sentences (docs/239). */
  const storyOf = (target: EventTarget | null): SpokenLine | undefined => {
    const key = target instanceof Element ? target.closest<HTMLElement>('[data-story]')?.dataset.story : undefined;
    const item = key === undefined ? undefined : told.flatMap(({ piece, stories }) => stories.filter(one => `${piece}/${one.id}` === key))[0];
    if (!item) return undefined;
    const objects = new Map<string, Set<LogicRole>>();
    for (const phrase of item.phrases) for (const [id, roles] of phrase.line.objects) objects.set(id, new Set([...objects.get(id) ?? [], ...roles]));
    return { system: 'story', key: key!, objects };
  };
  onNodeHover(list, target => host.light(lineOf(rowOf(target ?? null)) ?? storyOf(target ?? null)));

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
    clear() { search.value = ''; check = near = false; story = undefined; },
    /** The stories of a room, for the summary; none when its sentences are few. */
    stories: (piece: string) => told.find(item => item.piece === piece)?.stories.filter(item => !direct(item)) ?? [],
    get story() { return seen ? story : undefined; },
    openStory(piece: string, id: string) { search.value = ''; check = near = flat = false; story = { piece, id }; host.redraw(); },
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
      const cards = view.cards && chains.length > FEW;
      const every = cards ? phraseGroups(room, chains, view.pieces, view.pieceOf, found) : [];
      told = every.map(group => ({ piece: group.id, stories: phraseStories(room, group.phrases) }));
      const whole = !cards || flat || filtering;
      // The settings opened (a reaction just written, a line of the checks) stand in their story.
      if (!whole && card?.key !== undefined) for (const { piece, stories } of told) {
        const holds = stories.find(item => item.phrases.some(phrase => phrase.key === card.key));
        if (holds) story = direct(holds) ? undefined : { piece, id: holds.id };
      }
      const opened = whole ? undefined : told.find(item => item.piece === story?.piece)?.stories.find(item => item.id === story!.id);
      if (!whole && !opened) story = undefined;
      seen = !!opened;
      const inStory = opened && new Set(opened.phrases.map(phrase => phrase.key));
      all.textContent = `${cards ? 'Toutes les phrases' : 'Toutes'} ${chains.length}`;
      grouped.hidden = !cards;
      grouped.setAttribute('aria-pressed', String(!whole));
      checks.textContent = `⚠ À vérifier ${warned}`;
      checks.hidden = !warned;
      object.textContent = selected ? `« ${selected.label} » ${about.length}` : '';
      object.hidden = !about.length;
      all.setAttribute('aria-pressed', String(whole && !check && !near));
      checks.setAttribute('aria-pressed', String(check));
      object.setAttribute('aria-pressed', String(near));

      const wanted: HTMLElement[] = [];
      let placed = false;
      if (opened) {
        const room = view.pieces.find(piece => piece.id === story!.piece)?.label ?? 'Tout le niveau';
        back.textContent = `‹ ${room}`;
        back.title = `Revenir aux groupes : ${room}`;
        storyTitle.textContent = opened.label;
        wanted.push(storyHead);
      }
      const groups = phraseGroups(room, chains.filter(line => shown(line) && (!inStory || inStory.has(`${line.system}:${line.key}`)) && (!check || found.has(`${line.system}:${line.key}`))), view.pieces, view.pieceOf, found);
      let count = 0;
      const alive = new Set<string>();
      for (const group of groups) {
        const holds = !!card && group.phrases.some(phrase => phrase.key === card.key);
        const stories = !whole && !opened ? told.find(item => item.piece === group.id)!.stories : undefined;
        const fits = !!stories || !count || count + group.phrases.length <= OPEN_ROWS;
        if (fits) count += group.phrases.length;
        const fixed = filtering || view.narrow || holds || !!opened;
        const box = section('piece:' + group.id, group.label, plural(group.phrases.length, 'phrase'), group.phrases.filter(phrase => phrase.warnings.length).length, fixed || (folded.get('piece:' + group.id) ?? fits), fixed);
        box.toggleAttribute('data-story-open', !!opened);
        const inside: HTMLElement[] = [];
        const carded = stories?.filter(item => !direct(item)) ?? [];
        if (carded.length) inside.push(el('div', { class: 'stories' }, ...carded.map(item => storyCard(group.id, item))));
        for (const phrase of stories ? stories.filter(direct).flatMap(item => item.phrases) : group.phrases) {
          let row = rows.get(phrase.key);
          if (!row) rows.set(phrase.key, row = button('', { class: 'phrase', 'data-phrase': phrase.key }));
          alive.add(phrase.key);
          const open = card?.key === phrase.key;
          fillRow(row, phrase, open, !!selected && phrase.line.objects.has(selected.id), opened?.label);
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
      if (!check && !opened) for (const system of PARTS) {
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
      if (card && !placed) wanted.splice(opened ? 1 : 0, 0, card.slot);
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
