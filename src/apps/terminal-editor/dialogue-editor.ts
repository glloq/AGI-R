import { aiCast, aiCastIds, type AiCastId } from '../../content/ai-cast';
import { consoleFaces, faceIds } from '../../content/console-faces';
import {
  addNode, dialogueLayout, dialogueStarters, DIALOGUE_NODE_SIZE, duplicateNode, freeOut, incomingCounts, linkOut, moveNode, newDialogue, NODE_FAMILIES, nodeFamily, nodeOuts, removeNode, replaceNode, tailOut, sendOut, tidyDialogue,
  withDialogue, withoutDialogue,
} from '../../content/dialogue-edit';
import { DIALOGUE_CHANNELS, DIALOGUE_LIMITS, DIALOGUE_NODE_WORDS, DIALOGUE_WAIT_LOOKS, dialogueLinks, speakerOf, type Dialogue, type DialogueNode, type DialogueNodeKind } from '../../content/dialogues';
import { answerActions, withAnswerAction } from '../../content/dialogue-object';
import type { LogicOpen } from '../../content/level-logic';
import type { Reaction } from '../../content/reactions';
import type { Room } from '../../content/room';
import { artworkIds, artworkNames } from '../../content/surface-materials';
import { ZIA_DIRECTIONS, ZIA_MOODS, ziaDirections, ziaMoods, ziaReplyChoices } from '../../content/zia';
import { ziaSays } from '../../content/zia-lines';
import { mountDialogueTest } from './dialogue-test';
import { paintCastFace } from './cast-bar';
import { playerPreview } from './player-preview';
import { DIALOGUE_TEMPLATES, dialogueFromTemplate } from '../../content/dialogue-templates';
import { conditionEditor } from './dialogue-condition';
import { area, button, choice, field, h, input, type Pair } from './dom';

/**
 * « Dialogues » of the ZIA tab (lot DG-2, docs/98, greg 2026-12-17): the logic of an AI drawn as
 * a graph of nodes. Left, the level's dialogues and the palette of nodes; centre, one tab per open
 * dialogue (as in Meshs) and its graph — drag a node to move it, drag from an output (the dot on the
 * right) onto a node to link them, onto the background to unlink; right, the settings of the chosen
 * node, or of the dialogue when no node is chosen. When it starts is Orchestrer's (« Lancer le
 * dialogue »): this tab only says what the AI says and how the conversation goes on.
 */
export interface DialogueEditorHost {
  room(): Room | undefined;
  commit(room: Room): boolean;
  report(text: string): void;
  /** Redraws the page (a tab opened, a node chosen). */
  refresh(): void;
  /** Who the Distribution has chosen: the AI of a new dialogue (greg 2026-12-18). */
  who?(): AiCastId;
  /** The toolbar's choice of AI changes the Distribution's. */
  choose?(who: AiCastId): void;
  /** ZUX-3: makes `who` the chosen AI without redrawing the page (it is being drawn). */
  adopt?(who: AiCastId): void;
  /** ZUX-2: shows the « Modèles » section (the conversations ready to take). */
  showModels?(): void;
  /** ZUX-2: back to the dialogues (a model just made one). */
  showDialogues?(): void;
  /** LIENS-1 (docs/140): opens a line of the logic in the atelier that edits it. */
  openLogic?(target: LogicOpen): void;
}

/** What the author has open: kept by the page across redraws. */
export interface DialogueEditorState {
  open: string[];
  /** ZUX-9: the page has been drawn once (the first dialogue may choose the AI only then). */
  seen?: boolean;
  /** ZUX-8: the test plays from this node instead of the start (once, then from the start again). */
  testFrom?: string | undefined;
  current?: string | undefined;
  node?: string | undefined;
}

const SVG = 'http://www.w3.org/2000/svg';
const { width: W, row: ROW, head: HEAD } = DIALOGUE_NODE_SIZE;
/** Height of the coloured band at the top of a node. */
const BAND = 20;
const PALETTE: readonly DialogueNodeKind[] = ['say', 'choice', 'typed', 'wait', 'mood', 'face', 'if', 'end'];
/** Toolbar signs of the node kinds (greg 2026-12-18: create in a click, read at a glance). */
const KIND_ICONS: Readonly<Record<DialogueNodeKind, string>> = { start: '▶', say: '💬', choice: '☰', typed: '⌨', wait: '⏱', mood: '☺', face: '◉', if: '⑂', end: '■' };
/** Their short words in the toolbar. */
const KIND_SHORT: Readonly<Record<DialogueNodeKind, string>> = { start: 'Départ', say: 'Message', choice: 'Choix', typed: 'Texte', wait: 'Attente', mood: 'Humeur', face: 'Visage', if: 'Condition', end: 'Fin' };
const KIND_HINTS: Readonly<Record<DialogueNodeKind, string>> = {
  start: 'Où le dialogue commence quand Orchestrer le lance',
  say: 'L’IA dit une phrase : au téléphone, en notification ou par un haut-parleur',
  choice: 'Une question au téléphone, 1 à 4 réponses : une sortie par réponse',
  typed: 'Une question au téléphone : le joueur écrit, une sortie par groupe de mots, plus « autre chose »',
  wait: 'Un temps : l’IA réfléchit, cherche ou ne fait rien',
  mood: 'Change l’humeur de l’IA et son affection pour R-01',
  face: 'Une expression sur ses écrans, quelques secondes',
  if: 'Lit la logique du niveau (humeur, affection, mémoires, parties du joueur) : sortie « oui » ou « non »',
  end: 'Le dialogue s’arrête ; peut envoyer un message à la logique',
};
/**
 * The faces of the AIs as small pictures, for the head of the nodes (docs/108 § 4: the head and the
 * colour of who speaks, top left). Painted once, the page redrawn when they are ready.
 */
const castIcons = new Map<AiCastId, string>();
let castIconsLoading = false;
/** ZUX-2: the left list shows every AI's dialogues, not only the chosen one's. */
let listAll = false;

function castIcon(who: AiCastId, ready: () => void) {
  if (!castIconsLoading) {
    castIconsLoading = true;
    void Promise.all(aiCastIds.map(id => {
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 66;
      return paintCastFace(canvas, id).then(() => { castIcons.set(id, canvas.toDataURL()); });
    })).then(ready, () => undefined);
  }
  return castIcons.get(who);
}

/** Pan and zoom of each dialogue's graph, kept while the Lab is open. */
const views = new Map<string, { pan: [number, number]; scale: number }>();
/** ZUX-1: the next drawing of these dialogues shows the whole graph (« Tout voir »), however small. */
const fitAll = new Set<string>();
/** ZUX-1: the zoom the graph opens at, readable (greg 2026-12-20: tiny nodes at 1366 px). */
const READABLE = 0.85;
/** ZUX-1: the chosen node takes the keyboard after the redraw (Suppr, Ctrl+D, Échap work at once). */
let focusChosen = false;
/** ZUX-7: the node chosen by the keyboard is brought into view after the redraw. */
let revealChosen = false;
/** ZUX-7: a double click on a node puts the cursor in its words (inspector). */
let editChosen = false;
let lastClick: { id: string; at: number } | undefined;
const ZOOM = { min: 0.3, max: 2.5 } as const;

function svg<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number> = {}) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/** One line of a node, in the graph. */
export function dialogueNodePreview(node: DialogueNode): string {
  switch (node.kind) {
    case 'start': return 'lancé par Orchestrer';
    case 'say': return `${DIALOGUE_CHANNELS[node.channel]} : ${node.text ?? node.say ?? ''}`;
    case 'choice': case 'typed': return node.text;
    case 'wait': return `${node.seconds} s, ${DIALOGUE_WAIT_LOOKS[node.look]}`;
    case 'mood': return [node.mood ? ZIA_MOODS[node.mood].label : '', node.affection ? `♥ ${node.affection > 0 ? '+' : ''}${node.affection}` : ''].filter(Boolean).join(', ') || '—';
    case 'face': return `${consoleFaces[node.face]?.label ?? node.face}, ${node.seconds} s`;
    case 'if': return `si ${node.if.terms.length} condition${node.if.terms.length > 1 ? 's' : ''}`;
    case 'end': return node.send ? `envoie ${node.send}` : 'fin';
  }
}

const nodeHeight = (node: DialogueNode) => HEAD + Math.max(1, nodeOuts(node).length) * ROW;

export function renderDialogueEditor(host: DialogueEditorHost, state: DialogueEditorState, library: HTMLElement, panel: HTMLElement, settings: HTMLElement) {
  const room = host.room();
  if (!room) return;
  const all = room.dialogues ?? [];
  state.open = state.open.filter(id => all.some(item => item.id === id));
  if (state.current && !all.some(item => item.id === state.current)) state.current = undefined;
  const chosenAi = host.who?.() ?? 'zia';
  // ZUX-9: an open tab of the chosen AI, else her first dialogue.
  if (!state.current) state.current = state.open.find(id => (all.find(item => item.id === id)?.who ?? 'zia') === chosenAi)
    ?? all.find(item => (item.who ?? 'zia') === chosenAi)?.id;
  if (state.current && !state.open.includes(state.current)) state.open = [...state.open, state.current];
  // ZUX-3: the very first time, if the chosen AI has none, the level's first dialogue opens and its
  // AI becomes the chosen one (the list and the graph speak of the same AI).
  if (!state.seen && !state.current && all.length) {
    const first = all[0]!;
    state.current = first.id;
    state.open = [first.id];
    host.adopt?.(first.who ?? 'zia');
  }
  state.seen = true;
  const dialogue = all.find(item => item.id === state.current);
  if (dialogue && !dialogue.nodes.some(node => node.id === state.node)) state.node = undefined;
  if (state.node) state.testFrom = undefined;

  const commitDialogue = (next: Dialogue, previous = next.id, words?: string) => {
    const current = host.room();
    const made = current ? withDialogue(current, next, previous) : undefined;
    if (!made) { host.report('Ce changement rendrait le dialogue invalide : il n’est pas appliqué.'); return false; }
    if (previous !== next.id) {
      state.open = state.open.map(id => id === previous ? next.id : id);
      if (state.current === previous) state.current = next.id;
    }
    if (host.commit(made) && words) host.report(words);
    return true;
  };
  // ZUX-2: opening a dialogue chooses its AI above (her voice, her screens, her list).
  const follow = (id: string) => {
    const who = ownerOf(all.find(item => item.id === id) ?? { id, label: '', nodes: [] });
    if (host.choose && who !== (host.who?.() ?? 'zia')) host.choose(who); else host.refresh();
  };
  const openDialogue = (id: string) => {
    if (!state.open.includes(id)) state.open = [...state.open, id];
    state.current = id;
    state.node = undefined;
    follow(id);
  };

  // Left (ZUX-2, docs/126): the chosen AI's dialogues — choose a face above, work with her words.
  const chosenWho = host.who?.() ?? 'zia';
  const ownerOf = (item: Dialogue) => item.who ?? 'zia';
  const shown = listAll ? all : all.filter(item => ownerOf(item) === chosenWho);
  const list = h('ul', { className: 'zia-exchange-list dlg-list' });
  list.dataset.dlgList = listAll ? 'all' : chosenWho;
  for (const item of shown) {
    const colour = aiCast[ownerOf(item)].ink;
    const entry = button(item.label, () => openDialogue(item.id), `Ouvrir « ${item.label} » (${aiCast[ownerOf(item)].name})`, { dlgOpen: item.id });
    const dot = h('span', { className: 'dlg-dot' });
    dot.style.background = colour;
    entry.prepend(dot);
    if (item.id === state.current) entry.setAttribute('aria-current', 'true');
    // ZUX-12 (docs/126): a dialogue nothing launches says so in the list (Orchestrer, « Lancer le dialogue »).
    if (!dialogueStarters(room, item.id).length) {
      const idle = h('span', { className: 'dlg-idle', textContent: 'pas lancé', title: 'Aucune réaction ne le lance : dans Orchestrer, ajoutez l’action « Lancer le dialogue »' });
      idle.dataset.dlgIdle = item.id;
      entry.append(idle);
    }
    list.append(h('li', {}, entry));
  }
  const others = all.length - all.filter(item => ownerOf(item) === chosenWho).length;
  const allToggle = button(listAll ? `Seulement ${aiCast[chosenWho].name}` : `Toutes les IA (${all.length})`, () => { listAll = !listAll; host.refresh(); },
    listAll ? `Ne montrer que les dialogues de ${aiCast[chosenWho].name}` : 'Montrer les dialogues de toutes les IA', { dlgListAll: String(listAll) });
  allToggle.classList.add('dlg-list-all');
  allToggle.hidden = !listAll && !others;
  const listHead = h('div', { className: 'dlg-list-head' }, h('b', { textContent: listAll ? `Dialogues des IA (${all.length})` : `Dialogues de ${aiCast[chosenWho].name} (${shown.length})` }), allToggle);
  listHead.dataset.dlgListHead = '';
  listHead.style.setProperty('--cast-ink', aiCast[chosenWho].ink);
  // Centre, top (greg 2026-12-18): a toolbar to make a dialogue and its nodes in one click.
  // ZUX-2: the AI of a new dialogue is the face chosen above; its models are in « Modèles ».
  const add = button(`＋ Dialogue de ${aiCast[chosenWho].name}`, () => {
    const current = host.room();
    if (!current) return;
    if ((current.dialogues ?? []).length >= DIALOGUE_LIMITS.dialogues) { host.report(`Au plus ${DIALOGUE_LIMITS.dialogues} dialogues par niveau.`); return; }
    const made = newDialogue(current, `Dialogue ${(current.dialogues ?? []).length + 1}`, chosenWho);
    state.open = [...state.open, made.id];
    state.current = made.id;
    state.node = undefined;
    commitDialogue(made, made.id, 'Nouveau dialogue : un départ, un message, une fin. Orchestrer le lance (« Lancer le dialogue »).');
  }, `Un nouveau dialogue de ${aiCast[chosenWho].name} : un départ, un message, une fin (choisissez une autre IA en haut à gauche)`, { dlgAdd: '' });
  add.classList.add('dlg-tool-main');
  add.style.setProperty('--cast-ink', aiCast[chosenWho].ink);
  const models = button('Modèles…', () => host.showModels?.(), 'Une conversation toute faite (bonjour, oui / non, indice, photo…), à reprendre', { dlgOpenModels: '' });
  const palette = h('div', { className: 'dlg-palette', role: 'group' });
  palette.setAttribute('aria-label', 'Ajouter un nœud');
  palette.dataset.dlgPalette = '';
  const chosenNode = dialogue?.nodes.find(node => node.id === state.node);
  for (const kind of PALETTE) {
    const tool = button('', () => {
      if (!dialogue) return;
      const source = dialogue.nodes.find(node => node.id === state.node);
      const tail = source ? undefined : tailOut(dialogue);
      const out = source ? freeOut(source) : tail;
      const from = source?.id ?? tail?.node;
      const made = addNode(dialogue, kind, from && out ? { node: from, key: out.key } : undefined);
      if (!made) { host.report(`Au plus ${DIALOGUE_LIMITS.nodes} nœuds par dialogue.`); return; }
      state.node = made.id;
      commitDialogue(made.dialogue, dialogue.id, from && out ? `${DIALOGUE_NODE_WORDS[kind]} ajouté après « ${from} » (${out.label}).` : `${DIALOGUE_NODE_WORDS[kind]} ajouté : reliez une sortie à lui.`);
    }, `${DIALOGUE_NODE_WORDS[kind]} : ${KIND_HINTS[kind]}. ${chosenNode ? `Ajouté après « ${chosenNode.id} » et relié.` : 'Ajouté à la fin de la conversation et relié.'}`, { dlgPaletteAdd: kind });
    tool.append(h('span', { className: 'dlg-tool-icon', textContent: KIND_ICONS[kind] }), h('span', { className: 'dlg-tool-word', textContent: KIND_SHORT[kind] }));
    tool.disabled = !dialogue;
    palette.append(tool);
  }
  // docs/108 § 4: join a node already there (two answers, one follow-up) without dragging.
  const linkTo = h('select');
  linkTo.setAttribute('aria-label', 'Relier le nœud choisi à…');
  linkTo.title = 'Relier une sortie libre du nœud choisi à un nœud déjà posé (plusieurs réponses peuvent mener à la même suite)';
  linkTo.dataset.dlgLinkTo = '';
  const linkable = chosenNode && nodeOuts(chosenNode).length ? chosenNode : undefined;
  linkTo.append(new Option('⇢ Relier à…', ''), ...(dialogue && linkable ? dialogue.nodes.filter(node => node.id !== linkable.id && node.kind !== 'start').map(node => new Option(`${DIALOGUE_NODE_WORDS[node.kind]} · ${node.id}`, node.id)) : []));
  linkTo.disabled = !linkable;
  linkTo.onchange = () => {
    if (!dialogue || !linkable || !linkTo.value) return;
    const out = freeOut(linkable) ?? nodeOuts(linkable)[0]!;
    commitDialogue(linkOut(dialogue, linkable.id, out.key, linkTo.value), dialogue.id, `« ${linkable.id} » (${out.label}) mène maintenant à « ${linkTo.value} ».`);
  };
  const fit = button('⤢', () => { if (dialogue) { views.delete(dialogue.id); fitAll.add(dialogue.id); host.refresh(); } }, 'Tout voir : le graphe entier dans la vue (touche F sur le graphe)', { dlgFit: '' });
  // ZUX-1 (docs/126): copy the chosen node (its outputs lead to the same follow-ups), tidy the graph.
  const copy = button('⧉', () => duplicate(), 'Dupliquer le nœud choisi : la copie mène aux mêmes suites (Ctrl+D)', { dlgToolCopy: '' });
  copy.disabled = !chosenNode || chosenNode.kind === 'start';
  const tidy = button('▦', () => {
    if (!dialogue) return;
    views.delete(dialogue.id);
    commitDialogue(tidyDialogue(dialogue), dialogue.id, 'Graphe rangé : chaque nœud en colonne selon sa distance au départ. Annuler remet les places.');
  }, 'Ranger le graphe : les nœuds en colonnes depuis le départ (Annuler remet les places)', { dlgToolTidy: '' });
  tidy.disabled = !dialogue || !dialogue.nodes.some(node => node.at);
  function duplicate() {
    if (!dialogue || !chosenNode || chosenNode.kind === 'start') return;
    const made = duplicateNode(dialogue, chosenNode.id);
    if (!made) { host.report(`Au plus ${DIALOGUE_LIMITS.nodes} nœuds par dialogue.`); return; }
    state.node = made.id;
    focusChosen = true;
    commitDialogue(made.dialogue, dialogue.id, `« ${chosenNode.id} » copié en « ${made.id} » : ses sorties mènent aux mêmes suites ; reliez une sortie à lui.`);
  }
  const remove = button('🗑', () => {
    if (!dialogue || !chosenNode || chosenNode.kind === 'start') return;
    state.node = undefined;
    commitDialogue(removeNode(dialogue, chosenNode.id), dialogue.id, `Nœud « ${chosenNode.id} » retiré.`);
  }, 'Retirer le nœud choisi (Suppr)', { dlgToolRemove: '' });
  remove.disabled = !chosenNode || chosenNode.kind === 'start';
  // ZUX-8 (docs/126): ▶ plays from the chosen node (its branch, without replaying the beginning).
  const play = button('▶', () => {
    state.testFrom = chosenNode && chosenNode.kind !== 'start' ? chosenNode.id : undefined;
    state.node = undefined;
    host.refresh();
  }, chosenNode && chosenNode.kind !== 'start' ? `Essayer à droite à partir de « ${chosenNode.id} », comme en jeu` : 'Jouer la conversation à droite, comme en jeu', { dlgToolTest: '' });
  play.disabled = !dialogue || !chosenNode;
  const toolbar = h('div', { className: 'dlg-toolbar', role: 'toolbar' }, palette, h('span', { className: 'term-spring' }), linkTo, copy, tidy, fit, remove, play);
  toolbar.setAttribute('aria-label', 'Outils du dialogue');
  toolbar.dataset.dlgToolbar = '';
  library.append(
    h('p', { className: 'term-hint', textContent: 'Ce que disent ZIA et les autres IA, en nœuds. Quand ça commence : Orchestrer (« Lancer le dialogue »).' }),
    listHead, list);
  if (!shown.length) library.append(h('p', { className: 'term-hint', textContent: `${aiCast[chosenWho].name} n’a pas encore de dialogue : « ${add.textContent} » ou « Modèles… » en haut.` }));

  // Centre: the tabs of the open dialogues, then the graph.
  const tabs = h('div', { className: 'dlg-tabs', role: 'tablist' });
  tabs.dataset.dlgTabs = '';
  for (const id of state.open) {
    const item = all.find(entry => entry.id === id)!;
    const tab = h('div', { className: 'dlg-tab', role: 'tab' },
      button(item.label, () => { state.current = id; state.node = undefined; follow(id); }, `Onglet « ${item.label} »`, { dlgTab: id }),
      button('×', () => {
        state.open = state.open.filter(other => other !== id);
        if (state.current === id) { state.current = state.open[0]; state.node = undefined; }
        host.refresh();
      }, `Fermer l’onglet « ${item.label} »`, { dlgClose: id }));
    tab.setAttribute('aria-selected', String(id === state.current));
    tabs.append(tab);
  }
  // A new dialogue opens as one more tab: its button ends the row of tabs, as in Meshs.
  tabs.append(h('span', { className: 'term-spring' }), h('div', { className: 'dlg-tool-group dlg-new' }, models, add));
  panel.append(tabs, toolbar);
  if (!dialogue) {
    const empty = h('p', { className: 'term-hint', textContent: shown.length ? 'Ouvrez un dialogue à gauche.' : `${aiCast[chosenWho].name} n’a pas encore de dialogue : « ${add.textContent} » en crée un vide, « Modèles… » une conversation toute faite.` });
    empty.dataset.dlgEmpty = chosenWho;
    panel.append(empty);
    // ZIA-FIN (docs/103): nothing open, the right column sums up the level's dialogues, as Sons
    // shows its budget: who speaks, how many nodes, and what launches each one.
    settings.append(levelDialogues(room, all, id => { if (!state.open.includes(id)) state.open = [...state.open, id]; state.current = id; state.node = undefined; host.refresh(); }));
    return;
  }
  const box = h('div', { className: 'term-graph-box dlg-graph-box' });
  box.append(...drawGraph(dialogue, state, host, commitDialogue));
  panel.append(box);
  // ZUX-1: the node just chosen (or made) takes the keyboard at once.
  if (focusChosen) {
    focusChosen = false;
    if (state.node) box.querySelector<SVGGElement>(`[data-dlg-node="${CSS.escape(state.node)}"]`)?.focus({ preventScroll: true });
  }

  // Right: the chosen node, or the dialogue.
  const node = dialogue.nodes.find(item => item.id === state.node);
  if (node) renderNode(dialogue, node, state, host, commitDialogue, settings);
  else renderDialogueSettings(room, dialogue, state, host, commitDialogue, settings);
  // ZUX-7: double-clicked, the node's words take the cursor (its text, else its first setting).
  if (editChosen && node) {
    editChosen = false;
    const words = ['dlg-text', 'dlg-say', 'dlg-choice-0', 'dlg-seconds', 'dlg-mood', 'dlg-face'].map(key => settings.querySelector<HTMLElement>(`[data-term-key="${key}"]`)).find(Boolean);
    requestAnimationFrame(() => { words?.focus({ preventScroll: false }); if (words instanceof HTMLTextAreaElement) words.select(); });
  }
}

type Commit = (next: Dialogue, previous?: string, words?: string) => boolean;

function drawGraph(dialogue: Dialogue, state: DialogueEditorState, host: DialogueEditorHost, commit: Commit) {
  const fresh = !views.has(dialogue.id);
  const view = views.get(dialogue.id) ?? { pan: [30, 30] as [number, number], scale: 1 };
  views.set(dialogue.id, view);
  const root = svg('svg', { class: 'term-graph dlg-graph', role: 'application', tabindex: 0, 'aria-label': 'Graphe du dialogue : glisser un nœud pour le déplacer, glisser une sortie sur un nœud pour les relier, double clic sur le fond pour ajouter un message, double clic sur un nœud pour écrire ses mots, flèches gauche et droite pour suivre la conversation, molette pour zoomer, glisser le fond pour se déplacer' });
  root.dataset.dlgGraph = dialogue.id;
  // The page gives the keyboard back to the graph after a redraw (same key).
  root.dataset.termKey = 'dlg-graph';
  const defs = svg('defs');
  const marker = svg('marker', { id: 'dlg-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
  marker.append(svg('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#7fb8a0' }));
  defs.append(marker);
  const layer = svg('g');
  const transform = () => layer.setAttribute('transform', `translate(${view.pan[0]} ${view.pan[1]}) scale(${view.scale})`);
  root.append(defs, layer);
  transform();
  const places = dialogueLayout(dialogue);
  const edges = svg('g', { class: 'term-edges' });
  const nodes = svg('g', { class: 'term-nodes' });
  const ghost = svg('path', { class: 'term-edge dlg-ghost', 'marker-end': 'url(#dlg-arrow)' });
  ghost.style.display = 'none';
  layer.append(edges, nodes, ghost);
  const byId = new Map(dialogue.nodes.map(item => [item.id, item]));
  const arrows = incomingCounts(dialogue);
  const toGraph = (event: PointerEvent): [number, number] => {
    const box = root.getBoundingClientRect();
    return [(event.clientX - box.left - view.pan[0]) / view.scale, (event.clientY - box.top - view.pan[1]) / view.scale];
  };

  for (const node of dialogue.nodes) {
    const [x, y] = places.get(node.id)!;
    nodeOuts(node).forEach((out, row) => {
      const target = out.next ? byId.get(out.next) : undefined;
      const to = target ? places.get(target.id) : undefined;
      if (!target || !to) return;
      const sx = x + W;
      const sy = y + HEAD + row * ROW + ROW / 2;
      const ex = to[0];
      const ey = to[1] + HEAD / 2;
      const bend = Math.max(40, Math.abs(ex - sx) / 2);
      const path = svg('path', { d: `M${sx} ${sy} C${sx + bend} ${sy} ${ex - bend} ${ey} ${ex} ${ey}`, class: `term-edge${out.send ? ' dlg-sends' : ''}`, 'marker-end': 'url(#dlg-arrow)' });
      path.dataset.dlgEdge = `${node.id}:${out.key}`;
      edges.append(path);
    });
    const height = nodeHeight(node);
    const group = svg('g', { class: `term-node dlg-node is-${node.kind}`, transform: `translate(${x} ${y})`, tabindex: 0, role: 'button', 'aria-label': `${DIALOGUE_NODE_WORDS[node.kind]} « ${node.id} »` });
    group.dataset.dlgNode = node.id;
    if (node.id === state.node) group.classList.add('is-selected');
    if (node.kind === 'start') group.classList.add('is-start');
    const speaker = speakerOf(dialogue, 'who' in node ? node : {});
    // docs/108 § 4: a band in the colour of the kind of message, the head of who speaks at its left.
    const family = nodeFamily(node);
    group.dataset.dlgFamily = family;
    group.dataset.dlgWho = speaker;
    group.append(svg('rect', { width: W, height, rx: 5 }));
    const band = svg('path', { d: `M0 ${BAND} V5 Q0 0 5 0 H${W - 5} Q${W} 0 ${W} 5 V${BAND} Z`, class: 'dlg-band' });
    band.style.fill = NODE_FAMILIES[family].colour;
    group.append(band);
    const head = svg('g', { class: 'dlg-head', transform: 'translate(3 1)' });
    const frame = svg('rect', { width: 26, height: 18, rx: 3 });
    frame.style.fill = aiCast[speaker].background;
    frame.style.stroke = aiCast[speaker].ink;
    head.append(frame);
    const icon = castIcon(speaker, host.refresh);
    if (icon) head.append(svg('image', { href: icon, x: 1, y: 1, width: 24, height: 16 }));
    const who = svg('title');
    who.textContent = aiCast[speaker].name;
    head.append(who);
    group.append(head);
    const title = svg('text', { x: 34, y: 14, class: 'term-node-title dlg-band-title' });
    title.textContent = `${DIALOGUE_NODE_WORDS[node.kind]} · ${node.id}`;
    const arriving = arrows.get(node.id) ?? 0;
    if (arriving > 1) {
      const joined = svg('text', { x: W - 6, y: 14, 'text-anchor': 'end', class: 'dlg-joined' });
      joined.textContent = `⇢${arriving}`;
      const tip = svg('title');
      tip.textContent = `${arriving} flèches arrivent ici : plusieurs réponses rejoignent la même suite`;
      joined.append(tip);
      group.append(joined);
    }
    const body = svg('text', { x: 12, y: 33, class: 'term-node-text' });
    const preview = dialogueNodePreview(node);
    body.textContent = preview.length > 28 ? `${preview.slice(0, 27)}…` : preview;
    group.append(title, body);
    if (node.kind !== 'start') group.append(svg('circle', { cx: 0, cy: HEAD / 2, r: 5, class: 'dlg-port is-in' }));
    nodeOuts(node).forEach((out, row) => {
      const cy = HEAD + row * ROW + ROW / 2;
      const words = svg('text', { x: W - 12, y: cy + 4, 'text-anchor': 'end', class: 'dlg-out-label' });
      words.textContent = `${out.send ? '✉ ' : ''}${out.label.slice(0, 20)}`;
      const port = svg('circle', { cx: W, cy, r: 6, class: `dlg-port is-out${out.next ? ' is-linked' : ''}` });
      port.dataset.dlgOut = `${node.id}:${out.key}`;
      const tip = svg('title');
      tip.textContent = `Sortie « ${out.label} » : glisser sur un nœud pour la relier, sur le fond pour ajouter un nœud là${out.next ? ` ou la détacher (mène à « ${out.next} »)` : ''}`;
      port.append(tip);
      group.append(words, port);
      wirePort(port, node.id, out.key, [x + W, y + cy]);
    });
    wireNode(group, node.id, [x, y]);
    nodes.append(group);
  }

  /** ZUX-6: the menu of a wire dropped on the background: a node of each kind, or « Détacher ». */
  function dropMenu(id: string, key: string, at: [number, number], event: PointerEvent) {
    menu?.remove();
    const linked = nodeOuts(byId.get(id)!).find(out => out.key === key)?.next;
    const items = PALETTE.map(kind => {
      const item = button('', () => {
        menu?.remove();
        const made = addNode(dialogue, kind, { node: id, key });
        if (!made) { host.report(`Au plus ${DIALOGUE_LIMITS.nodes} nœuds par dialogue.`); return; }
        state.node = made.id;
        focusChosen = true;
        commit(moveNode(made.dialogue, made.id, [at[0] + 10, at[1] - HEAD / 2]), dialogue.id, `${DIALOGUE_NODE_WORDS[kind]} ajouté après « ${id} ».`);
      }, `${DIALOGUE_NODE_WORDS[kind]} : ${KIND_HINTS[kind]}`, { dlgDropAdd: kind });
      item.append(h('span', { className: 'dlg-tool-icon', textContent: KIND_ICONS[kind] }), h('span', { textContent: KIND_SHORT[kind] }));
      return item;
    });
    if (linked) items.push(button('✂ Détacher', () => { menu?.remove(); commit(linkOut(dialogue, id, key, undefined), dialogue.id, `Sortie de « ${id} » détachée : le dialogue s’arrête là.`); },
      `Détacher la sortie (elle mène à « ${linked} »)`, { dlgDropUnlink: '' }));
    items.push(button('Annuler', () => menu?.remove(), 'Fermer ce menu (Échap)', { dlgDropCancel: '' }));
    const box = root.getBoundingClientRect();
    const element = h('div', { className: 'dlg-drop-menu', role: 'menu' }, h('b', { textContent: 'Ajouter ici' }), ...items);
    element.dataset.dlgDropMenu = `${id}:${key}`;
    element.style.left = `${Math.min(event.clientX - box.left, box.width - 150)}px`;
    element.style.top = `${Math.min(event.clientY - box.top, box.height - 290)}px`;
    element.onkeydown = keyed => { if (keyed.key === 'Escape') { keyed.stopPropagation(); element.remove(); } };
    menu = element;
    root.parentElement?.append(element);
    element.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }
  let menu: HTMLElement | undefined;

  function wirePort(port: SVGCircleElement, id: string, key: string, from: [number, number]) {
    port.addEventListener('pointerdown', event => {
      event.stopPropagation();
      port.setPointerCapture(event.pointerId);
      ghost.style.display = '';
      const move = (moved: PointerEvent) => {
        const [tx, ty] = toGraph(moved);
        ghost.setAttribute('d', `M${from[0]} ${from[1]} C${from[0] + 60} ${from[1]} ${tx - 60} ${ty} ${tx} ${ty}`);
      };
      move(event);
      port.onpointermove = move;
      port.onpointerup = up => {
        port.onpointermove = null;
        port.onpointerup = null;
        ghost.style.display = 'none';
        const [tx, ty] = toGraph(up);
        if (Math.hypot(tx - from[0], ty - from[1]) < 8) return;
        const hit = document.elementFromPoint(up.clientX, up.clientY)?.closest<SVGGElement>('[data-dlg-node]');
        const to = hit?.dataset.dlgNode;
        // ZUX-6 (docs/126): dropped on the background, a small menu makes the next node right there.
        if (!to) { dropMenu(id, key, [tx, ty], up); return; }
        commit(linkOut(dialogue, id, key, to), dialogue.id, `« ${id} » mène à « ${to} ».`);
      };
    });
  }

  function wireNode(group: SVGGElement, id: string, start: [number, number]) {
    let drag: { x: number; y: number; moved: boolean } | undefined;
    group.addEventListener('pointerdown', event => {
      event.stopPropagation();
      drag = { x: event.clientX, y: event.clientY, moved: false };
      group.setPointerCapture(event.pointerId);
    });
    group.addEventListener('pointermove', event => {
      if (!drag) return;
      const dx = (event.clientX - drag.x) / view.scale;
      const dy = (event.clientY - drag.y) / view.scale;
      if (Math.hypot(dx, dy) > 3) drag.moved = true;
      if (drag.moved) group.setAttribute('transform', `translate(${start[0] + dx} ${start[1] + dy})`);
    });
    group.addEventListener('pointerup', event => {
      if (!drag) return;
      const { moved } = drag;
      const dx = (event.clientX - drag.x) / view.scale;
      const dy = (event.clientY - drag.y) / view.scale;
      drag = undefined;
      if (moved) commit(moveNode(dialogue, id, [start[0] + dx, start[1] + dy]), dialogue.id);
      else {
        // ZUX-7: the graph is redrawn after the first click, so a double click is two clicks close in time.
        const now = event.timeStamp;
        if (lastClick && lastClick.id === id && now - lastClick.at < 450) editChosen = true;
        lastClick = { id, at: now };
        state.node = id;
        focusChosen = !editChosen;
        host.refresh();
      }
    });
    group.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); state.node = id; focusChosen = true; host.refresh(); }
      // ZUX-7 (docs/126): the arrows follow the conversation, → its next node, ← the one before.
      if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && !event.ctrlKey && !event.altKey) {
        const here = byId.get(id)!;
        const to = event.key === 'ArrowRight'
          ? nodeOuts(here).find(out => out.next && byId.has(out.next))?.next
          : dialogue.nodes.find(other => nodeOuts(other).some(out => out.next === id))?.id;
        event.preventDefault();
        event.stopPropagation();
        if (to) { state.node = to; focusChosen = true; revealChosen = true; host.refresh(); }
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && byId.get(id)?.kind !== 'start') {
        event.preventDefault();
        event.stopPropagation();
        state.node = undefined;
        commit(removeNode(dialogue, id), dialogue.id, `Nœud « ${id} » retiré.`);
      }
    });
  }

  // ZUX-1 (docs/126): the first time a dialogue shows, it opens readable — the whole graph if it
  // fits at that zoom, else from its start, the rest a drag away; « Tout voir » shrinks it to fit.
  const whole = fitAll.delete(dialogue.id);
  if (fresh) requestAnimationFrame(() => fitView(whole));
  else if (revealChosen && state.node) {
    revealChosen = false;
    const place = places.get(state.node);
    requestAnimationFrame(() => {
      const [width, height] = [root.clientWidth, root.clientHeight];
      if (!place || !width) return;
      const [sx, sy] = [place[0] * view.scale + view.pan[0], place[1] * view.scale + view.pan[1]];
      if (sx < 10 || sy < 10 || sx + W * view.scale > width - 10 || sy + HEAD * view.scale > height - 10) {
        view.pan = [width / 2 - (place[0] + W / 2) * view.scale, height / 2 - (place[1] + HEAD / 2) * view.scale];
        transform();
      }
    });
  }
  function fitView(all: boolean) {
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (!width || !height || !dialogue.nodes.length) return;
    const xs = dialogue.nodes.map(node => places.get(node.id)![0]);
    const ys = dialogue.nodes.map(node => places.get(node.id)![1]);
    const bottoms = dialogue.nodes.map(node => places.get(node.id)![1] + nodeHeight(node));
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const [spanX, spanY] = [Math.max(...xs) + W - left, Math.max(...bottoms) - top];
    const fits = Math.min(1, (width - 60) / spanX, (height - 60) / spanY);
    view.scale = Math.max(all ? ZOOM.min : READABLE, fits);
    const start = dialogue.nodes.find(node => node.kind === 'start');
    const anchor: readonly [number, number] = start ? places.get(start.id)! : [left, top];
    // Centred when it fits; else the start at the left, at mid-height when the graph is too tall.
    const x = spanX * view.scale <= width - 60 ? (width - spanX * view.scale) / 2 - left * view.scale : 30 - anchor[0] * view.scale;
    const y = spanY * view.scale <= height - 60 ? (height - spanY * view.scale) / 2 - top * view.scale : height / 2 - (anchor[1] + HEAD / 2) * view.scale;
    view.pan = [x, y];
    transform();
  }
  /** Zooms by `factor`, the point (`cx`, `cy`) of the view staying under the pointer. */
  function zoomAt(factor: number, cx = root.clientWidth / 2, cy = root.clientHeight / 2) {
    const scale = Math.max(ZOOM.min, Math.min(ZOOM.max, view.scale * factor));
    const [gx, gy] = [(cx - view.pan[0]) / view.scale, (cy - view.pan[1]) / view.scale];
    view.scale = scale;
    view.pan = [cx - gx * scale, cy - gy * scale];
    transform();
  }
  // The background: pan, wheel zoom, a click un-chooses the node, a double click adds a message there.
  let panning: { x: number; y: number; pan: [number, number]; moved: boolean } | undefined;
  root.addEventListener('pointerdown', event => {
    menu?.remove();
    if (event.target !== root) return;
    panning = { x: event.clientX, y: event.clientY, pan: [...view.pan] as [number, number], moved: false };
    root.setPointerCapture(event.pointerId);
  });
  root.addEventListener('pointermove', event => {
    if (!panning) return;
    const dx = event.clientX - panning.x;
    const dy = event.clientY - panning.y;
    if (Math.hypot(dx, dy) > 3) panning.moved = true;
    view.pan = [panning.pan[0] + dx, panning.pan[1] + dy];
    transform();
  });
  root.addEventListener('pointerup', () => {
    const click = panning && !panning.moved;
    panning = undefined;
    if (click && state.node) { state.node = undefined; host.refresh(); }
  });
  root.addEventListener('dblclick', event => {
    if (event.target !== root) return;
    const [gx, gy] = toGraph(event as PointerEvent);
    const source = dialogue.nodes.find(node => node.id === state.node);
    const out = source ? freeOut(source) : undefined;
    const made = addNode(dialogue, 'say', source && out && !out.next ? { node: source.id, key: out.key } : undefined);
    if (!made) { host.report(`Au plus ${DIALOGUE_LIMITS.nodes} nœuds par dialogue.`); return; }
    state.node = made.id;
    focusChosen = true;
    commit(moveNode(made.dialogue, made.id, [gx - W / 2, gy - HEAD / 2]), dialogue.id,
      source && out && !out.next ? `Message ajouté après « ${source.id} » (${out.label}).` : 'Message ajouté ici : glissez une sortie sur lui pour le relier.');
  });
  root.addEventListener('wheel', event => {
    event.preventDefault();
    const box = root.getBoundingClientRect();
    zoomAt(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX - box.left, event.clientY - box.top);
    label.textContent = `${Math.round(view.scale * 100)} %`;
  }, { passive: false });
  // The keys of the graph: F (see all), + and - (zoom), 0 (full size), Ctrl+D (copy the chosen node).
  root.addEventListener('keydown', event => {
    if (event.ctrlKey && event.key.toLowerCase() === 'd' && state.node) {
      event.preventDefault();
      event.stopPropagation();
      const made = duplicateNode(dialogue, state.node);
      if (made) { const from = state.node; state.node = made.id; focusChosen = true; commit(made.dialogue, dialogue.id, `« ${from} » copié en « ${made.id} ».`); }
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && state.node) { event.preventDefault(); state.node = undefined; host.refresh(); return; }
    if ((event.key === 'Delete' || event.key === 'Backspace') && state.node && byId.get(state.node)?.kind !== 'start') {
      event.preventDefault();
      const gone = state.node;
      state.node = undefined;
      commit(removeNode(dialogue, gone), dialogue.id, `Nœud « ${gone} » retiré.`);
      return;
    }
    if (event.key === 'f' || event.key === 'F') fitView(true);
    else if (event.key === '+' || event.key === '=') zoomAt(1.2);
    else if (event.key === '-') zoomAt(1 / 1.2);
    else if (event.key === '0') zoomAt(1 / view.scale);
    else return;
    event.preventDefault();
    label.textContent = `${Math.round(view.scale * 100)} %`;
  });
  // ZUX-1: the zoom at a glance, bottom right of the graph, as on a map.
  const label = h('button', { type: 'button', className: 'dlg-zoom-value', title: 'Taille réelle (touche 0)' });
  label.dataset.dlgZoom = '';
  const zoomBy = (factor: number) => { zoomAt(factor); label.textContent = `${Math.round(view.scale * 100)} %`; };
  label.onclick = () => zoomBy(1 / view.scale);
  const bar = h('div', { className: 'dlg-zoom', role: 'group' },
    button('−', () => zoomBy(1 / 1.2), 'Dézoomer (touche -)', { dlgZoomOut: '' }), label, button('+', () => zoomBy(1.2), 'Zoomer (touche +)', { dlgZoomIn: '' }));
  bar.setAttribute('aria-label', 'Zoom du graphe');
  const showScale = () => { label.textContent = `${Math.round(view.scale * 100)} %`; };
  showScale();
  requestAnimationFrame(showScale);
  return [root, bar] as const;
}

const castChoices = (dialogue: Dialogue): Pair[] => [['', `IA du dialogue (${aiCast[dialogue.who ?? 'zia'].name})`], ...aiCastIds.map(id => [id, aiCast[id].name] as const)];
const message = (text: string) => text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 62);

function renderNode(dialogue: Dialogue, node: DialogueNode, state: DialogueEditorState, host: DialogueEditorHost, commit: Commit, settings: HTMLElement) {
  const set = (next: DialogueNode, words?: string) => {
    if (next.id !== node.id) state.node = next.id;
    commit(replaceNode(dialogue, node.id, next), dialogue.id, words);
  };
  const patch = (key: string, value: unknown) => {
    const copy = { ...node } as Record<string, unknown>;
    if (value === undefined || value === '') delete copy[key]; else copy[key] = value;
    set(copy as DialogueNode);
  };
  const box = h('section', { className: 'dlg-inspector' });
  box.dataset.dlgInspector = node.id;
  box.append(h('h3', { textContent: `${DIALOGUE_NODE_WORDS[node.kind]} « ${node.id} »` }), h('p', { className: 'term-hint', textContent: KIND_HINTS[node.kind] }));
  // ZUX-3 (docs/126): what the node says first; who speaks next; its name (a technical word) last.
  const nameField = field('Nom du nœud', input(node.id, value => {
    const id = message(value).slice(0, 40);
    if (!id || dialogue.nodes.some(item => item.id === id)) { host.report('Ce nom est vide ou déjà pris.'); return; }
    set({ ...node, id });
  }, 'text', 'Nom du nœud', 'dlg-id'));
  const whoField = 'who' in node || (node.kind !== 'start' && node.kind !== 'end')
    ? field('Qui', choice(castChoices(dialogue), ('who' in node ? node.who : undefined) ?? '', value => patch('who', value || undefined), 'Qui parle', 'dlg-who'))
    : undefined;
  const speaker = speakerOf(dialogue, 'who' in node ? node : {});
  // Lot ZIA-NOEUDS-4: what the player sees of this node, with the face and colour of who speaks.
  if (node.kind === 'say') {
    const text = node.say !== undefined ? ziaSays(node.say, node.mood ?? 'neutral', 0, host.room()?.ziaReplies, node.direction, speaker)?.text ?? node.say : node.text ?? '';
    box.prepend(playerPreview({ who: speaker, channel: node.channel, text, mood: node.mood, image: node.image, symbol: node.direction ? ZIA_DIRECTIONS[node.direction].symbol : undefined }));
  } else if (node.kind === 'choice' || node.kind === 'typed') {
    box.prepend(playerPreview({ who: speaker, channel: 'phone', text: node.text, ...(node.kind === 'choice' ? { choices: node.choices.map(item => item.label) } : { typed: true }) }));
  }
  switch (node.kind) {
    case 'say': {
      const extras = h('details', { className: 'dlg-more', open: Boolean(node.image || node.direction) },
        h('summary', { textContent: `Image et direction${node.image || node.direction ? ' ●' : ''}` }),
        field('Image', choice([['', 'aucune'], ...artworkIds.map(id => [id, artworkNames[id]] as const)], node.image ?? '', value => patch('image', value || undefined), 'Image', 'dlg-image')),
        field('Direction', choice([['', 'aucune'], ...ziaDirections.map(id => [id, `${ZIA_DIRECTIONS[id].symbol} ${ZIA_DIRECTIONS[id].words}`] as const)], node.direction ?? '', value => patch('direction', value || undefined), 'Direction', 'dlg-direction')));
      extras.dataset.dlgMore = '';
      box.append(
        // docs/108 § 4: free text or one of the typical replies, said in the voice of who speaks.
        field('Ce qu’elle dit', choice([['', 'texte libre'], ...ziaReplyChoices(host.room()?.ziaReplies)], node.say ?? '', value => {
          const copy = { ...node } as Record<string, unknown>;
          if (value) { copy.say = value; delete copy.text; } else { delete copy.say; copy.text = node.text ?? '…'; }
          set(copy as DialogueNode);
        }, 'Réplique type', 'dlg-say')),
        node.say !== undefined
          ? h('p', { className: 'zia-sample', textContent: `ex. « ${ziaSays(node.say, node.mood ?? 'neutral', 0, host.room()?.ziaReplies, node.direction, speaker)?.text ?? node.say} »` })
          : field('Texte', area(node.text ?? '', value => patch('text', value.trim().slice(0, 200) || undefined), 3, 'Texte', 'dlg-text')),
        field('Canal', choice(Object.entries(DIALOGUE_CHANNELS), node.channel, value => patch('channel', value), 'Canal', 'dlg-channel')),
        h('p', { className: 'term-hint', textContent: node.channel === 'speaker' ? 'Une bulle près du haut-parleur de la pièce de R-01, sans réponse.' : node.channel === 'phone' ? 'Sur le téléphone ; sans réseau, il attend.' : 'En notification ; sans réseau, près d’un haut-parleur proche, sinon elle attend.' }),
        field('Humeur', choice([['', 'inchangée'], ...ziaMoods.map(id => [id, ZIA_MOODS[id].label] as const)], node.mood ?? '', value => patch('mood', value || undefined), 'Humeur du message', 'dlg-say-mood')),
        extras);
      break;
    }
    case 'choice': {
      box.append(field('Question', area(node.text, value => value.trim() && patch('text', value.trim().slice(0, 200)), 2, 'Question', 'dlg-text')));
      const rows = h('ol', { className: 'dlg-outs' });
      node.choices.forEach((item, at) => rows.append(h('li', {},
        input(item.label, value => value.trim() && set({ ...node, choices: node.choices.map((other, index) => index === at ? { ...other, label: value.trim().slice(0, 40) } : other) }), 'text', `Réponse ${at + 1}`, `dlg-choice-${at}`),
        node.choices.length > 1 ? button('✕', () => set({ ...node, choices: node.choices.filter((_, index) => index !== at) }), 'Retirer cette réponse') : '')));
      box.append(h('h4', { textContent: 'Réponses (une sortie chacune)' }), rows);
      if (node.choices.length < DIALOGUE_LIMITS.choices) box.append(button('+ Réponse', () => set({ ...node, choices: [...node.choices, { label: `Réponse ${node.choices.length + 1}` }] }), 'Une réponse de plus', { dlgAddChoice: '' }));
      break;
    }
    case 'typed': {
      box.append(field('Question', area(node.text, value => value.trim() && patch('text', value.trim().slice(0, 200)), 2, 'Question', 'dlg-text')));
      const rows = h('ol', { className: 'dlg-outs' });
      node.outs.forEach((item, at) => rows.append(h('li', {},
        input(item.label, value => value.trim() && set({ ...node, outs: node.outs.map((other, index) => index === at ? { ...other, label: value.trim().slice(0, 40) } : other) }), 'text', `Sortie ${at + 1}`, `dlg-out-${at}`),
        input(item.words.join(', '), value => set({ ...node, outs: node.outs.map((other, index) => index === at ? { ...other, words: value.split(',').map(word => word.trim().slice(0, DIALOGUE_LIMITS.word)).filter(Boolean).slice(0, DIALOGUE_LIMITS.words) } : other) }), 'text', `Mots de la sortie ${at + 1}`, `dlg-words-${at}`),
        button('✕', () => set({ ...node, outs: node.outs.filter((_, index) => index !== at) }), 'Retirer cette sortie'))));
      box.append(h('h4', { textContent: 'Mots attendus (séparés par des virgules)' }), rows);
      if (node.outs.length < DIALOGUE_LIMITS.outs) box.append(button('+ Groupe de mots', () => set({ ...node, outs: [...node.outs, { label: `mots ${node.outs.length + 1}`, words: [] }] }), 'Une sortie de plus', { dlgAddOut: '' }));
      box.append(h('p', { className: 'term-hint', textContent: 'Les mots se comparent sans majuscules ni accents, comme les Mots-clés. Rien ne correspond : la sortie « autre chose ».' }));
      break;
    }
    case 'wait':
      box.append(
        field('Secondes', input(node.seconds, value => { const seconds = Number(value); if (seconds >= 0.1 && seconds <= DIALOGUE_LIMITS.wait) patch('seconds', seconds); }, 'number', 'Secondes', 'dlg-seconds')),
        field('Pendant ce temps', choice(Object.entries(DIALOGUE_WAIT_LOOKS), node.look, value => patch('look', value), 'Pendant ce temps', 'dlg-look')));
      break;
    case 'mood':
      box.append(field('Humeur', choice([['', 'inchangée'], ...ziaMoods.map(id => [id, ZIA_MOODS[id].label] as const)], node.mood ?? '', value => patch('mood', value || undefined), 'Humeur', 'dlg-mood')));
      box.append(field('Affection', input(node.affection ?? 0, value => { const by = Math.round(Number(value)); if (Math.abs(by) <= 100) patch('affection', by || undefined); }, 'number', 'Affection', 'dlg-affection')));
      break;
    case 'face':
      box.append(
        field('Expression', choice(faceIds.map(id => [id, consoleFaces[id].label] as const), node.face, value => patch('face', value), 'Expression', 'dlg-face')),
        field('Secondes', input(node.seconds, value => { const seconds = Number(value); if (seconds >= 0.2 && seconds <= 30) patch('seconds', seconds); }, 'number', 'Secondes', 'dlg-seconds')));
      break;
    case 'if': {
      const current = host.room();
      if (current) box.append(conditionEditor(current, node.if, next => set({ ...node, if: next })));
      break;
    }
    case 'start': case 'end': break;
  }
  if (whoField) box.append(whoField);
  box.append(nameField);
  // The outputs: where each leads, and the message it sends to the level's logic.
  const outs = node.kind === 'end' ? [{ key: 'next', label: 'fin', send: node.send }] : nodeOuts(node);
  if (outs.length) {
    const room = host.room();
    const table = h('ul', { className: 'dlg-sends' });
    table.dataset.dlgSends = '';
    for (const out of outs) {
      const next = 'next' in out ? out.next : undefined;
      table.append(h('li', {}, h('b', { textContent: out.label }), ` → ${next ? `« ${next} »` : node.kind === 'end' ? 'fin' : 'fin du dialogue'} · envoie `,
        input(out.send ?? '', value => commit(sendOut(dialogue, node.id, node.kind === 'end' ? 'next' : out.key, message(value)), dialogue.id), 'text', `Message envoyé par « ${out.label} »`, `dlg-send-${out.key}`)));
      // LIENS-9: what this answer does in the level, without typing a message name on both sides.
      const item = table.lastElementChild as HTMLElement;
      const listeners = out.send ? (room?.reactions ?? []).filter(reaction => reaction.when.some(trigger => trigger.on === 'message' && trigger.message === out.send)) : [];
      for (const reaction of listeners) item.append(' ', host.openLogic ? button(reaction.label, () => host.openLogic!({ at: 'reaction', id: reaction.id }), `Ouvrir « ${reaction.label} » dans « Orchestrer »`, { dlgReaction: reaction.id }) : reaction.label);
      const acts = room ? answerActions(room) : [];
      if (acts.length) {
        const act = h('select');
        act.setAttribute('aria-label', `Ce que fait « ${out.label} » dans le niveau`);
        act.dataset.dlgAct = out.key;
        act.append(new Option('Faire…', ''), ...acts.map(({ entity, actions }) => {
          const group = h('optgroup');
          group.label = entity.label;
          group.append(...actions.map(action => new Option(`${action.label} « ${entity.label} »`, action.value)));
          return group;
        }));
        act.onchange = () => {
          const current = host.room();
          const made = current && act.value ? withAnswerAction(current, dialogue.id, node.id, node.kind === 'end' ? 'next' : out.key, act.value) : undefined;
          if (made && host.commit(made.room)) host.report(`« ${out.label} » agit maintenant dans le niveau : réaction « ${made.reaction.label} » d’Orchestrer. Annuler retire les deux.`);
        };
        item.append(' ', act);
      }
    }
    box.append(h('h4', { textContent: 'Sorties' }), table, h('p', { className: 'term-hint', textContent: room && !answerActions(room).length
      ? 'Aucun objet libre à commander : posez une porte, une lampe ou une sortie dans « Construire », ou retirez le fil qui commande déjà celle du niveau.'
      : '« Faire… » écrit le message et la réaction d’Orchestrer qui l’entend. Un message écrit à la main est entendu par « Quand le message … est envoyé ».' }));
  }
  if (node.kind !== 'start') box.append(button('Retirer ce nœud', () => { state.node = undefined; commit(removeNode(dialogue, node.id), dialogue.id, `Nœud « ${node.id} » retiré.`); }, 'Retirer ce nœud (Suppr)', { dlgRemove: '' }));
  settings.append(box);
}

/** The level's dialogues in a few lines: the right column when none is open. */
function levelDialogues(room: Room, all: readonly Dialogue[], open: (id: string) => void) {
  const box = h('section', { className: 'dlg-inspector' });
  box.dataset.dlgLevel = '';
  box.append(h('h3', { textContent: `Dialogues du niveau (${all.length})` }));
  if (!all.length) {
    box.append(h('p', { className: 'term-hint', textContent: 'Un dialogue est une conversation en nœuds : messages, choix, réponse écrite, humeur. « ＋ Dialogue » en crée un ; Orchestrer le lance (« Lancer le dialogue »).' }));
    return box;
  }
  const list = h('ul', { className: 'dlg-level-list' });
  for (const dialogue of all) {
    const starters = dialogueStarters(room, dialogue.id).length;
    const row = h('li', {}, button(dialogue.label, () => open(dialogue.id), `Ouvrir « ${dialogue.label} »`, { dlgLevelOpen: dialogue.id }),
      h('span', { className: 'term-hint', textContent: ` ${aiCast[dialogue.who ?? 'zia'].name} · ${dialogue.nodes.length} nœud(s) · ${starters ? `lancé par ${starters} réaction(s)` : 'pas encore lancé'}` }));
    list.append(row);
  }
  box.append(list);
  return box;
}

/** ZUX-8: the test of the dialogue, from the start or from the node ▶ was pressed on. */
function testFrom(dialogue: Dialogue, state: DialogueEditorState, host: DialogueEditorHost): Node[] {
  const room = host.room();
  const from = state.testFrom && dialogue.nodes.some(node => node.id === state.testFrom) ? state.testFrom : undefined;
  const played: Dialogue = from ? { ...dialogue, nodes: dialogue.nodes.map(node => node.kind === 'start' ? { ...node, next: from } : node) } : dialogue;
  const test = mountDialogueTest(played, room?.ziaKeywords, room?.ziaReplies).element;
  if (!from) return [test];
  const note = h('p', { className: 'dlg-test-from' }, `Essai à partir de « ${from} ». `,
    button('Depuis le départ', () => { state.testFrom = undefined; host.refresh(); }, 'Rejouer la conversation depuis son départ', { dlgTestStart: '' }));
  note.dataset.dlgTestFrom = from;
  return [note, test];
}

function renderDialogueSettings(room: Room, dialogue: Dialogue, state: DialogueEditorState, host: DialogueEditorHost, commit: Commit, settings: HTMLElement) {
  const box = h('section', { className: 'dlg-inspector' });
  box.dataset.dlgDialogue = dialogue.id;
  const starters = dialogueStarters(room, dialogue.id);
  // A reaction named here opens in « Orchestrer », where it is edited.
  const reactionLink = (reaction: Reaction) => host.openLogic
    ? button(reaction.label, () => host.openLogic!({ at: 'reaction', id: reaction.id }), `Ouvrir « ${reaction.label} » dans « Orchestrer »`, { dlgReaction: reaction.id })
    : reaction.label;
  const hears = (message: string): (Node | string)[] => {
    const listeners = (room.reactions ?? []).filter(reaction => reaction.when.some(trigger => trigger.on === 'message' && trigger.message === message));
    return listeners.length ? listeners.flatMap((reaction, index) => [...(index ? [', '] : []), reactionLink(reaction)]) : ['rien ne l’attend encore'];
  };
  const sends = dialogueLinks({ dialogues: [dialogue] })[0]?.sends ?? [];
  // ZUX-3 (docs/126): its name, its AI and what launches it in a few lines, then the test (DG-3).
  box.append(
    h('h3', { textContent: `Dialogue « ${dialogue.label} »` }),
    field('Nom', input(dialogue.label, value => value.trim() && commit({ ...dialogue, label: value.trim().slice(0, 40) }, dialogue.id), 'text', 'Nom du dialogue', 'dlg-label')),
    field('IA qui parle', choice(aiCastIds.map(id => [id, aiCast[id].name] as const), dialogue.who ?? 'zia', value => {
      const rest = { ...dialogue };
      delete rest.who;
      commit(value === 'zia' ? rest : { ...rest, who: value as AiCastId }, dialogue.id);
    }, 'IA qui parle', 'dlg-dialogue-who')),
    h('h4', { textContent: 'Lancé par (Orchestrer)' }),
    starters.length ? h('ul', {}, ...starters.map(reaction => h('li', {}, reactionLink(reaction)))) : h('p', { className: 'term-hint', textContent: 'Aucune réaction ne le lance encore : dans Orchestrer, ajoutez l’action « Lancer le dialogue ».' }),
    // Lot DG-3: nothing chosen, the inspector plays the dialogue.
    ...testFrom(dialogue, state, host),
    h('h4', { textContent: 'Envoie à la logique' }),
    sends.length ? h('ul', {}, ...sends.map(item => h('li', {}, `${item.message} (${item.from}) → `, ...hears(item.message)))) : h('p', { className: 'term-hint', textContent: 'Aucun message : réglez « envoie » sur une sortie.' }),
    h('p', { className: 'term-hint', textContent: 'Choisissez un nœud pour le régler. Glissez une sortie (point à droite) sur un nœud pour les relier, ou dans le vide pour y ajouter le nœud suivant.' }),
    button('Supprimer ce dialogue', () => {
      const current = host.room();
      if (!current) return;
      state.open = state.open.filter(id => id !== dialogue.id);
      state.current = state.open[0];
      if (host.commit(withoutDialogue(current, dialogue.id))) host.report(`Dialogue « ${dialogue.label} » supprimé${starters.length ? ' (et son action dans Orchestrer)' : ''}. Annuler le remet.`);
    }, 'Supprimer ce dialogue (Annuler le remet)', { dlgDelete: '' }));
  settings.append(box);
}

/**
 * ZUX-2 (docs/126): « Modèles » — the conversations ready to take, as cards, for the AI chosen
 * above. One click makes the dialogue in her voice and opens it in the graph.
 */
export function renderDialogueModels(host: DialogueEditorHost, state: DialogueEditorState, panel: HTMLElement, settings?: HTMLElement) {
  const who = host.who?.() ?? 'zia';
  const cards = h('div', { className: 'dlg-models' });
  cards.dataset.dlgModels = who;
  for (const template of DIALOGUE_TEMPLATES) {
    const make = button(`Créer pour ${aiCast[who].name}`, () => {
      const current = host.room();
      if (!current) return;
      if ((current.dialogues ?? []).length >= DIALOGUE_LIMITS.dialogues) { host.report(`Au plus ${DIALOGUE_LIMITS.dialogues} dialogues par niveau.`); return; }
      const made = dialogueFromTemplate(current, template.id, who);
      const next = made && withDialogue(current, made);
      if (!made || !next) { host.report('Ce modèle ne tient pas dans ce niveau.'); return; }
      state.open = [...state.open.filter(id => id !== made.id), made.id];
      state.current = made.id;
      state.node = undefined;
      if (host.commit(next)) host.report(`« ${template.label} » pour ${aiCast[who].name} : ${template.summary} Orchestrer le lance (« Lancer le dialogue »).`);
      host.showDialogues?.();
    }, `${template.summary} (dans la voix de ${aiCast[who].name})`, { dlgModelMake: template.id });
    const nodes = template.nodes.filter(node => node.kind !== 'start' && node.kind !== 'end');
    const strip = h('div', { className: 'dlg-model-strip' }, ...nodes.map(node => {
      const chip = h('span', { className: 'dlg-model-chip', textContent: KIND_ICONS[node.kind], title: DIALOGUE_NODE_WORDS[node.kind] });
      chip.style.background = NODE_FAMILIES[nodeFamily(node)].colour;
      return chip;
    }));
    const card = h('article', { className: 'dlg-model' }, h('h4', { textContent: template.label }), strip, h('p', { className: 'term-hint', textContent: template.summary }), make);
    card.dataset.dlgModel = template.id;
    cards.append(card);
  }
  panel.append(
    h('h3', { textContent: `Modèles de dialogue pour ${aiCast[who].name}` }),
    h('p', { className: 'term-hint', textContent: 'Une conversation toute faite, en nœuds, dans la voix de l’IA choisie en haut à gauche. Elle s’ouvre dans le graphe : changez ses phrases, ajoutez des branches.' }),
    cards);
  // Right: the level's dialogues, to see what is there already.
  const room = host.room();
  if (settings && room) settings.append(levelDialogues(room, room.dialogues ?? [], id => {
    if (!state.open.includes(id)) state.open = [...state.open, id];
    state.current = id;
    state.node = undefined;
    const who = room.dialogues?.find(item => item.id === id)?.who ?? 'zia';
    host.adopt?.(who);
    host.showDialogues?.();
  }));
}
