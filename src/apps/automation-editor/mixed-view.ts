import { objectNames } from './presentation-index';
import { mountScope } from './logic-scope';
import type { Room } from '../../content/room';
import { reactionShortcuts } from '../../content/reaction-words';
import { mountSheets } from './author-sheets';
import { systemIcons, type LogicIndexHost } from './logic-index';
import { filterLogic, objectLogic, type LevelLogic, type LogicLine, type LogicSystem } from '../../content/level-logic';
import { button, el, glyph } from './reaction-dom';
import { linesGraph, type LogicGraph } from '../../content/logic-graph';
import type { SpokenLine } from '../../content/logic-phrases';
import { drawLogicGraph, logicColumn } from './logic-graph-view';
import { onNodeHover } from './node-hover';
import { logicTabColours, logicTabWords, nodeJumps, nodeTab, nodeVoices, type LogicJump } from '../../content/logic-links';
import { aiCast } from '../../content/ai-cast';
import { planRoomGroups } from '../../content/room-groups';
import { graphConnection } from '../../content/graph-connect';
import { ABILITY_DRAG } from './abilities-panel';
import { palette } from '../../content/wiring-palette';
import { missingForModel, reactionModels } from '../../content/reaction-models';
import type { Step, Trigger } from '../../content/reactions';
import { productionLines, type ProductionLine } from '../../content/production-line';
import { lineSheet, sheetGraph } from '../../content/logic-sheet';
import { mountSheetCanvas } from './logic-sheet-view';
import { mountOverview } from './logic-overview-view';
import { mountJourney } from './journey-view';
import { levelJourney } from '../../content/level-journey';
import { mountPhrases } from './logic-phrases-view';
import { logicOverview } from '../../content/logic-overview';

/** ORCH-G6: the tab of the overview of the rooms. */
const OVERVIEW = 'overview';
/** docs/230: the rooms in the player's order. */
const JOURNEY = 'journey';
/** The tabs that read the whole level, always there. */
const isMap = (tab: string) => tab === OVERVIEW || tab === JOURNEY;

/** ORCH-G5: the palette of a sheet: what it makes, its name, what it does. */
const SHEET_PALETTE: readonly (readonly [string, string, string])[] = [
  ['reaction', '⚡ Quand…', 'Une nouvelle chaîne Quand → Faire, réglée dans sa fiche en dessous'],
  ['count-presses', 'Σ Compteur', 'Compter des appuis, agir à un nombre'],
  ['in-order', '1·2·3 Ordre', 'Trois boutons à presser dans l’ordre'],
  ['two-plates', 'ET Deux plaques', 'Agir quand deux capteurs sont actifs ensemble'],
  ['timed-door', '⏱ Minuterie', 'Ouvrir, attendre, refermer'],
  ['alarm', '✱ Clignoteur', 'Une alarme qui clignote'],
  ['random-event', '⚄ Hasard', 'Une réponse tirée parmi plusieurs'],
  ['block', '▣ Bloc', 'Des actions écrites une fois, lancées par plusieurs chaînes'],
];

/** ORCH-CLAIR (docs/174): the level said in sentences, or drawn as nodes. */
export type LogicMode = 'phrases' | 'schema';

export type LogicTarget = { kind: 'overview' } | { kind: 'journey' } | { kind: 'level' } | { kind: 'piece'; id: string } | { kind: 'topic'; name: string } | { kind: 'sheet'; id: string } | { kind: 'line'; id: string } | { kind: 'object' } | { kind: 'story'; piece: string; id: string };
export interface LogicSummary {
  readonly total: number;
  readonly pieces: readonly { id: string; label: string; count: number; builtin: number }[];
  /** `wired`: only wires, no reaction of the author gives it its name. */
  readonly topics: readonly { name: string; count: number; wired: boolean }[];
  /** LOGIQUE-1 (docs/163): the production lines, each a sheet of its own. */
  readonly lines: readonly { id: string; label: string; count: number }[];
  readonly sheets: readonly { id: string; label: string; count: number }[];
  readonly object?: { id: string; label: string; piece?: string | undefined; count: number; shown: boolean } | undefined;
  /** ORCH-GLOBAL (docs/239): the groups of sentences of the room shown, and the one opened. */
  readonly stories?: { readonly piece: string; readonly open?: string | undefined; readonly list: readonly { id: string; label: string; count: number; warned: boolean }[] } | undefined;
  readonly shown: { piece: string; topic?: string | undefined; sheet: string; line?: string | undefined; overview?: boolean | undefined; journey?: boolean | undefined };
}

/**
 * A puzzle shown alone (ORCH-G1): its reactions and circuits, and the dialogues, messages and memories
 * they share (the objects come with them as nodes of the graph).
 */
function topicFilter(logic: LevelLogic, topic: string | undefined): (line: LogicLine) => boolean {
  if (!topic) return () => true;
  const chains = logic.sections.flatMap(section => section.lines).filter(line => (line.system === 'reaction' || line.system === 'rule') && line.group === topic);
  const messages = new Set(chains.flatMap(line => [...line.messages]));
  const memories = new Set(chains.flatMap(line => [...line.memories]));
  const dialogues = new Set(chains.flatMap(line => [...line.dialogues ?? []]));
  return line => line.system === 'reaction' || line.system === 'rule' ? line.group === topic
    : line.system === 'message' ? messages.has(line.key)
      : line.system === 'memory' ? memories.has(line.key)
        : line.system === 'dialogue' ? dialogues.has(line.key) || [...line.messages].some(item => messages.has(item))
          : false;
}

const origin: Record<LogicSystem, string> = {
  builtin: 'Intégré', reaction: 'Réaction', rule: 'Lien continu', animation: 'Animation',
  terminal: 'ZIA', dialogue: 'Dialogue', memory: 'Mémoire', message: 'Message', objective: 'Objectif',
};

/** A projection of the native lines. The key is scoped to its family, never a new rule ID. */
/**
 * « Graphe » (AUTO-4, docs/97, greg's answer 921): the same filters and sheets as the synthesis,
 * drawn as one graph: each line and each object it names is a node. `select`: an object's node
 * selects the object in the view (and its card shows in the right panel).
 */
/** `wire`: a « tant que » wire pulled in the graph (AUTO-4c), through the wiring's own rules. */
export function mountMixed(root: HTMLElement, open: (line: LogicLine) => void, commit: (room: Room) => boolean, create: LogicIndexHost['create'], select?: (id: string | undefined) => void,
  wire?: (from: string, to: string, input: string) => void, addBlock?: (block: string) => void, make?: (what: string) => void,
  montage?: { readonly pick: (id: string) => void; readonly duplicate: (ids: readonly string[]) => void }, go?: (jump: LogicJump) => void,
  presentation?: { read(): LogicMode; write(mode: LogicMode): void; close(): void; light(line?: SpokenLine): void }) {
  const search = el('input', { type: 'search', placeholder: 'Objet, action, signal…', 'aria-label': 'Chercher dans la synthèse' });
  const result = el('div', { class: 'mixed-lines', 'data-logic-graph': '' });
  let room: Room | undefined;
  const count = el('output', { 'aria-label': 'Résultats affichés' });
  // ORCH-G7 (docs/131): no more « Tout / Réactions / Circuits »: a sheet reads both, the summary
  // chooses the part of the level.
  const filters = el('div', { class: 'mixed-filters' });
  const related = el('select', { 'aria-label': 'Rôle de la sélection' });
  const when = button('+ Quand…', { 'data-mixed-create': 'when' }, () => create('when'));
  const command = button('+ Commander', { 'data-mixed-create': 'do' }, () => create('do'));
  const name = el('strong');
  // AUTO-4e.1 (docs/97): a logic block of the palette, fed by the selection; it is chosen at once,
  // so it shows as a node of the graph, ready to be pulled to what it commands.
  const block = el('select', { 'aria-label': 'Ajouter un bloc logique', 'data-mixed-block': '', title: 'Un bloc (ET, OU, minuterie, compteur…) branché à la sortie de l’objet choisi' });
  block.append(new Option('+ Bloc…', ''));
  for (const family of palette) {
    const group = document.createElement('optgroup');
    group.label = family.label;
    for (const entry of family.entries) for (const item of entry.blocks) group.append(new Option(item.name, item.id));
    block.append(group);
  }
  block.onchange = () => { const id = block.value; block.value = ''; if (id) addBlock?.(id); };
  block.hidden = !addBlock;
  // ORCH-4 (docs/125): the object chosen in « Construire » lights its chain; one click shows the whole level again.
  const everything = button('Voir tout le niveau', { 'data-mixed-all': '', title: 'Quitter la sélection et le filtre de pièce : toute la logique en clair' }, () => { scope.setPiece(''); select?.(undefined); draw(); });
  const context = el('div', { class: 'mixed-context', hidden: '' }, el('span', { class: 'mixed-focus', text: 'En clair :' }), name, related, when, command, block, everything);
  // AUTO-4e.3 (docs/97): what « Réactions » created on its own (memory, state link, puzzle model),
  // created here; its card opens at the right, the graph kept.
  const add = el('select', { 'aria-label': 'Créer', 'data-mixed-new': '', title: 'Créer une réaction, une mémoire, un lien d’état ou une énigme toute prête' });
  add.append(new Option('+ Énigme, autre…', ''), new Option('Réaction', 'reaction'), new Option('Mémoire', 'memory'), new Option('Lien d’état', 'link'));
  const models = document.createElement('optgroup');
  models.label = 'Énigmes toutes prêtes';
  reactionModels.forEach((model, index) => {
    const option = new Option(model.label, `model:${index}`);
    option.title = model.hint;
    models.append(option);
  });
  add.append(models);
  add.onchange = () => { const what = add.value; add.value = ''; if (what) make?.(what); };
  add.hidden = !make;
  // AUTO-4e.6 (docs/97): a montage in the graph. Maj+clic picks several objects (the selection of
  // the room, as in « Câblage »); they are duplicated with their wires (Ctrl+D) or isolated.
  let group: readonly string[] = [];
  let isolated: ReadonlySet<string> | undefined;
  const groupName = el('strong');
  const copy = button('Dupliquer avec leurs fils', { 'data-mixed-duplicate': '', title: 'Une copie des objets choisis, reliée comme eux (Ctrl+D)' }, () => montage?.duplicate(group));
  const isolate = button('Isoler', { 'data-mixed-isolate': '', 'aria-pressed': 'false', title: 'Ne montrer que la logique des objets choisis' }, () => {
    isolated = isolated ? undefined : new Set(group);
    draw();
  });
  const groupBar = el('div', { class: 'mixed-context mixed-montage', 'data-mixed-montage': '', hidden: '' }, groupName, copy, isolate);
  // ORCH-9: the line lit, and the way back to the whole level.
  let lit: string | undefined;
  const litName = el('strong');
  const unlit = button('Voir tout le niveau', { 'data-mixed-unlit': '', title: 'Toute la logique en clair (Échap)' }, () => { lit = undefined; draw(); });
  const litBar = el('div', { class: 'mixed-context', 'data-mixed-lit': '', hidden: '' }, el('span', { class: 'mixed-focus', text: 'En clair :' }), litName, unlit);
  result.addEventListener('keydown', event => { if (event.key === 'Escape' && lit && !pulling) { lit = undefined; draw(); } });
  // ORCH-G3 (docs/131): the sheets open as tabs above the graph; « Tout le niveau » is the map of
  // links, a piece, a puzzle or an author's sheet is a canvas of nodes (Quand → Seulement si → Faire).
  const tabsBar = el('div', { class: 'sheet-tabs', role: 'tablist', 'aria-label': 'Feuilles de logique', 'data-sheet-tabs': '' });
  const openTabs: string[] = [];
  /** LOGIQUE-1: the production lines of the level, worked out once per room. */
  let production: readonly ProductionLine[] = [];
  let activeTab = '';
  const lineOf = (chain: string) => current?.sections.flatMap(section => section.lines).find(item => item.system + ':' + item.key === chain);
  /** ORCH-ÉCLAIR (docs/174): objects of the « Schéma » lit in the 3D view on their own, apart from any line. */
  const objectsLit = (key: string, ids: readonly string[], role: 'listens' | 'commands' = 'commands'): SpokenLine =>
    ({ system: 'node', key, objects: new Map(ids.map(id => [id, new Set([role])])) });
  /** The nodes of « Tout le niveau », as last drawn. */
  let drawn: LogicGraph | undefined;
  onNodeHover(result, target => {
    const id = target?.closest<HTMLElement>('[data-graph-node]')?.dataset.graphNode;
    const node = id ? drawn?.nodes.find(item => item.id === id) : undefined;
    // An object in the first column starts something; elsewhere it is commanded. An instant has none to show.
    presentation?.light(!node ? undefined : node.entity ? objectsLit(node.id, [node.entity], logicColumn(node, drawn!) ? 'commands' : 'listens') : node.line ?? objectsLit(node.id, []));
  });
  /** ORCH-G4: the sheet a chain lives in: its first piece, else its puzzle, else the whole level. */
  function homeOf(line: LogicLine) {
    const piece = [...scope.places(line)][0];
    return piece ? 'piece:' + piece : line.group ? 'topic:' + line.group : '';
  }
  const canvas = mountSheetCanvas(root, {
    choose: id => select?.(id),
    light: node => presentation?.light(!node ? undefined : 'chain' in node ? lineOf(node.chain) : objectsLit(node.key, node.entities)),
    open: chain => {
      const line = lineOf(chain);
      if (!line) return;
      lit = chain;
      canvas.light(chain);
      open(line);
    },
    go: chain => {
      const line = lineOf(chain);
      if (!line) return;
      if (line.system === 'dialogue') { open(line); return; }
      const tab = homeOf(line);
      if (tab && !openTabs.includes(tab)) openTabs.push(tab);
      activeTab = tab;
      lit = chain;
      draw();
      if (!tab) open(line);
    },
    where: chain => {
      const line = lineOf(chain);
      if (!line) return '?';
      if (line.system === 'dialogue') return 'ZIA';
      const tab = homeOf(line);
      return tab ? tabName(tab) : 'Tout le niveau';
    },
    // ORCH-G5 (docs/131): the palette of the sheet. A calculation is a ready-made puzzle of
    // « Énigmes toutes prêtes » (real reactions and memories, nothing hidden); in an author sheet,
    // what it makes joins the sheet.
    ...(make ? {
      palette: SHEET_PALETTE.flatMap(([what, label, title]) => {
        if (what === 'reaction') return [{ what, label, title }];
        const index = reactionModels.findIndex(model => model.id === what);
        return index < 0 ? [] : [{ what: `model:${index}`, label, title: `${title} · ${reactionModels[index]!.hint}` }];
      }),
      make: (what: string) => {
        if (activeTab.startsWith('sheet:')) adopting = { sheet: activeTab.slice(6), before: new Set((room?.reactions ?? []).map(item => item.id)) };
        make(what);
      },
    } : {}),
  });
  /** ORCH-G5: an author sheet waiting for the reactions made from its palette. */
  let adopting: { sheet: string; before: ReadonlySet<string> } | undefined;
  root.append(filters, context, litBar, groupBar, result);
  const sheets = mountSheets(root, commit, id => {
    // ORCH-G7: a sheet saved opens as its tab; a sheet deleted closes its tab.
    const known = new Set(sheets.sheets().map(sheet => 'sheet:' + sheet.id));
    for (const tab of [...openTabs]) if (tab.startsWith('sheet:') && !known.has(tab)) openTabs.splice(openTabs.indexOf(tab), 1);
    if (id) show({ kind: 'sheet', id }); else draw();
  });
  /** ORCH-G7: above an author's sheet, its references and « Modifier la feuille ». */
  const sheetNote = el('output', { 'data-sheet-note': '' });
  const sheetActions = el('div', { class: 'sheet-actions', 'data-sheet-actions': '', hidden: '' }, sheetNote,
    button('Modifier la feuille', { 'data-sheet-edit': '', title: 'Renommer la feuille, choisir ses chaînes, la supprimer' }, () => sheets.edit(activeTab.slice(6))));
  root.prepend(tabsBar);
  tabsBar.after(sheetActions);
  // ORCH-CLAIR (docs/174): the first bar is the same in both presentations: what is shown, how, and « + ».
  const mode = () => presentation?.read() ?? 'schema';
  const partTitle = el('strong', { class: 'mode-title', 'data-mode-title': '' });
  const modes = (['phrases', 'schema'] as const).map(value => button(value === 'phrases' ? '☰ Phrases' : '◫ Schéma', { 'data-logic-mode': value,
    title: value === 'phrases' ? 'Une phrase par réaction : Quand… → …' : 'Les mêmes réactions en nœuds reliés' }, () => {
    presentation?.write(value);
    if (isMap(activeTab) || activeTab.startsWith('line:')) activeTab = '';
    draw();
  }));
  const write = button('+ Quand… faire…', { class: 'mode-new', 'data-mode-new': '', title: 'Écrire une réaction : ce qui la lance, puis ce qu’elle fait' }, () => make?.('reaction'));
  const modeBar = el('div', { class: 'mode-bar', 'data-mode-bar': '' }, partTitle, el('span', { class: 'mode-choice', role: 'group', 'aria-label': 'Présentation' }, ...modes), write, add);
  modeBar.hidden = !presentation;
  root.prepend(modeBar);
  const phrases = mountPhrases(root, { open: line => { lit = line.system + ':' + line.key; open(line); }, close: () => presentation?.close(), redraw: () => draw(), light: line => presentation?.light(line) });
  /** The card of what is being set, in the centre: under its sentence, or under the nodes. */
  let card: { slot: HTMLElement; key: string | undefined } | undefined;
  /** ORCH-G6 (docs/131): the plan of the rooms with their logic, a tab always there. */
  const overview = mountOverview(root, {
    piece: id => show({ kind: 'piece', id }),
    topic: name => show({ kind: 'topic', name }),
    sheet: id => show({ kind: 'sheet', id }),
  });
  /** docs/230: the rooms in the order the player finds them, and what opens each passage. */
  const journey = mountJourney(root, {
    piece: id => show({ kind: 'piece', id }),
    choose: id => select?.(id),
    light: (doors, openers) => {
      const objects = new Map([...objectsLit('journey', openers, 'listens').objects, ...objectsLit('journey', doors).objects]);
      presentation?.light(objects.size ? { ...objectsLit('journey', []), objects } : undefined);
    },
  });
  sheets.bar.append(search);
  let names: ReadonlyMap<string, string>;
  /** Bands of the graph folded by the author (ORCH-3), kept while the atelier is open. */
  const foldedLanes = new Set<string>();
  let current: LevelLogic | undefined;
  let selected: string | undefined;
  // ORCH-G1 (docs/131): the object chosen in « Construire » no longer greys the graph when the atelier
  // opens: it waits in the summary (« Voir »). A choice made in Orchestrer lights its chain as before.
  let arriving = true;
  let quiet = false;
  /** The puzzle shown alone (a reaction's `group`), from the summary. */
  let topic: string | undefined;
  const listeners = new Set<() => void>();
  const lighting = () => quiet ? undefined : selected;
  let roles: ReturnType<typeof objectLogic> | undefined;
  const scope = mountScope(filters, draw);
  const reset = button('Effacer', { title: 'Effacer les filtres de la feuille' }, () => {
    search.value = related.value = '';
    topic = undefined;
    scope.clear();
    draw();
    search.focus();
  });
  filters.append(count, reset);
  // ORCH-3: which colour is which atelier, once, above the graph.
  const legend = el('div', { class: 'logic-legend', 'data-logic-legend': '', title: 'La couleur d’un nœud dit quel onglet l’écrit ; ses pastilles ↗ ouvrent les autres onglets qu’il touche' });
  for (const tab of ['construire', 'animer', 'orchestrer', 'zia', 'sons'] as const) {
    const item = el('span', {}, el('i'), logicTabWords[tab]);
    item.style.setProperty('--tab', logicTabColours[tab]);
    legend.append(item);
  }
  filters.append(legend);

  function tabName(tab: string) {
    const [kind, ...rest] = tab.split(':');
    const id = rest.join(':');
    if (kind === 'piece') return scope.pieces().find(piece => piece.id === id)?.label ?? id;
    if (kind === 'line') return '⚙ ' + (production.find(line => line.id === id)?.label ?? id);
    if (kind === 'sheet') return sheets.sheets().find(sheet => sheet.id === id)?.label ?? id;
    return 'Énigme · ' + id;
  }
  /** The part of the level said in sentences: everything, or the room, puzzle or sheet of the tab. */
  function drawPhrases(level: Room, logic: LevelLogic) {
    const lines = logic.sections.flatMap(section => section.lines);
    const inside = activeTab ? new Set([...tabLines(activeTab).chains, ...tabLines(activeTab).builtin]) : undefined;
    const members = new Map((planRoomGroups(level)?.groups ?? []).flatMap(piece => piece.members.map(id => [id, piece.id] as const)));
    const only = activeTab.startsWith('piece:') ? activeTab.slice(6) : undefined;
    const chosen = selected ? level.entities.find(item => item.id === selected) : undefined;
    phrases.draw({ room: level, logic, lines: inside ? lines.filter(line => inside.has(line)) : lines, pieces: scope.pieces(), narrow: !!activeTab, cards: !activeTab || !!only,
      pieceOf: id => only ?? members.get(id), selected: chosen && { id: chosen.id, label: chosen.label }, card });
  }
  function drawTabs() {
    const tabs = [OVERVIEW, JOURNEY, '', ...production.map(line => 'line:' + line.id), ...openTabs].map(tab => {
      const item = button(tab === OVERVIEW ? '▦ Vue d’ensemble' : tab === JOURNEY ? '⇢ Parcours du joueur' : tab ? tabName(tab) : '◫ Tout le niveau', { role: 'tab', 'data-sheet-tab': tab, 'aria-selected': String(tab === activeTab),
        title: tab === OVERVIEW ? 'Les pièces du plan, ce qui s’y déclenche et ce qui passe de l’une à l’autre' : tab === JOURNEY ? 'Les pièces dans l’ordre du joueur, et ce qui ouvre chaque passage' : tab.startsWith('line:') ? 'Le chemin des pièces, machine après machine : arrivées, machines, bras, véhicules, et ce qui les met en marche' : tab ? 'La feuille en nœuds : Quand → Seulement si → Faire' : 'Tous les liens du niveau, par pièce' }, () => { activeTab = tab; draw(); });
      if (!tab || isMap(tab) || tab.startsWith('line:')) return item;
      const close = button('×', { class: 'sheet-tab-close', 'data-sheet-tab-close': tab, 'aria-label': 'Fermer la feuille', title: 'Fermer la feuille' }, () => {
        openTabs.splice(openTabs.indexOf(tab), 1);
        if (activeTab === tab) activeTab = '';
        draw();
      });
      return el('span', { class: 'sheet-tab' }, item, close);
    });
    tabsBar.replaceChildren(...tabs);
  }
  /** The chains of a sheet (`piece:`, `topic:`, `sheet:`), from the level's lines. */
  function tabLines(tab: string) {
    const [kind, ...rest] = tab.split(':');
    const id = rest.join(':');
    const lines = current!.sections.flatMap(section => section.lines);
    const inside = (line: LogicLine) => kind === 'piece' ? scope.places(line).has(id) : kind === 'topic' ? line.group === id : sheets.has(id, line);
    return { chains: lines.filter(line => (line.system === 'reaction' || line.system === 'rule') && inside(line)),
      builtin: kind === 'piece' ? lines.filter(line => line.system === 'builtin' && inside(line)) : [] };
  }
  function drawSheet() {
    const line = activeTab.startsWith('line:') ? production.find(item => 'line:' + item.id === activeTab) : undefined;
    if (line) {
      canvas.draw(lineSheet(line), activeTab);
      canvas.mark(selected);
      return;
    }
    const { chains, builtin } = tabLines(activeTab);
    let below: HTMLElement | undefined;
    if (builtin.length) {
      below = el('details', { 'data-sheet-builtin': '' }, el('summary', { text: `⚙ Intégré aux objets de la pièce (${builtin.length})` }));
      for (const line of builtin) below.append(button(`${line.label} · ${line.detail}`, { class: 'sheet-builtin-line', title: 'Régler dans Construire' }, () => open(line)));
    }
    canvas.draw(sheetGraph(room ?? { entities: [], links: [] }, chains, current!.sections.flatMap(section => section.lines)), activeTab, below);
    canvas.light(lit?.startsWith('reaction:') || lit?.startsWith('rule:') ? lit : undefined);
  }
  function drawOverview() {
    const lines = current!.sections.flatMap(section => section.lines);
    const now = summary();
    overview.draw(logicOverview(room?.floorPlan, lines, scope.places), { topics: now?.topics ?? [], sheets: now?.sheets ?? [] });
  }
  /** Nothing is linked yet: no logic at all, or only what the point « Fin du niveau » does by itself (FIN-1). */
  const unlinked = () => current!.sections.every(section => section.system === 'builtin'
    ? section.lines.every(line => [...line.objects.keys()].every(id => room?.entities.some(entity => entity.id === id && entity.mechanism?.type === 'exit'))) : !section.lines.length);
  function draw() {
    if (!current) return;
    if (activeTab && !isMap(activeTab) && !openTabs.includes(activeTab) && !production.some(line => 'line:' + line.id === activeTab)) activeTab = '';
    drawTabs();
    const said = mode() === 'phrases' && !isMap(activeTab) && !activeTab.startsWith('line:') && !unlinked() && !!room;
    root.toggleAttribute('data-phrases-on', said);
    document.querySelector('[data-logic-index]')?.toggleAttribute('data-phrases-on', mode() === 'phrases');
    phrases.element.hidden = !said;
    // Nothing to filter nor to read as a graph yet: the first steps alone.
    const first = !activeTab && unlinked() && !!make && !!room;
    tabsBar.hidden = said || first;
    partTitle.textContent = activeTab === OVERVIEW ? 'Vue d’ensemble' : activeTab === JOURNEY ? 'Parcours du joueur' : activeTab ? tabName(activeTab) : 'Tout le niveau';
    for (const item of modes) item.setAttribute('aria-pressed', String(item.dataset.logicMode === (said || (first && mode() === 'phrases') ? 'phrases' : isMap(activeTab) || activeTab.startsWith('line:') ? '' : 'schema')));
    if (!said) presentation?.light();
    if (!said && card && card.slot.parentElement !== root.parentElement) root.after(card.slot);
    if (said) {
      root.removeAttribute('data-sheet-on');
      for (const part of [canvas.element, filters, result, sheets.bar, context, litBar, groupBar]) part.hidden = true;
      overview.shown = journey.shown = false;
      sheetActions.hidden = !activeTab.startsWith('sheet:');
      if (!sheetActions.hidden) sheetNote.textContent = sheets.note(activeTab.slice(6));
      drawPhrases(room!, current);
      for (const listener of listeners) listener();
      return;
    }
    root.toggleAttribute('data-sheet-on', !!activeTab);
    canvas.element.hidden = !activeTab || isMap(activeTab);
    overview.shown = activeTab === OVERVIEW;
    journey.shown = activeTab === JOURNEY;
    sheetActions.hidden = !activeTab.startsWith('sheet:');
    if (!sheetActions.hidden) sheetNote.textContent = sheets.note(activeTab.slice(6));
    for (const part of [filters, result, sheets.bar]) part.hidden = !!activeTab;
    if (first) filters.hidden = sheets.bar.hidden = true;
    if (activeTab) {
      context.hidden = litBar.hidden = groupBar.hidden = true;
      if (activeTab === OVERVIEW) drawOverview();
      else if (activeTab === JOURNEY) journey.draw(room && levelJourney(room));
      else drawSheet();
      for (const listener of listeners) listener();
      return;
    }
    const role = related.value;
    const matching = roles && (role === 'commanded' || role === 'starts' || role === 'read') ? new Set(roles[role]) : undefined;
    const sections = filterLogic(current, { names, words: search.value, object: role === 'all' ? lighting() : undefined });
    const inTopic = topicFilter(current, topic);
    const lines = sections.flatMap(section => section.lines)
      .filter(line => (!matching || matching.has(line)) && scope.includes(line) && inTopic(line))
      .filter(line => !isolated || [...line.objects.keys()].some(id => isolated!.has(id)));
    const byKey = new Map(lines.map(line => [line.system + ':' + line.key, line]));
    groupBar.hidden = group.length < 2 && !isolated;
    const shown = lighting();
    context.hidden = !shown || !room?.entities.some(item => item.id === shown);
    const litLine = !shown && lit ? byKey.get(lit) : undefined;
    const litEvent = !shown && lit?.startsWith('event:') ? lit : undefined;
    if (!litLine && !litEvent) lit = shown ? lit : undefined;
    litBar.hidden = !litLine && !litEvent;
    if (litLine) litName.textContent = litName.title = litLine.group && litLine.system === 'reaction' ? `${litLine.group} · ${litLine.label}` : litLine.label;
    groupName.textContent = isolated ? `Montage isolé · ${isolated.size} objets` : `${group.length} objets choisis`;
    isolate.textContent = isolated ? 'Tout montrer' : 'Isoler';
    isolate.setAttribute('aria-pressed', String(!!isolated));
    copy.hidden = group.length < 2;
    reset.hidden = !role && !scope.active() && !search.value && !topic;
    count.textContent = lines.length + ' / ' + current.total;
    const byId = byKey;
    const builtins = current.sections.find(section => section.system === 'builtin')?.lines ?? [];
    const graph = linesGraph(room ?? { entities: [] }, lines, builtins, [...new Set([...(shown ? [shown] : []), ...group])]);
    drawn = graph;
    if (litEvent) {
      const shownEvent = graph.nodes.find(node => node.id === litEvent);
      if (shownEvent) litName.textContent = litName.title = shownEvent.label;
      else { lit = undefined; litBar.hidden = true; }
    }
    // The keyboard stays on its node when the graph is drawn again (a selection, an edit).
    const focused = result.contains(document.activeElement) ? (document.activeElement as HTMLElement).closest<HTMLElement>('[data-graph-node]')?.dataset.graphNode : undefined;
    const pieces = new Map((room && planRoomGroups(room)?.groups || []).map(item => [item.id, item.label]));
    drawLogicGraph(result, graph, id => dress(graph.nodes.find(item => item.id === id)!, cardFor(id)), shown ? 'object:' + shown : lit && graph.nodes.some(node => node.id === lit) ? lit : undefined, {
      pieces, only: scope.piece() || undefined, onPiece: piece => { scope.setPiece(scope.piece() === piece ? '' : piece); draw(); },
      folded: foldedLanes, onFold: piece => { if (!foldedLanes.delete(piece)) foldedLanes.add(piece); draw(); },
    });
    for (const listener of listeners) listener();
    function cardFor(id: string) {
      const line = byId.get(id);
      if (line && line.system !== 'builtin') return buttonFor(line);
      const node = graph.nodes.find(item => item.id === id)!;
      if (node.system === 'event') {
        // ORCH-11: an instant with no object; a click lights the reactions it starts.
        const card = button('', { 'data-graph-event': id, title: 'Les réactions que cet instant lance' }, () => { lit = id; if (selected) quiet = true; draw(); });
        card.append(el('small', {}, glyph('clock'), 'Quand'), el('strong', { text: node.label }), el('span', { text: node.detail }));
        return card;
      }
      const box = button('', { 'data-graph-object': node.entity ?? '', ...(line ? { 'data-mixed-line': id } : {}), title: 'Choisir l’objet dans la vue (Maj+clic : en choisir plusieurs)' }, () => node.entity && select?.(node.entity));
      box.addEventListener('click', event => {
        if (!event.shiftKey || !node.entity || !montage) return;
        event.stopImmediatePropagation();
        montage.pick(node.entity);
      }, { capture: true });
      if (node.entity && group.includes(node.entity)) box.dataset.picked = '';
      box.append(el('small', { text: 'Objet' + (node.builtin.length ? ' · ' + node.detail : '') }), el('strong', { text: node.label }),
        ...node.builtin.map(text => el('span', { class: 'logic-node-builtin', text })));
      // AUTO-4c: its output, to pull a wire or a reaction to another object of the graph.
      const item = node.entity ? room?.entities.find(entity => entity.id === node.entity) : undefined;
      if (item?.mechanism && wire) box.append(el('span', { class: 'logic-port', 'data-graph-port': item.id, title: 'Tirer vers un autre objet : « tant que » (fil) ou « quand » (réaction)' }));
      return box;
    }
    if (unlinked() && make && room) result.replaceChildren(firstSteps(room, make));
    else if (!lines.length) result.replaceChildren(el('p', { text: unlinked() ? 'Rien n’est encore relié dans ce niveau.'
      : reset.hidden ? 'Feuille vide. Utilisez Modifier pour ajouter des réactions ou des liens.' : 'Aucun résultat. Effacez les filtres pour élargir la recherche.' }));
    // ORCH-G1 (docs/131): no jump back to the top on a redraw (a click on a node); the graph keeps its place.
    if (focused) result.querySelector<HTMLElement>(`[data-graph-node="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }
  let waitingOpen = false;
  /** LIENS-6 (docs/140): an empty level starts from a reaction or a ready-made puzzle, each saying what is still to place. */
  function firstSteps(level: Room, start: (what: string) => void) {
    const box = el('div', { class: 'mixed-first', 'data-mixed-first': '' },
      el('h4', { text: 'Rien n’est encore relié dans ce niveau' }),
      el('p', { text: 'Écrivez votre première phrase : ce qui la lance, puis ce qui se passe. Ou partez d’un modèle : il prend les objets déjà posés, et tout s’y change ensuite.' }),
      button('+ Quand… faire…', { class: 'mixed-first-new', 'data-mixed-first-new': '' }, () => start('reaction')));
    const ready = el('div', { class: 'mixed-first-grid' }), waiting = el('div', { class: 'mixed-first-grid' });
    reactionModels.forEach((model, index) => {
      const missing = missingForModel(level, model);
      const card = button('', { 'data-mixed-first-model': model.id, ...(missing.length ? { 'data-missing': '' } : {}) }, () => start(`model:${index}`));
      card.disabled = missing.length > 0;
      card.append(el('strong', { text: model.label }), el('span', { text: model.hint }),
        ...(missing.length ? [el('small', { text: `À poser d’abord dans Construire : ${missing.join(', ')}` })] : []));
      if (model.id === 'intro') ready.prepend(card); // The simplest one first.
      else (missing.length ? waiting : ready).append(card);
    });
    if (ready.childElementCount) box.append(el('h5', { text: 'Prêts à l’emploi' }), ready);
    // What cannot be used yet does not hide what can: folded, under its count.
    if (waiting.childElementCount) {
      const rest = el('details', { 'data-mixed-first-waiting': '' }, el('summary', { text: `Il manque encore des objets (${waiting.childElementCount})` }), waiting);
      rest.open = waitingOpen;
      rest.ontoggle = () => { waitingOpen = rest.open; };
      box.append(rest);
    }
    return box;
  }
  /** ORCH-3 (docs/125): the colour of the atelier that writes the node, and a jump to each other atelier it touches. */
  function dress(node: Parameters<typeof nodeTab>[0] & Parameters<typeof nodeJumps>[1], card: HTMLElement) {
    const tab = nodeTab(node);
    card.dataset.tab = tab;
    card.style.setProperty('--tab', logicTabColours[tab]);
    // ORCH-3/5: one row of marks. The AIs it makes speak or listens to, each in her colour (a click
    // opens ZIA, as its ↗ ZIA would), then a ↗ to each other atelier it touches.
    const voices = room ? nodeVoices(room, node) : [];
    const jumps = room && go ? nodeJumps(room, node) : [];
    const zia = jumps.find(jump => jump.tab === 'zia');
    const row = el('span', { class: 'logic-jumps' });
    const link = (chip: HTMLElement, jump: LogicJump) => {
      chip.setAttribute('role', 'link');
      chip.dataset.graphJump = jump.tab;
      chip.addEventListener('click', event => { event.stopImmediatePropagation(); event.preventDefault(); go!(jump); }, { capture: true });
    };
    for (const who of voices) {
      const mark = el('span', { class: 'logic-voice', 'data-graph-voice': who, text: aiCast[who].name, title: `${aiCast[who].name} parle ou est écoutée ici` + (zia ? ' · ' + zia.title : '') });
      mark.style.setProperty('--voice', aiCast[who].ink);
      mark.style.setProperty('--voice-bg', aiCast[who].background);
      if (zia) link(mark, zia);
      row.append(mark);
    }
    if (voices.length) card.dataset.voices = voices.join(' ');
    for (const jump of jumps) {
      if (jump === zia && voices.length) continue;
      const chip = el('span', { title: jump.title, text: '↗ ' + logicTabWords[jump.tab] });
      chip.style.setProperty('--tab', logicTabColours[jump.tab]);
      link(chip, jump);
      row.append(chip);
    }
    if (row.childElementCount) card.append(row);
    return card;
  }
  function buttonFor(line: LogicLine) {
    const id = line.system + ':' + line.key;
    // ORCH-9 (docs/125): a line clicked lights its chain as an object does (what starts it, what it does).
    // ORCH-12: a message is no sheet of its own: its click only lights who sends it and who waits for it
    // (it used to open the first reaction met, or « Objectifs » when only ZIA sends it).
    const card = button('', { 'data-mixed-line': id }, () => { lit = id; if (selected) quiet = true; if (line.system !== 'message') open(line); draw(); });
    card.append(el('small', {}, glyph(systemIcons[line.system]), origin[line.system] + scope.label(line),
      line.off ? el('b', { text: 'Désactivée' }) : undefined),
      el('strong', { text: line.group ? line.group + ' · ' + line.label : line.label }),
      el('span', { text: line.detail }));
    if (line.system === 'reaction') {
      const targets: string[] = [];
      for (const [id, usage] of line.objects) {
        const label = names.get(id);
        if (usage.has('commands') && label && !line.detail.includes(label)) targets.push(label);
      }
      if (targets.length) card.append(el('em', { text: 'Agit sur · ' + targets.join(', ') }));
    }
    return card;
  }
  // AUTO-4d (docs/97): a capacity of the left panel dropped on the graph: its reaction, card at the right.
  result.addEventListener('dragover', event => {
    if (!event.dataTransfer?.types.includes(ABILITY_DRAG)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    result.setAttribute('data-drop', '');
  });
  result.addEventListener('dragleave', event => { if (!result.contains(event.relatedTarget as Node)) result.removeAttribute('data-drop'); });
  result.addEventListener('drop', event => {
    result.removeAttribute('data-drop');
    const data = event.dataTransfer?.getData(ABILITY_DRAG);
    if (!data) return;
    event.preventDefault();
    const { mode, chosen } = JSON.parse(data) as { mode: 'when' | 'do'; chosen: { when?: Trigger; step?: Step } };
    create(mode, chosen);
  });
  // AUTO-4c (docs/97): pull from an object's port to another object, then choose the link.
  let menu: HTMLElement | undefined;
  const closeMenu = () => { menu?.remove(); menu = undefined; };
  result.addEventListener('pointerdown', event => {
    const port = (event.target as HTMLElement).closest<HTMLElement>('[data-graph-port]');
    const plane = result.querySelector<HTMLElement>('.logic-graph');
    const svg = plane?.querySelector('svg');
    if (!port || !plane || !svg || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    closeMenu();
    const from = port.dataset.graphPort!;
    const origin = plane.getBoundingClientRect();
    const start = port.getBoundingClientRect();
    const x1 = start.left + start.width / 2 - origin.left, y1 = start.top + start.height / 2 - origin.top;
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('data-kind', 'pull');
    svg.append(line);
    const move = (at: PointerEvent) => {
      const x2 = at.clientX - origin.left, y2 = at.clientY - origin.top;
      line.setAttribute('d', `M${x1} ${y1} C${x1 + 50} ${y1},${x2 - 50} ${y2},${x2} ${y2}`);
    };
    const up = (at: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      line.remove();
      // Onto an object of the graph, or of the tree at the left (objects no line names yet).
      const under = document.elementFromPoint(at.clientX, at.clientY);
      const target = under?.closest<HTMLElement>('[data-graph-object]')?.dataset.graphObject ?? under?.closest<HTMLElement>('[data-tree-item]')?.dataset.treeItem;
      const inside = at.clientX >= origin.left && at.clientX <= origin.right && at.clientY >= origin.top && at.clientY <= origin.bottom;
      if (target && target !== from) offer(from, target, inside ? at.clientX - origin.left : x1 + 12, inside ? at.clientY - origin.top : y1, plane);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
  });
  function offer(from: string, to: string, x: number, y: number, plane: HTMLElement) {
    if (!room) return;
    const name = (id: string) => room!.entities.find(item => item.id === id)?.label ?? id;
    const made = graphConnection(room, from, to);
    menu = el('div', { class: 'logic-connect', role: 'menu', 'aria-label': `Relier « ${name(from)} » à « ${name(to)} »`, 'data-graph-connect': `${from}>${to}` });
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
    menu.append(el('strong', { text: `« ${name(from)} » → « ${name(to)} »` }));
    for (const item of made.wires.slice(0, 4)) {
      menu.append(button(`Tant que « ${name(from)} » est actif : ${item.label}`, { role: 'menuitem', 'data-connect-wire': item.input,
        title: 'Un fil du câblage : l’état suit la source en continu' }, () => { closeMenu(); wire?.(from, to, item.input); }));
    }
    if (!made.wires.length && made.refused) menu.append(el('em', { text: `Pas de fil : ${made.refused}` }));
    if (made.when && made.does) {
      const when = made.when, does = made.does;
      menu.append(button(`Quand « ${name(from)} » ${when.label} : ${does.label} « ${name(to)} »`, { role: 'menuitem', 'data-connect-reaction': '',
        title: 'Une réaction, à régler ensuite dans sa fiche' }, () => { closeMenu(); create('when', { when: when.make(), step: does.make() }); }));
    }
    menu.append(button('Annuler', { 'data-connect-cancel': '' }, closeMenu));
    menu.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); closeMenu(); } });
    plane.append(menu);
    menu.querySelector<HTMLButtonElement>('button')?.focus();
  }
  // AUTO-4e.4 (docs/97): the graph by the keyboard. Arrows go from node to node (← → by column,
  // ↑ ↓ in the column), L on an object starts a wire (then arrows and Entrée or L on the target),
  // F2 opens what the node is, its name ready to type.
  let pulling: string | undefined;
  const nodes = () => [...result.querySelectorAll<HTMLElement>('[data-graph-node]')];
  const placeOf = (node: HTMLElement) => ({ x: parseFloat(node.style.left) || 0, y: parseFloat(node.style.top) || 0 });
  function step(from: HTMLElement, key: string) {
    const at = placeOf(from);
    const others = nodes().filter(node => node !== from).map(node => ({ node, ...placeOf(node) }));
    const pick = (list: typeof others, score: (item: typeof others[number]) => number) => list.sort((a, b) => score(a) - score(b))[0]?.node;
    if (key === 'ArrowDown') return pick(others.filter(item => item.x === at.x && item.y > at.y), item => item.y);
    if (key === 'ArrowUp') return pick(others.filter(item => item.x === at.x && item.y < at.y), item => -item.y);
    const side = others.filter(item => key === 'ArrowRight' ? item.x > at.x : item.x < at.x);
    const column = pick(side, item => Math.abs(item.x - at.x));
    if (!column) return undefined;
    const x = placeOf(column).x;
    return pick(side.filter(item => item.x === x), item => Math.abs(item.y - at.y));
  }
  function stopPulling() {
    if (!pulling) return;
    result.querySelector(`[data-graph-object="${CSS.escape(pulling)}"]`)?.removeAttribute('data-pulling');
    pulling = undefined;
  }
  result.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'd' && group.length && montage) {
      event.preventDefault();
      event.stopPropagation();
      montage.duplicate(group);
      return;
    }
    const node = (event.target as HTMLElement).closest<HTMLElement>('[data-graph-node]');
    if (!node || event.ctrlKey || event.metaKey || event.altKey) return;
    const object = node.dataset.graphObject;
    if (event.key.startsWith('Arrow')) {
      const next = step(node, event.key);
      event.preventDefault();
      event.stopPropagation();
      next?.focus();
      next?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return;
    }
    const plane = result.querySelector<HTMLElement>('.logic-graph');
    if (pulling && plane && object && (event.key === 'Enter' || event.key.toLowerCase() === 'l') && object !== pulling) {
      event.preventDefault();
      event.stopPropagation();
      const from = pulling;
      stopPulling();
      const at = placeOf(node);
      offer(from, object, at.x + 12, at.y + 24, plane);
      return;
    }
    if (event.key === 'Escape' && pulling) { event.preventDefault(); event.stopPropagation(); stopPulling(); return; }
    if (event.key.toLowerCase() === 'l' && object && node.querySelector('[data-graph-port]')) {
      event.preventDefault();
      event.stopPropagation();
      stopPulling();
      pulling = object;
      node.setAttribute('data-pulling', '');
      return;
    }
    if (event.key === 'F2') {
      event.preventDefault();
      event.stopPropagation();
      if (object) { select?.(object); return; }
      node.click();
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.auto-reaction-slot:not([hidden]) [data-rx-jump="label"], .auto-reaction-slot:not([hidden]) input')?.focus());
    }
  });
  search.oninput = related.onchange = () => { draw(); root.scrollTop = 0; };
  /** ORCH-G1: what the summary lists, with what is shown now. */
  function summary(): LogicSummary | undefined {
    if (!current || !room) return undefined;
    const lines = current.sections.flatMap(section => section.lines);
    const chains = lines.filter(line => line.system === 'reaction' || line.system === 'rule');
    const pieces = scope.pieces().map(piece => ({
      ...piece,
      count: chains.filter(line => scope.places(line).has(piece.id)).length,
      builtin: lines.filter(line => line.system === 'builtin' && scope.places(line).has(piece.id)).length,
    }));
    const topics = new Map<string, number>();
    const written = new Set(chains.flatMap(line => line.system === 'reaction' && line.group ? [line.group] : []));
    for (const line of chains) if (line.group) topics.set(line.group, (topics.get(line.group) ?? 0) + 1);
    const entity = selected ? room.entities.find(item => item.id === selected) : undefined;
    const roles = entity ? objectLogic(current, entity.id) : undefined;
    const pieceOf = entity && (planRoomGroups(room)?.groups.find(item => item.members.includes(entity.id))?.label);
    const said = root.hasAttribute('data-phrases-on');
    const open = said ? phrases.story : undefined;
    const home = open?.piece ?? (said && activeTab.startsWith('piece:') ? activeTab.slice(6) : undefined);
    return {
      total: chains.length,
      stories: home === undefined ? undefined : { piece: home, open: open?.id, list: phrases.stories(home).map(item => ({ id: item.id, label: item.label, count: item.phrases.length, warned: item.phrases.some(phrase => phrase.warnings.length > 0) })) },
      pieces,
      topics: [...topics].map(([name, count]) => ({ name, count, wired: !written.has(name) })),
      lines: production.map(line => ({ id: line.id, label: line.label, count: line.sections.reduce((sum, section) => sum + section.steps.length, 0) })),
      sheets: sheets.sheets(),
      object: entity && roles ? { id: entity.id, label: entity.label, piece: pieceOf, count: new Set([...roles.commanded, ...roles.starts, ...roles.read]).size, shown: !quiet } : undefined,
      shown: { overview: activeTab === OVERVIEW, journey: activeTab === JOURNEY, line: activeTab.startsWith('line:') ? activeTab.slice(5) : undefined, piece: activeTab.startsWith('piece:') ? activeTab.slice(6) : '', topic: activeTab.startsWith('topic:') ? activeTab.slice(6) : undefined, sheet: activeTab.startsWith('sheet:') ? activeTab.slice(6) : '' },
    };
  }
  /** ORCH-G1: the summary shows one part of the level (one filter at a time), or the object chosen. */
  function show(target: LogicTarget) {
    lit = undefined;
    if (target.kind === 'object') { quiet = false; activeTab = ''; draw(); return; }
    if (target.kind === 'story') { presentation?.close(); phrases.openStory(target.piece, target.id); root.scrollTop = 0; return; }
    phrases.clear();
    if (selected) quiet = true;
    // ORCH-G3: a piece, a puzzle or a sheet opens as a tab of nodes; « Tout le niveau » is the map.
    const tab = target.kind === 'piece' ? 'piece:' + target.id : target.kind === 'topic' ? 'topic:' + target.name : target.kind === 'sheet' ? 'sheet:' + target.id : target.kind === 'line' ? 'line:' + target.id : target.kind === 'overview' ? OVERVIEW : target.kind === 'journey' ? JOURNEY : '';
    if (tab && !isMap(tab) && target.kind !== 'line' && !openTabs.includes(tab)) openTabs.push(tab);
    activeTab = tab;
    draw();
    root.scrollTop = 0;
  }
  return {
    summary,
    show,
    newSheet: () => sheets.create(),
    /** Called after each drawing (the summary follows the filters). */
    listen(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); },
    /** « Où ? » shows one room, and this object stands in another: a new reaction does not start from it. */
    elsewhere(id: string): boolean {
      const piece = activeTab.startsWith('piece:') ? activeTab.slice(6) : undefined;
      const home = room && planRoomGroups(room)?.groups.find(item => item.members.includes(id))?.id;
      return piece !== undefined && home !== undefined && home !== piece;
    },
    /** The atelier opens again: the selection it finds is the one of « Construire » (ORCH-G1). */
    arrive() { arriving = true; },
    /** ORCH-CLAIR: « Ce qui le commande » (right click in the view): the sentences that name the object chosen. */
    about() { if (mode() === 'phrases') { activeTab = ''; phrases.about(); } },
    get search() { return root.hasAttribute('data-phrases-on') ? phrases.search : search; },
    /** The first row of the graph's bars (ORCH-7: « Focus » sits there while editing). */
    bar: presentation ? modeBar : sheets.bar,
    /** ORCH-CLAIR: where the settings of a line stand (`undefined`: nowhere); `key` is the line's, when it has one. */
    place(slot: HTMLElement | undefined, key?: string) {
      if (!slot) { if (!card) return; card.slot.remove(); card = undefined; } else card = { slot, key };
      draw();
    },
    fill(next: Room, logic: LevelLogic, id?: string, picked: readonly string[] = []) {
      room = next;
      const changed = current !== logic;
      const nextGroup = picked.length > 1 ? picked : [];
      const regroup = nextGroup.join(' ') !== group.join(' ');
      group = nextGroup;
      const wasQuiet = quiet;
      if (arriving) { arriving = false; quiet = !!id; }
      else if (id !== selected) quiet = false;
      if (!changed && selected === id && !regroup && wasQuiet === quiet) return;
      if (id && id !== selected) lit = undefined;
      selected = id;
      current = logic;
      const entity = id && next.entities.find(item => item.id === id);
      roles = entity ? objectLogic(logic, entity.id) : undefined;
      if (entity && roles) {
        const previous = related.value;
        // ORCH-8 (docs/125): where it stands, Niveau › pièce › objet; a click on the piece shows that piece alone.
        const piece = planRoomGroups(next)?.groups.find(group => group.members.includes(entity.id));
        name.replaceChildren(...(piece ? [button(piece.label, { class: 'mixed-crumb', 'data-mixed-piece': piece.id, title: 'Ouvrir la feuille de cette pièce' }, () => show({ kind: 'piece', id: piece.id })), ' › '] : []), entity.label);
        name.title = (piece ? piece.label + ' › ' : '') + entity.label;
        related.replaceChildren(new Option('Sans filtre', ''), new Option('Tout ce qui le concerne', 'all'),
          new Option('Le commandent · ' + roles.commanded.length, 'commanded'),
          new Option('Il déclenche · ' + roles.starts.length, 'starts'),
          new Option('Le lisent · ' + roles.read.length, 'read'));
        related.value = previous;
        const { starts: trigger, commands } = reactionShortcuts(next, entity);
        when.hidden = !trigger;
        if (trigger) when.textContent = '+ Quand il ' + trigger.label + '…';
        command.hidden = !commands;
      } else related.value = '';
      if (changed) {
        names = objectNames(logic, next);
        production = productionLines(next);
        scope.fill(next, logic);
        sheets.fill(next, logic);
        // The sheets no longer draw (ORCH-G7): a sheet just saved has opened its tab, else draw here.
        draw();
        if (adopting) {
          const { sheet, before } = adopting;
          adopting = undefined;
          const made = (next.reactions ?? []).filter(item => !before.has(item.id)).map(item => item.id);
          // After this notification: the sheet's own commit comes back through `fill`.
          if (made.length) queueMicrotask(() => sheets.adopt(sheet, made));
        }
      } else draw();

    },
  };
}
