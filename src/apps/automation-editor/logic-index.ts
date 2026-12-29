import { reactionGuide } from './reaction-guide';
import type { Reaction, Step, Trigger } from '../../content/reactions';
import { objectNames } from './presentation-index';
import { reactionShortcuts } from '../../content/reaction-words';
import { objectPorts } from './object-ports';
import type { Room } from '../../content/room';
import { filterLogic, logicRoleWords, objectLogic, type LevelLogic, type LogicLine, type LogicOpen, type LogicSystem } from '../../content/level-logic';
import type { IconName } from '../icons';
import { button, el, glyph } from './reaction-dom';
import { logicTabColours, nodeTab } from '../../content/logic-links';
import { planRoomGroups } from '../../content/room-groups';

/** What the page « Logique » needs from the atelier: the room, the selection, and where a line opens. */
export interface LogicIndexHost {
  room(): Room | undefined;
  index(room: Room): LevelLogic;
  wire(from: string, to: string, input: string): void;
  selected(): string | undefined;
  open(target: LogicOpen, keyboard?: boolean): void;
  /** A new reaction from the object selected: started by it, or commanding it. */
  create(mode: 'when' | 'do', chosen?: { readonly when?: Trigger; readonly step?: Step }): void;
  guided(room: Room, selectionId: string, reaction: Reaction): void;
}

const GROUP_KEY = 'agi-r-logic-group';

/** ORCH-6: the lines by piece of the plan (a line naming objects of two pieces shows in both); « Tout le niveau » first. */
function piecesOf(room: Room, lines: readonly LogicLine[]): [string, string, LogicLine[]][] {
  const groups = planRoomGroups(room)?.groups ?? [];
  const owner = new Map<string, string>();
  for (const group of groups) for (const id of group.members) owner.set(id, group.id);
  const bands = new Map<string, LogicLine[]>([['', []], ...groups.map(group => [group.id, []] as [string, LogicLine[]])]);
  for (const line of lines) {
    const places = new Set([...line.objects.keys()].map(id => owner.get(id)).filter((id): id is string => id !== undefined));
    if (!places.size) places.add('');
    for (const id of places) bands.get(id)?.push(line);
  }
  const titles = new Map(groups.map(group => [group.id, group.label]));
  return [...bands].filter(([, items]) => items.length).map(([id, items]) => [id, id ? titles.get(id)! : 'Tout le niveau', items]);
}

/** ORCH-2: up to this many lines, the list of « Logique » opens every family (it fits). */
const SHORT = 16;

export const systemIcons: Readonly<Record<LogicSystem, IconName>> = {
  builtin: 'sliders', reaction: 'bolt', rule: 'chain', animation: 'film', terminal: 'terminal', dialogue: 'message', memory: 'memory', message: 'message', objective: 'flag',
};
const systemHelp: Readonly<Record<LogicSystem, string>> = {
  builtin: 'Ce que les objets posés font seuls (pièges, plateformes, tremplins, convoyeurs, capsule). Réglé dans leur fiche de « Construire ».',
  reaction: 'Quand un événement : faire des actions. Écrites dans le graphe d’Orchestrer, avec « + Quand… faire… ».',
  rule: 'Tant qu’un état dure : un autre état. Les fils du graphe, d’un objet à l’autre.',
  animation: 'Écrites dans « Animer » : ce qu’elles bougent, et ce qui les lance.',
  terminal: 'Le programme du terminal du niveau, dans « ZIA » : ce qu’il écrit et envoie.',
  dialogue: 'Les dialogues dessinés dans « ZIA » : la réaction qui les lance, les messages que leurs réponses envoient.',
  memory: 'Les valeurs que réactions, terminal et objectifs se partagent.',
  message: 'Les signaux nommés : qui les envoie, qui les attend.',
  objective: 'Ce que le niveau attend du joueur (Réglages du niveau).',
};
const openWords: Readonly<Record<LogicOpen['at'], string>> = {
  reaction: 'Ouvrir la fiche de la réaction', memory: 'Ouvrir la fiche de la mémoire', rule: 'Ouvrir la règle',
  animation: 'Ouvrir l’animation dans « Animer »', terminal: 'Ouvrir le terminal dans « ZIA »', objectives: 'Ouvrir les objectifs du niveau',
  object: 'Régler l’objet dans « Construire »', character: 'Régler le personnage dans « Personnages »', dialogue: 'Ouvrir le dialogue dans « ZIA »',
  keywords: 'Ouvrir « Quand le joueur écrit » dans « ZIA »', reply: 'Ouvrir « Répliques types » dans « ZIA »',
  journey: 'Ouvrir le parcours du joueur',
};

/**
 * Page « Logique » of the left panel in « Orchestrer » (docs/62, lot PM-1): everything that
 * programs the level, whatever atelier wrote it, in one list; filtered on the object selected in
 * the view (« qu'est-ce qui le commande ? »), with the checks only seen across ateliers. Read only:
 * each line opens where it is edited.
 */
export function mountLogicIndex(root: HTMLElement, host: LogicIndexHost, signal: AbortSignal, inspector?: HTMLElement) {
  root.classList.add('logic-index');
  const search = el('input', { type: 'search', placeholder: 'Chercher dans la logique…', title: 'Flèches pour parcourir les résultats, Entrée pour ouvrir, Échap pour revenir', 'aria-label': 'Chercher dans la logique du niveau', 'data-logic-search': '' });
  const only = el('input', { type: 'checkbox', 'data-logic-only': '' });
  only.checked = true;
  const onlyLabel = el('label', { class: 'logic-only', 'data-logic-only-label': '' }, only, el('span', { 'data-logic-only-name': '' }));
  const head = el('div', { class: 'logic-head' },
    el('p', { class: 'logic-title' }, el('strong', { text: 'Toutes les lignes' }), ' ', el('small', { 'data-logic-total': '', role: 'status' })),
    search, onlyLabel);
  const summary = el('div', { class: 'logic-summary', 'data-logic-summary': '', 'aria-live': 'polite' });
  const warnings = el('details', { class: 'logic-warnings', 'data-logic-warnings': '' });
  const list = el('div', { class: 'logic-sections', 'data-logic-sections': '' });
  const tabs = el('nav', { class: 'logic-tabs', 'aria-label': 'Accès temporaires de cette révision', hidden: '' });
  // AUTO-2 (docs/97): the selected object's sheet lives in the right panel when one is given.
  if (inspector) inspector.replaceChildren(summary);
  root.replaceChildren(head, tabs, ...(inspector ? [] : [summary]), warnings, list);

  // Strictly temporary: no stale closures when a draft is replaced, even with the same room id.
  const recent = new Map<string, LogicLine>();
  function drawTabs() {
    tabs.hidden = !recent.size;
    tabs.replaceChildren(...Array.from(recent, ([key, line]) => {
      const go = button(line.label, { title: openWords[line.open.at], 'data-logic-go': key }, () => host.open(line.open));
      const close = button('×', { 'aria-label': 'Fermer l’accès à ' + line.label, title: 'Fermer sans supprimer la logique' }, () => {
        recent.delete(key);
        drawTabs();
        (tabs.querySelector('button') ?? search).focus();
      });
      return el('span', {}, go, close);
    }));
  }
  function visit(line: LogicLine, keyboard = false) {
    if (line.system === 'reaction' || line.system === 'rule' || line.system === 'memory') {
      const key = line.system + ':' + line.key;
      if (!recent.has(key) && recent.size >= 6) recent.delete(recent.keys().next().value!);
      recent.set(key, line);
      drawTabs();
    }
    host.open(line.open, keyboard);
  }

  let room: Room | undefined;
  let logic: LevelLogic | undefined;
  let selected: string | undefined;
  /**
   * Sections opened by the author, kept while the atelier is open. ORCH-2 (docs/125, greg
   * 2026-12-20: « très long et brouillon quand tout est ouvert par défaut »): folded under their
   * count by default; open on a search, or on the lines of the object chosen.
   */
  const opened = new Map<string, boolean>();
  /**
   * ORCH-6 (docs/125): the list sorted by family (« Par type ») or by piece of the plan (« Par
   * pièce »), as the graph's bands and the tree sort the level. Remembered on this computer.
   */
  let byPiece = (() => { try { return localStorage.getItem(GROUP_KEY) === 'piece'; } catch { return false; } })();
  const groupBar = el('div', { class: 'logic-group', role: 'group', 'aria-label': 'Ranger la logique' });
  const groupButtons = (['type', 'piece'] as const).map(mode => button(mode === 'type' ? 'Par type' : 'Par pièce', { 'data-logic-group': mode,
    title: mode === 'type' ? 'Ranger par famille : réactions, liens, animations, dialogues…' : 'Ranger par pièce du plan, comme le graphe et l’arborescence' }, () => {
    byPiece = mode === 'piece';
    try { localStorage.setItem(GROUP_KEY, mode); } catch { /* This visit only. */ }
    renderResults();
  }));
  groupBar.append(...groupButtons);
  head.append(groupBar);
  const name = (id: string) => room?.entities.find(entity => entity.id === id)?.label ?? id;

  const lineButton = (line: LogicLine, context?: string) => {
    const node = button('', { class: 'logic-line', 'data-logic-line': `${line.system}:${line.key}`, title: openWords[line.open.at] });
    node.onclick = event => visit(line, event.detail === 0 && !context);
    node.append(glyph(systemIcons[line.system], line.system),
      el('span', { class: 'logic-line-text' },
        el('span', { class: 'logic-line-label', text: `${line.system === 'reaction' && line.group ? `${line.group} · ` : ''}${line.label}${line.off ? ' (désactivée)' : ''}` }),
        el('small', { text: context ?? line.detail })));
    if (line.off) node.dataset.off = '';
    // ORCH-2: the colour of the atelier that writes it, as in the graph; the whole text on hover.
    node.style.setProperty('--tab', logicTabColours[nodeTab({ system: line.system === 'builtin' ? 'object' : line.system })]);
    node.title = `${openWords[line.open.at]}\n${context ?? line.detail}`;
    return node;
  };

  function renderSummary() {
    summary.replaceChildren();
    summary.hidden = true;
    if (!logic || selected === undefined || (!only.checked && !inspector)) return;
    const mine = objectLogic(logic, selected);
    const rows: [string, readonly LogicLine[], string][] = [
      ['Le commandent', mine.commanded, 'commands'], ['Il déclenche', mine.starts, 'listens'], ['Le lisent', mine.read, 'reads'],
    ];
    summary.hidden = false;
    summary.append(el('p', { class: 'logic-summary-title', text: `« ${name(selected)} »` }));
    const entity = room?.entities.find(item => item.id === selected);
    if (room && entity) summary.append(objectPorts(room, entity, host.wire));
    if (!mine.commanded.length && !mine.starts.length && !mine.read.length) {
      summary.append(el('p', { class: 'logic-help', text: 'Rien ne programme encore cet objet.' }));
    }
    if (room && entity) {
      const revision = room;
      const { starts, commands } = reactionShortcuts(room, entity);
      const create = (reaction: Reaction) => host.guided(revision, entity.id, reaction);
      if (starts) summary.append(reactionGuide(revision, entity, 'source', create));
      if (commands) summary.append(reactionGuide(revision, entity, 'target', create));
      if (starts || commands) summary.append(el('div', { class: 'logic-new' },
        starts ? button('+ Quand il ' + starts.label + '…', { 'data-logic-new': 'when' }, () => host.create('when')) : undefined,
        commands ? button('+ Le commander…', { 'data-logic-new': 'do' }, () => host.create('do')) : undefined));
    }
    for (const [title, lines, role] of rows) {
      if (!lines.length) continue;
      const group = el('div', { class: 'logic-summary-row', 'data-logic-role': role });
      group.append(el('p', { class: 'logic-summary-head', text: `${title} (${lines.length})` }), ...lines.map(line => lineButton(line, `${logicRoleWords[role as keyof typeof logicRoleWords]} · ${line.detail}`)));
      summary.append(group);
    }
  }

  function render() {
    const next = host.room();
    const changed = next !== room;
    room = next;
    selected = host.selected();
    if (!room) { list.replaceChildren(); return; }
    logic = host.index(room);
    if (changed && recent.size) {
      for (const [key, previous] of recent) {
        const updated = logic.sections.find(section => section.system === previous.system)?.lines.find(line => line.key === previous.key);
        if (updated) recent.set(key, updated);
        else recent.delete(key);
      }
      drawTabs();
    }
    onlyLabel.hidden = selected === undefined;
    root.querySelector<HTMLElement>('[data-logic-only-name]')!.textContent = selected === undefined ? '' : `Seulement « ${name(selected)} »`;
    renderSummary();
    // Checks across ateliers: folded under their count, open when there are some to read.
    warnings.hidden = !logic.warnings.length;
    warnings.replaceChildren(el('summary', { text: `À vérifier (${logic.warnings.length})` }),
      ...logic.warnings.map(item => button(item.text, { class: 'logic-warning', 'data-logic-warning': '' }, item.open ? () => host.open(item.open!) : undefined)));
    renderResults();
  }

  const total = head.querySelector<HTMLElement>('[data-logic-total]')!;
  function renderResults() {
    if (!logic) return;
    // A native details toggle is dispatched later. Capture the user's folded sections
    // before replacing their DOM, but never remember the forced-open search results.
    if (!root.hasAttribute('data-logic-searching') && !root.hasAttribute('data-logic-narrowed')) {
      for (const box of list.querySelectorAll<HTMLDetailsElement>('details[data-logic-fold]')) opened.set(box.dataset.logicFold!, box.open);
    }
    const searching = !!search.value.trim();
    root.toggleAttribute('data-logic-searching', searching);
    root.toggleAttribute('data-logic-narrowed', !!(only.checked && selected !== undefined));
    const names = searching && room ? { names: objectNames(logic, room) } : {};
    const sections = filterLogic(logic, { ...names, object: only.checked ? selected : undefined, words: search.value });
    // A short level shows everything; past SHORT lines, each family stays folded under its count.
    const narrowed = searching || (only.checked && selected !== undefined);
    const short = logic.total <= SHORT;
    const count = sections.reduce((sum, section) => sum + section.lines.length, 0);
    total.textContent = count === logic.total ? `(${count})` : `${count} / ${logic.total}`;
    if (!logic.total) {
      list.replaceChildren(el('p', { class: 'logic-empty', text: 'Rien n’est encore relié : « + Nouveau… » du graphe crée une réaction ou une énigme toute prête.' }));
      return;
    }
    if (!sections.length) {
      list.replaceChildren(el('p', { class: 'logic-empty', text: search.value.trim() ? 'Rien ne correspond à la recherche.' : 'Aucune autre ligne ne nomme cet objet.' }));
      if (selected !== undefined && only.checked) {
        list.append(button('Chercher dans tout le niveau', { 'data-logic-expand': '' }, () => {
          only.checked = false;
          render();
          search.focus();
        }));
      }
      return;
    }
    for (const item of groupButtons) item.setAttribute('aria-pressed', String((item.dataset.logicGroup === 'piece') === byPiece));
    const fold = (key: string, box: HTMLDetailsElement) => {
      box.dataset.logicFold = key;
      box.open = narrowed || (opened.get(key) ?? short);
      if (!narrowed) box.ontoggle = () => { if (box.isConnected) opened.set(key, box.open); };
      return box;
    };
    if (byPiece && room) {
      list.replaceChildren(...piecesOf(room, sections.flatMap(section => section.lines)).map(([id, title, lines]) => {
        const box = fold('piece:' + id, el('details', { class: 'logic-section', 'data-logic-piece': id }));
        box.append(el('summary', { title: id ? 'La logique qui nomme un objet de cette pièce' : 'Ce qui ne tient pas dans une seule pièce : début du niveau, mémoires, messages, dialogues' },
          glyph('roomRect'), ` ${title} `, el('small', { text: `${lines.length}` })), ...lines.map(line => lineButton(line)));
        return box;
      }));
      return;
    }
    list.replaceChildren(...sections.map(section => {
      const box = fold(section.system, el('details', { class: 'logic-section', 'data-logic-section': section.system }));
      const summaryNode = el('summary', { title: systemHelp[section.system] });
      summaryNode.append(glyph(systemIcons[section.system], section.system), ` ${section.title} `, el('small', { text: `${section.lines.length}` }));
      box.append(summaryNode, ...section.lines.map(line => lineButton(line)));
      return box;
    }));
  }

  search.addEventListener('input', renderResults, { signal });
  root.addEventListener('keydown', event => {
    const target = event.target;
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!(target instanceof HTMLElement) || (target !== search && !(list.contains(target) && target.matches('[data-logic-line]')))) return;
    if (event.key === 'Escape') {
      if (target === search && !search.value) return;
      event.preventDefault();
      event.stopPropagation();
      if (target === search) { search.value = ''; renderResults(); }
      else search.focus();
      return;
    }
    const enter = target === search && event.key === 'Enter';
    if (!enter && event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const rows = [...list.querySelectorAll<HTMLButtonElement>('details[open] [data-logic-line]')];
    if (!rows.length) return;
    event.preventDefault();
    event.stopPropagation();
    const down = event.key === 'ArrowDown';
    const index = target === search ? (down || enter ? 0 : rows.length - 1) : rows.findIndex(row => row === target) + (down ? 1 : -1);
    const row = rows[index];
    (row ?? search).focus();
    if (enter) row?.click();
  }, { signal });
  only.addEventListener('change', () => render(), { signal });
  return {
    visit,
    /** Look the line up again after a commit. Its DOM node may have been replaced. */
    returnToReaction(id: string) {
      if (!search.getClientRects().length) return false;
      const row = list.querySelector<HTMLButtonElement>(`details[open] [data-logic-line="reaction:${CSS.escape(id)}"]`);
      (row ?? search).focus();
      return true;
    },
    clearTabs() { recent.clear(); drawTabs(); },
    reset() {
      search.value = '';
      root.removeAttribute('data-logic-searching');
      opened.clear();
      only.checked = true;
      room = undefined;
      logic = undefined;
      list.replaceChildren();
      summary.replaceChildren();
      warnings.replaceChildren();
    },
    /** The room or the selection changed: drawn again only when one of them did. */
    fill(force = false) {
      // Hidden behind « Arborescence »: computed again when its tab is chosen (`force`).
      // The object's sheet in the right panel follows the selection whatever the left tab (AUTO-2).
      if (root.hidden && !force && !inspector) return;
      if (!force && host.room() === room && host.selected() === selected) return;
      render();
    },
    /** « Ce qui le commande » (right click in the view, PM-6): the list filtered on the selection. */
    focus() {
      search.value = '';
      only.checked = true;
      render();
      root.querySelector<HTMLElement>('[data-logic-summary]')?.scrollIntoView({ block: 'nearest' });
    },
  };
}
export type LogicIndex = ReturnType<typeof mountLogicIndex>;
