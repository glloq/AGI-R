import { CLERK_DISPLAY } from '../../content/clerk';
import { CLERK_GESTURES } from '../../content/clerk-gestures';
import { carriable, carryPlaces, placeWords } from '../../content/couriers';
import { releaseApproach } from '../../content/approach-door';
import { lockedExitsText } from '../../content/exit-lock';
import { followSentence, sentenceName } from '../../content/reaction-names';
import { roomAtPoint } from '../../content/floor-plan';
import { zoneWatching } from '../../content/zone-room';
import { choicePicker, type PickGroup, type PickItem, type PickOption } from './choice-picker';
import { animationCues } from '../../content/animation/schema';
import { ZIA_MOODS, ziaMoods } from '../../content/zia';
import { aiCast, aiCastIds, type AiCastId } from '../../content/ai-cast';
import { entriesOf } from '../../content/zia-keywords';
import { heardChoices } from '../../content/zia-answers';
import { PLAY_STATS, statIds, type StatId } from '../../content/play-stats';
import { historyEndings, historyEndingWords, historyTermCounters, historyTermWords, type HistoryTermCounter } from '../../content/player-history';
import { cueLabels, robotActionLabels } from '../../content/animation/words';
import { planRoomGroups } from '../../content/room-groups';
import { leadOfBelt } from '../../content/belt-lead';
import { type Room } from '../../content/room';
import { roomSchema } from '../../content/room-migrations';
import {
  calcOps, chooseModes, comparisons, comparisonWords, conditionTerms, innerLists, memoryDisplays, reactionMemories, REACTION_LIMITS, rerunModes, robotStates, withInner, terminalEvents, terminalEventWords, terminalOps, terminalOpWords, terminalTargets, walkSteps,
  type CalcOp, type ChooseCase, type ChooseMode, type Comparison, type Condition, type StepListKey, type Memory, type Reaction, type Rerun, type Step, type Term, type TerminalOp, type Trigger, triggerObjects,
} from '../../content/reactions';
import {
  actionKey, calcSigns, detects, freshId, isInteractive, linkedInputs, memoryKindNames, memoryText, objectActions, objectRoles, objectTerms, objectTriggers, startsReactions, triggerChoice,
  motionSummary, laserTargets, reactionObjects, reactionShortcuts, reactionSentence, reactionSummary, reactionWarnings, robotStateWords, roomIds, sentenceParts, stepFamily, stepsText, stepText, toId, triggerFamily, termText, triggerText,
  type StepFamily, type TriggerFamily,
} from '../../content/reaction-words';
import { applyModel, reactionModels } from '../../content/reaction-models';
import { describeError } from '../../content/validation-messages';
import { faceIds } from '../../content/console-faces';
import { terminalModes, terminalModeWords } from '../../content/terminals';
import { messageTable } from '../../content/terminal-edit';
import type { World } from '../../runtime/world';
import { icon, type IconName } from '../icons';
import { button, el, glyph, iconButton, iconNode, numberField, select, textField } from './reaction-dom';
import { insertValueList } from '../insert-value';
import { shownText, storedText } from '../../content/live-text';
import { spokenPlaces } from '../../content/spoken-values';
import { keepTargets, operandField, targetsField, valueField } from './reaction-values';
import { motionFields, motionPickGroups, motionStep, motionSubject, motionSubjectGroups, robotDefault, robotVerbs } from './reaction-step-fields';
import { reactionTimeline, replaceAtPath, timingAt, withDelay, withStart } from '../../content/reaction-timeline';
import { stretchMotion } from '../../content/motion-edit';
import type { AnimationEngine, CameraPose } from '../../runtime/animation/engine';
import { ReactionPosing } from './reaction-posing';
import { groupActions, groupTerms, groupTriggers, newGroup } from '../../content/group-words';
import { awaitedField, howManyField, sameObjects, sameRead, sharedEvents, sharedStates } from './trigger-objects';
import { awaiting, awaitsObjects, canAwaitAll, readsObjects, givenTo, withGroup, withoutGroup, namedInCondition, type GroupStep, type ObjectTerm } from '../../content/object-groups';
import { settledCalls } from '../../content/reaction-blocks';
import { callArgs, paramsBox } from './block-params';
import { groupCard, groupRows } from './object-groups-panel';
import { motionCard, motionUsers, refineInAnimer, saveAsMotion, simplifyPlay } from './saved-motions';
import { timelineView } from './reaction-timeline-view';
import { stateLinkCard, stateLinkRows, type StateLinkHost } from './state-link-card';
import { linkTargets, type LinkDraft } from '../../content/state-links';
import { levelLogic } from '../../content/level-logic';
import { dialogueFromTemplate } from '../../content/dialogue-templates';
import { puzzleObjects, retargetChoices, retargetReaction, swapInPuzzle, withoutPuzzle } from '../../content/reaction-retarget';
import { capabilityCatalog } from '../../content/capability-catalog';
import { capabilityOpLabels, capabilityOps, capabilityOpsOf } from '../../content/level-settings';
import { allowedRobotModes, robotModeLabels, robotModeOpLabels, robotModeOps } from '../../content/robot-modes';

/** The orders of a capability as offered: what most levels do with one is to give it (docs/200). */
const CAPABILITY_ORDER = (['grant'] as (typeof capabilityOps)[number][]).concat(capabilityOps.filter(op => op !== 'grant'));
const opsOffered = (capability: Parameters<typeof capabilityOpsOf>[0]) => { const allowed = capabilityOpsOf(capability); return CAPABILITY_ORDER.filter(op => allowed.includes(op)); };

/**
 * The reactions of the room in the atelier « Orchestrer » (docs/45 § 9, § 11): on the left what
 * the author wrote — reactions grouped by puzzle, memories, in two tabs — and on the right the
 * card of the one chosen: « Quand », « Seulement si », « Faire », as stored, in three coloured
 * blocks. Every change is one ordinary change of the room (one undo step), validated by the
 * schema before it is committed; a card that is not complete yet says what is missing and waits.
 * While the level is tested the same panel shows which reaction runs, its current action, the
 * memories and a journal.
 */
export interface ReactionsPanelHost {
  room(): Room | undefined;
  editing(): boolean;
  report(text: string): void;
  /** Commits a room through the editor: one undo step; false when refused. */
  commit(candidate: Room): boolean;
  /** Ctrl+Z / Ctrl+Y from a key, a bar or a button of the panel that has the focus (a text field keeps its own). */
  undo?(): void;
  redo?(): void;
  /** The object selected in the 3D view or the tree. */
  selected(): string | undefined;
  /** Selects an object in the 3D view (to show what a field names). */
  select(id: string | undefined): void;
  /** Starts the test of the level (« Tester »), from the atelier. */
  play(): Promise<void>;
  world(): World;
  /** Shows an animation preview in the edit view (the reaction at the timeline's play head); undefined: the room. */
  preview?(engine: AnimationEngine | undefined): void;
  /** Looks through a camera in the edit view; undefined: the editor's own view. */
  camera?(pose: CameraPose | undefined): void;
  /** Opens a rule of the wiring in « Câblage avancé » (a state link, docs/62 PM-2). */
  openRule?(edge: { readonly to: string; readonly input: string }): void;
  /** Opens a conversation in « ZIA ». */
  openDialogue?(id: string): void;
  /** The reaction the card shows, after each drawing of the card (the plan follows it, lot PV-2). */
  shown?(reaction: Reaction | undefined): void;
}

type ListKey = StepListKey;
/** Where a list of actions is in a reaction: the top list, or inside « Répéter » / « Si ». */
type ListPath = readonly (number | ListKey)[];
type Chosen = { readonly kind: 'reaction' | 'memory' | 'motion' | 'link' | 'group'; readonly id: string } | undefined;
type Tab = 'reactions' | 'memories' | 'groups' | 'links' | 'motions';

const triggerIcons: Readonly<Record<TriggerFamily, IconName>> = { object: 'hand', memory: 'memory', clip: 'film', message: 'send', time: 'clock', level: 'flag', terminal: 'terminal' };
const stepIcons: Readonly<Record<StepFamily, IconName>> = { object: 'hand', motion: 'move', camera: 'camera', robot: 'robot', time: 'clock', memory: 'memory', clip: 'film', sound: 'sound', say: 'message', send: 'send', terminal: 'terminal', control: 'branch' };
const stepFamilyNames: Readonly<Record<StepFamily, string>> = {
  object: 'Objet', motion: 'Mouvement', camera: 'Caméra', robot: 'R-01', time: 'Temps', memory: 'Mémoire', clip: 'Animation', sound: 'Son', say: 'Message au joueur', send: 'Message aux réactions', terminal: 'Terminal programmable', control: 'Déroulement',
};
/** The list at `path` in `steps`, replaced by what `change` makes of it (immutably). */
function editList(steps: readonly Step[], path: ListPath, change: (list: Step[]) => Step[]): Step[] {
  if (!path.length) return change([...steps]);
  const [index, key, ...rest] = path as [number, ListKey, ...ListPath];
  return steps.map((step, at) => {
    if (at !== index) return step;
    const inner = innerLists(step).find(([name]) => name === key)?.[1];
    return inner ? withInner(step, key, editList(inner, rest, change)) : step;
  });
}
const depthOf = (path: ListPath) => path.length / 2 + 1;
/** The name of a list in the `data-key` of its fields: `do`, `do.2.steps`, `do.3.else`. */
const listKey = (path: ListPath) => ['do', ...path].join('.');
/** The key of `target` among `steps` (by identity, as the runner holds the stored steps): `do.1.steps.0`. */
function keyOf(steps: readonly Step[], target: Step, prefix = 'do'): string | undefined {
  for (const [index, step] of steps.entries()) {
    const key = `${prefix}.${index}`;
    if (step === target) return key;
    for (const [name, list] of innerLists(step)) {
      const inner = keyOf(list, target, `${key}.${name}`);
      if (inner) return inner;
    }
  }
  return undefined;
}
/** A copy of `item` without `key` (an optional field set back to absent). */
/** The entries of « + action » and of the subject select made by reaction-step-fields. */
const motionPickIds = new Set(motionPickGroups.flatMap(group => group.picks.map(pick => pick.id)).concat(motionSubjectGroups.flatMap(group => group.options.map(([id]) => id))));
const isMotionPick = (id: string) => motionPickIds.has(id);
/** `next` keeping when `step` starts (after or with the one above, its delay). */
function keepTiming(step: Step, next: Step): Step {
  return withDelay(withStart(next, step.start === 'with' ? 'with' : 'after'), step.delay);
}
function without<T extends object, K extends keyof T>(item: T, key: K): Omit<T, K> {
  const copy = { ...item };
  delete copy[key];
  return copy;
}
/** `list` with the item at `from` moved to `to` (an index of the list without it). */
function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, item!);
  return next;
}

/** The entries of « + action », by family; `make` gives the action, or why there is none. */
interface PickEntry { readonly id: string; readonly label: string; readonly hint: string; readonly icon: IconName; readonly family: StepFamily }
/** The actions that start from no object of the room, by family; objects, memories and animations are listed one by one. */
const pickGroups: readonly { readonly id: string; readonly label: string; readonly icon: IconName; readonly picks: readonly PickEntry[] }[] = [
  { id: 'time', label: 'Temps', icon: 'clock', picks: [
    { id: 'wait', label: 'Attendre', hint: 'une durée', icon: 'clock', family: 'time' },
    { id: 'wait-until', label: 'Attendre que…', hint: 'un état devienne vrai', icon: 'clock', family: 'time' },
  ] },
  { id: 'player', label: 'Son et texte', icon: 'sound', picks: [
    { id: 'say', label: 'Afficher un message', hint: 'un sous-titre', icon: 'message', family: 'say' },
    { id: 'sound', label: 'Jouer un son', hint: 'clic, réussite…', icon: 'sound', family: 'sound' },
    { id: 'scores', label: 'Afficher les scores', hint: 'sur un tableau des scores posé', icon: 'message', family: 'say' },
    { id: 'lose', label: 'Faire perdre la partie', hint: 'temps écoulé, alarme, piège… : écran de fin, puis on recommence', icon: 'stop', family: 'say' },
  ] },
  { id: 'ai', label: 'Les IA', icon: 'terminal', picks: [
    { id: 'zia', label: 'Une IA écrit', hint: 'ZIA, Rouge, Bleu, Gris ou Roux : message, humeur, réponses', icon: 'message', family: 'terminal' },
    { id: 'dialogue', label: 'Lancer un dialogue', hint: 'dessiné dans l’onglet ZIA', icon: 'message', family: 'terminal' },
    { id: 'zia-network', label: 'Réseau de ZIA', hint: 'coupure, retour', icon: 'terminal', family: 'terminal' },
    { id: 'terminal', label: 'Commander un terminal', hint: 'faire dire, dialogue, commande, indice…', icon: 'terminal', family: 'terminal' },
  ] },
  ...motionPickGroups.map(group => ({ ...group, id: group.label === 'Mouvement' ? 'motion' : 'robot', icon: (group.label === 'Mouvement' ? 'move' : 'camera') as IconName,
    picks: group.label === 'Mouvement' ? group.picks : [...group.picks, { id: 'capability', label: 'Capacité du robot', hint: 'faire connaître, panne, installer…', icon: 'robot' as IconName, family: 'robot' as StepFamily },
      { id: 'robot-mode', label: 'Forme du robot', hint: 'débloquer ou verrouiller le tank debout, l’humanoïde', icon: 'robot' as IconName, family: 'robot' as StepFamily }] })),
  { id: 'memory', label: 'Mémoires et messages', icon: 'memory', picks: [
    { id: 'memory', label: 'Changer une mémoire', hint: 'oui / non, compter, étape', icon: 'memory', family: 'memory' },
    { id: 'calc', label: 'Calculer', hint: 'un compteur = deux valeurs, ou un tirage au hasard', icon: 'memory', family: 'memory' },
    { id: 'send', label: 'Envoyer un message', hint: 'à d’autres réactions et aux terminaux', icon: 'send', family: 'send' },
  ] },
  { id: 'flow', label: 'Suite logique', icon: 'branch', picks: [
    { id: 'if', label: 'Si… sinon', hint: 'selon un état', icon: 'branch', family: 'control' },
    { id: 'choose', label: 'Choisir parmi des cas', hint: 'le premier vrai, un au hasard, chacun son tour', icon: 'branch', family: 'control' },
    { id: 'repeat', label: 'Répéter', hint: 'N fois ou sans fin', icon: 'loop', family: 'control' },
    { id: 'call', label: 'Lancer une réaction', hint: 'un bloc écrit une fois, réutilisé partout', icon: 'play', family: 'control' },
    { id: 'stop-reaction', label: 'Arrêter une réaction', hint: 'celle-ci ou une autre', icon: 'stop', family: 'control' },
  ] },
  { id: 'clip', label: 'Animations', icon: 'film', picks: [{ id: 'clip', label: 'Une animation', hint: 'jouer, arrêter, attendre', icon: 'film', family: 'clip' }] },
];

const chooseNames: Readonly<Record<ChooseMode, string>> = { first: 'le premier cas vrai', random: 'un cas au hasard', turn: 'un cas à chaque fois, dans l’ordre' };

export function mountReactionsPanel(root: HTMLElement, host: ReactionsPanelHost, signal: AbortSignal) {
  root.innerHTML = `
    <aside class="rx-side" aria-label="Réactions et mémoires du niveau">
      <div class="rx-side-head">
        <button type="button" class="rx-primary has-icon" data-rx-new title="Nouvelle réaction « Quand… faire… », à partir de l’objet sélectionné dans la vue">${icon('plus')}<span>Réaction</span></button>
        <button type="button" class="has-icon" data-rx-new-memory title="Nouvelle mémoire : un drapeau, un compteur ou des étapes nommées">${icon('plus')}<span>Mémoire</span></button>
        <button type="button" data-rx-models-toggle aria-haspopup="dialog" aria-expanded="false" title="Écrire une énigme courante, prête à être réglée">Modèles…</button>
      </div>
      <div class="rx-tabs" role="tablist" aria-label="Contenu de la liste">
        <button type="button" role="tab" data-rx-tab="reactions" aria-selected="true">Réactions <b data-rx-count="reactions"></b></button>
        <button type="button" role="tab" data-rx-tab="memories" aria-selected="false">Mémoires <b data-rx-count="memories"></b></button>
        <button type="button" role="tab" data-rx-tab="groups" aria-selected="false" title="Groupes d’objets : plusieurs objets sous un nom, commandés ensemble">Groupes <b data-rx-count="groups"></b></button>
        <button type="button" role="tab" data-rx-tab="links" aria-selected="false" title="Liens d’état : un objet suit l’état d’un autre, tant qu’il dure (« la porte est ouverte tant que la plaque est pressée »)">Liens d’état <b data-rx-count="links"></b></button>
        <button type="button" role="tab" data-rx-tab="motions" aria-selected="false" title="Mouvements enregistrés : un geste écrit une fois, rejoué sur n’importe quel objet">Mouvements <b data-rx-count="motions"></b></button>
      </div>
      <input type="search" data-rx-find placeholder="Chercher…" aria-label="Chercher une réaction ou une mémoire">
      <div class="rx-selection" data-rx-selection hidden></div>
      <div class="rx-list" data-rx-list role="list" aria-label="Réactions"></div>
      <div class="rx-list" data-rx-memories role="list" aria-label="Mémoires" hidden></div>
      <div class="rx-list" data-rx-groups role="list" aria-label="Groupes d’objets" hidden></div>
      <div class="rx-list" data-rx-links role="list" aria-label="Liens d’état" hidden></div>
      <div class="rx-list" data-rx-motions role="list" aria-label="Mouvements enregistrés" hidden></div>
      <details class="rx-warnings" data-rx-warnings open hidden><summary></summary><div data-rx-warning-list></div></details>
    </aside>
    <div class="rx-work">
      <nav class="rx-jumps" aria-label="Accès à la fiche" aria-description="Échap revient à la ligne dans Logique si le volet est ouvert." hidden>
        <button type="button" data-rx-list-toggle aria-expanded="true"></button>
        <button type="button" data-rx-jump="label" title="Modifier le nom · Échap pour revenir au volet Logique ouvert">Nom</button>
        <button type="button" data-rx-jump="when">Quand</button>
        <button type="button" data-rx-jump="if">Seulement si</button>
        <button type="button" data-rx-jump="do">Faire</button>
        <button type="button" data-rx-jump="options">Options</button>
      </nav>
      <section class="rx-card" data-rx-card aria-label="Fiche"></section>
    </div>
    <aside class="rx-journal" data-rx-journal aria-label="Journal du test" hidden>
      <div class="rx-side-title"><span>Journal</span><button type="button" class="auto-drop" data-rx-clear aria-label="Vider le journal" title="Vider le journal">⌫</button></div>
      <ol data-rx-log></ol>
    </aside>
    <div class="rx-models" data-rx-models role="dialog" aria-label="Modèles d’énigmes" hidden></div>`;
  const q = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const list = q('[data-rx-list]');
  const memoriesBox = q('[data-rx-memories]');
  const motionsBox = q('[data-rx-motions]');
  const groupsBox = q('[data-rx-groups]');
  const linksBox = q('[data-rx-links]');
  /** The state link being written (docs/62, PM-2): kept across redraws of the card. */
  let linkDraft: LinkDraft = { target: '', conditions: [] };
  const linkHost: StateLinkHost = {
    room: () => room,
    editing: () => editing(),
    selected: () => host.selected(),
    commit: (candidate, what) => save(candidate, what),
    report: text => host.report(text),
    ...(host.openRule ? { openRule: host.openRule } : {}),
    reaction: id => choose({ kind: 'reaction', id }),
    choose: key => {
      if (key === 'new') {
        // The object selected in the view, when a link can command it, is the first guess.
        const selected = host.selected();
        const target = room && selected ? linkTargets(room).find(item => item.entity === selected) : undefined;
        linkDraft = { target: target?.key ?? '', conditions: [] };
      }
      choose(key === undefined ? undefined : { kind: 'link', id: key });
    },
  };
  const card = q('[data-rx-card]');
  const jumps = q('.rx-jumps');
  const side = q('.rx-side');
  const listToggle = q<HTMLButtonElement>('[data-rx-list-toggle]');
  function showList(visible = true) {
    if (listToggle.textContent && side.hidden === !visible) return;
    side.hidden = !visible;
    if (visible) side.scrollTop = 0;
    listToggle.textContent = visible ? 'Masquer la liste' : 'Afficher la liste';
    listToggle.setAttribute('aria-expanded', String(visible));
    listToggle.title = visible ? 'Masquer la liste pour agrandir la fiche' : 'Afficher la liste';
  }
  listToggle.onclick = () => showList(!!side.hidden);
  for (const jump of jumps.querySelectorAll<HTMLButtonElement>('[data-rx-jump]')) {
    jump.onclick = () => {
      const key = jump.dataset.rxJump;
      const section = card.querySelector<HTMLElement>(key === 'label' ? '.rx-title' : `[data-block="${key}"]`);
      if (!section) return;
      if (section instanceof HTMLDetailsElement) section.open = true;
      const target = section.querySelector<HTMLElement>('h5, summary') ?? section;
      if (target.tagName === 'H5') target.tabIndex = -1;
      target.focus({ preventScroll: true });
      card.scrollTop += section.getBoundingClientRect().top - card.getBoundingClientRect().top - 6;
    };
  }
  const models = q('[data-rx-models]');
  const find = q<HTMLInputElement>('[data-rx-find]');
  const journal = q('[data-rx-journal]');
  const log = q('[data-rx-log]');
  const warningsBox = q<HTMLDetailsElement>('[data-rx-warnings]');
  const selectionBox = q('[data-rx-selection]');

  let room: Room | undefined;
  let chosen: Chosen;
  /** The list shows only the reactions that name the object selected in the view. */
  let onlySelected = false;
  /** Puzzles folded in the list. */
  const folded = new Set<string>();
  let optionsOpen = false;
  /** Where « + action » is open: a list of actions and the place of the new one. */
  /** The choice open in the card: the list it goes in, its place there, or the line it changes (`swap`). */
  let picker: { readonly list: string; readonly at: number; readonly swap?: boolean; chosen?: string } | undefined;
  /** PM-5: actions copied (Ctrl+C on an action, « Copier les actions »), pasted in any card of the room. */
  let copied: Step[] | undefined;
  /** PM-5: the card's « Copier pour d’autres objets » box is open, with the objects chosen so far. */
  let retarget: { readonly reaction: string; readonly swap: Map<string, string> } | undefined;
  /** The action being dragged by its handle. */
  let dragging: { readonly list: string; readonly index: number } | undefined;
  /** The card being written: the stored reaction, or a change not valid yet. */
  let draft: Reaction | undefined;
  let draftMemory: Memory | undefined;
  /** « Faire » as a list or as a timeline (docs/46 § 6.3). */
  let doView: 'list' | 'compact' | 'timeline' = 'list';
  /** « + action à 2,4 s »: the next action added to the top list starts there. */
  let placeAt: number | undefined;
  /** Keys posed in the view and the preview at the play head (docs/46 § 6.5). */
  const posing = new ReactionPosing({
    room: () => room,
    reaction: () => (draft && !issue ? reactions().find(item => item.id === draft!.id) : undefined),
    commit: (candidate, what) => save(candidate, what),
    report: text => host.report(text),
    preview: engine => host.preview?.(engine),
    camera: pose => host.camera?.(pose),
    changed: () => renderCard(),
  });
  /** The preview runs while the timeline is shown or keys are posed, in the edit view only. */
  /** « Montrer l'arrivée »: the action (path key) whose end the view shows in the list, if any. */
  let arrival: string | undefined;
  const syncPreview = () => {
    if (arrival !== undefined && (doView === 'timeline' || posing.active || !editing() || chosen?.kind !== 'reaction')) arrival = undefined;
    posing.show(editing() && chosen?.kind === 'reaction' && (doView === 'timeline' || posing.active || arrival !== undefined));
  };
  /** « Montrer l'arrivée » of the action at `path`, index `index`: the play head at its end, shown in the view. */
  function arrivalFor(path: ListPath, index: number, reaction: Reaction) {
    const at = [...path, index] as (number | ListKey)[];
    const key = at.join('.');
    return {
      active: arrival === key,
      toggle: () => {
        if (arrival === key) { arrival = undefined; posing.seek(0); syncPreview(); renderCard(); return; }
        const item = reactionTimeline(reaction.do, room?.motions ?? []).items.find(entry => entry.path.join('.') === key);
        if (!item) return;
        arrival = key;
        posing.seek(item.start + (item.duration ?? 0));
        syncPreview();
        renderCard();
        host.report(`La vue montre le niveau à ${String(Math.round((item.start + (item.duration ?? 0)) * 100) / 100).replace('.', ',')} s : où l’objet arrive. Rien n’est changé dans le niveau ; cliquez à nouveau pour revenir.`);
      },
    };
  }
  /** Posing keys on the action « Animer » at `path`, index `index` (its « ◆ Poser des clés » button). */
  function posingFor(path: ListPath, index: number) {
    const at = [...path, index] as (number | ListKey)[];
    return {
      active: posing.isTarget(at),
      toggle: () => {
        if (posing.isTarget(at)) posing.stop();
        else { posing.start(at); }
        syncPreview();
        renderCard();
      },
    };
  }
  /** What was stored when the draft was taken: another value means an undo or a change from elsewhere. */
  let stored = '';
  let issue = '';
  /** The field waiting for an object picked in the view (« ⌖ »). */
  let pipette: { readonly key: string; readonly apply: (id: string) => boolean } | undefined;
  let lastSelected: string | undefined;
  let testing = false;
  let liveKey = '';
  /** The action in progress the card was last scrolled to. */
  let shownNow: string | undefined;
  let logShown = 0;
  /** The world whose journal is shown: a test started again makes a new one. */
  let traced: World | undefined;
  function follow() {
    const world = host.world();
    if (world === traced) return;
    traced = world;
    world.reactions?.trace(true);
    log.replaceChildren();
    logShown = 0;
  }

  const editing = () => host.editing() && !testing;
  const reactions = () => room?.reactions ?? [];
  const memories = () => room?.memories ?? [];
  const objects = () => (room ? reactionObjects(room) : []);
  const targets = () => (room ? laserTargets(room) : []);
  /** The selected object; for a piece of a belt line, the piece that commands the whole line (TAPIS-4). */
  const selectedObject = () => {
    const picked = [...objects(), ...targets()].find(item => item.id === host.selected());
    return picked && room ? leadOfBelt(room, picked) ?? picked : undefined;
  };
  const entityOf = (id: string | undefined) => (id === undefined ? undefined : room?.entities.find(item => item.id === id));
  const label = (id: string) => entityOf(id)?.label ?? id;

  // ---- Committing --------------------------------------------------------------------------------

  /** The room with the draft in place; validated by the schema, then committed by the editor. */
  function save(candidate: Room, what: string): boolean {
    const parsed = roomSchema.safeParse(releaseApproach(candidate).room);
    if (!parsed.success) {
      // Only what concerns the card is said; an older problem of the room is the editor's to tell.
      const mine = parsed.error.issues.filter(item => item.path[0] === 'reactions' || item.path[0] === 'memories' || item.path[0] === 'objectGroups');
      issue = `À compléter — ${describeError({ issues: mine.length ? mine : parsed.error.issues })}`;
      renderCard();
      return false;
    }
    issue = '';
    if (!host.commit(parsed.data)) { issue = 'Refusé par l’éditeur.'; renderCard(); return false; }
    const before = room;
    // The editor tells its listeners later: the card reads the room as committed right away.
    room = host.room() ?? parsed.data;
    take();
    renderCard();
    renderList();
    syncPreview();
    const locked = before && lockedExitsText(before, room);
    host.report(locked ? `${locked} ${what}` : what);
    return true;
  }
  function changeReaction(change: (reaction: Reaction) => Reaction, what = 'Réaction modifiée (Ctrl+Z pour revenir).') {
    if (!draft || !room || !editing()) return;
    draft = followSentence(room, draft, change(draft));
    const id = draft.id;
    // BLOCS-1: a call keeps only what its block still asks for.
    const candidate: Room = { ...room, reactions: [...settledCalls(reactions().map(item => (item.id === id ? draft! : item)))] };
    // `save` draws the card once: the stored one when it is taken, the draft with its issue otherwise.
    save(candidate, what);
  }
  function changeMemory(change: (memory: Memory) => Memory) {
    if (!draftMemory || !room || !editing()) return;
    draftMemory = change(draftMemory);
    const id = draftMemory.id;
    save({ ...room, memories: memories().map(item => (item.id === id ? draftMemory! : item)) }, 'Mémoire modifiée (Ctrl+Z pour revenir).');
  }
  /** The list at `path` in the card's reaction, as it is now. */
  const editListAt = (path: ListPath): Step[] => { let found: Step[] = []; editList(draft?.do ?? [], path, list => { found = list; return list; }); return found; };
  const changeSteps = (path: ListPath, change: (steps: Step[]) => Step[], what?: string) => changeReaction(reaction => ({ ...reaction, do: editList(reaction.do, path, change) }), what);
  /** Changes one reaction from the list (its switch), without opening its card. */
  function changeStored(id: string, change: (reaction: Reaction) => Reaction, what: string) {
    if (!room || !editing()) return;
    save({ ...room, reactions: reactions().map(item => (item.id === id ? change(item) : item)) }, what);
  }

  function choose(next: Chosen) {
    if (next?.id !== chosen?.id) { posing.stop(true); placeAt = undefined; }
    chosen = next;
    draft = undefined;
    draftMemory = undefined;
    issue = '';
    pipette = undefined;
    picker = undefined;
    if (next) showTab(next.kind === 'memory' ? 'memories' : next.kind === 'motion' ? 'motions' : next.kind === 'group' ? 'groups' : next.kind === 'link' ? 'links' : 'reactions');
    take();
    renderList();
    renderCard();
    syncPreview();
  }
  /** Takes the stored reaction or memory into the card, when it changed outside the card (undo, deletion…). */
  function take() {
    if (chosen?.kind === 'reaction') {
      const found = reactions().find(item => item.id === chosen!.id);
      const json = JSON.stringify(found ?? null);
      if (!found) { chosen = undefined; draft = undefined; return true; }
      if (json === stored && draft) return false;
      stored = json;
      draft = structuredClone(found);
      issue = '';
      return true;
    }
    if (chosen?.kind === 'motion') {
      if (!(room?.motions ?? []).some(item => item.id === chosen!.id)) { chosen = undefined; return true; }
      return false;
    }
    if (chosen?.kind === 'group') {
      if (!(room?.objectGroups ?? []).some(item => item.id === chosen!.id)) { chosen = undefined; return true; }
      return false;
    }
    if (chosen?.kind === 'memory') {
      const found = memories().find(item => item.id === chosen!.id);
      const json = JSON.stringify(found ?? null);
      if (!found) { chosen = undefined; draftMemory = undefined; return true; }
      if (json === stored && draftMemory) return false;
      stored = json;
      draftMemory = structuredClone(found);
      issue = '';
      return true;
    }
    return false;
  }
  function showTab(next: Tab) {
    for (const item of root.querySelectorAll<HTMLElement>('[data-rx-tab]')) {
      item.setAttribute('aria-selected', String(item.dataset.rxTab === next));
      item.tabIndex = item.dataset.rxTab === next ? 0 : -1;
    }
    list.hidden = next !== 'reactions';
    memoriesBox.hidden = next !== 'memories';
    motionsBox.hidden = next !== 'motions';
    groupsBox.hidden = next !== 'groups';
    linksBox.hidden = next !== 'links';
  }

  // ---- Creating ----------------------------------------------------------------------------------

  /**
   * A new reaction around the object selected in the view: started by it when the player or a
   * sensor makes it act (`when`), or commanding it (`do`). Without a selection: a first trigger
   * and a first action found in the room.
   */
  /** `chosen` (AUTO-3, « Capacités »): the trigger or the action the author picked on the object. */
  function newReaction(mode?: 'when' | 'do', chosen?: { readonly when?: Trigger; readonly step?: Step }) {
    if (!room || !editing()) return;
    if (reactions().length >= REACTION_LIMITS.reactions) return host.report(`Un niveau compte au plus ${REACTION_LIMITS.reactions} réactions.`);
    const picked = selectedObject();
    const { starts, commands } = picked ? reactionShortcuts(room, picked) : {};
    // A door or an exit is what a puzzle commands, though the player also works it by hand.
    const goal = commands && ['door', 'exit'].includes(picked?.mechanism?.type ?? '');
    const how = mode ?? (goal ? 'do' : starts ? 'when' : commands ? 'do' : undefined);
    const when: Trigger = chosen?.when ?? ((how === 'when' && starts?.make()) || defaultTrigger(picked?.id));
    // LIENS-35 (docs/140): the light of a cabinet comes with it: something of the level's own first.
    const own = new Set(picked ? [picked.id, ...room.links.filter(link => link.from === picked.id).map(link => link.to)] : []);
    const free = objects().filter(item => item.id !== picked?.id && objectActions(room!, item).length);
    const target = free.find(item => !own.has(item.id) && !(picked?.assembly && item.assembly === picked.assembly)) ?? free[0];
    const first: Step = chosen?.step ?? ((how === 'do' && commands?.make()) || (target && objectActions(room, target)[0]?.make()) || { do: 'wait', seconds: 1 });
    // CHOIX-30: named after its sentence, which it follows until the author writes a name.
    const label = sentenceName(room, { when: [when], do: [first] });
    const id = freshId(label, roomIds(room));
    const reaction: Reaction = { id, label, when: [when], do: [first], rerun: 'ignore' };
    if (!chosen?.step && isPlaceholder(first)) placeholders.add(id);
    insertReaction(reaction);
  }
  function insertReaction(reaction: Reaction) {
    if (!room || !editing() || reactions().length >= REACTION_LIMITS.reactions) return false;
    if (!save({ ...room, reactions: [...reactions(), reaction] }, `Réaction « ${reaction.label} » créée : réglez « Quand » et « Faire » dans la fiche.`)) return false;
    choose({ kind: 'reaction', id: reaction.id });
    return true;
  }
  const newCounter = (): Memory => ({ id: freshId('memoire', roomIds(room!)), label: `Mémoire ${memories().length + 1}`, kind: 'counter', min: 0, max: 9, initial: 0 });
  function newMemory() {
    if (!room || !editing()) return;
    if (memories().length >= REACTION_LIMITS.memories) return host.report(`Un niveau compte au plus ${REACTION_LIMITS.memories} mémoires.`);
    const memory = newCounter();
    const { id } = memory;
    if (save({ ...room, memories: [...memories(), memory] }, 'Mémoire créée : un compteur de 0 à 9. Changez sa sorte et son nom dans la fiche.')) choose({ kind: 'memory', id });
  }
  /** A reaction started by a memory: « … quand Appuis atteint 3 ». */
  function reactionOnMemory(memory: Memory) {
    if (!room || !editing()) return;
    if (reactions().length >= REACTION_LIMITS.reactions) return host.report(`Un niveau compte au plus ${REACTION_LIMITS.reactions} réactions.`);
    const triggers = memoryTriggers(memory);
    const when = triggers[triggers.length > 1 ? 1 : 0]![2]();
    const target = objects().find(item => objectActions(room!, item).length);
    const first: Step = (target && objectActions(room, target)[0]?.make()) ?? { do: 'wait', seconds: 1 };
    const label = sentenceName(room, { when: [when], do: [first] });
    const id = freshId(label, roomIds(room));
    const reaction: Reaction = { id, label, when: [when], do: [first], rerun: 'ignore' };
    if (save({ ...room, reactions: [...reactions(), reaction] }, `Réaction « ${reaction.label} » créée.`)) choose({ kind: 'reaction', id });
  }
  /** GROUPES-1 (docs/215): a group of the objects of an action, or of the one selected in the view. */
  function makeGroup(members: readonly string[], change: (room: Room, id: string) => Room = item => item) {
    if (!room || !editing()) return;
    if ((room.objectGroups ?? []).length >= REACTION_LIMITS.groups) return host.report(`Un niveau compte au plus ${REACTION_LIMITS.groups} groupes d’objets.`);
    const group = newGroup(room, members);
    if (!save(change(withGroup(room, group), group.id), 'Groupe créé : donnez-lui un nom. Les autres actions le proposent dans « Groupes d’objets ».')) return;
    choose({ kind: 'group', id: group.id });
    card.querySelector<HTMLInputElement>('[data-key="label"]')?.select();
  }
  function groupOfSelected() {
    if (!room || !editing()) return;
    const picked = selectedObject();
    const probe = picked && { id: '', label: '', members: [picked.id] };
    const first = probe && (groupActions(room, probe).length || groupTriggers(room, probe).length) ? picked : undefined;
    if (!first) return host.report('Sélectionnez d’abord dans la vue un objet qui se commande ou qui déclenche (une lampe, une porte, un levier…) : le groupe part de lui.');
    makeGroup([first.id]);
  }
  function useModel(index: number) {
    const model = reactionModels[index];
    if (!room || !model || !editing()) return;
    const result = applyModel(room, model, [host.selected() ?? '']);
    closeModels(false);
    if ('refusal' in result) return host.report(result.refusal);
    openPuzzle = result.reactions[0]!.group;
    if (save(result.room, result.text)) choose({ kind: 'reaction', id: result.reactions[0]!.id });
  }
  function removeReaction(id: string) {
    if (!room || !editing()) return;
    const reaction = reactions().find(item => item.id === id);
    const callers = reactions().filter(item => item.id !== id && [...walkSteps(item.do)].some(({ step }) => (step.do === 'stop-reaction' || step.do === 'call') && step.reaction === id));
    if (callers.length) return host.report(`« ${reaction?.label} » est lancée ou arrêtée par ${callers.map(item => `« ${item.label} »`).join(', ')} : retirez d’abord cette action.`);
    const rest = reactions().filter(item => item.id !== id);
    if (save({ ...room, reactions: rest }, `Réaction « ${reaction?.label} » supprimée (Ctrl+Z pour revenir).`)) choose(undefined);
  }
  function duplicateReaction(id: string) {
    const reaction = reactions().find(item => item.id === id);
    if (!room || !reaction || !editing()) return;
    if (reactions().length >= REACTION_LIMITS.reactions) return host.report(`Un niveau compte au plus ${REACTION_LIMITS.reactions} réactions.`);
    const copy: Reaction = { ...structuredClone(reaction), id: freshId(reaction.id, roomIds(room)), label: `${reaction.label} (copie)`.slice(0, 80) };
    if (save({ ...room, reactions: [...reactions(), copy] }, `Réaction copiée : « ${copy.label} ».`)) choose({ kind: 'reaction', id: copy.id });
  }
  /** The puzzle whose list of objects is unfolded (docs/200): the one a model has just written, or the author opened. */
  let openPuzzle: string | undefined;
  /** Every object of an « Énigme » of several reactions, each changed everywhere at once. */
  function puzzleBox(group: string | undefined) {
    if (!room || !group || reactions().filter(item => item.group === group).length < 2) return undefined;
    const named = puzzleObjects(room, group);
    const box = el('details', { class: 'rx-puzzle', 'data-rx-puzzle': '' }, el('summary', { text: `Objets de l’énigme « ${group} » (${named.length})`, title: 'Changer un objet ici le change dans toutes les réactions de l’énigme' }));
    box.open = openPuzzle === group;
    box.ontoggle = () => { if (box.open) openPuzzle = group; else if (openPuzzle === group) openPuzzle = undefined; };
    const rows = el('div', { class: 'rx-puzzle-rows' });
    for (const item of named) {
      const pick = select(`puzzle-${item.id}`, item.options.map(option => [option.id, option.label] as const), item.id, value => {
        const other = item.options.find(option => option.id === value);
        if (room && other) save(swapInPuzzle(room, group, item.id, value), `« ${other.label} » remplace « ${item.label} » dans toute l’énigme « ${group} » (Ctrl+Z pour revenir).`);
      }, `Objet de l’énigme : ${item.label}`);
      pick.disabled = item.options.length < 2;
      rows.append(el('label', { class: 'rx-puzzle-row' }, el('span', { text: item.role }), pick));
    }
    box.append(rows, button('Supprimer toute l’énigme', { class: 'rx-add rx-danger', 'data-rx-puzzle-remove': '', title: 'Ses réactions, et les mémoires qu’elles sont seules à employer' }, () => {
      if (!room) return;
      const made = withoutPuzzle(room, group);
      if ('refusal' in made) return host.report(made.refusal);
      if (save(made.room, made.text)) choose(undefined);
    }));
    return box;
  }
  /** PM-5: « Copier pour d’autres objets » — each object of the reaction, and the one it becomes. */
  function retargetBox(reaction: Reaction, choices: ReturnType<typeof retargetChoices>) {
    const swap = retarget!.swap;
    const box = el('div', { class: 'rx-retarget', 'data-rx-retarget': '' },
      el('p', { class: 'rx-retarget-help', text: 'Une copie de cette réaction pour d’autres objets du même genre : choisissez ce que devient chaque objet.' }));
    for (const choice of choices) {
      const pick = select(`retarget-${choice.id}`, choice.options.map(option => [option.id, option.id === choice.id ? `${option.label} (inchangé)` : option.label] as const),
        swap.get(choice.id) ?? choice.id, value => { swap.set(choice.id, value); }, `Ce que devient ${choice.label}`);
      pick.dataset.rxRetargetFrom = choice.id;
      box.append(el('label', { class: 'rx-retarget-row' }, el('span', { text: `${choice.label} →` }), pick));
    }
    box.append(button('Créer la copie', { class: 'rx-add', 'data-rx-retarget-create': '' }, () => {
      if (!room || !editing()) return;
      const made = retargetReaction(room, reaction, swap);
      if ('refusal' in made) return host.report(`Copie impossible : ${made.refusal}.`);
      retarget = undefined;
      if (save({ ...room, reactions: [...reactions(), made.reaction] }, made.text)) choose({ kind: 'reaction', id: made.reaction.id });
    }), button('Annuler', { 'data-rx-retarget-cancel': '' }, () => { retarget = undefined; renderCard(); }));
    return box;
  }
  /** VALEURS-1: a text the player reads, with the list that inserts the value of a memory. */
  function liveField(key: string, text: string, put: (text: string) => void, label: string, max: number): Node[] {
    const field = textField(key, shownText(text, memories()), typed => put(storedText(typed, memories())), { label, max });
    const values = insertValueList(() => field, memories, () => put(storedText(field.value.trim(), memories())));
    values.fill();
    return [field, values.node];
  }
  function removeMemory(id: string) {
    if (!room || !editing()) return;
    const memory = memories().find(item => item.id === id);
    const users = reactions().filter(item => reactionMemories(item).has(id));
    if (users.length) return host.report(`« ${memory?.label} » est utilisée par ${users.map(item => `« ${item.label} »`).join(', ')} : retirez-la d’abord de ces réactions.`);
    const displays = memoryDisplays(room.entities, id);
    if (displays.length) return host.report(`« ${memory?.label} » est affichée ou suivie par ${displays.map(item => `« ${item.label} »`).join(', ')} : retirez-la d’abord de ces objets.`);
    const spoken = spokenPlaces(room, id);
    if (spoken.length) return host.report(`« ${memory?.label} » est dite par une IA : ${spoken.join(', ')}. Retirez-la d’abord de ces textes, dans l’onglet ZIA.`);
    if (room.objectives?.steps.some(step => step.signal === id)) return host.report(`« ${memory?.label} » est observée par un objectif du niveau : retirez d’abord cette étape.`);
    if (save({ ...room, memories: memories().filter(item => item.id !== id) }, `Mémoire « ${memory?.label} » supprimée (Ctrl+Z pour revenir).`)) choose(undefined);
  }
  /** « Essayer »: the level is tested at once and this reaction starts, without its trigger. */
  async function tryOut(reaction: Reaction) {
    if (!editing()) return;
    await host.play();
    // The journal starts with the launch: traced before the first step of the new world.
    const runner = host.world().reactions;
    runner?.trace(true);
    runner?.launch(reaction.id);
    host.report(`« ${reaction.label} » lancée dans le test : regardez la vue. « Éditer » revient à l’atelier.`);
  }

  // ---- Defaults ----------------------------------------------------------------------------------

  /** Reactions just created whose only action is the one second wait that no object could replace. */
  const placeholders = new Set<string>();
  const isPlaceholder = (step: Step) => step.do === 'wait' && step.seconds === 1 && Object.keys(step).length === 2;

  /** A first trigger: an object the player operates (not `except`), else the start of the level. */
  function defaultTrigger(except?: string): Trigger {
    const candidates = objects().filter(item => item.id !== except && objectTriggers(item, room).length);
    const object = candidates.find(item => isInteractive(item)) ?? candidates.find(item => detects(item)) ?? candidates[0];
    return object ? objectTriggers(object, room)[0]!.make() : { on: 'level-starts' };
  }
  /** A first condition: the selection, a sensor, a memory, then any object; never what the reaction already names, unless nothing else can be read. */
  function defaultTerm(): Term | undefined {
    const named = new Set<string>([...draft?.when ?? [], ...conditionTerms(draft?.if), ...draft?.do ?? []].flatMap(item => [
      ...('entity' in item ? [`e:${item.entity}`] : []), ...('memory' in item ? [`m:${item.memory}`] : [])]));
    const readable = objects().filter(item => objectTerms(item).length);
    const free = readable.filter(item => !named.has(`e:${item.id}`));
    const picked = free.find(item => item.id === host.selected()) ?? free.find(item => detects(item));
    const memory = memories().find(item => !named.has(`m:${item.id}`));
    if (!picked && memory) return memoryTerm(memory);
    const object = picked ?? free[0] ?? readable[0];
    if (object) return objectTerms(object)[0]!.make();
    return memories()[0] ? memoryTerm(memories()[0]!) : undefined;
  }
  /** Two values to compare: the first number of the room (a memory, an object, a statistic) and 1. */
  function valuesTerm(): Term {
    const memory = memories().find(item => item.kind !== 'flag');
    const object = objects().find(item => objectTerms(item).some(choice => 'compare' in choice.make()));
    return { a: memory ? { memory: memory.id } : object ? { entity: object.id } : { stat: statIds[0]! }, compare: 'at-least', b: 1 };
  }
  const memoryTerm = (memory: Memory): Term =>
    memory.kind === 'flag' ? { memory: memory.id, is: true } : memory.kind === 'steps' ? { memory: memory.id, step: memory.values[0]! } : { memory: memory.id, compare: 'equal', value: memory.max };
  const knownMessages = () => [...new Set([...reactions().flatMap(reaction => [
    ...reaction.when.flatMap(trigger => (trigger.on === 'message' ? [trigger.message] : [])),
    ...[...walkSteps(reaction.do)].flatMap(({ step }) => (step.do === 'send' ? [step.message] : [])),
  ]), ...(room?.terminals?.length ? messageTable(room).map(entry => entry.message) : [])])];
  const terminals = () => room?.terminals ?? [];
  const terminalOptions = () => terminals().map(item => [`t:${item.id}`, item.label] as const);
  /** The object commanded by « + action »: the selection, else one this reaction does not command yet. */
  function objectStep(): Step | undefined {
    if (!room) return undefined;
    const picked = selectedObject();
    if (picked && objectActions(room, picked).length) return objectActions(room, picked)[0]!.make();
    const named = draft ? new Set([...walkSteps(draft.do)].flatMap(({ step }) => ('entity' in step ? [step.entity] : []))) : new Set<string>();
    const starts = new Set(draft?.when.flatMap(triggerObjects) ?? []);
    const candidates = objects().filter(item => objectActions(room!, item).length);
    const free = candidates.find(item => !named.has(item.id) && !starts.has(item.id)) ?? candidates.find(item => !starts.has(item.id)) ?? candidates[0];
    return free ? objectActions(room, free)[0]!.make() : undefined;
  }

  // ---- The pipette ------------------------------------------------------------------------------

  /** The pointer next to a list of objects (« ⌖ » in docs/45): the next object picked in the view fills it, if it suits. */
  function pipetteButton(key: string, apply: (id: string) => boolean) {
    const node = button('', { class: 'rx-pipette has-icon', 'data-key': `${key}:pipette`, 'aria-pressed': String(pipette?.key === key), 'aria-label': 'Désigner l’objet dans la vue', title: 'Désigner l’objet : cliquez ici, puis sur l’objet dans la vue 3D, le plan ou l’arborescence (Échap annule)' });
    node.append(iconNode('pointer'));
    node.onclick = () => {
      if (pipette?.key === key) { pipette = undefined; renderCard(); return host.report('Désignation annulée.'); }
      pipette = { key, apply };
      lastSelected = host.selected();
      renderCard();
      host.report('Cliquez l’objet voulu dans la vue 3D, le plan ou l’arborescence (Échap annule).');
    };
    return node;
  }

  // ---- Fields of the card -----------------------------------------------------------------------

  const objectOptions = (filter: (entity: Room['entities'][number]) => boolean) => objects().filter(filter).map(item => [`e:${item.id}`, item.label] as const);
  const groupOptions = () => (room?.objectGroups ?? []).filter(group => groupActions(room!, group).length).map(group => [`g:${group.id}`, group.label] as const);
  /** GROUPES-2 (docs/215): the groups whose objects share an event a reaction may wait for. */
  const readGroups = () => (room?.objectGroups ?? []).filter(group => groupTerms(room!, group).length);
  const awaitedGroups = () => (room?.objectGroups ?? []).filter(group => groupTriggers(room!, group).length);
  const memoryOptions = () => memories().map(item => [`m:${item.id}`, item.label] as const);
  const clipOptions = () => (room?.animations?.clips ?? []).map(clip => [`c:${clip.id}`, clip.label] as const);

  function triggerSubject(trigger: Trigger) {
    if (trigger.on === 'becomes-true') return 'cond';
    if ('entity' in trigger) return trigger.groupId ? `g:${trigger.groupId}` : `e:${trigger.entity}`;
    if ('memory' in trigger) return `m:${trigger.memory}`;
    if ('clip' in trigger) return `c:${trigger.clip}`;
    if (trigger.on === 'terminal') return `t:${trigger.terminal}`;
    if (trigger.on === 'stat-reaches') return `s:${trigger.stat}`;
    if (trigger.on === 'mood-becomes' || trigger.on === 'affection-reaches') return trigger.who && trigger.who !== 'zia' ? `z:${trigger.who}` : 'z:zia';
    return trigger.on === 'message' ? 'msg' : trigger.on === 'every' ? 'time' : 'level';
  }
  function memoryTriggers(memory: Memory): [string, string, () => Trigger][] {
    const id = memory.id;
    const out: [string, string, () => Trigger][] = [['memory-changes', 'change', () => ({ on: 'memory-changes', memory: id })]];
    if (memory.kind !== 'flag') out.push(['memory-reaches', 'atteint…', () => ({ on: 'memory-reaches', memory: id, compare: 'equal', value: memory.kind === 'counter' ? memory.max : 2 })]);
    if (memory.kind === 'steps') out.push(['memory-step', 'passe à l’étape…', () => ({ on: 'memory-step', memory: id, step: memory.values[0]! })]);
    return out;
  }
  function triggerEvents(subject: string): [string, string, () => Trigger][] {
    const [kind, id = ''] = subject.split(/:(.*)/s) as [string, string?];
    if (kind === 'e') { const entity = entityOf(id); return entity ? objectTriggers(entity, room).map(choice => [choice.value, choice.label, choice.make]) : []; }
    if (kind === 'g') { const group = room?.objectGroups?.find(item => item.id === id); return group ? groupTriggers(room!, group).map(choice => [choice.value, choice.label, choice.make]) : []; }
    if (kind === 'm') { const memory = memories().find(item => item.id === id); return memory ? memoryTriggers(memory) : []; }
    if (kind === 'c') return [['clip-starts', 'commence', () => ({ on: 'clip-starts', clip: id })], ['clip-ends', 'se termine', () => ({ on: 'clip-ends', clip: id })]];
    if (kind === 't') return terminalEvents.map(event => [event, terminalEventWords[event], () => ({ on: 'terminal', terminal: id, event })]);
    if (kind === 'msg') return [['message', 'est envoyé', () => ({ on: 'message', message: knownMessages()[0] ?? 'signal' })]];
    if (kind === 'cond') return [['becomes-true', 'devient vraie', () => ({ on: 'becomes-true', if: { mode: 'all', terms: [defaultTerm() ?? valuesTerm()] } })]];
    if (kind === 'time') return [['every', 'toutes les…', () => ({ on: 'every', seconds: 2 })]];
    // Lot ORCH-IA (docs/124): « Humeur de Rouge » devient boudeuse…
    if (kind === 'z') {
      const who = (aiCastIds as readonly string[]).includes(id) ? id as AiCastId : 'zia';
      const of = who === 'zia' ? {} : { who };
      return [
        ...ziaMoods.map(mood => [`mood-${mood}`, `devient ${ZIA_MOODS[mood].label}`, () => ({ on: 'mood-becomes', mood, ...of })] as [string, string, () => Trigger]),
        // ORCH-IA-2: her affection for R-01 (0 to 100, 50 at first).
        ['affection-reaches', 'a une affection qui atteint…', () => ({ on: 'affection-reaches', compare: 'at-least', value: 70, ...of })],
      ];
    }
    if (kind === 's') return [['stat-reaches', 'atteint…', () => ({ on: 'stat-reaches', stat: id as StatId, compare: 'at-least', value: 1 })]];
    return [['level-starts', 'commence', () => ({ on: 'level-starts' })], ['objectives-done', 'est résolu (tous les objectifs)', () => ({ on: 'objectives-done' })]];
  }
  function triggerRow(trigger: Trigger, index: number, alone: boolean) {
    const key = `when.${index}`;
    const set = (next: Trigger) => changeReaction(reaction => ({ ...reaction, when: reaction.when.map((item, at) => (at === index ? next : item)) }));
    const subject = triggerSubject(trigger);
    const family = triggerFamily(trigger);
    const row = el('li', { class: 'rx-row', 'data-rx-trigger': String(index) });
    row.append(el('span', { class: 'rx-lead', text: index ? 'ou' : '' }), glyph(triggerIcons[family], family));
    row.append(opensPicker(select(`${key}.subject`, [
      { group: 'Objets', options: objectOptions(item => objectTriggers(item, room).length > 0) },
      { group: 'Groupes d’objets', options: awaitedGroups().map(group => [`g:${group.id}`, group.label] as const) },
      { group: 'Mémoires', options: memoryOptions() },
      { group: 'Animations', options: clipOptions() },
      // Docs/165: in a level with a laser, any solid thing may be its target.
      { group: 'Décor (cible du laser)', options: targets().map(item => [`e:${item.id}`, item.label] as const) },
      { group: 'Les IA', options: [...aiCastIds.map(who => [`z:${who}`, `${aiCast[who].name} (humeur, affection)`] as [string, string]), ...terminalOptions()] },
      { group: 'Statistiques de la partie', options: statIds.map(stat => [`s:${stat}`, PLAY_STATS[stat].label] as [string, string]) },
      { group: 'Autres', options: [['cond', 'une condition (plusieurs états ensemble)'], ['level', 'le niveau'], ['msg', 'un message'], ['time', 'le temps qui passe']] },
    ], subject, value => { const first = triggerEvents(value)[0]; if (first) set(first[2]()); }, 'Ce qui déclenche'), 'when', index));
    if ('entity' in trigger) row.append(pipetteButton(`${key}.subject`, id => { const entity = entityOf(id); const made = entity ? objectTriggers(entity, room).find(choice => choice.value === triggerChoice(trigger)) ?? objectTriggers(entity, room)[0] : undefined; if (!made) return false; set(made.make()); return true; }));
    const many = howManyField(key, trigger, set);
    if (many) row.append(many);
    const events = awaitsObjects(trigger) && trigger.also && !trigger.groupId ? sharedEvents(room!, trigger).map((choice): [string, string, () => Trigger] => [choice.value, choice.label, choice.make]) : triggerEvents(subject);
    row.append(select(`${key}.event`, events.map(([value, text]) => [value, text] as const), triggerChoice(trigger), value => { const made = events.find(([item]) => item === value); if (made) set(sameObjects(trigger, made[2]())); }, 'Ce qui arrive'));
    if (trigger.on === 'held' || trigger.on === 'every') row.append(numberField(`${key}.seconds`, trigger.seconds, seconds => set({ ...trigger, seconds }), { min: 0.1, max: REACTION_LIMITS.wait, step: 0.1, label: 'Secondes' }), ' s');
    if (trigger.on === 'reaches' || trigger.on === 'memory-reaches' || trigger.on === 'stat-reaches' || trigger.on === 'affection-reaches') {
      row.append(select(`${key}.compare`, comparisons.map(mode => [mode, mode === 'equal' ? 'exactement' : comparisonWords[mode].replace('vaut ', '')] as const), trigger.compare, compare => set({ ...trigger, compare: compare as Comparison }), 'Comparaison'));
      row.append(numberField(`${key}.value`, trigger.value, value => set({ ...trigger, value }), { label: 'Valeur' }));
    }
    if (trigger.on === 'memory-step') {
      const memory = memories().find(item => item.id === trigger.memory);
      row.append(select(`${key}.step`, (memory?.kind === 'steps' ? memory.values : []).map(name => [name, name] as const), trigger.step, step => set({ ...trigger, step }), 'Étape'));
    }
    if (trigger.on === 'message') row.append(textField(`${key}.message`, trigger.message, text => set({ ...trigger, message: toId(text) }), { label: 'Nom du message', list: 'rx-messages', max: 60 }));
    if (trigger.on === 'terminal') {
      // « reçoit la commande X », « affiche… » : empty means any (docs/47 § 4).
      row.append(textField(`${key}.detail`, trigger.detail ?? '', text => set(text.trim() ? { ...trigger, detail: toId(text) } : without(trigger, 'detail')),
        { label: 'Lequel (commande, choix, dialogue, indice, variable ; vide : n’importe lequel)', max: 64 }));
    }
    const awaited = room && awaitedField(room, key, trigger, REACTION_LIMITS.also, set, {
      open: id => choose({ kind: 'group', id }),
      make: members => {
        const reaction = draft!;
        if (awaitsObjects(trigger)) makeGroup(members, (made, id) => ({ ...made, reactions: reactions().map(item => (item.id === reaction.id
          ? { ...reaction, when: reaction.when.map((other, at) => (at === index ? awaiting(trigger, members, id) : other)) } : item)) }));
      },
    });
    if (awaited) row.append(awaited);
    row.append(el('span', { class: 'rx-tools' }, iconButton('close', alone ? 'Retirer ce déclencheur : la réaction devient un bloc, lancé par d’autres réactions' : 'Retirer ce déclencheur', { class: 'rx-icon-button rx-remove', 'data-key': `${key}.remove` }, () => changeReaction(reaction => ({ ...reaction, when: reaction.when.filter((_, at) => at !== index) })))));
    if (trigger.on === 'becomes-true') row.append(conditionBox(`${key}.if`, trigger.if, condition => { if (condition) set({ ...trigger, if: condition }); }, false));
    return row;
  }

  /** ORCH-IA-2: what Orchestrer reads of one AI of the cast — her mood, her affection, the words she heard on the phone. */
  function castTermOptions(who: AiCastId): [string, string][] {
    const name = aiCast[who].name;
    const heard = heardChoices({ ...room?.ziaKeywords, entries: entriesOf(room?.ziaKeywords, who) });
    return [
      [who === 'zia' ? 'z:mood' : `z:mood:${who}`, `Humeur de ${name}`],
      [who === 'zia' ? 'z:affection' : `z:affection:${who}`, `Affection de ${name} (0 à 100)`],
      ...heard.map(([id, label]) => [who === 'zia' ? `z:heard:${id}` : `z:heard@${who}:${id}`, `${name} a entendu : ${label}`] as [string, string]),
    ];
  }
  function termSubject(term: Term) { return 'group' in term ? 'group' : 'a' in term ? 'values' : 'robot' in term ? 'robot' : 'entity' in term ? (term.groupId ? `g:${term.groupId}` : `e:${term.entity}`) : 'memory' in term ? `m:${term.memory}` : 'ziaMood' in term ? (term.who && term.who !== 'zia' ? `z:mood:${term.who}` : 'z:mood') : 'ziaAffection' in term ? (term.who && term.who !== 'zia' ? `z:affection:${term.who}` : 'z:affection') : 'ziaHeard' in term ? (term.who && term.who !== 'zia' ? `z:heard@${term.who}:${term.ziaHeard}` : `z:heard:${term.ziaHeard}`) : 'played' in term ? `h:${term.played}` : 'stat' in term ? `s:${term.stat}` : 'lastEnding' in term ? 'h:ending' : `c:${term.clip}`; }
  function termChoices(subject: string, term?: Term): [string, string, () => Term][] {
    if (subject === 'robot') return robotStates.flatMap(robot => [true, false].map(is => [`${is ? '' : 'not-'}${robot}`, robotStateWords[robot][is ? 0 : 1], () => ({ robot, is })] as [string, string, () => Term]));
    if (subject === 'values') {
      const values = term && 'a' in term ? term : valuesTerm() as Extract<Term, { a: unknown }>;
      return comparisons.map(compare => [compare, comparisonWords[compare], () => ({ ...values, compare })] as [string, string, () => Term]);
    }
    if (subject === 'group') {
      // The term it takes the place of becomes the first of the group.
      const group = term && 'group' in term ? term.group : { mode: 'all' as const, terms: [term ?? defaultTerm() ?? valuesTerm()] as Exclude<Term, { group: unknown }>[] };
      return [true, false].map(is => [is ? 'yes' : 'no', is ? 'est vrai' : 'est faux', () => ({ is, group })] as [string, string, () => Term]);
    }
    const [kind, id = ''] = subject.split(/:(.*)/s) as [string, string?];
    if (kind === 'g') { const group = room?.objectGroups?.find(item => item.id === id); return group ? groupTerms(room!, group).map(choice => [choice.value, choice.label, choice.make]) : []; }
    if (kind === 'e') { const entity = entityOf(id); return entity ? objectTerms(entity).map(choice => [choice.value, choice.label, choice.make]) : []; }
    if (kind === 'c') return (['running', 'done', 'idle'] as const).map(is => [is, is === 'running' ? 'est en cours' : is === 'done' ? 'est terminée' : 'est au repos', () => ({ clip: id, is })]);
    if (kind === 'h' && id === 'ending') return [true, false].flatMap(is => historyEndings.map(ending => [`${is ? '' : 'not-'}${ending}`, `${is ? 'a fini' : 'n’a pas fini'} : ${historyEndingWords[ending]}`, () => ({ lastEnding: ending, is })] as [string, string, () => Term]));
    if (kind === 's') return comparisons.map(mode => [mode, `${comparisonWords[mode]}…`, () => ({ stat: id as StatId, compare: mode, value: 1 })] as [string, string, () => Term]);
    if (kind === 'h') return comparisons.map(mode => [mode, `${comparisonWords[mode]}…`, () => ({ played: id as HistoryTermCounter, compare: mode, value: 1 })] as [string, string, () => Term]);
    // ORCH-IA-2: each AI of the cast has her own affection and her own conversation (`z:affection:<who>`, `z:heard@<who>:<id>`).
    if (kind === 'z' && id.startsWith('heard:')) return comparisons.map(mode => [mode, `${comparisonWords[mode]}…`, () => ({ ziaHeard: id.slice(6), compare: mode, value: 1 })] as [string, string, () => Term]);
    if (kind === 'z' && id.startsWith('heard@')) {
      const [who, heard = ''] = id.slice(6).split(/:(.*)/s) as [AiCastId, string?];
      return comparisons.map(mode => [mode, `${comparisonWords[mode]}…`, () => ({ ziaHeard: heard, compare: mode, value: 1, who })] as [string, string, () => Term]);
    }
    if (kind === 'z' && (id === 'affection' || id.startsWith('affection:'))) {
      const of = id.startsWith('affection:') ? { who: id.slice(10) as AiCastId } : {};
      return comparisons.map(mode => [mode, `${comparisonWords[mode]}…`, () => ({ ziaAffection: mode, value: 50, ...of })] as [string, string, () => Term]);
    }
    // Lot ORCH-IA (docs/124): « Humeur de Rouge » reads her own mood (`z:mood:<who>`); ZIA's writes no `who`.
    if (kind === 'z') {
      const who = id.startsWith('mood:') ? id.slice(5) as AiCastId : 'zia';
      return [true, false].flatMap(is => ziaMoods.map(mood => [`${is ? '' : 'not-'}${mood}`, `${is ? 'est' : 'n’est pas'} ${ZIA_MOODS[mood].label}`, () => (who === 'zia' ? { ziaMood: mood, is } : { ziaMood: mood, is, who })] as [string, string, () => Term]));
    }
    const memory = memories().find(item => item.id === id);
    if (!memory) return [];
    if (memory.kind === 'flag') return [['yes', 'est à oui', () => ({ memory: id, is: true })], ['no', 'est à non', () => ({ memory: id, is: false })]];
    const compare = comparisons.map(mode => [mode, `${comparisonWords[mode]}…`, () => ({ memory: id, compare: mode, value: memory.kind === 'counter' ? memory.max : 1 })] as [string, string, () => Term]);
    return memory.kind === 'steps' ? [['step', 'est à l’étape…', () => ({ memory: id, step: memory.values[0]! })], ...compare] : compare;
  }
  const termKey = (term: Term) => ('robot' in term ? `${term.is ? '' : 'not-'}${term.robot}` : 'ziaAffection' in term ? term.ziaAffection : 'ziaMood' in term ? `${term.is ? '' : 'not-'}${term.ziaMood}` : 'lastEnding' in term ? `${term.is ? '' : 'not-'}${term.lastEnding}` : 'is' in term ? (typeof term.is === 'boolean' ? (term.is ? 'yes' : 'no') : term.is) : 'step' in term ? 'step' : term.compare);
  /** A condition: its terms, how they combine, and « + condition ». */
  function conditionBox(key: string, condition: Condition, set: (next: Condition | undefined) => void, optional: boolean, nested = false) {
    const box = el('div', { class: 'rx-condition', ...(nested ? { 'data-nested': '' } : {}) });
    if (condition.terms.length > 1) {
      const mode = el('div', { class: 'rx-row' }, el('span', { class: 'rx-lead', text: 'il faut' }), select(`${key}.mode`, [['all', 'toutes ces conditions'], ['any', 'au moins une'], ['at-least', 'au moins N']], condition.mode,
        value => set({ ...condition, mode: value as Condition['mode'], ...(value === 'at-least' ? { count: Math.min(2, condition.terms.length) } : { count: undefined }) }), 'Combien'));
      if (condition.mode === 'at-least') mode.append(numberField(`${key}.count`, condition.count ?? 1, count => set({ ...condition, count: Math.max(1, Math.min(condition.terms.length, Math.round(count))) }), { min: 1, max: condition.terms.length, step: 1, label: 'Nombre' }));
      box.append(mode);
    }
    const terms = el('ul', { class: 'rx-terms' });
    condition.terms.forEach((term, index) => {
      const termKeyPath = `${key}.${index}`;
      const put = (next: Term) => set({ ...condition, terms: condition.terms.map((item, at) => (at === index ? next : item)) });
      const row = el('li', { class: 'rx-row' });
      const subject = termSubject(term);
      row.append(el('span', { class: 'rx-lead', text: index ? (condition.mode === 'all' ? 'et' : 'ou') : '' }));
      row.append(opensPicker(select(`${termKeyPath}.subject`, [
        { group: 'Objets', options: objectOptions(item => objectTerms(item).length > 0) },
        { group: 'Groupes d’objets', options: readGroups().map(group => [`g:${group.id}`, group.label] as const) },
        { group: 'Mémoires', options: memoryOptions() },
        { group: 'Animations', options: clipOptions() },
        ...aiCastIds.map(who => ({ group: aiCast[who].name, options: castTermOptions(who) })),
        { group: 'Statistiques de la partie', options: statIds.map(stat => [`s:${stat}`, PLAY_STATS[stat].label] as [string, string]) },
        { group: 'Le joueur (ses parties de ce niveau)', options: [...historyTermCounters.map(counter => [`h:${counter}`, `Nombre de ${historyTermWords[counter]}`] as [string, string]), ['h:ending', 'Fin de la partie précédente']] },
        { group: 'Combiner', options: [['robot', 'R-01 (forme, lampe, bras)'], ['values', 'deux valeurs comparées'], ...(nested ? [] : [['group', 'un groupe de conditions'] as const])] },
      ], subject, value => { const first = termChoices(value, value === 'group' ? term : undefined)[0]; if (first) put(first[2]()); }, 'Ce qui est lu'), key, index));
      if ('entity' in term) row.append(pipetteButton(`${termKeyPath}.subject`, id => { const entity = entityOf(id); const first = entity && objectTerms(entity)[0]; if (!first) return false; put(first.make()); return true; }));
      const choices = room && readsObjects(term) && term.also && !term.groupId ? sharedStates(room, term).map((choice): [string, string, () => Term] => [choice.value, choice.label, choice.make]) : termChoices(subject, term);
      const many = howManyField(termKeyPath, term, put);
      if (many) row.append(many);
      if ('a' in term) row.append(...operandField({ room: room!, params: draft?.params, key: `${termKeyPath}.a`, value: term.a, set: a => put({ ...term, a }), label: 'Première valeur' }));
      row.append(select(`${termKeyPath}.is`, choices.map(([value, text]) => [value, text] as const), termKey(term), value => { const made = choices.find(([item]) => item === value); if (made) put(sameRead(term, made[2]())); }, 'État'));
      if ('a' in term) row.append(...operandField({ room: room!, params: draft?.params, key: `${termKeyPath}.b`, value: term.b, set: b => put({ ...term, b }), label: 'Seconde valeur' }));
      if ('value' in term && 'compare' in term) row.append(numberField(`${termKeyPath}.value`, term.value, value => put({ ...term, value }), { label: 'Valeur' }));
      if ('step' in term) {
        const memory = memories().find(item => item.id === term.memory);
        row.append(select(`${termKeyPath}.step`, (memory?.kind === 'steps' ? memory.values : []).map(name => [name, name] as const), term.step, step => put({ ...term, step }), 'Étape'));
      }
      const read = room && awaitedField(room, termKeyPath, term, REACTION_LIMITS.also, put, {
        open: id => choose({ kind: 'group', id }),
        make: members => {
          if (!readsObjects(term)) return;
          // The group and the condition that names it are saved together, whatever list the condition is in.
          makeGroup(members, (made, id) => ({ ...made, reactions: reactions().map(item => (item.id === draft!.id ? namedInCondition(draft!, term, awaiting(term, members, id)) : item)) }));
        },
      });
      if (read) row.append(read);
      if (optional || condition.terms.length > 1) {
        row.append(el('span', { class: 'rx-tools' }, iconButton('close', 'Retirer cette condition', { class: 'rx-icon-button rx-remove', 'data-key': `${termKeyPath}.remove` }, () => {
          const rest = condition.terms.filter((_, at) => at !== index);
          set(rest.length ? { ...condition, terms: rest, ...(condition.count ? { count: Math.min(condition.count, rest.length) } : {}) } : undefined);
        })));
      }
      if ('group' in term) row.append(conditionBox(`${termKeyPath}.group`, term.group as Condition, group => { if (group) put({ ...term, group: group as typeof term.group }); }, false, true));
      terms.append(row);
      if (pickerAt(key, index, true)) terms.append(termPicker(key, index, true, nested, put, term));
    });
    if (pickerAt(key, condition.terms.length)) terms.append(termPicker(key, condition.terms.length, false, nested, made => set({ ...condition, terms: [...condition.terms, made] })));
    box.append(terms);
    if (condition.terms.length < REACTION_LIMITS.terms) {
      box.append(button(optional ? '+ et aussi…' : '+ condition', { class: 'rx-add', 'data-key': `${key}.add`, title: 'Une autre condition sur un objet, une mémoire ou une animation' }, () => openPicker(key, condition.terms.length)));
    }
    return box;
  }

  function stepSubject(step: Step): string {
    const moving = motionSubject(step);
    if (moving) return moving;
    if ('groupId' in step && step.groupId) return `g:${step.groupId}`;
    if ('entity' in step) return `e:${step.entity}`;
    if ('memory' in step) return `m:${step.memory}`;
    if ('clip' in step) return `c:${step.clip}`;
    if (step.do === 'terminal') return `t:${step.terminal}`;
    if (step.do === 'capability') return `k:${step.capability}`;
    if (step.do === 'robot-mode') return `r:${step.mode}`;
    return step.do;
  }
  function stepVerbs(subject: string): [string, string, () => Step][] {
    const [kind, id = ''] = subject.split(/:(.*)/s) as [string, string?];
    if (kind === 'e') {
      const entity = entityOf(id);
      return entity && room ? objectActions(room, entity).map(choice => [choice.value, choice.label, choice.make]) : [];
    }
    if (kind === 'g') {
      const group = room?.objectGroups?.find(item => item.id === id);
      return group ? groupActions(room!, group).map(choice => [choice.value, choice.label, choice.make]) : [];
    }
    if (kind === 'c') {
      const verbs = [['play', 'Jouer'], ['wait-clip', 'Attendre la fin de'], ['stop', 'Arrêter'], ['pause', 'Mettre en pause'], ['resume', 'Reprendre'], ['rewind', 'Remettre au début']] as const;
      return verbs.map(([verb, text]) => [verb, text, () => ({ do: verb, clip: id }) as Step]);
    }
    if (kind === 't') return terminalOps.map(op => [op, terminalOpWords[op], () => terminalStep(id, op)]);
    if (kind === 'k') {
      const capability = capabilityCatalog.find(item => item.id === id)?.id;
      return capability ? opsOffered(capability).map(op => [op, capabilityOpLabels[op], () => ({ do: 'capability', capability, op })]) : [];
    }
    if (kind === 'r') return lockableModes().filter(mode => mode === id).flatMap(mode => robotModeOps.map(op => [op, robotModeOpLabels[op], () => ({ do: 'robot-mode', mode, op })] as [string, string, () => Step]));
    if (kind === 'm') {
      const memory = memories().find(item => item.id === id);
      if (!memory) return [];
      if (memory.kind === 'flag') return [['on', 'Mettre à oui', () => ({ do: 'set-memory', memory: id, value: true })], ['off', 'Mettre à non', () => ({ do: 'set-memory', memory: id, value: false })], ['toggle-memory', 'Basculer', () => ({ do: 'toggle-memory', memory: id })]];
      if (memory.kind === 'steps') return [['set-memory', 'Passer à l’étape…', () => ({ do: 'set-memory', memory: id, value: memory.values[0]! })]];
      return [['add', 'Ajouter…', () => ({ do: 'add-memory', memory: id, value: 1 })], ['remove', 'Retirer…', () => ({ do: 'add-memory', memory: id, value: -1 })], ['set-memory', 'Mettre à…', () => ({ do: 'set-memory', memory: id, value: memory.min })],
        ['calc', 'Calculer…', () => ({ do: 'calc', memory: id, a: { memory: id }, op: 'add', b: 1 })]];
    }
    return [];
  }
  /** The modes a reaction can lock or unlock (ADR 0255): those the level allows, but the compact tank. */
  const lockableModes = () => allowedRobotModes(room?.settings?.robotModes).filter(mode => mode !== 'compact');
  /** An order to a terminal with what it needs filled in: the first command, hint, dialogue or variable it names. */
  function terminalStep(terminal: string, op: TerminalOp): Step {
    const program = terminals().find(item => item.id === terminal);
    const target = program ? terminalTargets(program, op)?.[0] : undefined;
    const text = op === 'say' || op === 'append' ? 'Message du terminal' : op === 'face' ? 'happy' : op === 'mode' ? 'command' : op === 'image' ? undefined : op === 'set-var' ? 'oui' : undefined;
    return { do: 'terminal', terminal, op, ...(target ? { target } : {}), ...(text ? { text } : {}) };
  }
  function verbKey(step: Step): string {
    if (step.do === 'terminal') return step.op;
    if ('entity' in step) return actionKey(step);
    if (step.do === 'set-memory') return typeof step.value === 'boolean' ? (step.value ? 'on' : 'off') : 'set-memory';
    if (step.do === 'add-memory') return step.value < 0 ? 'remove' : 'add';
    if (step.do === 'capability' || step.do === 'robot-mode') return step.op;
    return step.do;
  }
  /** What a new subject of an action starts as (a value of the first list, or an entry of « + action »). */
  function subjectStep(subject: string, preferred = host.selected()): Step | undefined {
    const verbs = stepVerbs(subject);
    if (verbs.length) return verbs[0]![2]();
    if (room && isMotionPick(subject)) {
      const made = motionStep(room, subject, preferred);
      return 'refusal' in made ? undefined : made;
    }
    switch (subject) {
      case 'object': return objectStep();
      case 'memory': { const memory = memories()[0]; return memory ? subjectStep(`m:${memory.id}`) : undefined; }
      case 'clip': { const clip = room?.animations?.clips[0]; return clip ? { do: 'play', clip: clip.id } : undefined; }
      case 'wait': return { do: 'wait', seconds: 1 };
      case 'wait-until': { const term = defaultTerm(); return term ? { do: 'wait-until', until: { mode: 'all', terms: [term] } } : undefined; }
      case 'sound': return { do: 'sound', cue: 'click' };
      case 'say': return { do: 'say', text: 'Message au joueur', seconds: 4 };
      case 'zia': return { do: 'zia', text: 'Bonjour R-01 !' };
      case 'zia-network': return { do: 'zia-network', value: 0 };
      case 'dialogue': { const first = room?.dialogues?.[0]; return first ? { do: 'dialogue', dialogue: first.id } : undefined; }
      case 'scores': return { do: 'scores' };
      case 'lose': return { do: 'lose', text: 'Temps écoulé' };
      case 'capability': return subjectStep(`k:${capabilityCatalog[0]!.id}`);
      case 'robot-mode': { const modes = lockableModes(); const mode = room?.settings?.robotModes?.locked?.[0] ?? modes[0]; return mode ? { do: 'robot-mode', mode, op: 'unlock' } : undefined; }
      case 'send': return { do: 'send', message: knownMessages()[0] ?? 'signal' };
      case 'terminal': { const first = terminals()[0]; return first ? terminalStep(first.id, 'say') : undefined; }
      case 'repeat': return { do: 'repeat', times: 2, steps: [{ do: 'wait', seconds: 1 }] };
      case 'if': { const term = defaultTerm(); return term ? { do: 'if', if: { mode: 'all', terms: [term] }, then: [{ do: 'wait', seconds: 1 }] } : undefined; }
      case 'choose': return { do: 'choose', by: 'random', cases: [{ steps: [{ do: 'wait', seconds: 1 }] }, { steps: [{ do: 'wait', seconds: 1 }] }] };
      case 'call': { const others = reactions().filter(item => item.id !== draft?.id); const block = others.find(item => !item.when.length) ?? others[0]; return block ? { do: 'call', reaction: block.id } : undefined; }
      case 'calc': { const counter = memories().find(item => item.kind === 'counter'); return counter ? { do: 'calc', memory: counter.id, a: { memory: counter.id }, op: 'add', b: 1 } : undefined; }
      case 'stop-reaction': return { do: 'stop-reaction' };
      default: return undefined;
    }
  }
  /** Why an entry of « + action » is not offered here. */
  function pickRefusal(id: string, depth: number): string | undefined {
    if (room && isMotionPick(id)) { const made = motionStep(room, id, host.selected()); return 'refusal' in made ? made.refusal : undefined; }
    if ((id === 'repeat' || id === 'if' || id === 'choose') && depth >= REACTION_LIMITS.depth) return `${REACTION_LIMITS.depth} niveaux au plus`;
    if (id === 'call' && reactions().length < 2) return 'aucune autre réaction dans le niveau';
    if (id === 'robot-mode' && !lockableModes().length) return 'seul le tank compact est autorisé ici (Robot, « Formes du robot »)';
    if (id === 'clip' && !room?.animations?.clips.length) return 'aucune animation dans le niveau';
    if (id === 'object' && !objectStep()) return 'aucun objet à commander';
    if (id === 'terminal' && !terminals().length) return 'aucun terminal programmé (page « ZIA »)';
    if (id === 'dialogue' && !room?.dialogues?.length) return 'aucun dialogue (onglet « ZIA », section « Dialogues »)';
    if ((id === 'wait-until' || id === 'if') && !defaultTerm()) return 'rien à lire dans le niveau';
    return undefined;
  }

  // ---- Choosing in two steps (ORCH-CLAIR): which thing, then what it does ------------------------

  function openPicker(list: string, at: number, swap = false, chosen?: string) {
    const same = picker?.list === list && picker.at === at && !!picker.swap === swap && chosen === undefined;
    picker = same ? undefined : { list, at, ...(swap ? { swap } : {}), ...(chosen !== undefined ? { chosen } : {}) };
    renderCard();
    const menu = card.querySelector<HTMLElement>(`[data-rx-picker="${CSS.escape(list)}"]`);
    menu?.querySelector<HTMLElement>(chosen === undefined ? '[data-rx-pick-search]' : '[data-rx-option]')?.focus({ preventScroll: true });
    // Once the card stands in its place: under its phrase, it opened below the window (docs/200).
    if (menu) requestAnimationFrame(() => { const box = menu.getBoundingClientRect(); if (box.bottom > window.innerHeight - 40 || box.top < 200) menu.scrollIntoView({ block: 'center' }); });
  }
  /** A reaction written from nothing: its action is asked after its trigger. */
  let guided: string | undefined;
  const pickerAt = (list: string, at: number, swap = false) => picker?.list === list && picker.at === at && !!picker.swap === swap;
  /** The field that names the thing of a line: a click opens the same choice as « + »; the keyboard keeps its list. */
  function opensPicker(node: HTMLSelectElement, list: string, at: number) {
    node.title = 'Cliquer : choisir par famille ou en cherchant';
    node.onmousedown = event => {
      if (event.button !== 0) return;
      event.preventDefault();
      openPicker(list, at, true);
    };
    return node;
  }
  /** The rooms of the plan: the objects of the rooms this reaction already names come first. */
  function objectItems(suits: (entity: Room['entities'][number]) => boolean, options: (entity: Room['entities'][number]) => readonly PickOption[]): PickItem[] {
    const places = new Map<string, string>();
    const rooms = planRoomGroups(room!);
    for (const group of rooms?.groups ?? []) for (const id of group.members) places.set(id, group.label);
    // A door stands in a wall two rooms share: it is in none of them, not out of them all.
    const between = new Set(rooms?.shared);
    const named = new Set(draft ? room!.entities.filter(item => objectRoles(draft!, item.id).size).map(item => item.id) : []);
    const selected = host.selected();
    const here = new Set((selected ? [selected, ...named] : [...named]).map(id => places.get(id)));
    // The lamps of the plan, many and rarely commanded, come after what the author placed.
    const lamps = new Set(room!.entities.filter(item => item.structure === 'light').map(item => `e:${item.id}`));
    const rank = (id: string) => (id === `e:${selected}` ? 0 : named.has(id.slice(2)) ? 1 : lamps.has(id) ? 3 : 2);
    const near = (id: string) => !here.size || here.has(places.get(id));
    return objects().filter(suits).map(entity => ({ id: `e:${entity.id}`, label: entity.label, hint: places.get(entity.id) ?? (between.has(entity.id) ? 'entre deux pièces' : places.size ? 'hors des pièces' : ''), icon: 'hand' as IconName, family: 'object', far: !near(entity.id), options: () => options(entity) }))
      // The object selected, then those of the reaction, then the order of the level.
      .sort((a, b) => rank(a.id) - rank(b.id));
  }
  type Subjects = readonly (readonly [string, string])[];
  /** Things read or watched: one choice is taken at once, several are the second step. */
  function subjectItems<T>(subjects: Subjects, icon: IconName, family: string, choices: (subject: string) => [string, string, () => T][], take: (made: T) => void, hint?: string): PickItem[] {
    return subjects.map(([id, text]) => {
      const list = choices(id);
      const base = { id, label: text, icon, family, hint: hint ?? (list.length === 1 ? list[0]![1] : '') };
      return list.length === 1 ? { ...base, act: () => take(list[0]![2]()) } : { ...base, options: () => list.map(([key, name, make]) => ({ key, label: name, act: () => take(make()) })) };
    });
  }
  function pickerNode(words: { title: string; search: string; placeholder: string; nothing: string; what: string; which: string }, groups: readonly PickGroup[], back: string, first?: PickItem) {
    const open = picker!;
    const pointing = pipette?.key === 'picker';
    return choicePicker({
      key: open.list, title: words.title, searchLabel: words.search, placeholder: words.placeholder, nothing: words.nothing, what: words.what, which: words.which,
      groups, first, chosen: open.chosen,
      choose(id) {
        open.chosen = id;
        // The object is shown in the 3D view while its verb is chosen.
        if (id.startsWith('e:') && host.selected() !== id.slice(2)) { lastSelected = id.slice(2); host.select(id.slice(2)); }
      },
      close() { picker = undefined; pipette = undefined; focusAfter = back; renderCard(); },
      report: text => host.report(text),
      point: { on: pointing, run() {
        if (pointing) { pipette = undefined; renderCard(); return host.report('Désignation annulée.'); }
        pipette = { key: 'picker', apply(id) {
          if (!groups.some(group => group.items.some(item => item.id === `e:${id}`))) return false;
          openPicker(open.list, open.at, open.swap, `e:${id}`);
          return true;
        } };
        lastSelected = host.selected();
        renderCard();
        host.report('Cliquez l’objet voulu dans la vue 3D, le plan ou l’arborescence (Échap annule).');
      } },
    });
  }
  const statSubjects = (): Subjects => statIds.map(stat => [`s:${stat}`, PLAY_STATS[stat].label] as const);

  /** « Quand »: what the reaction waits for. */
  function triggerPicker(index: number, swap: boolean) {
    const take = (made: Trigger) => {
      picker = undefined;
      focusAfter = `when.${index}.event`;
      changeReaction(reaction => ({ ...reaction, when: swap ? reaction.when.map((item, at) => (at === index ? made : item)) : [...reaction.when, made] }));
      // « + Quand… faire… »: what launches it is said, what it does comes next.
      if (guided === draft?.id) { guided = undefined; openPicker('do', 0, true); }
    };
    const of = (subjects: Subjects, icon: IconName, family: string, hint?: string) => subjectItems(subjects, icon, family, triggerEvents, take, hint);
    const events = (entity: Room['entities'][number]) => objectTriggers(entity, room).map(choice => ({ key: choice.value, label: choice.label, act: () => take(choice.make()) }));
    const messages: PickItem = { id: 'msg', label: 'Un message', hint: 'envoyé par une réaction, un terminal, une IA', icon: 'send', family: 'message',
      options: () => [...new Set([...knownMessages(), 'signal'])].map(message => ({ key: message, label: `« ${message} » est envoyé`, act: () => take({ on: 'message', message }) })) };
    const starting = room?.floorPlan && roomAtPoint(room.floorPlan, ...room.spawn)?.id;
    return pickerNode({ title: swap ? 'Changer ce déclencheur' : 'Quand…', search: 'Chercher un déclencheur', placeholder: 'Bouton, début du niveau, minuterie…', nothing: 'Aucun déclencheur trouvé.', what: '1 · Quoi ?', which: '2 · Que se passe-t-il ?' }, [
      { id: 'object', label: 'Objets', icon: 'hand', items: objectItems(item => objectTriggers(item, room).length > 0, events) },
      ...(awaitedGroups().length ? [{ id: 'groups', label: 'Groupes d’objets', icon: 'group' as const, items: awaitedGroups().map((group): PickItem => ({ id: `g:${group.id}`, label: group.label, hint: 'un des objets, ou tous', icon: 'group', family: 'object',
        options: () => groupTriggers(room!, group).flatMap(choice => {
          const one = choice.make();
          return [{ key: choice.value, made: one }, ...(canAwaitAll(one) && group.members.length > 1 ? [{ key: `${choice.value}:all`, made: { ...one, all: true } as Trigger }] : [])]
            .map(({ key, made }) => ({ key, label: triggerText(room!, made), act: () => take(made) }));
        }) })) }] : []),
      { id: 'room', label: 'Pièces', icon: 'plan', items: [...room?.floorPlan?.rooms ?? []].sort((a, b) => (a.storey ?? 0) - (b.storey ?? 0)).map(place => ({ id: `room:${place.id}`, label: place.label, icon: 'plan' as IconName, family: 'level',
        hint: starting === place.id ? 'R-01 y commence : préférez « Le niveau commence »' : 'R-01 y entre, en sort',
        options: () => ([['turns-on', `R-01 entre dans « ${place.label} »`], ['turns-off', `R-01 sort de « ${place.label} »`]] as const).map(([on, label]) => ({ key: on, label, act: () => {
          // The zone that watches the room comes with the trigger, in the same step of undo (docs/219).
          const watch = zoneWatching(room!, place.id);
          if (!watch) return;
          if (watch.made) room = { ...room!, entities: [...room!.entities, watch.zone] };
          take({ on, entity: watch.zone.id });
        } })) })) },
      { id: 'level', label: 'Niveau et temps', icon: 'clock', items: [...of([['level', 'Le niveau']], 'flag', 'level', 'commence, est résolu'), ...of([['time', 'Le temps qui passe']], 'clock', 'time'), ...of([['cond', 'Une condition']], 'filter', 'level', 'plusieurs états réunis deviennent vrais')] },
      { id: 'message', label: 'Messages', icon: 'send', items: [messages] },
      { id: 'memory', label: 'Mémoires', icon: 'memory', items: of(memoryOptions(), 'memory', 'memory') },
      { id: 'ai', label: 'Les IA', icon: 'terminal', items: [...of(aiCastIds.map(who => [`z:${who}`, aiCast[who].name] as const), 'terminal', 'terminal', 'humeur, affection'), ...of(terminalOptions(), 'terminal', 'terminal', 'terminal')] },
      { id: 'clip', label: 'Animations', icon: 'film', items: of(clipOptions(), 'film', 'clip', 'commence, se termine') },
      { id: 'target', label: 'Décor (cible du laser)', icon: 'hand', items: of(targets().map(item => [`e:${item.id}`, item.label] as const), 'hand', 'object') },
      { id: 'stat', label: 'Statistiques de la partie', icon: 'sliders', items: of(statSubjects(), 'sliders', 'level') },
    ], swap ? `when.${index}.subject` : 'when.add');
  }
  /** « Seulement si », « Attendre que », « Si »: a state that is read. `take` adds it, or puts it in the place of the one shown. */
  function termPicker(key: string, index: number, swap: boolean, nested: boolean, take: (made: Term) => void, current?: Term) {
    const put = (made: Term) => { picker = undefined; focusAfter = `${key}.${index}.is`; take(made); };
    const of = (subjects: Subjects, icon: IconName, family: string, hint?: string) => subjectItems(subjects, icon, family, subject => termChoices(subject, subject === 'group' ? current : undefined), put, hint);
    return pickerNode({ title: swap ? 'Changer cette condition' : 'Seulement si…', search: 'Chercher une condition', placeholder: 'Porte ouverte, compteur, humeur…', nothing: 'Aucune condition trouvée.', what: '1 · Que lire ?', which: '2 · Dans quel état ?' }, [
      { id: 'object', label: 'Objets', icon: 'hand', items: objectItems(item => objectTerms(item).length > 0, entity => objectTerms(entity).map(choice => ({ key: choice.value, label: choice.label, act: () => put(choice.make()) }))) },
      ...(readGroups().length ? [{ id: 'groups', label: 'Groupes d’objets', icon: 'group' as const, items: readGroups().map((group): PickItem => ({ id: `g:${group.id}`, label: group.label, hint: 'tous les objets, ou un seul', icon: 'group', family: 'object',
        options: () => groupTerms(room!, group).flatMap(choice => {
          const every = choice.make();
          const { all: _all, ...one } = every as ObjectTerm;
          void _all;
          return [{ key: choice.value, made: every }, ...(group.members.length > 1 ? [{ key: `${choice.value}:one`, made: one as Term }] : [])].map(({ key, made }) => ({ key, label: termText(room!, made), act: () => put(made) }));
        }) })) }] : []),
      { id: 'memory', label: 'Mémoires', icon: 'memory', items: of(memoryOptions(), 'memory', 'memory') },
      { id: 'combine', label: 'R-01 et calculs', icon: 'robot', items: [...of([['robot', 'R-01']], 'robot', 'robot', 'forme, lampe, bras'), ...of([['values', 'Deux valeurs comparées']], 'sliders', 'memory', 'compteur, statistique, hasard…'), ...(nested ? [] : of([['group', 'Un groupe de conditions']], 'branch', 'control', 'mélanger « et » et « ou »'))] },
      { id: 'ai', label: 'Les IA', icon: 'terminal', items: aiCastIds.flatMap(who => of(castTermOptions(who), 'terminal', 'terminal')) },
      { id: 'player', label: 'Le joueur', icon: 'flag', items: [...of(statSubjects(), 'sliders', 'level', 'dans cette partie'), ...of([...historyTermCounters.map(counter => [`h:${counter}`, `Nombre de ${historyTermWords[counter]}`] as const), ['h:ending', 'Fin de la partie précédente']], 'flag', 'level', 'dans ses parties de ce niveau')] },
      { id: 'clip', label: 'Animations', icon: 'film', items: of(clipOptions(), 'film', 'clip', 'en cours, terminée') },
    ], swap ? `${key}.${index}.subject` : `${key}.add`);
  }

  /** « Faire »: an action goes at `at`, or takes the place of the one there (`swap`). */
  function stepPicker(path: ListPath, at: number, count: number, swap: boolean) {
    const key = listKey(path);
    const add = (picked: Step, name: string) => {
      picker = undefined;
      // What an AI says is written next: its field takes the keyboard.
      const field = picked.do === 'zia' ? 'text' : 'subject';
      if (swap) {
        focusAfter = `${key}.${at}.${field}`;
        changeSteps(path, list => list.map((item, index) => (index === at ? keepTiming(item, picked) : item)), `Action changée en « ${name} » (Ctrl+Z pour revenir).`);
        return;
      }
      // « + action à t s »: placed at that instant (with the group there, or after it).
      const step = placeAt !== undefined && !path.length && draft ? { ...picked, ...timingAt(draft.do, placeAt, room?.motions ?? []) } as Step : picked;
      placeAt = undefined;
      focusAfter = `${key}.${at}.${field}`;
      // LIENS-6: the « Attendre 1 s » a new reaction starts with only holds the place of its first action.
      const held = !path.length && draft !== undefined && placeholders.delete(draft.id) && count === 1 && isPlaceholder(draft.do[0]!);
      if (held) focusAfter = `${key}.0.${field}`;
      changeSteps(path, list => (held ? [step] : [...list.slice(0, at), step, ...list.slice(at)]), `Action « ${name} » ajoutée (Ctrl+Z pour revenir).`);
    };
    const option = (group: string | undefined, name: string, optionKey: string, step: Step): PickOption => ({ key: optionKey, label: name, ...(group ? { group } : {}), act: () => add(step, name) });
    const verbs = (subject: string) => () => stepVerbs(subject).map(([value, text, make]) => option(undefined, text, value, make()));
    /** All an object can be told: its own orders, then the movements and the camera on it. */
    const orders = (entity: Room['entities'][number]) => {
      const own = objectActions(room!, entity).map(choice => option(undefined, choice.label, choice.value, choice.make()));
      const others = pickGroups.filter(group => group.id === 'motion' || group.id === 'robot').flatMap(group => group.picks.flatMap(pick => {
        const made = isMotionPick(pick.id) ? motionStep(room!, pick.id, entity.id) : undefined;
        return made && !('refusal' in made) && 'entity' in made && made.entity === entity.id ? [option(group.label, pick.label, pick.id, made)] : [];
      }));
      return [...own, ...others];
    };
    const special: Readonly<Record<string, Partial<PickItem>>> = {
      sound: { short: 'Son', options: () => animationCues.map(cue => option(undefined, cueLabels[cue], cue, { do: 'sound', cue })) },
      robot: { short: 'Robot R-01', options: () => robotVerbs.filter(verb => (verb !== 'gesture' || room!.animations?.gestures?.length) && (verb !== 'interact' || room!.entities.length)).map(verb => option(undefined, robotActionLabels[verb], verb, { do: 'robot', action: robotDefault(verb, room!) })) },
      'robot-mode': { short: 'Mode', options: () => lockableModes().flatMap(mode => robotModeOps.map(op => option(undefined, `${robotModeOpLabels[op]} · ${robotModeLabels[mode]}`, `${mode}:${op}`, { do: 'robot-mode', mode, op }))) },
      capability: { short: 'Capacité', options: () => capabilityCatalog.map(item => option(undefined, item.label, item.id, { do: 'capability', capability: item.id, op: CAPABILITY_ORDER[0]! })),
        searched: () => capabilityCatalog.flatMap(item => opsOffered(item.id).map(op => option(undefined, `${capabilityOpLabels[op]} · ${item.label}`, `${item.id}:${op}`, { do: 'capability', capability: item.id, op }))) },
    };
    const depth = depthOf(path);
    const groups: PickGroup[] = pickGroups.map(group => ({ id: group.id, label: group.label, icon: group.icon, items: [
      ...group.picks.flatMap((pick): PickItem[] => {
        // One line for each memory, animation and terminal; the general entry says why there is none.
        const each = pick.id === 'memory' ? memoryOptions() : pick.id === 'clip' ? clipOptions() : pick.id === 'terminal' ? terminalOptions() : [];
        if (each.length) return each.map(([id, text]) => ({ id, label: text, hint: pick.hint, icon: pick.icon, family: pick.family, options: verbs(id) }));
        // No memory to change yet: choosing the action makes the counter too, in the same step of undo.
        if ((pick.id === 'memory' || pick.id === 'calc') && !memories().some(item => item.kind === 'counter' || pick.id === 'memory')) {
          return [{ id: pick.id, label: pick.label, hint: 'crée aussi un compteur, à nommer ensuite', icon: pick.icon, family: pick.family, act() {
            const memory = newCounter();
            room = { ...room!, memories: [...memories(), memory] };
            add(pick.id === 'calc' ? subjectStep('calc')! : { do: 'add-memory', memory: memory.id, value: 1 }, pick.label);
          } }];
        }
        // No conversation yet: a first one is made with the action, to be drawn in « ZIA » (docs/200).
        if (pick.id === 'dialogue' && !room?.dialogues?.length) {
          return [{ id: pick.id, label: pick.label, hint: 'en crée un premier, à écrire ensuite dans l’onglet ZIA', icon: pick.icon, family: pick.family, act() {
            const made = dialogueFromTemplate(room!, 'bonjour')!;
            room = { ...room!, dialogues: [made] };
            add({ do: 'dialogue', dialogue: made.id }, pick.label);
          } }];
        }
        const refusal = pickRefusal(pick.id, depth);
        return [{ id: pick.id, label: pick.label, hint: pick.hint, icon: pick.icon, family: pick.family, refusal,
          ...(special[pick.id] ?? { act: () => { const step = subjectStep(pick.id); if (step) add(step, pick.label); } }) }];
      })] }));
    const picked = selectedObject();
    const order = picked && objectActions(room!, picked)[0];
    return pickerNode({ title: swap ? 'Changer cette action' : at < count ? `Insérer en position ${at + 1}` : 'Ajouter une action', search: 'Chercher une action', placeholder: 'Ouvrir porte, son, attendre…', nothing: 'Aucune action trouvée.', what: '1 · Quoi ?', which: '2 · Que fait-il ?' },
      [{ id: 'object', label: 'Objets', icon: 'hand', items: objectItems(item => objectActions(room!, item).length > 0, orders) },
        ...(groupOptions().length ? [{ id: 'groups', label: 'Groupes d’objets', icon: 'group' as const, items: groupOptions().map(([id, text]): PickItem => ({ id, label: text, hint: 'tous ses objets au même instant', icon: 'group', family: 'object', options: verbs(id) })) }] : []), ...groups],
      swap ? `${key}.${at}.subject` : `${key}.add`,
      picked && order ? { id: 'selected', label: `${order.label} « ${picked.label} »`, hint: 'l’objet sélectionné dans la vue', icon: 'pointer', family: 'object', act: () => add(order.make(), order.label) } : undefined);
  }

  /** The list of actions at `path`, numbered, with « + action » (and its menu when open). */
  function stepsBox(path: ListPath, steps: readonly Step[], now: string | undefined) {
    const key = listKey(path);
    const box = el('ol', { class: 'rx-steps', 'data-depth': String(depthOf(path)), 'data-list': key });
    steps.forEach((step, index) => {
      if (pickerAt(key, index)) box.append(stepPicker(path, index, steps.length, false));
      box.append(stepRow(path, step, index, steps.length, now));
      if (pickerAt(key, index, true)) box.append(stepPicker(path, index, steps.length, true));
    });
    if (picker?.list === key && !picker.swap && picker.at >= steps.length) box.append(stepPicker(path, steps.length, steps.length, false));
    const add = el('li', { class: 'rx-step-add' });
    add.append(button('+ action', { class: 'rx-add', 'data-key': `${key}.add`, 'aria-haspopup': 'menu', 'aria-expanded': String(picker?.list === key), title: 'Ajouter une action : un objet, attendre, répéter, un message…' }, () => {
      openPicker(key, steps.length);
    }));
    if (copied?.length && editing()) {
      const many = copied.length > 1 ? `${copied.length} actions` : 'l’action';
      add.append(button(`Coller ${many}`, { class: 'rx-add rx-paste', 'data-key': `${key}.paste`, title: 'Coller à la fin de cette liste les actions copiées (Ctrl+V sur une action : en dessous d’elle)' }, () => pasteSteps(path, steps.length)));
    }
    box.append(add);
    return box;
  }
  /** Pastes the copied actions in the list at `path`, at `at`. */
  function pasteSteps(path: ListPath, at: number) {
    if (!copied?.length) return host.report('Rien à coller : copiez d’abord une action (Ctrl+C) ou « Copier les actions ».');
    const steps = structuredClone(copied);
    let full = false;
    changeSteps(path, items => {
      if (items.length + steps.length > REACTION_LIMITS.steps) { full = true; return items; }
      return [...items.slice(0, at), ...steps, ...items.slice(at)];
    }, `${steps.length > 1 ? `${steps.length} actions collées` : 'Action collée'} (Ctrl+Z pour revenir).`);
    if (full) host.report(`Une liste a au plus ${REACTION_LIMITS.steps} actions.`);
  }
  function copySteps(steps: readonly Step[]) {
    copied = structuredClone([...steps]);
    host.report(`${steps.length > 1 ? `${steps.length} actions copiées` : 'Action copiée'} : « Coller » sous chaque liste d’actions, ou Ctrl+V sur une action.`);
    renderCard();
  }
  function stepRow(path: ListPath, step: Step, index: number, count: number, now: string | undefined) {
    // The reaction as stored (the arrival is read from it), when the card is valid.
    const shownReaction = draft && !issue ? reactions().find(item => item.id === draft!.id) : undefined;
    const list = listKey(path);
    const key = `${list}.${index}`;
    const put = (next: Step) => changeSteps(path, items => items.map((item, at) => (at === index ? next : item)));
    const family = stepFamily(step);
    const row = el('li', { class: 'rx-step', 'data-rx-step': key, 'data-family': family, ...(key === now ? { 'data-now': '' } : {}) });
    const line = el('div', { class: 'rx-row' });
    const subject = stepSubject(step);
    const depth = depthOf(path);
    const control = depth < REACTION_LIMITS.depth ? [['repeat', 'Répéter…'], ['if', 'Si… sinon…'], ['choose', 'Choisir parmi des cas…']] as const : [];
    // The handle: drag the action to another place of the same list.
    const grip = el('span', { class: 'rx-grip', title: 'Glisser pour déplacer (ou Alt+↑ / Alt+↓)', 'aria-hidden': 'true' }, iconNode('grip'));
    grip.onpointerdown = () => { if (editing()) row.draggable = true; };
    // When it starts (docs/46 § 6.2): after the action above (↓) or with it (⇉), a click turns it.
    const withAbove = step.start === 'with';
    const start = button(withAbove ? '⇉' : '↓', { class: 'rx-start', 'data-key': `${key}.start`, 'aria-pressed': String(withAbove),
      'aria-label': withAbove ? 'Part avec l’action du dessus (cliquer : après elle)' : 'Part après l’action du dessus (cliquer : avec elle)',
      title: withAbove ? 'Part en même temps que l’action du dessus — cliquer pour attendre qu’elle finisse' : 'Part quand l’action du dessus est finie — cliquer pour partir en même temps' },
    () => put(withStart(step, withAbove ? 'after' : 'with')));
    if (step.start === 'with') row.dataset.start = 'with';
    line.append(start, grip, el('span', { class: 'rx-num', text: String(index + 1) }), glyph(stepIcons[family], family, stepFamilyNames[family]));
    line.append(opensPicker(select(`${key}.subject`, [
      { group: 'Objets', options: objectOptions(item => objectActions(room!, item).length > 0) },
      { group: 'Groupes d’objets', options: groupOptions() },
      { group: 'Temps', options: [['wait', 'Attendre'], ['wait-until', 'Attendre que…']] },
      { group: 'Mémoires', options: memoryOptions() },
      { group: 'Animations', options: clipOptions() },
      ...motionSubjectGroups,
      { group: 'Sons et textes', options: [['sound', 'Jouer un son'], ['say', 'Afficher un message au joueur'], ['scores', 'Afficher les scores'], ['lose', 'Faire perdre la partie']] },
      { group: 'Capacités du robot', options: capabilityCatalog.map(item => [`k:${item.id}`, item.label] as const) },
      { group: 'Formes du robot', options: lockableModes().map(mode => [`r:${mode}`, robotModeLabels[mode]] as const) },
      { group: 'Messages', options: [['send', 'Envoyer un message']] },
      { group: 'Les IA', options: [['zia', 'Une IA écrit'], ['zia-network', 'Réseau de ZIA'], ...(room?.dialogues?.length || step.do === 'dialogue' ? [['dialogue', 'Lancer un dialogue'] as const] : []), ...terminalOptions()] },
      { group: 'Déroulement', options: [...control, ['call', 'Lancer une réaction'], ['stop-reaction', 'Arrêter une réaction']] },
    ], subject, value => {
      const next = subjectStep(value, 'entity' in step ? step.entity : host.selected());
      // The start and the delay stay with the line when its action changes.
      if (next) put(keepTiming(step, next));
      else if (room && isMotionPick(value)) { const made = motionStep(room, value, host.selected()); host.report('refusal' in made ? `Impossible : ${made.refusal}.` : ''); }
      else { const refusal = pickRefusal(value, depth); host.report(refusal ? `Impossible : ${refusal}.` : 'Rien à lire dans le niveau pour une condition : posez un capteur ou créez une mémoire.'); renderCard(); }
    }, 'Action'), list, index));
    if ('entity' in step && family === 'object') line.append(pipetteButton(`${key}.subject`, id => {
      const entity = entityOf(id);
      if (!entity || !room) return false;
      const verbs = objectActions(room, leadOfBelt(room, entity) ?? entity);
      const same = verbs.find(choice => choice.value === actionKey(step)) ?? verbs[0];
      if (!same) {
        const held = linkedInputs(room, entity);
        host.report(held.length ? `« ${entity.label} » suit déjà un fil du câblage avancé : une entrée a un seul maître.` : `« ${entity.label} » ne se commande pas.`);
        return false;
      }
      put(same.make());
      return true;
    }));
    const verbs = stepVerbs(subject);
    if (verbs.length) line.append(select(`${key}.verb`, verbs.map(([value, text]) => [value, text] as const), verbKey(step), value => { const made = verbs.find(([item]) => item === value); if (made) put(keepTargets(step, made[2]())); }, 'Verbe'));
    // A number written, or read elsewhere when the action is done (`from`, lot ORCH-M).
    const from = (written: number, write: (value: number) => Step, name: string, label: string, bounds: { min?: number; max?: number; step?: number } = {}) => {
      const stepped = step as Extract<Step, { from?: unknown }>;
      return valueField({ room: room!, params: draft?.params, key: `${key}.${name}`, value: stepped.from ?? written, literal: written, label, ...bounds, folded: stepped.from === undefined,
        set: value => put(typeof value === 'number' ? without(write(value) as typeof stepped, 'from') as Step : { ...stepped, from: value }) });
    };
    switch (step.do) {
      case 'set-number': line.append(...from(step.value, value => ({ ...step, value }), 'value', 'Valeur')); break;
      case 'wait': line.append(...from(step.seconds, seconds => ({ ...step, seconds }), 'seconds', 'Secondes', { min: 0.05, max: REACTION_LIMITS.wait, step: 0.1 }), ' s'); break;
      case 'calc': {
        line.append('= ', ...valueField({ room: room!, params: draft?.params, key: `${key}.a`, value: step.a, set: a => put({ ...step, a }), label: 'Première valeur' }));
        line.append(select(`${key}.op`, [['', 'tel quel'], ...calcOps.map(op => [op, calcSigns[op]] as const)], step.op ?? '', op => put(op ? { ...step, op: op as CalcOp, b: step.b ?? 1 } : without(without(step, 'op'), 'b') as Step), 'Opération'));
        if (step.op && step.b !== undefined) line.append(...valueField({ room: room!, params: draft?.params, key: `${key}.b`, value: step.b, set: b => put({ ...step, b }), label: 'Seconde valeur' }));
        break;
      }
      case 'call': {
        const args = callArgs(room!, key, step, draft?.params, put);
        line.append(select(`${key}.reaction`, reactions().filter(item => item.id !== draft?.id || item.id === step.reaction).map(item => [item.id, `« ${item.label} »${item.when.length ? '' : ' (bloc)'}`] as const), step.reaction, reaction => put({ ...without(step, 'with'), reaction } as Step), 'Réaction lancée'));
        const wait = el('input', { type: 'checkbox', 'data-key': `${key}.wait` });
        wait.checked = step.wait === true;
        wait.onchange = () => put(wait.checked ? { ...step, wait: true } : without(step, 'wait') as Step);
        line.append(el('label', { class: 'rx-check', title: 'L’action suivante part quand elle est finie' }, wait, 'attendre sa fin'),
          button('Ouvrir', { class: 'rx-add', 'data-key': `${key}.open`, title: 'Ouvrir la fiche de cette réaction' }, () => choose({ kind: 'reaction', id: step.reaction })));
        if (args) line.append(args);
        break;
      }
      case 'choose':
        line.append(select(`${key}.by`, chooseModes.map(by => [by, chooseNames[by]] as const), step.by, by => put({ ...step, by: by as ChooseMode,
          cases: by === 'first' ? step.cases.map(item => ({ ...item, if: item.if ?? { mode: 'all', terms: [defaultTerm() ?? valuesTerm()] } })) : step.cases.map(item => without(item, 'if')),
          ...(by === 'first' ? {} : { else: undefined }) }), 'Lequel'));
        break;
      case 'sound': line.append(select(`${key}.cue`, animationCues.map(cue => [cue, cueLabels[cue]] as const), step.cue, cue => put({ ...step, cue: cue as (typeof animationCues)[number] }), 'Son')); break;
      case 'say':
        line.append(...liveField(`${key}.text`, step.text, text => { if (text) put({ ...step, text }); }, 'Texte affiché', 200));
        line.append(numberField(`${key}.seconds`, step.seconds, seconds => put({ ...step, seconds }), { min: 0.5, max: 30, step: 0.5, label: 'Durée' }), ' s');
        break;
      case 'scores': {
        // Lot Z-13: which score board comes on (every one by default).
        const boards = (room?.entities ?? []).filter(item => item.screen?.show === 'scores');
        line.append(select(`${key}.board`, [['', boards.length ? 'chaque tableau' : 'chaque tableau (aucun posé : un écran réglé sur « Le tableau des scores de la partie »)'], ...boards.map(item => [item.id, `« ${item.label} »`] as const)], step.board ?? '',
          value => put(value ? { do: 'scores', board: value } : { do: 'scores' }), 'Tableau'));
        break;
      }
      case 'lose': line.append(...liveField(`${key}.text`, step.text ?? '', text => put(text ? { ...step, text } : without(step, 'text')), 'Raison affichée', 80)); break;
      case 'dialogue': line.append(select(`${key}.dialogue`, (room?.dialogues ?? []).map(item => [item.id, item.label] as const), step.dialogue, dialogue => put({ ...step, dialogue }), 'Dialogue'));
        if (host.openDialogue) line.append(button('Écrire dans ZIA', { 'data-rx-open-dialogue': '', title: 'Ouvrir cette conversation dans l’onglet ZIA' }, () => host.openDialogue!(step.dialogue)));
        break;
      case 'clerk':
        line.append(textField(`${key}.text`, step.text ?? '', typed => {
          // Its display has capitals without accents only.
          const text = typed.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 -]/g, ' ').trim();
          if (text || step.gesture) put(text ? { ...step, text } : without(step, 'text') as Step);
        }, { label: 'Afficheur (12 caractères)', max: CLERK_DISPLAY }));
        line.append(numberField(`${key}.seconds`, step.seconds ?? (step.gesture ? CLERK_GESTURES[step.gesture].seconds : 3), seconds => put({ ...step, seconds }), { min: 0.5, max: 60, step: 0.5, label: 'Durée' }), ' s');
        break;
      case 'courier': {
        // ROBOTS-3: the crate and where it goes; left out, those of the robot's sheet.
        const robot = step.order === 'carry' ? room?.entities.find(item => item.id === step.entity) : undefined;
        if (!robot?.courier || !room) break;
        const { load, to } = robot.courier, name = (id: string) => room!.entities.find(item => item.id === id)?.label ?? id;
        const crates = carriable(robot, room.entities).filter(item => item.id !== load);
        line.append(select(`${key}.load`, [...(load ? [['', `« ${name(load)} » (sa fiche)`] as const] : []), ...crates.map(item => [item.id, `« ${item.label} »`] as const)], step.load === load ? '' : step.load ?? '',
          chosen => put(chosen ? { ...step, load: chosen } : without(step, 'load') as Step), 'Caisse'));
        const crate = step.load ?? load, sheet = crate === load && to !== undefined;
        line.append(select(`${key}.to`, [['', sheet ? `${placeWords(crate, to, room.entities)} (sa fiche)` : 'la garde sur lui'], ...carryPlaces(robot.id, crate, room.entities)], step.to ?? '',
          chosen => put(chosen ? { ...step, to: chosen } : without(step, 'to') as Step), 'Où la déposer'));
        break;
      }
      case 'place-block':
        line.append(select(`${key}.at`, [['', 'à sa place'], ...(room?.entities ?? []).filter(item => item.id !== step.entity)
          // What the author placed first, the walls and lamps of the plan last.
          .sort((a, b) => Number(a.id.startsWith('plan-')) - Number(b.id.startsWith('plan-'))).map(item => [item.id, `au pied de « ${item.label} »`] as const)], step.at ?? '',
          at => put(at ? { ...step, at } : without(step, 'at') as Step), 'Où'));
        break;
      case 'send': line.append(textField(`${key}.message`, step.message, text => put({ ...step, message: toId(text) }), { label: 'Nom du message', list: 'rx-messages', max: 60 })); break;
      case 'terminal': {
        const program = terminals().find(item => item.id === step.terminal);
        const targets = program ? terminalTargets(program, step.op) : undefined;
        if (targets) line.append(select(`${key}.target`, targets.map(target => [target, target] as const), step.target ?? targets[0] ?? '', target => put({ ...step, target }), 'Lequel'));
        if (step.op === 'face') line.append(select(`${key}.text`, faceIds.map(face => [face, face] as const), step.text ?? 'neutral', text => put({ ...step, text }), 'Expression'));
        else if (step.op === 'mode') line.append(select(`${key}.text`, terminalModes.map(mode => [mode, terminalModeWords[mode]] as const), step.text ?? 'command', text => put({ ...step, text }), 'Mode'));
        else if (step.op === 'say' || step.op === 'append' || step.op === 'image' || step.op === 'set-var') {
          line.append(textField(`${key}.text`, step.text ?? '', text => put(text ? { ...step, text } : without(step, 'text')),
            { label: step.op === 'image' ? 'Image (img-… ou tex-…)' : step.op === 'set-var' ? 'Valeur' : 'Texte du terminal', max: 400 }));
        }
        break;
      }
      case 'add-memory': line.append(numberField(`${key}.value`, Math.abs(step.value), value => put({ ...step, value: (step.value < 0 ? -1 : 1) * Math.abs(value) }), { min: 0, step: 1, label: 'Combien' })); break;
      case 'set-memory': {
        const memory = memories().find(item => item.id === step.memory);
        if (memory?.kind === 'steps') line.append(select(`${key}.step`, memory.values.map(name => [name, name] as const), String(step.value), value => put({ ...step, value }), 'Étape'));
        else if (memory?.kind === 'counter') line.append(numberField(`${key}.value`, Number(step.value), value => put({ ...step, value: Math.round(value) }), { min: memory.min, max: memory.max, step: 1, label: 'Valeur' }));
        break;
      }
      case 'repeat': {
        const forever = step.times === 'forever';
        if (!forever) line.append(numberField(`${key}.times`, step.times as number, times => put({ ...step, times: Math.max(1, Math.min(99, Math.round(times))) }), { min: 1, max: 99, step: 1, label: 'Nombre de fois' }), ' fois');
        const box = el('input', { type: 'checkbox', 'data-key': `${key}.forever` });
        box.checked = forever;
        box.onchange = () => put({ ...step, times: box.checked ? 'forever' : 2 });
        line.append(el('label', { class: 'rx-check' }, box, 'sans fin'));
        break;
      }
      case 'stop-reaction': {
        const self = draft?.id ?? '';
        line.append(select(`${key}.reaction`, [['', 'cette réaction'], ...reactions().filter(item => item.id !== self).map(item => [item.id, `« ${item.label} »`] as const)], step.reaction ?? '',
          value => put(value ? { do: 'stop-reaction', reaction: value } : { do: 'stop-reaction' }), 'Réaction'));
        break;
      }
      default: break;
    }
    const targets = room && targetsField(room, key, step, REACTION_LIMITS.also, put, {
      open: id => choose({ kind: 'group', id }),
      make: members => {
        const reaction = draft!;
        makeGroup(members, (made, id) => ({ ...made, reactions: reactions().map(item => (item.id === reaction.id
          ? { ...reaction, do: editList(reaction.do, path, items => items.map((other, at) => (at === index ? givenTo(step as GroupStep, members, id) : other))) } : item)) }));
      },
    });
    if (targets) line.append(targets);
    const fields = room ? motionFields({
      room, key, put, report: text => host.report(text), pipette: pipetteButton,
      posing: step.do === 'animate' ? posingFor(path, index) : undefined,
      arrival: editing() && shownReaction && (step.do === 'animate' || step.do === 'motion') ? arrivalFor(path, index, shownReaction) : undefined,
    }, step) : undefined;
    if (fields) line.append(...fields.inline);
    if (step.start === 'with' || step.delay) {
      line.append(el('span', { class: 'rx-delay' }, step.start === 'with' ? ' +' : ' après ', numberField(`${key}.delay`, step.delay ?? 0, delay => put(withDelay(step, delay >= 0.05 ? Math.min(600, delay) : undefined)),
        { min: 0, max: 600, step: 0.1, label: 'Décalage (s)' }), ' s'));
    }
    const tools = el('span', { class: 'rx-tools' });
    const move = (by: number) => changeSteps(path, items => moved(items, index, index + by));
    // Bridges (docs/46 § 6.7, § 6.9): a mouvement saved under a name or refined in « Animer »; an animation of keys back to an action.
    if (step.do === 'animate' && room) {
      tools.append(iconButton('record', 'Enregistrer comme mouvement (rejouable sur d’autres objets)', { 'data-key': `${key}.save-motion` }, () => {
        const made = saveAsMotion(room!, step);
        if ('refusal' in made) return host.report(`Impossible : ${made.refusal}.`);
        const reaction = draft!;
        save({ ...room!, motions: [...(room!.motions ?? []), made.motion], reactions: reactions().map(item => (item.id === reaction.id ? { ...reaction, do: editList(reaction.do, path, items => items.map((item, at) => (at === index ? made.played : item))) } : item)) },
          `Mouvement « ${made.motion.label} » enregistré : la ligne le joue ; renommez-le dans l’onglet « Mouvements » (Ctrl+Z pour revenir).`);
      }),
      iconButton('film', 'Affiner dans « Animer » (courbes, clés intermédiaires, plusieurs objets)', { 'data-key': `${key}.refine` }, () => {
        if (count >= REACTION_LIMITS.steps) return host.report(`Une liste a au plus ${REACTION_LIMITS.steps} actions.`);
        const reaction = draft!;
        const made = refineInAnimer(room!, reaction, step);
        save({ ...room!, animations: made.animations, reactions: reactions().map(item => (item.id === reaction.id ? { ...reaction, do: editList(reaction.do, path, items => [...items.slice(0, index), ...made.played, ...items.slice(index + 1)]) } : item)) },
          `Le mouvement est devenu l’animation « ${made.clip} » : ouvrez « Animer » pour l’affiner ; la réaction la joue et attend sa fin (Ctrl+Z pour revenir).`);
      }));
    }
    if (step.do === 'play' && room) {
      const simplified = simplifyPlay(room, editListAt(path), index);
      tools.append(iconButton('edit', 'refusal' in simplified ? `Simplifier en action : impossible, ${simplified.refusal}` : 'Simplifier en action « Animer » (mêmes clés, réglées dans la fiche)',
        { 'data-key': `${key}.simplify`, ...('refusal' in simplified ? { 'aria-disabled': 'true' } : {}) }, () => {
          if ('refusal' in simplified) return host.report(`Simplifier : impossible, ${simplified.refusal}.`);
          changeSteps(path, () => simplified.steps, 'L’animation est jouée par une action « Animer » aux mêmes clés ; l’animation reste dans « Animer » (Ctrl+Z pour revenir).');
        }));
    }
    tools.append(
      iconButton('up', 'Monter (Alt+↑)', { 'data-key': `${key}.up`, ...(index === 0 ? { disabled: '' } : {}) }, () => move(-1)),
      iconButton('down', 'Descendre (Alt+↓)', { 'data-key': `${key}.down`, ...(index === count - 1 ? { disabled: '' } : {}) }, () => move(1)),
      iconButton('plus', 'Insérer une action en dessous', { 'data-key': `${key}.insert` }, () => {
        openPicker(list, index + 1);
      }),
      iconButton('copy', 'Dupliquer cette action', { 'data-key': `${key}.duplicate`, ...(count >= REACTION_LIMITS.steps ? { disabled: '' } : {}) }, () => {
        focusAfter = `${list}.${index + 1}.subject`;
        changeSteps(path, items => [...items.slice(0, index + 1), structuredClone(items[index]!), ...items.slice(index + 1)], 'Action dupliquée (Ctrl+Z pour revenir).');
      }),
      iconButton('trash', 'Retirer cette action', { class: 'rx-icon-button rx-remove', 'data-key': `${key}.remove` }, () => {
        if (count === 1 && !path.length) return host.report('Une réaction fait au moins une action.');
        if (count === 1) return host.report('Ce bloc garde au moins une action : retirez plutôt le bloc lui-même.');
        changeSteps(path, items => items.filter((_, at) => at !== index), 'Action retirée (Ctrl+Z pour revenir).');
      }),
    );
    line.append(tools);
    line.onkeydown = event => {
      const ctrl = event.ctrlKey || event.metaKey;
      const typing = event.target instanceof HTMLElement && event.target.closest('input, textarea, select');
      if (ctrl && !typing && (event.key.toLowerCase() === 'c' || event.key.toLowerCase() === 'v')) {
        event.preventDefault();
        event.stopPropagation();
        if (event.key.toLowerCase() === 'c') copySteps([step]); else pasteSteps(path, index + 1);
        return;
      }
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
      const by = event.key === 'ArrowUp' ? -1 : 1;
      if (index + by < 0 || index + by >= count) return;
      event.preventDefault();
      focusAfter = `${list}.${index + by}.subject`;
      move(by);
    };
    // Dragging by the handle, within the same list: dropped before or after the action under the pointer.
    row.ondragstart = event => {
      event.stopPropagation();
      dragging = { list, index };
      event.dataTransfer?.setData('text/plain', key);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      row.dataset.dragging = '';
    };
    row.ondragend = () => { row.draggable = false; dragging = undefined; delete row.dataset.dragging; for (const item of card.querySelectorAll<HTMLElement>('[data-drop]')) delete item.dataset.drop; };
    row.ondragover = event => {
      if (!dragging || dragging.list !== list) return;
      event.preventDefault();
      event.stopPropagation();
      const box = row.getBoundingClientRect();
      row.dataset.drop = event.clientY < box.top + Math.min(box.height, 32) / 2 ? 'before' : 'after';
    };
    row.ondragleave = () => { delete row.dataset.drop; };
    row.ondrop = event => {
      if (!dragging || dragging.list !== list) return;
      event.preventDefault();
      event.stopPropagation();
      const after = row.dataset.drop === 'after';
      const from = dragging.index;
      const to = index + (after ? 1 : 0) - (from < index + (after ? 1 : 0) ? 1 : 0);
      dragging = undefined;
      if (to !== from) changeSteps(path, items => moved(items, from, to), 'Action déplacée (Ctrl+Z pour revenir).');
      else renderCard();
    };
    row.append(line);
    if (fields?.below.length) row.append(...fields.below);
    if (step.do === 'wait-until') row.append(conditionBox(`${key}.until`, step.until, until => { if (until) put({ ...step, until }); }, false));
    if (step.do === 'repeat') {
      row.append(stepsBox([...path, index, 'steps'], step.steps, now));
      if (step.until) {
        row.append(el('div', { class: 'rx-branch', text: 'jusqu’à ce que (lu avant chaque tour)' }),
          conditionBox(`${key}.until`, step.until, until => put(until ? { ...step, until } : without(step, 'until') as Step), true));
      } else row.append(button('+ jusqu’à ce que…', { class: 'rx-add rx-else', 'data-key': `${key}.until.add`, title: 'Arrêter de répéter dès qu’une condition est vraie' }, () => put({ ...step, until: { mode: 'all', terms: [defaultTerm() ?? valuesTerm()] } })));
    }
    if (step.do === 'choose') {
      const setCases = (cases: readonly ChooseCase[]) => put({ ...step, cases: [...cases] });
      step.cases.forEach((item, at) => {
        const head = el('div', { class: 'rx-branch', 'data-rx-case': String(at) }, `cas ${at + 1} `);
        if (step.cases.length > 1) head.append(iconButton('close', `Retirer le cas ${at + 1}`, { class: 'rx-icon-button rx-remove', 'data-key': `${key}.case-${at}.remove` }, () => setCases(step.cases.filter((_, other) => other !== at))));
        row.append(head);
        if (step.by === 'first' && item.if) row.append(conditionBox(`${key}.case-${at}.if`, item.if, condition => { if (condition) setCases(step.cases.map((other, place) => (place === at ? { ...other, if: condition } : other))); }, false));
        row.append(stepsBox([...path, index, `case-${at}`], item.steps, now));
      });
      if (step.cases.length < REACTION_LIMITS.cases) {
        row.append(button('+ cas', { class: 'rx-add rx-else', 'data-key': `${key}.case.add` }, () => setCases([...step.cases, {
          ...(step.by === 'first' ? { if: { mode: 'all' as const, terms: [defaultTerm() ?? valuesTerm()] } } : {}), steps: [{ do: 'wait', seconds: 1 }] }])));
      }
      if (step.by === 'first') row.append(...elseBox(step));
    }
    if (step.do === 'if') {
      row.append(conditionBox(`${key}.if`, step.if, condition => { if (condition) put({ ...step, if: condition }); }, false));
      row.append(el('div', { class: 'rx-branch', text: 'alors' }), stepsBox([...path, index, 'then'], step.then, now));
      row.append(...elseBox(step));
    }
    return row;
    /** « sinon », of « Si » and of « Choisir ». */
    function elseBox(step: Extract<Step, { else?: unknown }>): Node[] {
      if (step.else) {
        const head = el('div', { class: 'rx-branch' }, 'sinon ', iconButton('close', 'Retirer « sinon »', { class: 'rx-icon-button rx-remove', 'data-key': `${key}.else.remove` }, () => { const rest = without(step, 'else'); put(rest as Step); }));
        return [head, stepsBox([...path, index, 'else'], step.else, now)];
      }
      return [button('+ sinon', { class: 'rx-add rx-else', 'data-key': `${key}.else.add` }, () => put({ ...step, else: [{ do: 'wait', seconds: 1 }] }))];
    }
  }

  // ---- Rendering --------------------------------------------------------------------------------

  /** The sentence of a card: the objects it names are links that show them in the view. */
  function sentenceNode(reaction: Reaction) {
    const node = el('p', { class: 'rx-sentence', 'data-rx-sentence': '' });
    if (!room) return node;
    const byLabel = new Map(room.entities.map(item => [item.label, item.id]));
    for (const part of sentenceParts(reactionSentence(room, reaction))) {
      const id = part.name === undefined ? undefined : byLabel.get(part.name);
      if (id === undefined) { node.append(part.name === undefined ? part.text : el('span', { class: 'rx-name', text: part.text })); continue; }
      const link = el('span', { class: 'rx-name rx-object', role: 'link', tabindex: '0', title: 'Montrer cet objet dans la vue 3D', 'data-rx-object': id, text: part.text });
      const show = () => { pipette = undefined; host.select(id); };
      link.onclick = show;
      link.onkeydown = event => { if (event.key === 'Enter') show(); };
      node.append(link);
    }
    return node;
  }

  let focusAfter: string | undefined;
  function renderCard() {
    const active = document.activeElement instanceof HTMLElement && card.contains(document.activeElement) ? document.activeElement.dataset.key : undefined;
    const wanted = focusAfter ?? active;
    focusAfter = undefined;
    card.replaceChildren();
    jumps.hidden = !editing() || chosen?.kind !== 'reaction' || !draft;
    if (jumps.hidden) showList();
    host.shown?.(chosen?.kind === 'reaction' ? draft : undefined);
    if (!room) return;
    const motion = chosen?.kind === 'motion' ? room.motions?.find(item => item.id === chosen!.id) : undefined;
    if (motion) {
      card.append(motionCard(room, motion, editing(), {
        change: (next, what) => save({ ...room!, motions: (room!.motions ?? []).map(item => (item.id === next.id ? next : item)) }, what),
        remove: () => {
          const users = motionUsers(room!, motion.id);
          if (users.length) return host.report(`« ${motion.label} » est joué par ${users.map(item => `« ${item.reaction.label} »`).join(', ')} : retirez d’abord ces actions.`);
          const rest = (room!.motions ?? []).filter(item => item.id !== motion.id);
          const others = without(room!, 'motions');
          if (save((rest.length ? { ...others, motions: rest } : others) as Room, `Mouvement « ${motion.label} » supprimé (Ctrl+Z pour revenir).`)) choose(undefined);
        },
        open: id => choose({ kind: 'reaction', id }),
      }));
    } else if (chosen?.kind === 'group') {
      const group = room.objectGroups!.find(item => item.id === chosen!.id)!;
      card.append(groupCard(room, group, {
        editing: editing(), selected: host.selected(), issue, pipette: pipetteButton, report: text => host.report(text),
        change: (next, what) => save(withGroup(room!, next), what),
        remove: () => { if (save(withoutGroup(room!, group.id), `Groupe « ${group.label} » supprimé : ses réactions gardent leurs objets (Ctrl+Z pour revenir).`)) choose(undefined); },
        open: id => choose({ kind: 'reaction', id }),
      }));
    } else if (chosen?.kind === 'link') {
      card.append(stateLinkCard(chosen.id, linkDraft, next => { linkDraft = next; renderCard(); }, linkHost));
    } else if (chosen?.kind === 'memory' && draftMemory) card.append(memoryCard(draftMemory));
    else if (chosen?.kind === 'reaction' && draft) card.append(reactionCard(draft));
    else card.append(emptyCard());
    if (wanted) card.querySelector<HTMLElement>(`[data-key="${CSS.escape(wanted)}"]`)?.focus();
  }
  function emptyCard() {
    const box = el('div', { class: 'rx-empty' });
    if (!reactions().length) {
      box.append(el('h4', { text: 'Ce qui se passe dans le niveau' }),
        el('p', { text: 'Une réaction dit ce qui se passe : « Quand on actionne le bouton, ouvrir la porte, attendre 5 s, la fermer. » Commencez par un exemple, avec les objets du niveau :' }));
      const examples = el('div', { class: 'rx-examples' });
      reactionModels.slice(0, 3).forEach((model, index) => examples.append(button(model.label, { 'data-rx-example': model.id, title: model.hint }, () => useModel(index))));
      box.append(examples);
    } else {
      box.append(el('h4', { text: `${reactions().length} réaction${reactions().length > 1 ? 's' : ''}, ${memories().length} mémoire${memories().length > 1 ? 's' : ''}` }),
        el('p', { text: 'Choisissez une réaction ou une mémoire à gauche pour ouvrir sa fiche.' }));
    }
    // « Je veux… » (docs/62, PM-8): the need first, then the tool that answers it, wherever it is.
    const wants = el('div', { class: 'rx-wants', 'data-rx-wants': '' }, el('p', { class: 'rx-wants-title', text: 'Je veux…' }));
    const want = (key: string, need: string, tool: string, run?: () => void) => {
      const row = el('div', { class: 'rx-want', 'data-rx-want': key }, el('span', { text: need }));
      if (run) {
        const go = button(tool, { title: need }, run);
        go.disabled = !editing();
        row.append(go);
      } else row.append(el('small', { text: tool }));
      wants.append(row);
    };
    want('reaction', 'qu’un geste du joueur fasse des actions qui restent faites (ouvrir, allumer, attendre, son, texte)', '+ Réaction', () => newReaction());
    want('link', 'qu’un objet suive l’état d’un autre, tant qu’il dure', '+ Lien d’état', () => linkHost.choose('new'));
    want('model', 'une énigme courante : code, appuis comptés, porte temporisée, alarme', 'Modèles…', () => openModels());
    want('memory', 'retenir quelque chose : une étape, un compteur, un oui/non', '+ Mémoire', () => newMemory());
    want('ambiance', 'qu’un objet bouge ou clignote en boucle', 'Construire › Ambiance de l’objet, ou Animer');
    want('terminal', 'un dialogue, un mot de passe, une commande à taper', 'ZIA');
    want('cinematic', 'une cinématique ou une séquence filmée', 'Animer › Cinématiques, puis « Jouer » dans une réaction');
    const tips = el('ul', { class: 'rx-tips' },
      el('li', {}, 'Dans une fiche, l’icône ', el('span', { class: 'rx-inline-icon', 'aria-hidden': 'true' }), ' désigne un objet dans la vue ; ', el('strong', { text: '▶ Essayer' }), ' lance la réaction dans le test.'),
      el('li', {}, 'À gauche, ', el('strong', { text: 'Sommaire' }), ' montre tout ce qui programme le niveau ; le graphe le montre relié, fils compris.'));
    tips.querySelector('.rx-inline-icon')!.innerHTML = icon('pointer');
    box.append(wants);
    box.append(tips);
    return box;
  }
  function block(kind: 'when' | 'if' | 'do', title: string, hint: string, iconName: IconName, ...content: Node[]) {
    const section = el('section', { class: 'rx-block', 'data-block': kind });
    const head = el('h5', {}, glyph(iconName), el('span', { text: title }), el('small', { text: hint }));
    section.append(head, ...content);
    return section;
  }
  /** « Prendre la main » (docs/46 § 6.8): what the player keeps while the reaction plays. */
  const lockNames: Readonly<Record<'move' | 'all', string>> = { move: 'le déplacement', all: 'tout (cinématique)' };
  function lockField(reaction: Reaction, offered = false) {
    const field = el('label', { class: `auto-field${offered ? ' rx-offer' : ''}`, title: 'Ce que le joueur ne peut plus faire tant que la réaction se déroule. R-01 et la caméra d’un plan agissent quand même.' },
      offered ? 'Cette réaction filme ou fait agir R-01 — prendre la main ? ' : 'Prendre la main pendant qu’elle se déroule : ',
      select('lock', [['', 'non, le joueur garde tout'], ['move', 'le déplacement (il regarde)'], ['all', 'tout (une cinématique)']], reaction.lock ?? '', value => changeReaction(item => {
        const rest = without(item, 'lock');
        return value ? { ...rest, lock: value as 'move' | 'all' } : rest;
      }), 'Prendre la main'));
    const note = el('small', { class: 'rx-hint', text: reaction.lock ? ' Le joueur ne peut pas passer ce moment (Entrée) : une réaction se déroule jusqu’au bout.' : ' Un plan de caméra bloque le déplacement le temps du plan.' });
    return el('div', { class: 'rx-lock' }, field, note);
  }
  /** The timeline of « Faire », with the play head and the keys posed in the view. */
  function timelineFor(reaction: Reaction, now: string | undefined) {
    const running = testing ? host.world().reactions?.current(reaction.id) ?? [] : [];
    const stored = reactions().find(item => item.id === reaction.id);
    const nowKeys = new Set(running.flatMap(({ step }) => { const at = step && stored ? keyOf(stored.do, step) : undefined; return at ? [at.slice(3)] : []; }));
    if (now) nowKeys.add(now.slice(3));
    const toList = (path: readonly (number | ListKey)[]) => {
      doView = 'list';
      posing.stop(true);
      syncPreview();
      focusAfter = `do.${path.join('.')}.subject`;
      renderCard();
    };
    return timelineView({
      room: room!, reaction, editing: editing(), playhead: posing.playhead, now: nowKeys, posing: posing.target, held: posing.held, auto: posing.auto, cameraView: posing.cameraView,
      selected: host.selected(),
      seek: seconds => posing.seek(seconds),
      change: (path, next, what) => changeReaction(item => ({ ...item, do: replaceAtPath(item.do, path, next) }), what),
      open: toList,
      pose: path => { if (path) posing.start(path); else posing.stop(); renderCard(); },
      key: () => {
        if (posing.active) { posing.key(); return; }
        const selected = host.selected();
        if (selected) posing.keyNew(selected);
        syncPreview();
      },
      removeKey: () => posing.removeKey(),
      setAuto: on => { posing.auto = on; renderCard(); },
      setCameraView: on => { posing.cameraView = on; posing.seek(posing.playhead); },
      addAt: seconds => {
        placeAt = seconds;
        doView = 'list';
        posing.stop(true);
        syncPreview();
        picker = undefined;
        openPicker('do', reaction.do.length);
      },
      report: text => host.report(text),
    }, stretchMotion);
  }
  /** Existing action paths and sentence vocabulary. Open the list at the exact field. */
  function compactSteps(reaction: Reaction, now: string | undefined) {
    const list = el('ol', { class: 'rx-compact', 'aria-label': 'Résumé des actions' });
    reaction.do.forEach((step, index) => {
      const key = 'do.' + index;
      const active = now === key || now?.startsWith(key + '.');
      const text = stepsText(room!, [step]);
      const open = button('', { title: text, 'data-key': key + '.summary' }, () => {
        doView = 'list';
        focusAfter = key + '.subject';
        renderCard();
      });
      open.append(el('span', { text: (index + 1) + (step.start === 'with' ? ' ⇉' : ' ↓') }),
        glyph(stepIcons[stepFamily(step)], stepFamily(step)), el('span', { text }));
      list.append(el('li', { 'data-rx-step': key, ...(active ? { 'data-now': '' } : {}) }, open));
    });
    return list;
  }
  function reactionCard(reaction: Reaction) {
    const box = el('div', { class: 'rx-reaction', 'data-rx-card-of': reaction.id });
    const fieldset = el('fieldset', { class: 'rx-fields' });
    if (!editing()) fieldset.disabled = true;
    const head = el('div', { class: 'rx-head' });
    const name = textField('label', reaction.label, text => { if (text) changeReaction(item => ({ ...item, label: text.slice(0, 80) })); }, { label: 'Nom de la réaction', max: 80 });
    name.classList.add('rx-title');
    const enabled = el('input', { type: 'checkbox', role: 'switch', 'data-key': 'enabled' });
    enabled.checked = reaction.enabled !== false;
    enabled.onchange = () => changeReaction(item => { const rest = without(item, 'enabled'); return enabled.checked ? rest : { ...rest, enabled: false }; }, enabled.checked ? 'Réaction activée.' : 'Réaction désactivée : elle ne se déclenche plus (Ctrl+Z pour revenir).');
    head.append(name, el('label', { class: 'rx-switch', title: 'Une réaction désactivée ne se déclenche jamais' }, enabled, el('span', { text: 'Active' })));
    if (editing()) {
      const tryButton = button('', { class: 'rx-try has-icon', 'data-rx-try': '', title: 'Tester le niveau et lancer cette réaction tout de suite, sans attendre son déclencheur' }, () => void tryOut(reaction));
      tryButton.innerHTML = `${icon('play')}<span>Essayer</span>`;
      head.append(tryButton);
    }
    const choices = room ? retargetChoices(room, reaction).filter(choice => choice.options.length > 1) : [];
    head.append(iconButton('copy', 'Dupliquer la réaction', { 'data-key': 'duplicate' }, () => duplicateReaction(reaction.id)),
      iconButton('branch', choices.length ? 'Copier pour d’autres objets (même logique, autres objets du même genre)' : 'Copier pour d’autres objets : aucun objet du même genre dans le niveau',
        { 'data-rx-retarget-open': '', ...(choices.length ? {} : { 'aria-disabled': 'true' }), 'aria-expanded': String(retarget?.reaction === reaction.id) }, () => {
          if (!choices.length) return host.report('Aucun objet du niveau n’est du même genre que ceux de cette réaction.');
          retarget = retarget?.reaction === reaction.id ? undefined : { reaction: reaction.id, swap: new Map() };
          renderCard();
        }),
      iconButton('paste', 'Copier les actions de « Faire » (à coller dans une autre réaction)', { 'data-rx-copy-steps': '' }, () => copySteps(reaction.do)),
      iconButton('trash', 'Supprimer la réaction', { 'data-key': 'delete', class: 'rx-icon-button rx-danger' }, () => removeReaction(reaction.id)));
    fieldset.append(head);
    if (retarget?.reaction === reaction.id && choices.length) fieldset.append(retargetBox(reaction, choices));
    fieldset.append(sentenceNode(reaction));
    if (issue) fieldset.append(el('p', { class: 'rx-issue', role: 'alert', text: issue }));
    // Quand
    const triggers = el('ul', { class: 'rx-terms' });
    reaction.when.forEach((trigger, index) => {
      triggers.append(triggerRow(trigger, index, reaction.when.length === 1));
      if (pickerAt('when', index, true)) triggers.append(triggerPicker(index, true));
    });
    if (pickerAt('when', reaction.when.length)) triggers.append(triggerPicker(reaction.when.length, false));
    const when = block('when', 'Quand', 'l’instant qui la lance — un seul suffit', 'bolt', triggers);
    if (!reaction.when.length) when.append(el('p', { class: 'rx-hint', 'data-rx-block': '', text: 'Bloc : il joue quand une autre réaction l’appelle (« + action », « Lancer une réaction »).' }));
    if (reaction.when.length < REACTION_LIMITS.triggers) when.append(button(reaction.when.length ? '+ ou quand…' : '+ quand…', { class: 'rx-add', 'data-key': 'when.add', title: 'Un autre déclencheur : l’un ou l’autre lance la réaction' }, () => openPicker('when', reaction.when.length)));
    fieldset.append(when);
    if (room && (!reaction.when.length || reaction.params)) fieldset.append(paramsBox(room, reaction, next => changeReaction(next, 'Paramètres du bloc changés : ses appels suivent (Ctrl+Z pour revenir).')));
    // Seulement si
    const only = block('if', 'Seulement si', 'facultatif — vérifié à cet instant', 'filter');
    if (reaction.if) only.append(conditionBox('if', reaction.if, condition => changeReaction(item => { const rest = without(item, 'if'); return condition ? { ...rest, if: condition } : rest; }), true));
    else {
      if (pickerAt('if', 0)) only.append(el('ul', { class: 'rx-terms' }, termPicker('if', 0, false, false, made => changeReaction(item => ({ ...item, if: { mode: 'all', terms: [made] } })))));
      only.append(button('+ condition', { class: 'rx-add', 'data-key': 'if.add', title: 'Un état lu au moment du déclenchement : la réaction ne fait rien s’il n’est pas vrai' }, () => openPicker('if', 0)));
    }
    fieldset.append(only);
    // Faire
    // The action in progress, found in the stored reaction the runner plays (the card shows a copy).
    const playing = testing ? host.world().reactions?.progress(reaction.id)?.step : undefined;
    const storedReaction = reactions().find(item => item.id === reaction.id);
    const now = playing && storedReaction ? keyOf(storedReaction.do, playing) : undefined;
    const doBlock = block('do', 'Faire', doView === 'timeline' ? 'dans le temps : glisser une barre, tirer son bord, ◆ poser des clés' : 'de haut en bas — ↓ après la précédente, ⇉ avec elle', 'play',
      doView === 'timeline' ? timelineFor(reaction, now) : doView === 'compact' ? compactSteps(reaction, now) : stepsBox([], reaction.do, now));
    // Liste │ Chronologie: the same actions, read in order or in time.
    const views = el('span', { class: 'rx-views', role: 'radiogroup', 'aria-label': 'Présentation de « Faire »' });
    for (const [value, text] of [['list', 'Liste'], ['compact', 'Résumé'], ['timeline', 'Chronologie']] as const) {
      views.append(button(text, { role: 'radio', 'aria-checked': String(doView === value), tabindex: doView === value ? '0' : '-1', 'data-rx-do-view': value }, () => {
        if (doView === value) return;
        doView = value;
        if (value !== 'timeline') posing.stop(true);
        syncPreview();
        renderCard();
        card.querySelector<HTMLButtonElement>('[data-rx-do-view][aria-checked="true"]')?.focus();
      }));
    }
    doBlock.querySelector('h5')!.after(views);
    if (!reaction.lock && reaction.do.some(step => step.do === 'shot' || step.do === 'robot')) doBlock.append(lockField(reaction, true));
    fieldset.append(doBlock);
    // Options: folded, said in one line.
    const rerunNames: Readonly<Record<Rerun, string>> = { ignore: 'l’ignorer', restart: 'la recommencer', queue: 'la rejouer ensuite' };
    const options = el('details', { class: 'rx-options', 'data-block': 'options' });
    options.open = optionsOpen;
    options.ontoggle = () => { optionsOpen = options.open; };
    options.append(el('summary', {}, el('span', { text: 'Options' }), el('small', { text: `relancée pendant qu’elle se déroule : ${rerunNames[reaction.rerun]}${reaction.lock ? ` · prend la main : ${lockNames[reaction.lock]}` : ''}` })));
    options.append(el('label', { class: 'auto-field' }, 'Si elle est relancée pendant qu’elle se déroule : ',
      select('rerun', rerunModes.map(mode => [mode, rerunNames[mode]] as const), reaction.rerun, rerun => changeReaction(item => ({ ...item, rerun: rerun as Rerun })), 'Relance')));
    const once = el('input', { type: 'checkbox', 'data-key': 'once' });
    once.checked = reaction.once === true;
    once.onchange = () => changeReaction(item => { const rest = without(item, 'once'); return once.checked ? { ...rest, once: true } : rest; });
    options.append(lockField(reaction));
    // ORCH-FICHE (docs/239): how often is asked of most reactions, so it stays in sight; the rest is folded beside it.
    fieldset.append(el('section', { class: 'rx-block rx-times', 'data-block': 'times' }, el('h5', {}, el('span', { text: 'Combien' })),
      el('div', { class: 'rx-times-row' }, el('label', { class: 'rx-check' }, once, 'une seule fois par partie'), options)));
    // Its name in the puzzle, and the puzzle's objects: last, they are rarely changed.
    fieldset.append(el('div', { class: 'rx-meta' }, el('label', { class: 'auto-field' }, 'Énigme ', textField('group', reaction.group ?? '', text => changeReaction(item => { const rest = without(item, 'group'); return text ? { ...rest, group: text.slice(0, 40) } : rest; }), { label: 'Énigme', list: 'rx-groups', max: 40, placeholder: '(aucune)' }))));
    const puzzle = puzzleBox(reaction.group);
    if (puzzle) fieldset.append(puzzle);
    box.append(fieldset);
    if (testing) {
      const world = host.world();
      const running = world.reactions?.running.includes(reaction.id) === true;
      const progress = world.reactions?.progress(reaction.id);
      const status = el('p', { class: 'rx-live', 'data-rx-live': '', ...(running ? { 'data-running': '' } : {}) },
        running ? `En cours${progress?.step ? ` : ${stepText(room!, progress.step)}` : ''}${progress && progress.wait > 0 ? ` (encore ${progress.wait.toFixed(1).replace('.', ',')} s)` : ''}` : 'En attente de son déclencheur.');
      const launch = button('', { class: 'has-icon', 'data-rx-launch': '', title: 'Lance la réaction au pas suivant, sans attendre son déclencheur ni lire sa condition' }, () => { world.reactions?.launch(reaction.id); host.report(`« ${reaction.label} » lancée à la main.`); });
      launch.innerHTML = `${icon('play')}<span>Lancer maintenant</span>`;
      const halt = button('', { class: 'has-icon', 'data-rx-halt': '', ...(running ? {} : { disabled: '' }) }, () => { world.reactions?.halt(reaction.id); refreshLive(true); });
      halt.innerHTML = `${icon('stop')}<span>Arrêter</span>`;
      box.prepend(el('div', { class: 'rx-test-bar' }, status, el('div', { class: 'rx-test-tools' }, launch, halt)));
    }
    return box;
  }
  function memoryCard(memory: Memory) {
    const box = el('div', { class: 'rx-reaction', 'data-rx-card-of': memory.id });
    const fieldset = el('fieldset', { class: 'rx-fields' });
    if (!editing()) fieldset.disabled = true;
    const head = el('div', { class: 'rx-head' });
    const name = textField('label', memory.label, text => { if (text) changeMemory(item => ({ ...item, label: text.slice(0, 60) })); }, { label: 'Nom de la mémoire', max: 60 });
    name.classList.add('rx-title');
    head.append(glyph('memory', 'memory'), name, iconButton('trash', 'Supprimer la mémoire', { 'data-key': 'delete', class: 'rx-icon-button rx-danger' }, () => removeMemory(memory.id)));
    fieldset.append(head);
    if (issue) fieldset.append(el('p', { class: 'rx-issue', role: 'alert', text: issue }));
    // Its kind, as three cards to pick from.
    const kinds = el('div', { class: 'rx-kinds', role: 'radiogroup', 'aria-label': 'Sorte de mémoire' });
    const kindHints: Readonly<Record<Memory['kind'], [string, string]>> = {
      flag: ['Drapeau', 'oui ou non (alarme déclenchée)'], counter: ['Compteur', 'un nombre borné (appuis, de 0 à 3)'], steps: ['Étapes', 'des noms dans l’ordre (fermé, armé, ouvert)'],
    };
    for (const kind of ['flag', 'counter', 'steps'] as const) {
      const radio = el('input', { type: 'radio', name: 'rx-kind', value: kind, 'data-key': `kind.${kind}` });
      radio.checked = memory.kind === kind;
      radio.onchange = () => changeMemory(item => (
        kind === 'flag' ? { id: item.id, label: item.label, kind: 'flag', initial: false }
          : kind === 'counter' ? { id: item.id, label: item.label, kind: 'counter', min: 0, max: 9, initial: 0 }
            : { id: item.id, label: item.label, kind: 'steps', values: ['début', 'milieu', 'fin'] }));
      kinds.append(el('label', { class: 'rx-kind', ...(memory.kind === kind ? { 'data-checked': '' } : {}) }, radio, el('strong', { text: kindHints[kind][0] }), el('small', { text: kindHints[kind][1] })));
    }
    fieldset.append(el('section', { class: 'rx-block', 'data-block': 'memory' }, el('h5', {}, el('span', { text: 'Sorte' }), el('small', { text: memoryKindNames[memory.kind] })), kinds));
    const start = el('section', { class: 'rx-block', 'data-block': 'memory' }, el('h5', {}, el('span', { text: 'Valeurs' })));
    if (memory.kind === 'flag') {
      const box2 = el('input', { type: 'checkbox', 'data-key': 'initial' });
      box2.checked = memory.initial;
      box2.onchange = () => changeMemory(item => ({ ...item, initial: box2.checked }) as Memory);
      start.append(el('label', { class: 'rx-check' }, box2, 'à oui au début du niveau'));
    } else if (memory.kind === 'counter') {
      start.append(el('div', { class: 'rx-row' },
        el('label', { class: 'auto-field' }, 'de ', numberField('min', memory.min, min => changeMemory(item => ({ ...item, min: Math.round(min) }) as Memory), { step: 1, label: 'Minimum' })),
        el('label', { class: 'auto-field' }, 'à ', numberField('max', memory.max, max => changeMemory(item => ({ ...item, max: Math.round(max) }) as Memory), { step: 1, label: 'Maximum' })),
        el('label', { class: 'auto-field' }, 'au début : ', numberField('initial', memory.initial, initial => changeMemory(item => ({ ...item, initial: Math.round(initial) }) as Memory), { step: 1, label: 'Valeur de départ' }))),
        el('label', { class: 'auto-field', title: 'Tant qu’elle est au-dessus de zéro, le joueur la voit en grand comme un compte à rebours, sous le nom de la mémoire' }, 'à l’écran du joueur : ',
          select('hud', [['', 'non'], ['seconds', 'compte à rebours en secondes'], ['tenths', 'compte à rebours en dixièmes']], memory.hud ?? '', value => changeMemory(item => {
            const next = { ...item as Extract<Memory, { kind: 'counter' }>, hud: value as 'seconds' | 'tenths' };
            if (!value) delete (next as { hud?: string }).hud;
            return next;
          }), 'À l’écran du joueur')));
    } else {
      start.append(el('label', { class: 'auto-field rx-wide' }, 'Étapes, dans l’ordre (séparées par des virgules) ',
        textField('values', memory.values.join(', '), text => {
          const values = [...new Set(text.split(',').map(item => item.trim()).filter(Boolean).map(item => item.slice(0, 30)))].slice(0, REACTION_LIMITS.stepNames);
          changeMemory(item => (item.kind === 'steps' ? { ...item, values, ...(item.initial && values.includes(item.initial) ? {} : { initial: undefined }) } : item));
        }, { label: 'Étapes', max: 400 })));
      start.append(el('label', { class: 'auto-field' }, 'au début : ', select('initial', memory.values.map(value => [value, value] as const), memory.initial ?? memory.values[0]!, value => changeMemory(item => ({ ...item, initial: value }) as Memory), 'Étape de départ')));
    }
    // Z-11 (greg 2026-12-12): kept between plays, on the player's machine (tries, « déjà vu »…).
    const keepBox = el('input', { type: 'checkbox', 'data-key': 'keep', 'data-rx-memory-keep': '' });
    keepBox.checked = memory.keep === true;
    keepBox.onchange = () => changeMemory(item => {
      const next = { ...item, keep: true as const };
      if (!keepBox.checked) delete (next as { keep?: true }).keep;
      return next as Memory;
    });
    start.append(el('label', { class: 'rx-check', title: 'Sa valeur revient à la partie suivante de ce niveau (gardée sur la machine du joueur) : un compteur d’essais, un « déjà vu »…' }, keepBox, 'gardée entre les parties du joueur'));
    // SOUVENIR-1: found again in the other levels, under a shared name.
    const carryBox = el('input', { type: 'checkbox', 'data-key': 'carry', 'data-rx-memory-carry': '' });
    carryBox.checked = memory.carry !== undefined;
    const carried = (name: string | undefined) => changeMemory(item => {
      const { carry: _old, ...next } = item;
      void _old;
      return (name ? { ...next, carry: name } : next) as Memory;
    });
    carryBox.onchange = () => carried(carryBox.checked ? memory.label : undefined);
    start.append(el('label', { class: 'rx-check', title: 'Tous les niveaux où une mémoire du même genre porte ce nom partagent sa valeur, sur la machine du joueur' }, carryBox, 'retrouvée dans les autres niveaux'));
    if (memory.carry !== undefined) start.append(el('label', { class: 'auto-field' }, 'sous le nom : ', textField('carry', memory.carry, name => carried(name.trim() || memory.carry), { label: 'Nom commun aux niveaux', max: 60 })));
    fieldset.append(start);
    const users = reactions().filter(item => reactionMemories(item).has(memory.id));
    const used = el('section', { class: 'rx-block', 'data-block': 'memory' }, el('h5', {}, el('span', { text: 'Utilisée par' }), el('small', { text: users.length ? `${users.length} réaction${users.length > 1 ? 's' : ''}` : 'aucune réaction' })));
    const links = el('div', { class: 'rx-links' });
    for (const item of users) links.append(button(item.label, { class: 'rx-link' }, () => choose({ kind: 'reaction', id: item.id })));
    links.append(button('+ Réaction quand elle change…', { class: 'rx-add', 'data-rx-memory-reaction': '', title: 'Une nouvelle réaction déclenchée par cette mémoire' }, () => reactionOnMemory(memory)));
    used.append(links);
    // Across ateliers (docs/62, PM-7): the terminal, the objectives and the wiring read or write it too.
    const chain = room ? levelLogic(room).sections.find(section => section.system === 'memory')?.lines.find(line => line.key === memory.id) : undefined;
    if (chain) used.append(el('p', { class: 'rx-hint', 'data-rx-memory-chain': '', text: chain.detail.replace(/^[^·]*· /, '').replace(' · ', ' ; ') + '.' }));
    if (!users.length) used.append(el('p', { class: 'rx-hint', text: 'Un objectif du niveau peut aussi l’observer (Réglages niveau, Objectifs).' }));
    fieldset.append(used);
    box.append(fieldset);
    if (testing) box.prepend(el('p', { class: 'rx-live', 'data-rx-live': '', text: `Valeur maintenant : ${memoryText(memory, host.world().reactions?.memory(memory.id) as boolean | number | undefined)}` }));
    return box;
  }

  /** The object selected in the view, with what can be done from it: its reactions, a new one. */
  function renderSelection() {
    const picked = editing() ? selectedObject() : undefined;
    selectionBox.hidden = !picked;
    if (!picked || !room) { onlySelected = false; selectionBox.replaceChildren(); return; }
    const named = reactions().filter(item => objectRoles(item, picked.id).size).length;
    if (!named) onlySelected = false;
    const parts: Node[] = [el('span', { class: 'rx-selection-name', title: 'Sélectionné dans la vue ou l’arborescence' }, glyph('pointer'), ` « ${picked.label} »`)];
    if (named) parts.push(button(`${named} réaction${named > 1 ? 's' : ''}`, { 'data-rx-only': '', 'aria-pressed': String(onlySelected), title: 'Ne montrer que les réactions qui nomment cet objet' }, () => { onlySelected = !onlySelected; renderList(); }));
    if (!picked.mechanism || startsReactions(picked)) parts.push(button(`+ Quand il ${objectTriggers(picked, room)[0]?.label ?? 'change'}…`, { class: 'rx-add', 'data-rx-new-when': '', title: 'Nouvelle réaction déclenchée par cet objet' }, () => newReaction('when')));
    if (objectActions(room, picked).length) parts.push(button('+ Le commander…', { class: 'rx-add', 'data-rx-new-do': '', title: 'Nouvelle réaction qui commande cet objet' }, () => newReaction('do')));
    else if (linkedInputs(room, picked).length) parts.push(el('span', { class: 'rx-hint', text: 'Ses entrées suivent des fils du câblage avancé.' }));
    selectionBox.replaceChildren(...parts);
  }

  function renderList() {
    if (!room) return;
    renderSelection();
    const text = find.value.trim().toLowerCase();
    const matches = (value: string) => !text || value.toLowerCase().includes(text);
    const shown = editing() ? selectedObject()?.id ?? host.selected() : undefined;
    const world = testing ? host.world() : undefined;
    const level = room, warnings = reactionWarnings(level, () => levelLogic(level).sent);
    const groups = new Map<string, Reaction[]>();
    for (const reaction of reactions()) {
      if (onlySelected && shown !== undefined && !objectRoles(reaction, shown).size) continue;
      if (!matches(`${reaction.label} ${reaction.group ?? ''} ${reactionSentence(room, reaction)}`)) continue;
      const name = reaction.group ?? '';
      groups.set(name, [...groups.get(name) ?? [], reaction]);
    }
    list.replaceChildren();
    const datalist = el('datalist', { id: 'rx-groups' });
    for (const name of new Set(reactions().flatMap(item => (item.group ? [item.group] : [])))) datalist.append(new Option(name));
    const messages = el('datalist', { id: 'rx-messages' });
    for (const name of knownMessages()) messages.append(new Option(name));
    list.append(datalist, messages);
    if (!reactions().length) list.append(el('p', { class: 'rx-hint', text: 'Aucune réaction : « + Réaction » ou « Modèles… ».' }));
    else if (!groups.size) list.append(el('p', { class: 'rx-hint', text: 'Aucune réaction ne correspond.' }));
    for (const [name, items] of [...groups].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))) {
      const fold = folded.has(name) && !text;
      if (groups.size > 1 || name) {
        list.append(button(`${name || 'Sans énigme'} (${items.length})`, { class: 'rx-group', 'aria-expanded': String(!fold), title: fold ? 'Déplier cette énigme' : 'Replier cette énigme' }, () => {
          if (folded.has(name)) folded.delete(name); else folded.add(name);
          renderList();
        }));
      }
      if (fold) continue;
      for (const reaction of items) list.append(reactionItem(reaction, world, shown, warnings.filter(item => item.reaction === reaction.id).length));
    }
    memoriesBox.replaceChildren();
    for (const memory of memories()) {
      if (!matches(memory.label)) continue;
      const value = world?.reactions?.memory(memory.id) as boolean | number | undefined;
      const row = button('', { class: 'rx-open', 'data-rx-memory': memory.id, 'aria-current': String(chosen?.kind === 'memory' && chosen.id === memory.id) }, () => choose({ kind: 'memory', id: memory.id }));
      const users = reactions().filter(item => reactionMemories(item).has(memory.id)).length;
      row.append(glyph('memory', 'memory'), el('span', { class: 'rx-text' }, el('strong', { text: memory.label }), el('span', { text: world ? `= ${memoryText(memory, value)}` : `${memoryKindNames[memory.kind]} · ${users ? `${users} réaction${users > 1 ? 's' : ''}` : 'inutilisée'}` })));
      memoriesBox.append(el('div', { class: 'rx-item', role: 'listitem' }, row));
    }
    if (!memories().length) memoriesBox.append(el('p', { class: 'rx-hint', text: 'Une mémoire retient un oui/non, un nombre ou une étape (« fermé », « armé », « ouvert ») : « + Mémoire ».' }));
    motionsBox.replaceChildren();
    for (const motion of room.motions ?? []) {
      if (!matches(motion.label)) continue;
      const users = motionUsers(room, motion.id).length;
      const row = button('', { class: 'rx-open', 'data-rx-motion': motion.id, 'aria-current': String(chosen?.kind === 'motion' && chosen.id === motion.id) }, () => choose({ kind: 'motion', id: motion.id }));
      row.append(glyph('move', 'motion'), el('span', { class: 'rx-text' }, el('strong', { text: motion.label }), el('span', { text: `${motionSummary(motion.tracks)} · ${users ? `${users} réaction${users > 1 ? 's' : ''}` : 'inutilisé'}` })));
      motionsBox.append(el('div', { class: 'rx-item', role: 'listitem' }, row));
    }
    if (!room.motions?.length) motionsBox.append(el('p', { class: 'rx-hint', text: 'Un mouvement enregistré se rejoue sur n’importe quel objet, depuis là où il est. Sur une action Mouvement d’une fiche : « Enregistrer comme mouvement ».' }));
    groupsBox.replaceChildren(...(editing() ? [button('+ Groupe', { class: 'rx-add', 'data-rx-new-group': '', title: 'Un groupe qui part de l’objet sélectionné dans la vue' }, groupOfSelected)] : []),
      ...groupRows(room, chosen?.kind === 'group' ? chosen.id : undefined, find.value, id => choose({ kind: 'group', id })));
    q('[data-rx-count="groups"]').textContent = String(room.objectGroups?.length ?? 0);
    linksBox.replaceChildren(...stateLinkRows(room, chosen?.kind === 'link' ? chosen.id : undefined, find.value, linkHost));
    q('[data-rx-count="links"]').textContent = String(linksBox.querySelectorAll('[data-rx-link]').length);
    q('[data-rx-count="motions"]').textContent = String(room.motions?.length ?? 0);
    q('[data-rx-count="reactions"]').textContent = String(reactions().length);
    q('[data-rx-count="memories"]').textContent = String(memories().length);
    warningsBox.hidden = !warnings.length;
    warningsBox.querySelector('summary')!.textContent = `À vérifier (${warnings.length})`;
    q('[data-rx-warning-list]').replaceChildren(...warnings.slice(0, 8).map(item => button(item.text, { class: 'rx-warning' }, () => (item.reaction ? choose({ kind: 'reaction', id: item.reaction }) : item.memory ? choose({ kind: 'memory', id: item.memory }) : undefined))));
    for (const control of root.querySelectorAll<HTMLButtonElement>('[data-rx-new], [data-rx-models-toggle], [data-rx-new-memory]')) control.disabled = !editing();
  }
  function reactionItem(reaction: Reaction, world: World | undefined, selectedObject: string | undefined, warned: number) {
    const running = world?.reactions?.running.includes(reaction.id) === true;
    const uses = selectedObject !== undefined && objectRoles(reaction, selectedObject).size > 0;
    const family = reaction.when[0] ? triggerFamily(reaction.when[0]) : 'level';
    const item = el('div', { class: 'rx-item', role: 'listitem', ...(reaction.enabled === false ? { 'data-off': '' } : {}) });
    const open = button('', {
      class: 'rx-open', 'data-rx-reaction': reaction.id, 'aria-current': String(chosen?.kind === 'reaction' && chosen.id === reaction.id),
      ...(running ? { 'data-running': '' } : {}), ...(reaction.enabled === false ? { 'data-off': '' } : {}), ...(uses ? { 'data-uses': '' } : {}),
      title: room ? reactionSentence(room, reaction) : '',
    }, () => choose({ kind: 'reaction', id: reaction.id }));
    const progress = running ? world?.reactions?.progress(reaction.id) : undefined;
    const badges = el('span', { class: 'rx-badges' });
    if (reaction.once) badges.append(el('b', { class: 'rx-badge', title: 'Une seule fois par partie', text: '1×' }));
    const kinds = new Set([...walkSteps(reaction.do)].map(({ step }) => stepFamily(step)));
    if (kinds.has('camera') || reaction.lock) badges.append(el('b', { class: 'rx-badge rx-badge-camera', title: reaction.lock === 'all' ? 'Prend la caméra et toutes les commandes (cinématique)' : 'Prend la caméra ou le déplacement', text: '🎥' }));
    if (kinds.has('motion')) badges.append(el('b', { class: 'rx-badge rx-badge-motion', title: 'Fait bouger un objet', text: '⚡' }));
    if (warned) badges.append(el('b', { class: 'rx-badge rx-badge-warn', title: 'À vérifier (voir en bas de la liste)', text: '!' }));
    open.append(glyph(triggerIcons[family], family), el('span', { class: 'rx-text' }, el('strong', { text: reaction.label }), el('span', { text: progress?.step ? `▶ ${stepText(room!, progress.step)}` : reactionSummary(room!, reaction) })), badges);
    const on = el('input', { type: 'checkbox', role: 'switch', class: 'rx-item-switch', 'data-rx-enable': reaction.id, 'aria-label': `« ${reaction.label} » active`, title: reaction.enabled === false ? 'Désactivée : un clic l’active' : 'Active : un clic la désactive' });
    on.checked = reaction.enabled !== false;
    on.disabled = !editing();
    on.onchange = () => changeStored(reaction.id, item2 => { const rest = without(item2, 'enabled'); return on.checked ? rest : { ...rest, enabled: false }; },
      on.checked ? `« ${reaction.label} » activée.` : `« ${reaction.label} » désactivée : elle ne se déclenche plus (Ctrl+Z pour revenir).`);
    item.append(open, on);
    return item;
  }

  /** Commands of the test: the running reactions, the current action, the memories, the journal. */
  function refreshLive(force = false) {
    if (!testing || !room) return;
    follow();
    const reactionsNow = host.world().reactions;
    const key = `${reactionsNow?.revision ?? 0}|${Math.round((reactionsNow?.progress(chosen?.id ?? '')?.wait ?? 0) * 5)}`;
    if (!force && key === liveKey) return;
    liveKey = key;
    renderList();
    renderCard();
    // The action in progress stays in sight, the card scrolled to it when it moves on.
    const now = card.querySelector<HTMLElement>('[data-now]');
    const nowKey = now?.dataset.rxStep;
    if (now && nowKey !== shownNow) now.scrollIntoView({ block: 'nearest' });
    shownNow = nowKey;
    const entries = reactionsNow?.log ?? [];
    if (entries.length < logShown) { log.replaceChildren(); logShown = 0; }
    for (const entry of entries.slice(logShown)) {
      const reaction = entry.reaction ? reactions().find(item => item.id === entry.reaction) : undefined;
      const text = entry.step ? stepText(room, entry.step) : entry.text;
      const line = el('li', { 'data-rx-log-of': entry.reaction ?? '' }, el('time', { text: `${entry.time.toFixed(1).replace('.', ',')} s` }), ` ${reaction ? `« ${reaction.label} » ` : ''}${entry.step ? '· ' : ''}${text}`);
      if (reaction) line.onclick = () => choose({ kind: 'reaction', id: reaction.id });
      log.append(line);
    }
    logShown = entries.length;
    while (log.childElementCount > 200) log.firstElementChild?.remove();
    log.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }

  // ---- Models -----------------------------------------------------------------------------------

  const modelsToggle = q<HTMLButtonElement>('[data-rx-models-toggle]');
  function closeModels(focus = true) {
    if (models.hidden) return;
    models.hidden = true;
    modelsToggle.setAttribute('aria-expanded', 'false');
    if (focus) modelsToggle.focus();
  }
  function openModels() {
    models.hidden = false;
    modelsToggle.setAttribute('aria-expanded', 'true');
    const picked = entityOf(host.selected());
    const head = el('div', { class: 'rx-models-head' }, el('strong', { text: 'Modèles d’énigmes' }),
      el('span', { class: 'rx-hint', text: picked ? `Avec « ${picked.label} » d’abord, puis les objets les plus proches.` : 'Avec les objets du niveau : sélectionnez-en un dans la vue pour qu’il soit choisi d’abord.' }),
      iconButton('close', 'Fermer', { class: 'rx-icon-button' }, () => closeModels()));
    const grid = el('div', { class: 'rx-models-grid' });
    reactionModels.forEach((model, index) => {
      const item = button('', { class: 'rx-model', 'data-rx-model': model.id }, () => useModel(index));
      item.append(el('strong', { text: model.label }), el('span', { text: model.hint }), el('small', { text: model.slots.length ? `Il faut : ${model.slots.map(slot => slot.label.toLowerCase()).join(', ')}` : 'Aucun objet nécessaire' }));
      grid.append(item);
    });
    models.replaceChildren(head, grid);
    models.querySelector<HTMLButtonElement>('[data-rx-model]')?.focus();
  }
  modelsToggle.onclick = () => (models.hidden ? openModels() : closeModels());
  models.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); closeModels(); } }, { signal });
  document.addEventListener('pointerdown', event => {
    if (!models.hidden && event.target instanceof Node && !models.contains(event.target) && !modelsToggle.contains(event.target)) closeModels(false);
  }, { signal });

  // ---- Controls ---------------------------------------------------------------------------------

  q<HTMLButtonElement>('[data-rx-new]').onclick = () => newReaction();
  q<HTMLButtonElement>('[data-rx-new-memory]').onclick = newMemory;
  q<HTMLButtonElement>('[data-rx-clear]').onclick = () => { const entries = host.world().reactions?.log; if (entries) entries.length = 0; log.replaceChildren(); logShown = 0; };
  for (const tabButton of root.querySelectorAll<HTMLButtonElement>('[data-rx-tab]')) tabButton.onclick = () => {
    showTab(tabButton.dataset.rxTab as Tab);
    side.scrollTop = 0;
  };
  showTab('reactions');
  showList();
  find.oninput = () => renderList();
  // The list at the keyboard: ↑ ↓ from one to the next, Suppr removes, Ctrl+D duplicates, F2 renames.
  for (const box of [list, memoriesBox]) {
    box.addEventListener('keydown', event => {
      const current = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('.rx-open') : null;
      if (!current) return;
      const items = [...box.querySelectorAll<HTMLElement>('.rx-open')];
      const at = items.indexOf(current);
      const id = current.dataset.rxReaction ?? current.dataset.rxMemory ?? '';
      const reaction = current.dataset.rxReaction !== undefined;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') items[at + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
      else if (event.key === 'Delete') { if (reaction) removeReaction(id); else removeMemory(id); }
      else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd' && reaction) duplicateReaction(id);
      else if (event.key === 'F2') { choose({ kind: reaction ? 'reaction' : 'memory', id }); card.querySelector<HTMLInputElement>('[data-key="label"]')?.select(); }
      else return;
      event.preventDefault();
      event.stopPropagation();
    }, { signal });
  }
  // The card can be docked outside `root` (AUTO-4b): its keys are heard on the card itself.
  const work = q('.rx-work');
  const keys = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    const ctrl = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (ctrl && (key === 'z' || key === 'y') && host.editing() && !target.closest('input, textarea, select, [contenteditable="true"]')) {
      event.preventDefault();
      event.stopPropagation();
      if (key === 'z' && !event.shiftKey) host.undo?.(); else host.redo?.();
      return;
    }
    if (event.key !== 'Escape') return;
    if (pipette) {
      event.stopPropagation();
      pipette = undefined;
      renderCard();
      host.report('Désignation annulée.');
    } else if (picker) {
      event.stopPropagation();
      picker = undefined;
      renderCard();
    }
  };
  work.addEventListener('keydown', keys, { signal });
  root.addEventListener('keydown', event => { if (!work.contains(event.target as Node)) keys(event); }, { signal });

  return {
    /** The room changed (or the mode): the list again, and the card when what it shows changed elsewhere. */
    fill(next: Room) {
      const changed = next !== room;
      room = next;
      if (!changed) return;
      syncPreview();
      const retaken = take();
      renderList();
      if (retaken || !card.childElementCount) renderCard();
      // The sentence follows labels changed elsewhere (an object renamed in « Construire »).
      else if (draft) card.querySelector('[data-rx-sentence]')?.replaceWith(sentenceNode(draft));
    },
    /** The object selected in the view changed: a waiting « ⌖ » takes it; the list marks the reactions that name it. */
    selection(id: string | undefined) {
      if (id === lastSelected) return;
      lastSelected = id;
      if (pipette && id !== undefined) {
        const armed = pipette;
        pipette = undefined;
        if (armed.apply(id)) host.report(`« ${label(id)} » désigné.`);
        else { renderCard(); host.report(`« ${label(id)} » ne convient pas à ce champ : rien n’a changé.`); }
        return;
      }
      if (room) renderList();
      // « ◆ Clé sur « … » » in the timeline names the object selected.
      if (room && doView === 'timeline' && chosen?.kind === 'reaction') renderCard();
    },
    /** Échap: a waiting « ⌖ », the menu « + action » or the models give up first. */
    cancel() {
      if (!models.hidden) { closeModels(); return true; }
      if (!pipette && !picker) return false;
      pipette = undefined;
      picker = undefined;
      renderCard();
      host.report('Désignation annulée.');
      return true;
    },
    /** The level starts or stops being tested in the atelier. */
    test(on: boolean) {
      if (on === testing) return;
      testing = on;
      journal.hidden = !on;
      posing.stop(true);
      syncPreview();
      pipette = undefined;
      picker = undefined;
      closeModels(false);
      liveKey = '';
      log.replaceChildren();
      logShown = 0;
      traced = undefined;
      if (on) follow();
      // The world of the test is the room as edited: the same ids, the card stays on what it showed.
      renderList();
      renderCard();
    },
    live: () => refreshLive(),
    /** Hooks of the 3D editor while keys are posed (docs/46 § 6.5). */
    offset: (id: string) => posing.offset(id),
    record: (candidate: Room, current: Room) => (posing.active && editing() ? posing.record(candidate, current) : candidate),
    turn: (axis: 'x' | 'y' | 'z', degrees: number, ids: readonly string[]) => posing.active && editing() && posing.turn(axis, degrees, ids),
    keyDown: (event: KeyboardEvent) => posing.active && editing() && posing.keyDown(event),
    poseTarget: () => editing() ? posing.targetEntity : undefined,
    /** Leaving the view or the atelier: no more keys posed, the view shows the room again. */
    showList,
    release() { showList(); posing.stop(true); posing.show(false); },
    /**
     * AUTO-4b (docs/97): the card shown in another place (the right panel, next to the graph),
     * or back in its own view (`undefined`). The same element: its listeners stay.
     */
    dock(target: HTMLElement | undefined) {
      if (target) { if (work.parentElement !== target) target.append(work); }
      else if (work.parentElement !== root) root.insertBefore(work, journal);
      work.toggleAttribute('data-docked', !!target);
    },
    /** Opens the card of a reaction (from elsewhere: an inspector, a sentence). */
    open(id: string) { if (reactions().some(item => item.id === id)) choose({ kind: 'reaction', id }); },
    /** Opens the card of a memory (from « Logique du niveau »). */
    openMemory(id: string) { if (memories().some(item => item.id === id)) choose({ kind: 'memory', id }); },
    /** Starts a new reaction from the object selected: started by it, or commanding it. */
    insertReaction,
    create: (mode?: 'when' | 'do', chosen?: { readonly when?: Trigger; readonly step?: Step }) => newReaction(mode, chosen),
    /** ORCH-CLAIR: a reaction started from nothing asks first what launches it. */
    compose(): 'when' | 'do' {
      const picked = selectedObject();
      const { starts, commands } = picked && room ? reactionShortcuts(room, picked) : {};
      const wait: Step = { do: 'wait', seconds: 1 };
      // A door or an exit is what a puzzle commands, though the player also works it by hand.
      if (starts && !(commands && ['door', 'exit'].includes(picked!.mechanism?.type ?? ''))) { newReaction('when', { step: wait }); return 'do'; }
      if (commands) newReaction('do'); else { newReaction(undefined, { step: wait }); guided = draft?.id; }
      return 'when';
    },
    /** The first question of a reaction just composed, once its card is in place. */
    ask(what: 'when' | 'do') { if (chosen?.kind === 'reaction' && draft) openPicker(what, 0, true); },
    /** AUTO-4e.3 (docs/97): what the graph creates, the card chosen (the id, or undefined when refused). */
    newMemory() { const before = chosen; newMemory(); return chosen !== before && chosen?.kind === 'memory' ? chosen.id : undefined; },
    newLink() { linkHost.choose('new'); return chosen?.kind === 'link'; },
    useModel(index: number) { const before = chosen; useModel(index); return chosen !== before && chosen?.kind === 'reaction' ? chosen.id : undefined; },
  };
}
export type ReactionsPanel = ReturnType<typeof mountReactionsPanel>;
