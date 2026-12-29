import { mountCastBar } from './cast-bar';
import './terminal-editor.css';
import type { LogicOpen } from '../../content/level-logic';
import type { Room } from '../../content/room';
import { aiCast, type AiCastId } from '../../content/ai-cast';
import type { mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import { button, h } from './dom';
import { mountPlaces } from './places';
import { renderReplies } from './replies';
import { renderExchange, renderExchangeList, renderTemplates } from './exchanges';
import { renderKeywords } from './keywords';
import { renderMoods } from './moods';
import { renderDialogueEditor, renderDialogueModels, showNode, type DialogueEditorState } from './dialogue-editor';
import { dialogueCue, dialoguesFrom, withDialogueFrom } from '../../content/dialogue-object';
import { threeColumns } from '../panel-columns';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;

export interface TerminalEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  session(): Session;
  /** LIENS-1 (docs/140): opens a line of the logic in the atelier that edits it. */
  openLogic?(target: LogicOpen): void;
  /** docs/231: every text this AI says in the level, in one list. */
  openTexts?(who: AiCastId): void;
}
export type TerminalEditor = ReturnType<typeof mountTerminalEditor>;

type Tab = 'ia-dialogues' | 'places' | 'exchanges' | 'templates' | 'keywords' | 'moods' | 'replies';
interface Section { readonly id: Tab; readonly label: string; readonly hint: string }
/** What the author does with the AIs (lots ZA, DG; docs/108: one logic in nodes, one AI at a time). */
const ziaSections: readonly Section[] = [
  { id: 'ia-dialogues', label: 'Dialogues', hint: 'Ce que disent ZIA et les autres IA, en nœuds : messages, questions, attentes, humeurs. Orchestrer les lance' },
  // Lot ALL-IA (greg 2026-12-20): every AI of the cast has the same tools (ZUX-5 kept them to ZIA).
  { id: 'exchanges', label: 'Échanges', hint: 'Ce que l’IA choisie dit et quand : phrases, questions et réponses du joueur, en conversation' },
  { id: 'keywords', label: 'Quand le joueur écrit', hint: 'Ce que l’IA choisie répond aux mots que le joueur lui écrit sur le téléphone' },
  { id: 'moods', label: 'Humeurs et affection', hint: 'Ses humeurs, son visage, son ton ; son affection pour R-01 et ce qui la change' },
  { id: 'templates', label: 'Modèles', hint: 'Des conversations toutes faites, en nœuds, pour l’IA choisie : bonjour, oui / non, indice, photo, direction, bouderie, réponse écrite' },
  { id: 'replies', label: 'Répliques types', hint: 'Oui, non, énervée, boude, direction, BIG Z… et les vôtres : des phrases de même sens, réutilisables' },
  // RESEAU-1 (docs/213): the small plan under the lists became a section, the whole centre for the plan.
  { id: 'places', label: 'Réseau et haut-parleurs', hint: 'Où les IA joignent R-01 : le réseau de chaque pièce, des zones dans une pièce, les haut-parleurs, leur portée et qui s’en sert' },
];

/**
 * The « ZIA » page of the Lab: the logic of the level's AIs (ZIA, Rouge, Bleu, Gris, Roux) — their
 * dialogues in nodes, exchanges, keywords, moods, typical replies — in the same document and the
 * same undo history as the rest of the editor. Left, who is chosen, the sections and their list;
 * centre, the work; right, the settings of what is chosen. A page of the Studio: loaded on first
 * use only. ZIA-NOEUDS-2 (docs/108 § 6, greg 2026-12-18): the old terminal programs
 * (`room.terminals`) left the page; the engine still plays them, the Lab no longer edits them.
 */
export function mountTerminalEditor(lab: TerminalEditorHost) {
  const { host, editor } = lab;
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const dock = host.querySelector<HTMLElement>('[data-term-dock]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-terminals-mode]')!;
  let on = false;
  let tab: Tab = 'ia-dialogues';
  let reply: string | undefined;
  let exchange: string | undefined;
  /** Lot DG-2: the dialogues open in tabs, the one shown, its chosen node. */
  const dialogueState: DialogueEditorState = { open: [] };

  const message = h('span', { role: 'status' });
  message.dataset.termMessage = '';
  const ziaNav = h('nav', { className: 'term-sections', ariaLabel: 'ZIA' });
  ziaNav.dataset.ziaSections = '';
  // The list of the chosen section (her exchanges, the dialogues), under the sections (lot ZA-1).
  const library = h('div', { className: 'zia-library' });
  library.dataset.ziaLibrary = '';
  const panel = h('section', { className: 'term-panel', role: 'tabpanel' });
  panel.dataset.termPanel = '';
  // Right (lot Z-9): the settings of what is chosen at the centre.
  const settings = h('div', { className: 'term-settings' });
  settings.dataset.termSettings = '';
  const inspector = h('aside', { className: 'term-inspector', ariaLabel: 'Réglages et aperçu' }, settings);
  inspector.dataset.termInspector = '';
  const report = (text: string) => { message.textContent = text; };

  const room = () => editor.document ?? undefined;
  function commitRoom(candidate: Room) {
    if (editor.commit(candidate)) return true;
    report(`Refusé — ${host.querySelector('[data-edit-message]')?.textContent || 'le niveau ne serait plus valide.'}`);
    return false;
  }

  // The whole width (lot Z-9: the 3D view is of no use here).
  function layout() {
    if (on) shell.dataset.terminals = 'edit';
  }
  const places = mountPlaces({
    room: () => room(),
    terminal: () => room()?.terminals?.[0]?.entity,
    selection: () => editor.selection ?? undefined,
    who: () => castBar.chosen(),
    refresh: () => render(),
    ...(lab.openLogic ? { openLogic: lab.openLogic } : {}),
    commit: candidate => commitRoom(candidate),
    report: text => report(text),
  });
  // Lot IA-2 (docs/96): who is who; greg 2026-12-18: condensed at the top of the left column.
  const castBar = mountCastBar({ room: () => room(), commit: candidate => commitRoom(candidate), report: text => report(text), chosen: who => { followWho(who); render(); } });
  // ZUX-9 (docs/126): another face chosen, the graph shows one of her dialogues (an open tab of
  // hers, else her first), never another AI's beside her list.
  function followWho(who: AiCastId) {
    const all = room()?.dialogues ?? [];
    const owner = (id: string | undefined) => all.find(item => item.id === id)?.who ?? 'zia';
    if (dialogueState.current && owner(dialogueState.current) === who) return;
    const next = dialogueState.open.find(id => owner(id) === who) ?? all.find(item => (item.who ?? 'zia') === who)?.id;
    dialogueState.node = undefined;
    dialogueState.testFrom = undefined;
    if (!next) { dialogueState.current = undefined; return; }
    if (!dialogueState.open.includes(next)) dialogueState.open = [...dialogueState.open, next];
    dialogueState.current = next;
  }
  // ZUX-5 (docs/126): the tools of the AI chosen above; lot ALL-IA: the same for each of them.
  const group = h('h4', { className: 'zia-group', textContent: 'ZIA' });
  group.dataset.ziaGroup = '';
  const columns = h('div', { className: 'term-columns' });
  // The Lab's three parts, the same controls as Construire and Animer (q. 800): widths and folds remembered.
  threeColumns(columns,
    h('div', { className: 'term-left' }, castBar.element, group, ziaNav, library, castBar.extras),
    h('div', { className: 'term-main' }, panel), inspector,
    { key: 'zia', left: { label: 'Les IA et leurs outils', min: 190, max: 420 }, right: { label: 'Réglages et aperçu', min: 280, max: 560 } });

  dock.replaceChildren(columns, h('p', { className: 'term-status' }, message));

  const sectionButtons = new Map<Tab, HTMLButtonElement>();
  for (const item of ziaSections) {
    const entry = button(item.label, () => { if (tab !== item.id) report(''); tab = item.id; render(); }, item.hint, { termTab: item.id });
    sectionButtons.set(item.id, entry);
    ziaNav.append(entry);
  }
  if (lab.openTexts) ziaNav.append(button('Relire tous ses textes ›', () => lab.openTexts!(castBar.chosen()), 'Tout ce que dit l’IA choisie dans le niveau, à la suite, à corriger sur place (Réglages du niveau › Textes)', { termTexts: '' }));

  function renderSections() {
    const who = castBar.chosen();
    group.textContent = aiCast[who].name;
    group.style.setProperty('--cast-ink', aiCast[who].ink);
    group.dataset.ziaGroup = who;
    for (const item of ziaSections) {
      const entry = sectionButtons.get(item.id)!;
      if (item.id === tab) entry.setAttribute('aria-current', 'true'); else entry.removeAttribute('aria-current');
    }
  }

  function openDialogue(id: string) {
    if (!dialogueState.open.includes(id)) dialogueState.open = [...dialogueState.open, id];
    dialogueState.current = id;
    dialogueState.node = undefined;
    tab = 'ia-dialogues';
  }

  /**
   * LIENS-2 (docs/140): the object chosen in « Construire » stays at hand: the dialogues it
   * launches, and a new one launched by it (with its reaction of « Orchestrer », one undo step).
   */
  function chosenObject() {
    const current = room();
    const entity = editor.selection;
    const cue = current && entity && dialogueCue(current, entity);
    if (!cue) return undefined;
    const box = h('section', { className: 'dlg-object' }, h('b', { textContent: `Objet choisi : « ${entity.label} »` }));
    box.dataset.dlgObject = entity.id;
    for (const item of dialoguesFrom(current, entity.id)) {
      box.append(button(item.label, () => { castBar.choose(item.who ?? 'zia'); openDialogue(item.id); render(); }, `Ouvrir « ${item.label} », que « ${entity.label} » lance`, { dlgObjectOpen: item.id }));
    }
    box.append(button(`＋ ${aiCast[castBar.chosen()].name} parle quand il ${cue.label}`, () => {
      const latest = room();
      const made = latest && withDialogueFrom(latest, entity, castBar.chosen());
      if (!made) { report('Pas de nouveau dialogue : le niveau en a déjà le nombre maximal.'); return; }
      openDialogue(made.dialogue.id);
      if (commitRoom(made.room)) report(`Nouveau dialogue, lancé quand « ${entity.label} » ${cue.label}. Annuler retire les deux.`);
    }, `Un nouveau dialogue et la réaction qui le lance quand « ${entity.label} » ${cue.label}`, { dlgObjectAdd: '' }));
    return box;
  }

  function renderPanel() {
    panel.replaceChildren();
    settings.replaceChildren();
    library.replaceChildren();
    panel.dataset.termView = tab;
    const exchanges = { room: () => room(), commit: (candidate: Room) => commitRoom(candidate), report: (text: string) => report(text), chosen: () => exchange, choose: (id: string | undefined) => { exchange = id; render(); },
      openDialogue: (id: string) => { openDialogue(id); render(); }, who: () => castBar.chosen() };
    const dialogueHost = { room: () => room(), commit: (candidate: Room) => commitRoom(candidate), report: (text: string) => report(text), refresh: () => render(), who: () => castBar.chosen(), choose: (who: AiCastId) => { castBar.choose(who); render(); },
      adopt: (who: AiCastId) => castBar.choose(who), showModels: () => { tab = 'templates'; render(); }, showDialogues: () => { tab = 'ia-dialogues'; render(); },
      ...(lab.openLogic ? { openLogic: lab.openLogic } : {}) };
    if (tab === 'ia-dialogues') {
      renderDialogueEditor(dialogueHost, dialogueState, library, panel, settings);
      const box = chosenObject();
      if (box) library.prepend(box);
    }
    else if (tab === 'places') places.render(panel, settings);
    else if (tab === 'exchanges') { renderExchangeList(exchanges, library); renderExchange(exchanges, panel, settings); }
    else if (tab === 'moods') renderMoods({ ...exchanges, open: id => { exchange = id; tab = 'exchanges'; render(); } }, panel, settings);
    else if (tab === 'keywords') renderKeywords(exchanges, panel, settings);
    else if (tab === 'templates') {
      // ZUX-2 (docs/126): the dialogue models first; the old exchange models stay under, folded.
      renderDialogueModels(dialogueHost, dialogueState, panel, settings);
      const old = h('details', { className: 'zia-old-models' }, h('summary', { textContent: 'Modèles d’échanges (ancien format, sans nœuds)' }));
      old.dataset.ziaOldModels = '';
      renderTemplates(exchanges, old, id => { exchange = id; tab = 'exchanges'; render(); });
      panel.append(old);
    }
    else renderReplies({ room: () => room(), commit: candidate => commitRoom(candidate), report: text => report(text), chosen: () => reply, choose: id => { reply = id; render(); }, who: () => castBar.chosen() }, panel, settings);
  }

  function render() {
    if (!on) return;
    // The control that had the focus gets it back after the redraw (same key).
    const focused = (document.activeElement instanceof HTMLElement || document.activeElement instanceof SVGElement) && dock.contains(document.activeElement) ? document.activeElement.dataset.termKey : undefined;
    const scroll = panel.scrollTop;
    renderSections();
    const settingsScroll = inspector.scrollTop;
    renderPanel();
    castBar.render();
    panel.scrollTop = scroll;
    inspector.scrollTop = settingsScroll;
    if (focused) dock.querySelector<HTMLElement | SVGElement>(`[data-term-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }

  const stop = editor.onChange(() => { if (on) render(); });

  // « Tester »: the page steps aside while the level plays — it would cover the whole game — and
  // comes back with « Éditer ».
  let resume = false;
  const modeWatch = new MutationObserver(() => {
    if (!editor.editing && on) { resume = true; void setOn(false); }
    else if (editor.editing && resume && !on) { resume = false; void setOn(true); }
  });
  const modeButton = host.querySelector('[data-edit-mode]');
  if (modeButton) modeWatch.observe(modeButton, { attributes: true, attributeFilter: ['aria-pressed'] });

  async function setOn(value: boolean) {
    if (value === on) return;
    if (value) {
      if (!editor.editing) await editor.edit();
      on = true;
      toggle.setAttribute('aria-pressed', 'true');
      dock.hidden = false;
      layout();
      render();
      report('Les IA : qui parle en haut à gauche, ses conversations en nœuds au centre, les réglages et l’essai à droite.');
      return;
    }
    on = false;
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    delete shell.dataset.terminals;
  }

  dock.addEventListener('keydown', event => {
    // The editor's own shortcuts (Suppr, arrows…) must not act on the 3D selection from here.
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) event.stopPropagation();
    else if (tab === 'places' && places.key(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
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
    /** Opens the page (from an object of « Construire »): the AIs' dialogues. */
    async open(_entity?: string) {
      void _entity;
      await setOn(true);
      render();
    },
    /** LIENS-1 (docs/140): « Quand le joueur écrit », the words an AI listens to. */
    async openKeywords(who?: AiCastId) {
      await setOn(true);
      if (who) castBar.choose(who);
      tab = 'keywords';
      render();
    },
    /** docs/231: « Répliques types », on this one. */
    async openReply(id: string) {
      await setOn(true);
      tab = 'replies';
      reply = id;
      render();
    },
    /** Lot DG-2: opens the ZIA tab on a dialogue of the level (Orchestrer's « Dialogue » node), at one of its nodes if asked. */
    async openDialogue(id: string, node?: string) {
      await setOn(true);
      const dialogue = room()?.dialogues?.find(item => item.id === id);
      if (dialogue && node) castBar.choose(dialogue.who ?? 'zia');
      openDialogue(id);
      if (dialogue && node) showNode(dialogueState, dialogue, node);
      render();
    },
    dispose() {
      modeWatch.disconnect();
      void setOn(false);
      stop();
    },
  };
}
