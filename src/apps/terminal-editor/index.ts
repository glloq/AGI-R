import { mountCastBar } from './cast-bar';
import './terminal-editor.css';
import { consoleFaces } from '../../content/console-faces';
import type { Room } from '../../content/room';
import { lintCounts, lintTerminals, type LintItem } from '../../content/terminal-lint';
import {
  addConsoleFaces, addElement, addNode, addProgram, duplicateElement, elementWords, faceTable, freeTerminalEntities, getIn,
  importProgram, layoutDialogue, messageTable, moveElement, moveNodeTo, moveProgram, nodeTypes, placeOf, removeElement, removeProgram,
  renameMessage, replaceElement, setIn, setProgram, usesOf, type ElementKind, type Place,
} from '../../content/terminal-edit';
import { copyNodes, linkNodes, moveNodesBy, pasteNodes, removeNodes, renameNode } from '../../content/terminal-nodes';
import { knownMessages, nodeTypeWords, type PartsContext } from '../../content/terminal-parts';
import { addPasswordProgram, otherTemplates, plainTerminalAsk, terminalRoles } from '../../content/terminal-roles';
import { terminalTemplates } from '../../content/terminal-templates';
import { addRecipe, recipeChoices, RECIPE_GROUP } from '../../content/terminal-recipes';
import { blockSentence, commandSentence, dialogueSentence, hintSentence, inboundSentence, topicSentence, variableSentence } from '../../content/terminal-sentences';
import { programConditions, terminalsSchema, type Dialogue, type DialogueNode, type NodeType, type TerminalProgram } from '../../content/terminals';
import { paintFace } from '../../rendering/console/face-painter';
import type { mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import { button, field, h, input, options } from './dom';
import { appearanceFiche, blockFiche, commandFiche, generalFiche, hintFiche, inboundFiche, topicFiche, variableFiche, type FichePage } from './fiches';
import { conditionForm } from './forms';
import { DialogueGraph } from './graph';
import { nodeFiche, type NodePage } from './node-fiche';
import { mountPreview } from './preview';
import { mountTestPanel } from './test-panel';
import { mountPlaces } from './places';
import { renderReplies } from './replies';
import { renderExchange, renderExchangeList, renderTemplates } from './exchanges';
import { renderKeywords } from './keywords';
import { renderMoods } from './moods';
import { renderDialogueEditor, type DialogueEditorState } from './dialogue-editor';
import { threeColumns } from '../panel-columns';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;

export interface TerminalEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  session(): Session;
}
export type TerminalEditor = ReturnType<typeof mountTerminalEditor>;

type Tab = 'ia-dialogues' | 'exchanges' | 'templates' | 'keywords' | 'moods' | 'general' | ElementKind | 'conditions' | 'signals' | 'animations' | 'replies' | 'test';
interface Section { readonly id: Tab; readonly label: string; readonly count?: ElementKind; readonly hint: string }
/** The sections of the level's terminal (docs/48 § 6.4, U3): what the author does often first. */
/** ZIA herself (lot ZA-1, docs/85): what she says and when, her typical replies. */
const ziaSections: readonly Section[] = [
  { id: 'ia-dialogues', label: 'Dialogues', hint: 'Ce que disent ZIA et les autres IA, en nœuds : messages, questions, attentes, humeurs. Automatiser les lance' },
  { id: 'exchanges', label: 'Échanges', hint: 'Ce que ZIA dit et quand : phrases, questions et réponses du joueur, en conversation' },
  { id: 'keywords', label: 'Mots-clés', hint: 'Ce que ZIA répond aux mots que le joueur lui écrit sur le téléphone' },
  { id: 'moods', label: 'Humeurs et affection', hint: 'Ses humeurs, son visage, son ton ; son affection pour R-01 et ce qui la change' },
  { id: 'templates', label: 'Modèles en un clic', hint: 'Des échanges complets à placer : bonjour, question oui/non, indices, taquinerie, bravo, coupure réseau, photo, direction, bouderie' },
  { id: 'replies', label: 'Répliques types', hint: 'Oui, non, énervée, boude, direction, BIG Z… et les vôtres : des phrases de même sens, réutilisables' },
];
/** The level's terminal (greg's answer 485: a section of the library). */
const sections: readonly Section[] = [
  { id: 'general', label: 'Accueil & aide', hint: 'Nom, mode, accueil, aide, réponse aux commandes inconnues' },
  { id: 'topics', label: 'Fils de discussion', count: 'topics', hint: 'Ce que le terminal raconte, et quand : première visite, zone, énigme résolue, objectif atteint…' },
  { id: 'blocks', label: 'Blocs logiques', count: 'blocks', hint: 'Des conditions nommées, écrites une fois, réutilisées par les fils et les commandes' },
  { id: 'commands', label: 'Commandes', count: 'commands', hint: 'Ce que le joueur tape et ce que le terminal répond' },
  { id: 'dialogues', label: 'Conversations', count: 'dialogues', hint: 'Dialogues à choix et saisies, en graphe' },
  { id: 'inbound', label: 'Dans la salle', count: 'inbound', hint: 'Ce que le terminal fait quand la salle change' },
  { id: 'hints', label: 'Indices', count: 'hints', hint: 'Du plus vague à la solution' },
  { id: 'animations', label: 'Apparence', hint: 'Expressions demandées à la console' },
];
/** Rare settings, folded (docs/48 § 6.1, divulgation progressive). */
const advanced: readonly Section[] = [
  { id: 'variables', label: 'Variables', count: 'variables', hint: 'Ce que le terminal retient' },
  { id: 'conditions', label: 'Toutes les conditions', hint: 'Chaque condition, là où elle est écrite' },
  { id: 'signals', label: 'Messages de la salle', hint: 'Qui envoie, qui écoute ; renommer partout' },
  { id: 'test', label: 'Vérifier', hint: 'Simulateur pas à pas, journal, scénarios, validation' },
];

/**
 * The « ZIA » page of the Lab (docs/47 § 12, docs/48): the level's terminal — one program per
 * level, on a Console AGI-R or a terminal of the room — edited as data, in the same document and
 * the same undo history as the rest of the editor. Left, the sections (« Avancé » folded); centre,
 * the section's elements read as sentences, the form of the one chosen below (every field — effects,
 * conditions, responses, triggers, node outputs — with its JSON folded), the dialogue graph; right,
 * what the checker says about the element and where it is used. A page of the Studio: loaded on
 * first use only.
 */
export function mountTerminalEditor(lab: TerminalEditorHost) {
  const { host, editor } = lab;
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const dock = host.querySelector<HTMLElement>('[data-term-dock]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-terminals-mode]')!;
  let on = false;
  let current: string | undefined;
  let tab: Tab = 'exchanges';
  const selection: Partial<Record<ElementKind, number>> = {};
  let node: string | undefined;
  let reply: string | undefined;
  let exchange: string | undefined;
  /** Lot DG-2: the dialogues open in tabs, the one shown, its chosen node. */
  const dialogueState: DialogueEditorState = { open: [] };
  /** Nodes picked together in the graph (Ctrl / Maj + clic): copied, pasted, removed, moved at once. */
  let picked = new Set<string>();
  let nodeClipboard: DialogueNode[] = [];
  let search = '';
  let clipboard: { kind: ElementKind; item: unknown } | undefined;
  /** Folded parts the author opened (responses, choices, approach…), kept across redraws. */
  const open = new Set<string>();
  /** The JSON detail stays open from one element to the next once the author opened it. */
  let jsonOpen = false;

  const programSelect = h('select');
  programSelect.setAttribute('aria-label', 'Terminal édité');
  programSelect.dataset.termProgram = '';
  const badge = h('button', { type: 'button', className: 'term-badge', title: 'Validation : ouvrir la liste (onglet Test)' });
  badge.dataset.termBadge = '';
  const message = h('span', { role: 'status' });
  message.dataset.termMessage = '';
  const ziaNav = h('nav', { className: 'term-sections', ariaLabel: 'ZIA' });
  ziaNav.dataset.ziaSections = '';
  const nav = h('nav', { className: 'term-sections', ariaLabel: 'Sections du terminal' });
  nav.dataset.termSections = '';
  // The list of the chosen ZIA section (her exchanges), under her sections (lot ZA-1).
  const library = h('div', { className: 'zia-library' });
  library.dataset.ziaLibrary = '';
  const more = h('details', { className: 'term-advanced' }, h('summary', { textContent: 'Avancé' }));
  more.dataset.termAdvanced = '';
  const filter = h('input', { type: 'search', placeholder: 'Chercher…' });
  filter.setAttribute('aria-label', 'Chercher un élément');
  const panel = h('section', { className: 'term-panel', role: 'tabpanel' });
  panel.dataset.termPanel = '';
  // Right: the preview as in the game (U4), then what the checker says about the element.
  const preview = mountPreview({ room: () => editor.document ?? undefined, program: () => program() });
  const facts = h('div', { className: 'term-facts' });
  // Right (lot Z-9, greg 2026-12-12): the settings of what is chosen at the centre, then what the
  // checker says, then the preview as in the game, folded on demand.
  const settings = h('div', { className: 'term-settings' });
  settings.dataset.termSettings = '';
  const previewFold = h('details', { className: 'term-preview-fold', open: true }, h('summary', { textContent: 'Aperçu comme en jeu' }), preview.element);
  const inspector = h('aside', { className: 'term-inspector', ariaLabel: 'Réglages, vérifications et aperçu' }, settings, facts, previewFold);
  inspector.dataset.termInspector = '';
  const testHost = h('div', { className: 'term-test' });
  const messageList = h('datalist', { id: 'term-messages' });
  const report = (text: string) => { message.textContent = text; };
  const graph = new DialogueGraph({
    select: (id, add) => {
      if (add) {
        if (picked.has(id) && picked.size > 1) picked.delete(id); else picked.add(id);
      } else picked = new Set([id]);
      node = id;
      render();
    },
    move: (id, at) => updateDialogue(dialogue => moveNodeTo(dialogue, id, at), 'Nœud déplacé.'),
    moveMany: (ids, delta) => updateDialogue(dialogue => moveNodesBy(dialogue, ids, delta, layoutDialogue(dialogue)), `${ids.length} nœuds déplacés.`),
    connect: (from, to, output) => {
      let words = '';
      if (updateDialogue(dialogue => { const result = linkNodes(dialogue, from, to, output); words = result.output.label; return result.dialogue; })) {
        report(`« ${from} » (${words}) mène maintenant à « ${to} ».`);
      }
    },
    hint: report,
  });
  const forms: FichePage & NodePage = {
    parts: (): PartsContext => ({ room: room()!, program: program()! }),
    report,
    messages: 'term-messages',
    open,
    recipes: () => (room() && program() ? recipeChoices(room()!, program()!.entity) : []),
    recipe: (key, choice) => {
      const document = room();
      const current = program();
      if (!document || !current) return;
      // `general.greeting.0` → ['greeting', 0]: the form's key is the response's path.
      const path = key.replace(/^general\./, '').split('.').map(part => (/^\d+$/.test(part) ? Number(part) : part));
      try {
        const made = addRecipe(document, current.id, path, choice);
        if (commitRoom(made.room)) report(`Recette ajoutée : le terminal envoie « ${made.message} », Automatiser agit puis confirme (groupe « ${RECIPE_GROUP} »).`);
      } catch (error) { report((error as Error).message); }
    },
    update: (change, done) => update(change, done),
    json: (value, apply, label) => jsonEditor(value, apply, label),
    setNode: (change, done = 'Nœud modifié.') => {
      const id = node;
      return updateDialogue(item => ({ ...item, nodes: item.nodes.map(entry => (entry.id === id ? change(entry) : entry)) }), done);
    },
    renameNode: (from, to) => {
      if (from === to) return true;
      const before = node;
      node = to;
      if (updateDialogue(item => renameNode(item, from, to), `Nœud renommé « ${to} » ; les flèches suivent.`)) { picked = new Set([to]); render(); return true; }
      node = before;
      return false;
    },
    link: (from, output, label) => graph.startLinking(from, output, label),
  };
  const test = mountTestPanel(testHost, {
    room: () => editor.document ?? undefined,
    program: () => program(),
    commit: candidate => commitRoom(candidate),
    navigate: path => navigate(path),
    report,
    forms,
  });

  // No program yet: the creation panel — an object of the room (a free console or terminal) and a model.
  // What the terminal is for first (a role), the other models after (docs/48 § 6.5, U5).
  const templateSelect = h('select',  {},
    h('optgroup', { label: 'Que doit faire le terminal ?' }, ...terminalRoles.map(role => new Option(role.label, role.template))),
    h('optgroup', { label: 'Autres modèles' }, ...otherTemplates.map(template => new Option(template.label, template.key))));
  templateSelect.setAttribute('aria-label', 'Rôle du terminal');
  templateSelect.dataset.termTemplate = '';
  const templateSummary = h('p', { className: 'term-hint' });
  templateSummary.dataset.termTemplateSummary = '';
  // A password: the question and its answers asked at once (a plain terminal's own, when it has some).
  const askPrompt = h('input', { type: 'text', maxLength: 240, value: 'Mot de passe :' });
  askPrompt.setAttribute('aria-label', 'Question affichée');
  askPrompt.dataset.termAskPrompt = '';
  const askAnswers = h('textarea', { rows: 2, value: '' });
  askAnswers.setAttribute('aria-label', 'Réponses acceptées');
  askAnswers.placeholder = 'une réponse par ligne';
  askAnswers.dataset.termAskAnswers = '';
  const askHint = h('input', { type: 'text', maxLength: 240, value: '' });
  askHint.setAttribute('aria-label', 'Indice');
  askHint.dataset.termAskHint = '';
  const askNote = h('p', { className: 'term-hint' });
  askNote.dataset.termAskNote = '';
  const ask = h('div', { className: 'term-ask' }, askNote, field('Question affichée', askPrompt), field('Réponses acceptées (une par ligne)', askAnswers), field('Indice (facultatif)', askHint));
  ask.dataset.termAsk = '';
  const entitySelect = h('select');
  entitySelect.setAttribute('aria-label', 'Console ou terminal');
  entitySelect.dataset.termEntity = '';
  const noObject = h('p', { className: 'term-hint', textContent: 'Aucun terminal de ZIA ni aucun terminal dans la salle : placez une « Terminal de ZIA » depuis le catalogue de « Construire », puis revenez ici (ou sélectionnez-la et « Programmer… » dans son inspecteur).' });
  noObject.dataset.termNoObject = '';
  const create = h('section', { className: 'term-create', ariaLabel: 'Programmer le terminal du niveau' },
    h('h3', { textContent: 'Programmer le terminal du niveau' }),
    h('p', { className: 'term-hint', textContent: 'Un seul terminal par niveau : le programme se pose sur le terminal de ZIA ou un terminal de la salle. Le joueur s’en approche et l’utilise comme dans le jeu.' }),
    field('Objet', entitySelect), noObject,
    field('Rôle', templateSelect), templateSummary, ask,
    h('div', { className: 'term-row' },
      button('Programmer', () => createProgram(), 'Pose le modèle choisi sur l’objet choisi', { termCreateProgram: '' }),
      button('Aller à « Construire »', () => void toBuild(), 'Ferme la page pour placer un terminal de ZIA')));
  create.dataset.termCreate = '';

  // A program: its object in the title, everything else rare in the menu « ⋯ ».
  const title = h('span', { className: 'term-title' });
  title.dataset.termTitle = '';
  const moveSelect = h('select');
  moveSelect.setAttribute('aria-label', 'Autre objet');
  moveSelect.dataset.termMoveTo = '';
  const importInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  const menu = h('details', { className: 'term-menu' },
    h('summary', { textContent: '⋯', title: 'Placer ailleurs, exporter, remplacer, supprimer' }),
    h('div', { className: 'term-menu-body' },
      h('div', { className: 'term-row' }, moveSelect, button('Placer ici', () => moveTo(), 'Le programme quitte son objet pour celui-ci', { termMove: '' })),
      button('Exporter le programme', () => exportProgram(), 'Télécharger ce programme (bibliothèque partageable)', { termExport: '' }),
      button('Remplacer par un fichier…', () => importInput.click(), 'Le programme du niveau est remplacé par celui du fichier (Ctrl+Z pour revenir)', { termImport: '' }),
      button('Supprimer le programme', () => deleteProgram(), 'Retire le programme : l’objet garde son comportement d’origine', { termDelete: '' })));
  menu.dataset.termMenu = '';
  // The whole width by default (lot Z-9, greg 2026-12-12: the 3D view is of no use here; her places
  // are on the plan, left); « Salle 3D » brings the room back on the left, her terminal framed.
  let showRoom = false;
  const wideButton = button('Salle 3D', () => { showRoom = !showRoom; layout(); if (showRoom) frameTerminal(); }, 'Montrer la salle en 3D à gauche (encore un clic : la page reprend toute la largeur)', { termWide: '' });
  function layout() {
    wideButton.setAttribute('aria-pressed', String(showRoom));
    if (on) shell.dataset.terminals = showRoom ? 'room' : 'edit';
  }
  const places = mountPlaces({
    room: () => room(),
    terminal: () => program()?.entity,
    commit: candidate => commitRoom(candidate),
    report: text => report(text),
  });
  // Lot IA-2 (docs/96): who is who, at the top of the page.
  const castBar = mountCastBar({ room: () => room(), commit: candidate => commitRoom(candidate), report: text => report(text) });
  const columns = h('div', { className: 'term-columns' });
  // The Lab's three parts, the same controls as Construire and Animer (q. 800): widths and folds remembered.
  threeColumns(columns,
    h('div', { className: 'term-left' }, h('h4', { className: 'zia-group', textContent: 'ZIA' }), ziaNav, library, h('h4', { className: 'zia-group', textContent: 'Terminal du niveau' }), filter, nav, more, places.element),
    h('div', { className: 'term-main' }, panel), inspector,
    { key: 'zia', left: { label: 'Échanges et outils de ZIA', min: 190, max: 420 }, right: { label: 'Réglages et aperçu', min: 280, max: 560 } });

  dock.replaceChildren(
    h('div', { className: 'term-head' },
      h('strong', { textContent: 'ZIA' }), title, programSelect, badge,
      h('span', { className: 'term-spring' }),
      // Annuler / Rétablir and the way back are the Lab's header (docs/41 § 3.2): one history, the room's.
      wideButton, menu, importInput),
    castBar.element,
    columns,
    h('p', { className: 'term-status' }, message), messageList);

  const sectionButtons = new Map<Tab, HTMLButtonElement>();
  for (const [list, holder] of [[ziaSections, ziaNav], [sections, nav], [advanced, more]] as const) {
    for (const item of list) {
      const entry = button(item.label, () => { tab = item.id; node = undefined; render(); }, item.hint, { termTab: item.id });
      sectionButtons.set(item.id, entry);
      holder.append(entry);
    }
  }
  programSelect.onchange = () => { current = programSelect.value || undefined; node = undefined; render(); };
  badge.onclick = () => { tab = 'test'; render(); };
  filter.oninput = () => { search = filter.value; renderPanel(); };
  importInput.onchange = () => void importFile();
  templateSelect.onchange = () => {
    templateSummary.textContent = terminalTemplates.find(item => item.key === templateSelect.value)?.summary ?? '';
    ask.hidden = templateSelect.value !== 'password';
  };
  templateSelect.onchange(new Event('change'));
  // A plain terminal chosen: its question becomes the password's (converted, never with Ghost codes).
  let asked = '';
  let roleChosen = false;
  templateSelect.addEventListener('input', () => { roleChosen = true; });
  function askFor(entity: string) {
    const document = room();
    if (!document || entity === asked) return;
    asked = entity;
    const target = document.entities.find(item => item.id === entity);
    const plain = plainTerminalAsk(document, entity);
    if (plain) {
      askPrompt.value = plain.prompt;
      askAnswers.value = plain.answers.join('\n');
      askHint.value = plain.hint ?? '';
      // The role the author chose stays; a plain terminal suggests « Mot de passe » until then.
      if (!roleChosen) templateSelect.value = 'password';
      askNote.textContent = 'Ce terminal a déjà une question : elle est reprise (réponses et indice compris). La bonne réponse active toujours sa sortie.';
    } else {
      askNote.textContent = target?.mechanism?.type === 'terminal'
        ? 'Ce terminal a des codes Ghost Protocol : sa question n’est pas reprise et il garde ses réglages tels quels.'
        : 'La bonne réponse prévient la salle : une réaction d’Automatiser peut alors ouvrir, allumer…';
    }
    templateSelect.onchange!(new Event('change'));
  }
  entitySelect.onchange = () => askFor(entitySelect.value);

  // ---- Document --------------------------------------------------------------------------------
  const room = () => editor.document ?? undefined;
  function program() {
    const document = room();
    return document?.terminals?.find(item => item.id === current) ?? document?.terminals?.[0];
  }
  function commitRoom(candidate: Room) {
    if (editor.commit(candidate)) return true;
    report(`Refusé — ${host.querySelector('[data-edit-message]')?.textContent || 'la salle ne serait plus valide.'}`);
    return false;
  }
  /** One change of the current program, one undo step. */
  function update(change: (program: TerminalProgram) => TerminalProgram, done?: string) {
    const document = room();
    const before = program();
    if (!document || !before) return false;
    let next: TerminalProgram;
    try { next = change(before); } catch (error) { report((error as Error).message); return false; }
    if (!commitRoom(setProgram(document, next, before.id))) return false;
    current = next.id;
    if (done) report(done);
    return true;
  }
  function currentDialogueIndex() {
    const list = program()?.dialogues ?? [];
    return Math.min(selection.dialogues ?? 0, Math.max(0, list.length - 1));
  }
  function updateDialogue(change: (dialogue: Dialogue) => Dialogue, done?: string) {
    const index = currentDialogueIndex();
    return update(item => {
      const dialogue = item.dialogues[index];
      if (!dialogue) throw new Error('Aucun dialogue choisi.');
      return replaceElement(item, 'dialogues', index, change(dialogue));
    }, done);
  }

  function createProgram() {
    const document = room();
    if (!document) return;
    if (!entitySelect.value) return report('Aucun terminal de ZIA ni aucun terminal libre dans la salle : placez-en un depuis « Construire ».');
    try {
      const password = templateSelect.value === 'password';
      const result = password
        ? addPasswordProgram(document, entitySelect.value, { prompt: askPrompt.value.trim() || 'Mot de passe :', answers: askAnswers.value.split('\n'), hint: askHint.value.trim() || undefined })
        : addProgram(document, templateSelect.value, entitySelect.value);
      if (commitRoom(result.room)) {
        current = result.id;
        tab = 'general';
        report(password ? `Terminal à mot de passe « ${result.id} » créé : la bonne réponse envoie « ${result.id}-ok » à la salle.` : `Programme « ${result.id} » créé depuis le modèle « ${terminalTemplates.find(item => item.key === templateSelect.value)!.label} ».`);
      }
    } catch (error) { report((error as Error).message); }
  }
  function moveTo() {
    const document = room();
    const target = program();
    if (!document || !target || !moveSelect.value) return report('Aucun autre objet libre : placez un terminal de ZIA depuis « Construire ».');
    const label = moveSelect.selectedOptions[0]?.textContent ?? moveSelect.value;
    try {
      if (commitRoom(moveProgram(document, target.id, moveSelect.value))) { menu.open = false; report(`Le programme est maintenant sur « ${label} ».`); }
    } catch (error) { report((error as Error).message); }
  }
  function deleteProgram() {
    const document = room();
    const target = program();
    if (!document || !target) return;
    if (commitRoom(removeProgram(document, target.id))) { current = undefined; menu.open = false; report(`Programme « ${target.label} » retiré (Ctrl+Z pour revenir).`); }
  }
  function exportProgram() {
    const target = program();
    if (!target) return;
    const blob = new Blob([JSON.stringify({ format: 'agi-r-terminal', version: 1, program: target }, null, 2)], { type: 'application/json' });
    const link = h('a', { href: URL.createObjectURL(blob), download: `terminal-${target.id}.json` });
    link.click();
    URL.revokeObjectURL(link.href);
    report(`Programme exporté : terminal-${target.id}.json (les réponses restent lisibles par qui ouvre le fichier).`);
  }
  async function importFile() {
    const file = importInput.files?.[0];
    importInput.value = '';
    const document = room();
    if (!file || !document) return;
    try {
      const data = JSON.parse(await file.text()) as { format?: string; program?: unknown };
      if (data.format !== 'agi-r-terminal' || !data.program) throw new Error('Ce fichier n’est pas un programme de terminal AGI-R.');
      const parsed = terminalsSchema.safeParse([data.program]);
      if (!parsed.success) throw new Error(`Programme invalide : ${parsed.error.issues[0]?.message ?? ''}`);
      const result = importProgram(document, parsed.data[0]!, entitySelect.value || undefined);
      if (commitRoom(result.room)) { current = result.id; menu.open = false; report(`Programme du fichier « ${file.name} » posé sur le terminal du niveau (Ctrl+Z pour revenir).`); }
    } catch (error) { report((error as Error).message); }
  }
  /** To « Construire », to place a console: the page closes. */
  async function toBuild() {
    await setOn(false);
  }

  /** From a checker item (or a path) to its tab and element. */
  function navigate(path: readonly (string | number)[]) {
    const document = room();
    if (!document) return;
    const place: Place = placeOf(document, path);
    if (place.terminal) current = place.terminal;
    tab = place.tab;
    if (place.tab !== 'general' && place.tab !== 'test' && place.index !== undefined) selection[place.tab] = place.index;
    if (place.tab === 'dialogues' && place.node !== undefined) node = program()?.dialogues[place.index ?? 0]?.nodes[place.node]?.id;
    render();
    panel.querySelector<HTMLElement>('.term-fiche textarea, .term-fiche input, .term-fiche select')?.focus();
  }

  // ---- Rendering --------------------------------------------------------------------------------
  function lint(): LintItem[] {
    const document = room();
    return document ? lintTerminals(document) : [];
  }

  function renderHead(items: readonly LintItem[]) {
    const document = room();
    const list = document?.terminals ?? [];
    const target = program();
    const entity = target ? document?.entities.find(item => item.id === target.entity) : undefined;
    const holder = entity?.label ?? target?.entity;
    title.textContent = !target ? '' : holder === target.label ? `« ${holder} »` : `« ${holder} » — ${target.label}`;
    // Several programs only in a file from before « one per level »: the checker asks to keep one.
    options(programSelect, list.map(item => [item.id, `${item.label} (${item.id})`] as const), target?.id);
    programSelect.hidden = list.length < 2;
    const free = document ? freeTerminalEntities(document) : [];
    options(entitySelect, free.map(item => [item.id, item.label] as const), entitySelect.value || undefined);
    entitySelect.closest('label')!.hidden = !free.length;
    noObject.hidden = free.length > 0;
    if (!target && entitySelect.value) askFor(entitySelect.value);
    options(moveSelect, free.length ? free.map(item => [item.id, item.label] as const) : [['', '— aucun autre objet libre —'] as const]);
    moveSelect.disabled = !free.length;
    badge.hidden = !target;
    menu.hidden = !target;
    const counts = lintCounts(items);
    const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;
    badge.textContent = `${counts.errors} ✖ · ${counts.warnings} ⚠ · ${counts.suggestions} ✎`;
    badge.title = `Validation : ${plural(counts.errors, 'erreur')} (✖), ${plural(counts.warnings, 'avertissement')} (⚠), ${plural(counts.suggestions, 'suggestion')} (✎) — ouvrir la liste (onglet Test)`;
    badge.setAttribute('aria-label', badge.title);
    badge.dataset.level = counts.errors ? 'error' : counts.warnings ? 'warning' : 'ok';
  }

  /** The sections, with how many elements each holds; « Avancé » opens on one of its sections. */
  function renderSections() {
    const target = program();
    for (const item of [...ziaSections, ...sections, ...advanced]) {
      const entry = sectionButtons.get(item.id)!;
      const count = item.count && target ? (target[item.count] as readonly unknown[]).length : undefined;
      entry.textContent = count === undefined ? item.label : `${item.label} (${count})`;
      if (item.id === tab) entry.setAttribute('aria-current', 'true'); else entry.removeAttribute('aria-current');
    }
    if (advanced.some(item => item.id === tab)) more.open = true;
  }

  /** The elements of a section as sentences: one click opens its form below (docs/48 § 6.1). */
  function sentenceList(kind: ElementKind, target: TerminalProgram, index: number) {
    const document = room()!;
    const list = target[kind] as readonly { id: string }[];
    const needle = search.trim().toLowerCase();
    const words = (element: unknown, at: number) => {
      if (kind === 'commands') return commandSentence(document, element as TerminalProgram['commands'][number]);
      if (kind === 'hints') return hintSentence(element as TerminalProgram['hints'][number]);
      if (kind === 'inbound') return inboundSentence(document, element as TerminalProgram['inbound'][number]);
      if (kind === 'variables') return variableSentence(element as TerminalProgram['variables'][number]);
      if (kind === 'topics') return topicSentence(document, target, element as TerminalProgram['topics'][number]);
      if (kind === 'blocks') return blockSentence(document, target, element as TerminalProgram['blocks'][number]);
      return dialogueSentence(target.dialogues[at]!);
    };
    const rows = h('ol', { className: 'term-sentences' });
    rows.dataset.termSentences = kind;
    list.forEach((element, at) => {
      const text = words(element, at);
      if (needle && !`${element.id} ${text}`.toLowerCase().includes(needle)) return;
      const entry = button(text, () => { selection[kind] = at; node = undefined; render(); }, undefined, { termItem: `${kind}:${element.id}` });
      if (at === index) entry.setAttribute('aria-current', 'true');
      rows.append(h('li', {}, entry));
    });
    if (!rows.childElementCount) rows.append(h('li', { className: 'term-hint', textContent: list.length ? 'Rien ne correspond à la recherche.' : `Aucun(e) ${elementWords[kind].one} : « + ${elementWords[kind].one} » ci-dessous.` }));
    return rows;
  }

  /** The JSON of an element, applied as a whole (the room schema checks it). */
  function jsonEditor(value: unknown, apply: (parsed: unknown) => void, label = 'Données de l’élément (JSON)') {
    const area = h('textarea', { className: 'term-json', spellcheck: false, value: JSON.stringify(value, null, 2), rows: 14 });
    area.setAttribute('aria-label', label);
    area.dataset.termJson = '';
    const applyButton = button('Appliquer le JSON', () => {
      try { apply(JSON.parse(area.value)); } catch (error) { report(`JSON illisible : ${(error as Error).message}`); }
    }, 'Remplace l’élément par ce texte, s’il est valide', { termApplyJson: '' });
    const box = h('details', { className: 'term-json-box', open: jsonOpen }, h('summary', { textContent: 'Tout le détail (JSON)' }), area, applyButton);
    box.addEventListener('toggle', () => { jsonOpen = box.open; });
    return box;
  }

  /** The toolbar of a list: add, duplicate, move, copy, paste, delete — each one undo step. */
  function listBar(kind: ElementKind, index: number, count: number) {
    const select = (at: number) => { selection[kind] = at; node = undefined; };
    return h('div', { className: 'term-listbar', role: 'toolbar' },
      button(`+ ${elementWords[kind].one}`, () => { const done = update(item => { const result = addElement(item, kind); select(item[kind].length); return result.program; }, `Nouveau ${elementWords[kind].one}.`); if (done) render(); }, undefined, { termAddElement: kind }),
      button('Dupliquer', () => { if (update(item => duplicateElement(item, kind, index).program, 'Copie ajoutée.')) select(index + 1); }, undefined),
      button('↑', () => { if (update(item => moveElement(item, kind, index, -1))) select(Math.max(0, index - 1)); }, 'Monter (l’ordre départage les priorités égales)'),
      button('↓', () => { if (update(item => moveElement(item, kind, index, 1))) select(Math.min(count - 1, index + 1)); }, 'Descendre'),
      button('Copier', () => { const item = (program()?.[kind] as readonly unknown[] | undefined)?.[index]; if (item) { clipboard = { kind, item: structuredClone(item) }; report('Copié.'); } }),
      button('Coller', () => {
        if (!clipboard || clipboard.kind !== kind) return report(`Rien à coller ici : copiez d’abord un(e) ${elementWords[kind].one}.`);
        if (update(item => addElement(item, kind, clipboard!.item as { id: string }, index + 1).program, 'Collé (copie indépendante).')) select(index + 1);
      }),
      button('Supprimer', () => { if (update(item => removeElement(item, kind, index), 'Supprimé (Ctrl+Z pour revenir).')) select(Math.max(0, index - 1)); }, undefined, { termRemoveElement: kind }));
  }

  function renderGeneral(target: TerminalProgram) {
    panel.append(generalFiche(forms, target));
  }

  function renderElements(target: TerminalProgram, kind: ElementKind) {
    const list = target[kind] as readonly { id: string }[];
    const index = Math.min(selection[kind] ?? 0, Math.max(0, list.length - 1));
    selection[kind] = index;
    panel.append(sentenceList(kind, target, index), listBar(kind, index, list.length));
    const element = list[index];
    if (!element) { panel.append(h('p', { textContent: `Aucun(e) ${elementWords[kind].one}.` })); return; }
    const fiche = h('div', { className: 'term-fiche', dataset: { termFiche: `${kind}:${element.id}` } });
    if (kind === 'commands') fiche.append(...commandFiche(forms, target.commands[index]!, index));
    else if (kind === 'hints') fiche.append(...hintFiche(forms, target.hints[index]!, index));
    else if (kind === 'inbound') fiche.append(...inboundFiche(forms, target.inbound[index]!, index));
    else if (kind === 'variables') fiche.append(...variableFiche(forms, target.variables[index]!, index));
    else if (kind === 'topics') fiche.append(...topicFiche(forms, target.topics[index]!, index));
    else if (kind === 'blocks') fiche.append(...blockFiche(forms, target.blocks[index]!, index));
    // No id on screen but here (docs/48 § 6.1): the identifier and the whole detail, folded.
    const identity = h('details', { className: 'term-fold term-identity' }, h('summary', { textContent: `Identifiant et détail : « ${element.id} »` }),
      h('div', { className: 'term-fiche' }, field('Identifiant', input(element.id, value => update(item => replaceElement(item, kind, index, { ...element, id: value.trim() }), 'Identifiant changé.'), 'text', undefined, `${kind}.${index}.id`))),
      jsonEditor(element, parsed => update(item => replaceElement(item, kind, index, parsed as { id: string }), 'Élément remplacé.')));
    identity.open = open.has(`${kind}.identity`) || jsonOpen;
    identity.addEventListener('toggle', () => { if (identity.open) open.add(`${kind}.identity`); else open.delete(`${kind}.identity`); });
    fiche.append(identity);
    settings.append(fiche);
  }

  function renderDialogues(target: TerminalProgram, items: readonly LintItem[]) {
    const index = currentDialogueIndex();
    selection.dialogues = index;
    if (target.dialogues.length > 1) panel.append(sentenceList('dialogues', target, index));
    panel.append(listBar('dialogues', index, target.dialogues.length));
    const dialogue = target.dialogues[index];
    if (!dialogue) { panel.append(h('p', { textContent: 'Aucun dialogue.' })); return; }
    if (!dialogue.nodes.some(item => item.id === node)) node = dialogue.nodes[0]!.id;
    picked = new Set([...picked].filter(id => dialogue.nodes.some(item => item.id === id)));
    if (!picked.size) picked.add(node!);
    const typeSelect = options(h('select'), nodeTypes.map(type => [type, nodeTypeWords[type]] as const), 'message');
    typeSelect.setAttribute('aria-label', 'Type du nouveau nœud');
    const zoomLabel = h('span', { textContent: `${Math.round(graph.zoomLevel * 100)} %` });
    const many = picked.size;
    const setGroup = (value: string) => updateDialogue(item => { const copy = { ...item }; if (value.trim()) copy.group = value.trim(); else delete copy.group; return copy; }, 'Groupe changé.');
    const bar = h('div', { className: 'term-listbar', role: 'toolbar' },
      h('label', { className: 'term-inline' }, 'Dialogue ', input(dialogue.label, value => updateDialogue(item => ({ ...item, label: value }), 'Renommé.'), 'text', 'Nom du dialogue', 'dialogue.label')),
      h('label', { className: 'term-inline' }, 'Groupe ', input(dialogue.group, setGroup, 'text', 'Groupe du dialogue', 'dialogue.group')),
      typeSelect,
      button('+ Nœud', () => { let made = ''; if (updateDialogue(item => { const result = addNode(item, typeSelect.value as NodeType, node, program()); made = result.id; return result.dialogue; }, 'Nœud ajouté après le nœud choisi.')) { node = made; picked = new Set([made]); render(); } }, undefined, { termAddNode: '' }),
      button(many > 1 ? `Retirer ${many} nœuds` : 'Retirer le nœud', () => removePicked(), 'Suppr dans le graphe', { termRemoveNodes: '' }),
      button(many > 1 ? `Copier ${many} nœuds` : 'Copier le nœud', () => copyPicked(), 'Ctrl+C dans le graphe', { termCopyNodes: '' }),
      button('Coller', () => pastePicked(), 'Ctrl+V dans le graphe : après le nœud choisi, liens internes conservés', { termPasteNodes: '' }),
      button('Dupliquer', () => { copyPicked(); pastePicked(); }, 'Copier puis coller', { termDuplicateNodes: '' }),
      button('Relier', () => graph.startLinking(), 'Puis cliquez le nœud de départ et celui qui suit'),
      button('−', () => { graph.zoom(1 / 1.2); zoomLabel.textContent = `${Math.round(graph.zoomLevel * 100)} %`; }, 'Dézoomer'),
      zoomLabel,
      button('+', () => { graph.zoom(1.2); zoomLabel.textContent = `${Math.round(graph.zoomLevel * 100)} %`; }, 'Zoomer'),
      button('Recentrer', () => graph.resetView()));
    const flagged = items.filter(item => item.terminal === target.id && item.path[2] === 'dialogues' && item.path[3] === index && item.path[4] === 'nodes').map(item => dialogue.nodes[item.path[5] as number]?.id).filter((id): id is string => id !== undefined);
    graph.show(dialogue, node, flagged, search, picked);
    const chosen = dialogue.nodes.find(item => item.id === node)!;
    const note = h('p', { className: 'term-note', textContent: 'Ctrl ou Maj + clic : choisir plusieurs nœuds (les glisser ensemble, Ctrl+C, Ctrl+V, Suppr). Alt + flèches : déplacer le nœud.' });
    panel.append(bar, h('div', { className: 'term-graph-box' }, graph.element), note);
    settings.append(nodeFiche(forms, dialogue, chosen));
    graph.fitOnce(`${target.id}/${dialogue.id}`);
  }

  function copyPicked() {
    const dialogue = program()?.dialogues[currentDialogueIndex()];
    if (!dialogue) return;
    nodeClipboard = copyNodes(dialogue, [...picked]);
    report(`${nodeClipboard.length} nœud(s) copié(s).`);
  }
  function pastePicked() {
    if (!nodeClipboard.length) return report('Rien à coller : copiez d’abord des nœuds.');
    let ids: string[] = [];
    const count = nodeClipboard.length;
    if (updateDialogue(item => { const result = pasteNodes(item, nodeClipboard, node); ids = result.ids; return result.dialogue; }, `${count} nœud(s) collé(s) ; les liens entre eux suivent.`) && ids.length) {
      node = ids[0];
      picked = new Set(ids);
      render();
    }
  }
  function removePicked() {
    const ids = [...picked];
    if (!ids.length) return;
    if (updateDialogue(item => removeNodes(item, ids), ids.length > 1 ? `${ids.length} nœuds retirés ; les flèches vers eux sont effacées.` : `Nœud « ${ids[0]} » retiré ; les flèches vers lui sont effacées.`)) {
      node = undefined;
      picked = new Set();
      render();
    }
  }

  function renderConditions(target: TerminalProgram) {
    const rows = [...programConditions(target)];
    panel.append(h('p', { className: 'term-note', textContent: 'Toutes les conditions du terminal, à l’endroit où elles sont écrites, modifiables ici (mêmes termes qu’Automatiser : objets, mémoires, animations ; plus les variables, compteurs, commandes, dialogues, indices, objets portés, disquette, capacité, mode, messages reçus, arguments). Une condition s’ajoute dans l’élément qui la porte.' }));
    const list = h('ol', { className: 'term-table term-conditions' });
    for (const { condition, path } of rows) {
      const place = ['terminals', (room()?.terminals ?? []).indexOf(target), ...path];
      const where = button(path.join(' › '), () => navigate(place), 'Ouvrir l’élément');
      const edit = conditionForm(forms, condition, value => update(item => {
        const owner = getIn(item, path.slice(0, -1)) as { type?: string } | undefined;
        if (value === undefined && (owner?.type === 'condition' || path.includes('branches'))) throw new Error('Ce nœud garde une condition.');
        return setIn(item, path, value);
      }, 'Condition modifiée.'), `conditions.${path.join('.')}`);
      list.append(h('li', {}, where, edit));
    }
    if (!rows.length) list.append(h('li', { textContent: 'Aucune condition. Elles s’ajoutent dans les commandes, indices, réactions, choix et nœuds « condition ».' }));
    panel.append(list);
  }

  function renderSignals() {
    const document = room();
    if (!document) return;
    panel.append(h('p', { className: 'term-note', textContent: 'Les messages de la salle : qui les envoie, qui les écoute. Un terminal envoie des demandes ; les réactions d’Automatiser agissent puis confirment. Renommer un message le change partout (terminaux, réactions, scénarios).' }));
    const table = h('table', { className: 'term-table' }, h('tr', {}, h('th', { textContent: 'Message' }), h('th', { textContent: 'Envoyé par' }), h('th', { textContent: 'Écouté par' })));
    for (const entry of messageTable(document)) {
      const name = input(entry.message, value => {
        const current = room();
        const next = value.trim();
        if (!current || next === entry.message) return;
        try {
          if (commitRoom(renameMessage(current, entry.message, next))) report(`Message « ${entry.message} » renommé « ${next} » partout.`);
        } catch (error) { report((error as Error).message); }
      }, 'text', `Message ${entry.message}`, `signals.${entry.message}`);
      const warn = !entry.senders.length ? ' ⚠ jamais envoyé' : !entry.listeners.length ? ' ⚠ personne n’écoute' : '';
      table.append(h('tr', { dataset: { termSignal: entry.message } }, h('td', {}, name, warn), h('td', { textContent: entry.senders.join(', ') || '— personne —' }), h('td', { textContent: entry.listeners.join(', ') || '— personne —' })));
    }
    panel.append(table);
  }

  function renderAnimations(target: TerminalProgram) {
    const document = room();
    if (!document) return;
    const entity = document.entities.find(item => item.id === target.entity);
    const isConsole = entity?.mechanism?.type === 'ai-console';
    panel.append(appearanceFiche(forms, target), h('h4', { textContent: 'Expressions demandées' }));
    panel.append(h('p', { className: 'term-note', textContent: isConsole
      ? 'Expressions demandées par ce terminal. La console ne dessine que les visages de sa liste : « Ajouter » complète la liste (16 au plus). talk-a, talk-o, talk-closed animent la bouche pendant qu’il parle.'
      : 'Expressions demandées par ce terminal. Un terminal simple n’a pas de visage : elles ne servent qu’aux consoles AGI-R.' }));
    const rows = faceTable(document, target);
    const missing = rows.filter(entry => entry.drawn === false).map(entry => entry.face);
    const addFaces = (faces: readonly string[]) => {
      const current = room();
      if (!current) return;
      try {
        if (commitRoom(addConsoleFaces(current, target.entity, faces))) report(`${faces.length} visage(s) ajouté(s) à la console.`);
      } catch (error) { report((error as Error).message); }
    };
    if (isConsole && missing.length) panel.append(button(`Ajouter les ${missing.length} visage(s) manquant(s) à la console`, () => addFaces(missing), undefined, { termAddFaces: '' }));
    const table = h('table', { className: 'term-table' }, h('tr', {}, h('th', { textContent: 'Visage' }), h('th', { textContent: 'Dessiné' }), h('th', { textContent: 'Où' })));
    for (const entry of rows) {
      const canvas = h('canvas', { width: 48, height: 36, className: 'term-face' });
      const g = canvas.getContext('2d');
      const face = consoleFaces[entry.face as keyof typeof consoleFaces];
      if (g && face) {
        g.fillStyle = '#041a0b';
        g.fillRect(0, 0, 48, 36);
        paintFace(g, face, 24, 18, 14, '#a6ff3a');
      }
      const drawn = entry.drawn === undefined ? h('span', { textContent: '—' }) : entry.drawn ? h('span', { textContent: 'oui' })
        : h('span', {}, 'NON ', button('Ajouter', () => addFaces([entry.face]), `Ajouter « ${entry.face} » aux visages de la console`));
      table.append(h('tr', {}, h('td', {}, canvas, ` ${consoleFaces[entry.face as keyof typeof consoleFaces]?.label ?? entry.face}`), h('td', {}, drawn), h('td', { textContent: entry.where.join(' ; ') })));
    }
    if (!rows.length) table.append(h('tr', {}, h('td', { colSpan: 3, textContent: 'Aucune expression demandée.' })));
    panel.append(table);
  }

  function renderPanel() {
    panel.replaceChildren();
    settings.replaceChildren();
    panel.dataset.termView = tab;
    const target = program();
    library.replaceChildren();
    const exchanges = { room: () => room(), commit: (candidate: Room) => commitRoom(candidate), report: (text: string) => report(text), chosen: () => exchange, choose: (id: string | undefined) => { exchange = id; render(); },
      openDialogue: (id: string) => { if (!dialogueState.open.includes(id)) dialogueState.open = [...dialogueState.open, id]; dialogueState.current = id; dialogueState.node = undefined; tab = 'ia-dialogues'; render(); } };
    if (tab === 'ia-dialogues') { test.hide(); renderDialogueEditor({ room: () => room(), commit: candidate => commitRoom(candidate), report: text => report(text), refresh: () => render() }, dialogueState, library, panel, settings); return; }
    if (tab === 'exchanges') { test.hide(); renderExchangeList(exchanges, library); renderExchange(exchanges, panel, settings); return; }
    if (tab === 'moods') { test.hide(); renderMoods({ ...exchanges, open: id => { exchange = id; tab = 'exchanges'; render(); } }, panel, settings); return; }
    if (tab === 'keywords') { test.hide(); renderKeywords(exchanges, panel, settings); return; }
    if (tab === 'templates') { test.hide(); renderTemplates(exchanges, panel, id => { exchange = id; tab = 'exchanges'; render(); }); return; }
    if (tab === 'test') { panel.append(testHost); test.show(); return; }
    test.hide();
    if (tab === 'replies') { renderReplies({ room: () => room(), commit: candidate => commitRoom(candidate), report: text => report(text), chosen: () => reply, choose: id => { reply = id; render(); } }, panel, settings); return; }
    // No program yet: a terminal section offers to program one (the rest of ZIA stays open).
    if (!target) { panel.append(create); return; }
    const items = lint();
    if (tab === 'general') renderGeneral(target);
    else if (tab === 'dialogues') renderDialogues(target, items);
    else if (tab === 'conditions') renderConditions(target);
    else if (tab === 'signals') renderSignals();
    else if (tab === 'animations') renderAnimations(target);
    else renderElements(target, tab);
    if (tab === 'topics') panel.prepend(h('p', { className: 'term-note', textContent: 'Un fil se lit QUAND → SI → ALORS. Ses conditions reprennent les zones, les objectifs, les mémoires et les portes logiques des autres onglets ; une condition qui sert souvent devient un bloc logique.' }));
    if (tab === 'inbound') panel.append(h('p', { className: 'term-note' }, 'Ce que le terminal envoie à la salle et ce qu’il en reçoit : ', button('Messages de la salle', () => { tab = 'signals'; render(); }, 'Qui envoie, qui écoute chaque message', { termOpenSignals: '' }), '.'));
  }

  function renderInspector(items: readonly LintItem[]) {
    facts.replaceChildren();
    const target = program();
    const document = room();
    if (!target || !document) return;
    const index = (document.terminals ?? []).indexOf(target);
    const kind = (['dialogues', 'commands', 'hints', 'inbound', 'variables'] as const).find(item => item === tab);
    const element = kind ? (target[kind] as readonly { id: string }[])[selection[kind] ?? 0] : undefined;
    if (kind && element) {
      facts.append(h('p', {}, h('b', { textContent: `${elementWords[kind].one} « ${element.id} »` })));
      const uses = usesOf(target, kind, element.id);
      facts.append(h('h4', { textContent: 'Utilisé par' }), h('ul', {}, ...(uses.length ? uses.map(use => h('li', { textContent: use })) : [h('li', { textContent: '— rien dans ce terminal —' })])));
    }
    const prefix = kind && element ? ['terminals', index, kind, selection[kind] ?? 0] : ['terminals', index];
    const mine = items.filter(item => prefix.every((part, at) => item.path[at] === part));
    facts.append(h('h4', { textContent: 'À vérifier' }), h('ul', { className: 'term-checks' }, ...(mine.length ? mine.map(item => h('li', { dataset: { level: item.level } }, button(item.message, () => navigate(item.path)))) : [h('li', { textContent: 'Rien à signaler.' })])));
  }

  function render() {
    if (!on) return;
    // The control that had the focus gets it back after the redraw (same key).
    const focused = document.activeElement instanceof HTMLElement && dock.contains(document.activeElement) ? document.activeElement.dataset.termKey : undefined;
    const scroll = panel.scrollTop;
    const items = lint();
    const current_ = room();
    const target = program();
    messageList.replaceChildren(...(current_ && target ? knownMessages({ room: current_, program: target }) : []).map(name => h('option', { value: name })));
    renderHead(items);
    renderSections();
    const settingsScroll = inspector.scrollTop;
    renderPanel();
    renderInspector(items);
    previewFold.hidden = tab === 'ia-dialogues' || tab === 'exchanges' || tab === 'templates' || tab === 'keywords' || tab === 'moods' || !target;
    places.render();
    castBar.render();
    panel.scrollTop = scroll;
    inspector.scrollTop = settingsScroll;
    if (focused) dock.querySelector<HTMLElement>(`[data-term-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }

  const stop = editor.onChange(() => {
    if (!on) return;
    test.changed();
    render();
    preview.changed();
  });

  // « Tester »: the page steps aside while the level plays — it would
  // cover the whole game — and comes back with « Éditer ».
  let resume = false;
  const modeWatch = new MutationObserver(() => {
    if (!editor.editing && on) { resume = true; void setOn(false); }
    else if (editor.editing && resume && !on) { resume = false; void setOn(true); }
  });
  const modeButton = host.querySelector('[data-edit-mode]');
  if (modeButton) modeWatch.observe(modeButton, { attributes: true, attributeFilter: ['aria-pressed'] });

  /** The level's terminal in the part of the view left visible (as F does in « Construire »). */
  function frameTerminal() {
    const target = program();
    const entity = target ? room()?.entities.find(item => item.id === target.entity) : undefined;
    if (!entity) return;
    editor.select(entity.id);
    const session = lab.session();
    const [x, y, z] = entity.position;
    session.edit.focus([x, y + entity.size[1] / 2, z]);
    session.orbit = { ...session.orbit, pitch: 0.55, distance: Math.min(3, Math.max(1.2, 2.2 * Math.max(...entity.size) + 0.6)) };
  }

  async function setOn(value: boolean) {
    if (value === on) return;
    if (value) {
      if (!editor.editing) await editor.edit();
      on = true;
      toggle.setAttribute('aria-pressed', 'true');
      dock.hidden = false;
      layout();
      const document = room();
      render();
      preview.show();
      frameTerminal();
      report(tab === 'exchanges' ? 'ZIA : ses échanges à gauche, la conversation au centre, ses réglages et le téléphone à droite.'
        : document?.terminals?.length ? 'Terminal du niveau : l’aperçu à droite le joue comme en jeu ; « Tester » (en haut) le joue dans la salle.'
          : 'Aucun terminal programmé : choisissez l’objet et son rôle, puis « Programmer ».');
      return;
    }
    on = false;
    test.hide();
    preview.hide();
    graph.cancelLinking();
    picked = new Set();
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    delete shell.dataset.terminals;
  }

  dock.addEventListener('keydown', event => {
    if (event.key === 'Escape' && graph.isLinking) { graph.cancelLinking(); report('Liaison annulée.'); }
    // In the graph: copy, paste, remove the nodes picked.
    if (event.target instanceof Element && graph.element.contains(event.target)) {
      if ((event.ctrlKey || event.metaKey) && event.key === 'c') { event.preventDefault(); copyPicked(); return; }
      if ((event.ctrlKey || event.metaKey) && event.key === 'v') { event.preventDefault(); pastePicked(); return; }
      if (event.key === 'Delete') { event.preventDefault(); event.stopPropagation(); removePicked(); return; }
    }
    // The editor's own shortcuts (Suppr, arrows…) must not act on the 3D selection from here.
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) event.stopPropagation();
    if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.key === 'z' || event.key === 'y') && !(event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement)) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'z') editor.undo(); else editor.redo();
    }
  });

  return {
    get on() { return on; },
    toggle: () => setOn(!on),
    setOn,
    /** Opens the page from an object (the inspector of « Construire »): its program, or the creation panel on it. */
    async open(entity?: string) {
      await setOn(true);
      const target = entity ? room()?.terminals?.find(item => item.entity === entity) : undefined;
      if (target) { current = target.id; tab = 'general'; }
      else if (entity && freeTerminalEntities(room()!).some(item => item.id === entity)) { entitySelect.value = entity; tab = 'general'; }
      render();
    },
    /** Lot DG-2: opens the ZIA tab on a dialogue of the level (Automatiser's « Dialogue » node). */
    async openDialogue(id: string) {
      await setOn(true);
      if (!dialogueState.open.includes(id)) dialogueState.open = [...dialogueState.open, id];
      dialogueState.current = id;
      dialogueState.node = undefined;
      tab = 'ia-dialogues';
      render();
    },
    dispose() {
      modeWatch.disconnect();
      void setOn(false);
      stop();
      test.dispose();
    },
  };
}
