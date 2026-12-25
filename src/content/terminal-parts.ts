import { offeredCapabilityIds, capabilityLabels } from './level-settings';
import { animationCues } from './animation/schema';
import { cueLabels } from './animation/words';
import { artworkIds, artworkNames } from './surface-materials';
import { consoleFaces, faceIds } from './console-faces';
import { PLAY_STATS, statIds } from './play-stats';
import { historyEndings, historyEndingWords, historyTermCounters, historyTermWords } from './player-history';
import { ZIA_DIRECTIONS, ZIA_MOODS, ziaDirections, ziaMoods, ziaReplyChoices } from './zia';
import { faceGestures } from './face-gestures';
import { gestureIds } from './gesture-ids';
import { logicMechanisms } from './asset-kit';
import { comparisonWords, comparisons } from './reactions';
import { objectSignal, reactionObjects } from './reaction-words';
import type { Room } from './room';
import { messageTable } from './terminal-edit';
import {
  hintLevels, inboundStrategies, matchModes, presenceTypes, repeatModes, speakers, terminalCounters, terminalModes, terminalModeWords,
  type NodeType, type TerminalCondition, type TerminalProgram,
} from './terminals';

/**
 * The parts of a terminal program the « ZIA » page edits with forms instead of JSON
 * (docs/47 § 12): effects, condition terms, inbound triggers, scenario steps and the fields of the
 * simple nodes. Each part is described as data — a fixed base (`{ do: 'send' }`) and typed fields
 * — so a single renderer draws every form, and every default, choice list and dependent reset is
 * decided here, without the DOM (tested in Node). A form never invents an id: a reference is
 * picked among what the room and the program hold.
 */

export type PartsRoom = Pick<Room, 'entities' | 'links' | 'memories' | 'animations' | 'objectives' | 'reactions' | 'terminals'> & { readonly ziaReplies?: Room['ziaReplies'] };
export interface PartsContext {
  readonly room: PartsRoom;
  readonly program: TerminalProgram;
}
export type Pair = readonly [string, string];

/** Where the choices of a reference come from. */
export type RefSource =
  | 'signal-flag' | 'signal-number' | 'memory-flag' | 'memory-counter' | 'memory-steps' | 'memory' | 'step'
  | 'clip' | 'var' | 'var-flag' | 'var-number' | 'var-text' | 'command' | 'dialogue' | 'node' | 'hint'
  | 'item' | 'disk' | 'objective' | 'entity' | 'choice'
  /** v45 (docs/49): the room's presence detectors, the program's named blocks and threads. */
  | 'zone' | 'block' | 'topic'
  /** Z-10: ZIA's typical replies, hers and the author's. */
  | 'zia-reply';

export type FieldSpec =
  | { readonly key: string; readonly label: string; readonly type: 'ref'; readonly source: RefSource; readonly from?: string; readonly optional?: true }
  /** A message name: one already used, or a new one (an id). */
  | { readonly key: string; readonly label: string; readonly type: 'message'; readonly optional?: true }
  | { readonly key: string; readonly label: string; readonly type: 'bool'; readonly words?: Pair; readonly default?: boolean }
  | { readonly key: string; readonly label: string; readonly type: 'number'; readonly min: number; readonly max: number; readonly default?: number; readonly optional?: true; readonly integer?: true }
  | { readonly key: string; readonly label: string; readonly type: 'text'; readonly max: number; readonly default?: string; readonly optional?: true; readonly lines?: number }
  | { readonly key: string; readonly label: string; readonly type: 'enum'; readonly values: readonly Pair[]; readonly optional?: true; readonly nullable?: string }
  /**
   * A value whose type follows the memory or the variable named by field `from`. A memory with
   * steps is written by its step's name (`steps: 'name'`, the effect « Régler une mémoire ») or read
   * as its signal, the number of the step (scenarios).
   */
  | { readonly key: string; readonly label: string; readonly type: 'value'; readonly of: 'memory' | 'var'; readonly from: string; readonly steps?: 'name' };

export interface PartKind {
  readonly key: string;
  readonly label: string;
  readonly group: string;
  /** Fixed entries of the part (`{ do: 'send' }`); absent for the condition terms. */
  readonly base: Readonly<Record<string, unknown>>;
  readonly fields: readonly FieldSpec[];
}

type Item = Readonly<Record<string, unknown>>;

// ---- Words --------------------------------------------------------------------------------------

const pairs = <T extends string>(values: readonly T[], words?: Readonly<Partial<Record<T, string>>>): Pair[] => values.map(value => [value, words?.[value] ?? value] as const);
export const speakerWords = { terminal: 'terminal', system: 'système', error: 'erreur' } as const;
export const repeatWords = { always: 'toujours', once: 'une seule fois', cycle: 'variantes à tour de rôle', evolve: 'variantes puis la dernière', random: 'variante tirée (déterministe)' } as const;
export const matchWords = { normalized: 'texte (majuscules, accents, espaces ignorés)', exact: 'texte exact', keywords: 'mots-clés (tous présents)', pattern: 'expression régulière courte' } as const;
export const counterWords = { visits: 'visites du terminal', attempts: 'erreurs', uses: 'utilisations de cette commande', commands: 'commandes tapées', time: 'secondes dans le niveau', session: 'secondes dans la session' } as const;
export const strategyWords = {
  visual: 'visage seulement', sound: 'bip seulement', silent: 'effets seulement', store: 'gardée pour la prochaine connexion',
  notify: 'gardée + avis discret', append: 'dite maintenant si ouvert, sinon gardée', interrupt: 'interrompt puis reprend',
  priority: 'prioritaire (remplace le dialogue)', ignore: 'ignorée si éteint ou verrouillé',
} as const;
const compareChoices = pairs(comparisons, comparisonWords);
const speakerChoices = pairs(speakers, speakerWords);
/** Faces by their French name (the id stays in the data), then the gestures of the face (TF-2). */
export const faceChoices: Pair[] = [
  ...faceIds.map(face => [face, consoleFaces[face].label] as const),
  ...gestureIds.map(gesture => [gesture, `Geste : ${faceGestures[gesture].label}`] as const),
];
const cueChoices = pairs(animationCues, cueLabels);
/** Dialogue node types in words (docs/48, U7). */
export const nodeTypeWords: Readonly<Record<NodeType, string>> = {
  message: 'message', choice: 'choix', input: 'saisie', condition: 'condition', branch: 'aiguillage', action: 'action', emit: 'signal envoyé',
  'wait-signal': 'attente d’un signal', wait: 'pause', hint: 'indice', animation: 'animation', sound: 'son', 'set-var': 'variable',
  mode: 'changement de mode', call: 'appel', zia: 'ZIA répond', return: 'retour', end: 'fin',
};
const modeChoices = pairs(terminalModes, terminalModeWords);
const artworkChoices = pairs(artworkIds, artworkNames);
export const repeatChoices = pairs(repeatModes, repeatWords);
export const matchChoices = pairs(matchModes, matchWords);
export const strategyChoices = pairs(inboundStrategies, strategyWords);
export const hintLevelChoices: Pair[] = hintLevels.map((level, at) => [String(at + 1), `${at + 1} — ${level}`] as const);

// ---- Catalogues ---------------------------------------------------------------------------------

const ref = (key: string, label: string, source: RefSource, extra: { from?: string; optional?: true } = {}): FieldSpec => ({ key, label, type: 'ref', source, ...extra });
const bool = (key: string, label: string, words?: Pair, value = true): FieldSpec => ({ key, label, type: 'bool', ...(words ? { words } : {}), default: value });
const number = (key: string, label: string, min: number, max: number, value = 1, extra: { optional?: true; integer?: true } = {}): FieldSpec => ({ key, label, type: 'number', min, max, default: value, ...extra });
const words = (key: string, label: string, max: number, value?: string, extra: { optional?: true; lines?: number } = {}): FieldSpec => ({ key, label, type: 'text', max, ...(value === undefined ? {} : { default: value }), ...extra });
const choose = (key: string, label: string, values: readonly Pair[], extra: { optional?: true; nullable?: string } = {}): FieldSpec => ({ key, label, type: 'enum', values, ...extra });
const message = (key = 'message', label = 'Message', optional?: true): FieldSpec => ({ key, label, type: 'message', ...(optional ? { optional } : {}) });
const kind = (key: string, label: string, group: string, base: Item, fields: readonly FieldSpec[] = []): PartKind => ({ key, label, group, base, fields });
const effect = (key: string, label: string, group: string, fields: readonly FieldSpec[] = []) => kind(key, label, group, { do: key }, fields);

/** The 24 effects a terminal may run (docs/47 § 7), in the order of the « + effet » menu. */
export const effectKinds: readonly PartKind[] = [
  effect('print', 'Écrire une ligne', 'Parler', [words('text', 'Texte', 600, 'Texte', { lines: 2 }), choose('as', 'Interlocuteur', speakerChoices)]),
  effect('face', 'Changer d’expression', 'Parler', [choose('face', 'Visage', faceChoices)]),
  effect('sound', 'Jouer un son', 'Parler', [choose('cue', 'Son', cueChoices)]),
  effect('image', 'Afficher une image', 'Parler', [choose('image', 'Image', artworkChoices, { nullable: '— retirer l’image —' })]),
  effect('send', 'Envoyer un message (demande)', 'Niveau', [message()]),
  effect('set-memory', 'Régler une mémoire', 'Niveau', [ref('memory', 'Mémoire', 'memory'), { key: 'value', label: 'Valeur', type: 'value', of: 'memory', from: 'memory', steps: 'name' }]),
  effect('add-memory', 'Ajouter à un compteur', 'Niveau', [ref('memory', 'Compteur', 'memory-counter'), number('value', 'Ajouter', -9999, 9999, 1, { integer: true })]),
  effect('toggle-memory', 'Basculer un drapeau', 'Niveau', [ref('memory', 'Drapeau', 'memory-flag')]),
  effect('play', 'Jouer une animation', 'Niveau', [ref('clip', 'Animation', 'clip')]),
  effect('stop', 'Arrêter une animation', 'Niveau', [ref('clip', 'Animation', 'clip')]),
  effect('output', 'Sortie oui / non du terminal', 'Niveau', [bool('value', 'Sortie', ['oui', 'non'])]),
  effect('set-var', 'Régler une variable', 'Terminal', [ref('var', 'Variable', 'var'), { key: 'value', label: 'Valeur', type: 'value', of: 'var', from: 'var' }]),
  effect('add-var', 'Ajouter à une variable', 'Terminal', [ref('var', 'Variable', 'var-number'), number('value', 'Ajouter', -1e6, 1e6, 1)]),
  effect('mode', 'Changer de mode', 'Terminal', [choose('mode', 'Mode', modeChoices)]),
  effect('enable-command', 'Activer une commande', 'Terminal', [ref('command', 'Commande', 'command')]),
  effect('disable-command', 'Désactiver une commande', 'Terminal', [ref('command', 'Commande', 'command')]),
  effect('unlock-hint', 'Débloquer un indice', 'Terminal', [ref('hint', 'Indice', 'hint')]),
  effect('hint', 'Montrer l’indice suivant', 'Terminal'),
  effect('goto', 'Aller à un dialogue', 'Terminal', [ref('dialogue', 'Dialogue', 'dialogue'), ref('node', 'Nœud', 'node', { from: 'dialogue', optional: true })]),
  effect('power', 'Allumer / éteindre', 'Terminal', [bool('on', 'Alimentation', ['allumé', 'éteint'])]),
  effect('lock', 'Verrouiller', 'Terminal'),
  effect('unlock', 'Déverrouiller', 'Terminal'),
  effect('reset', 'Recommencer la session', 'Terminal'),
  effect('close', 'Fermer la session', 'Terminal'),
];

const term = (key: string, label: string, group: string, fields: readonly FieldSpec[]) => kind(key, label, group, {}, fields);
/** The condition terms: those of Orchestrer (same evaluation) and those only a terminal knows. */
export const termKinds: readonly PartKind[] = [
  term('signal-is', 'Objet ou mémoire allumé / éteint', 'Niveau', [ref('entity', 'Objet', 'signal-flag'), bool('is', 'État', ['allumé', 'éteint'])]),
  term('signal-compare', 'Valeur d’un objet comparée', 'Niveau', [ref('entity', 'Objet', 'signal-number'), choose('compare', 'Comparaison', compareChoices), number('value', 'Nombre', -1e6, 1e6)]),
  term('memory-is', 'Drapeau oui / non', 'Niveau', [ref('memory', 'Drapeau', 'memory-flag'), bool('is', 'Vaut', ['oui', 'non'])]),
  term('memory-compare', 'Compteur comparé', 'Niveau', [ref('memory', 'Compteur', 'memory-counter'), choose('compare', 'Comparaison', compareChoices), number('value', 'Nombre', -1e6, 1e6)]),
  term('memory-step', 'Étape d’une énigme', 'Niveau', [ref('memory', 'Étapes', 'memory-steps'), ref('step', 'Étape', 'step', { from: 'memory' })]),
  term('clip', 'Animation en cours / finie', 'Niveau', [ref('clip', 'Animation', 'clip'), choose('is', 'État', [['running', 'en cours'], ['done', 'finie'], ['idle', 'au repos']])]),
  term('received', 'Message reçu', 'Niveau', [message('received')]),
  term('carries', 'Le robot porte', 'Joueur', [ref('carries', 'Objet', 'item')]),
  term('disk', 'Disquette dans la fente', 'Joueur', [ref('disk', 'Disquette', 'disk')]),
  term('capability', 'Capacité du robot', 'Joueur', [choose('capability', 'Capacité', pairs(offeredCapabilityIds, capabilityLabels))]),
  term('var-is', 'Variable oui / non', 'Terminal', [ref('var', 'Variable', 'var-flag'), bool('is', 'Vaut', ['oui', 'non'])]),
  term('var-compare', 'Variable comparée', 'Terminal', [ref('var', 'Variable', 'var-number'), choose('compare', 'Comparaison', compareChoices), number('value', 'Nombre', -1e6, 1e6)]),
  term('var-equals', 'Variable texte égale à', 'Terminal', [ref('var', 'Variable', 'var-text'), words('equals', 'Texte', 80, '')]),
  term('count', 'Compteur du terminal', 'Terminal', [choose('count', 'Compteur', pairs(terminalCounters, counterWords)), choose('compare', 'Comparaison', compareChoices), number('value', 'Nombre', 0, 1e6)]),
  term('command-used', 'Commande utilisée', 'Terminal', [ref('command', 'Commande', 'command'), bool('used', 'Déjà', ['oui', 'non'])]),
  term('dialogue-seen', 'Dialogue vu', 'Terminal', [ref('dialogue', 'Dialogue', 'dialogue'), bool('seen', 'Déjà', ['oui', 'non'])]),
  term('hint-shown', 'Indice montré', 'Terminal', [ref('hint', 'Indice', 'hint'), bool('shown', 'Déjà', ['oui', 'non'])]),
  term('mode', 'Mode du terminal', 'Terminal', [choose('mode', 'Mode', modeChoices)]),
  term('arg', 'Argument de la commande', 'Terminal', [number('arg', 'Argument n°', 0, 3, 0, { integer: true }), words('equals', 'Égal à (vide : présent)', 40, undefined, { optional: true })]),
  // v45 (docs/49): what the other tabs already hold, read as a condition.
  term('zone', 'Le robot est dans une zone', 'Niveau', [ref('zone', 'Zone', 'zone'), bool('is', 'Le robot', ['dedans', 'dehors'])]),
  term('objective', 'Étape d’objectif atteinte', 'Niveau', [ref('objective', 'Étape', 'objective'), bool('done', 'Atteinte', ['oui', 'pas encore'])]),
  term('block', 'Bloc logique', 'Blocs', [ref('block', 'Bloc', 'block'), bool('is', 'Vaut', ['vrai', 'faux'])]),
  term('topic', 'Fil déjà raconté', 'Terminal', [ref('topic', 'Fil', 'topic'), bool('told', 'Déjà', ['oui', 'non'])]),
  // Z-10 (greg answer 483): her mood, shared with her messages and « ZIA répond ».
  term('zia-mood', 'Humeur de ZIA', 'ZIA', [choose('ziaMood', 'Humeur', ziaMoods.map(mood => [mood, ZIA_MOODS[mood].label] as const)), bool('is', 'Elle l’est', ['oui', 'non'])]),
  // Z-11 (greg 2026-12-12): the player's earlier plays of this level.
  term('played', 'Le joueur : ses parties', 'Joueur', [choose('played', 'Compteur', historyTermCounters.map(counter => [counter, historyTermWords[counter]] as const)), choose('compare', 'Comparaison', compareChoices), number('value', 'Nombre', 0, 1e6, 1, { integer: true })]),
  term('last-ending', 'Le joueur : fin de la partie précédente', 'Joueur', [choose('lastEnding', 'Fin', historyEndings.map(ending => [ending, historyEndingWords[ending]] as const)), bool('is', 'Elle a fini ainsi', ['oui', 'non'])]),
  term('zia-heard', 'ZIA a entendu (mot-clé ou #famille)', 'ZIA', [words('ziaHeard', 'Mot-clé ou #famille', 41, '#insulte'), choose('compare', 'Comparaison', compareChoices), number('value', 'Nombre de fois', 0, 999, 1, { integer: true })]),
  term('zia-affection', 'Affection de ZIA', 'ZIA', [choose('ziaAffection', 'Comparaison', compareChoices), number('value', 'Valeur (0 à 100)', 0, 100, 1)]),
  term('stat', 'Statistique de la partie', 'Joueur', [choose('stat', 'Statistique', statIds.map(stat => [stat, PLAY_STATS[stat].label] as const)), choose('compare', 'Comparaison', compareChoices), number('value', 'Nombre', 0, 1e6, 1)]),
];

const on = (key: string, label: string, fields: readonly FieldSpec[] = []) => kind(key, label, 'Quand', { on: key }, fields);
/** What wakes an inbound reaction of a terminal. */
export const inboundTriggerKinds: readonly PartKind[] = [
  on('message', 'Un message arrive', [message()]),
  on('turns-on', 'Un objet ou une mémoire s’allume', [ref('entity', 'Objet', 'signal-flag')]),
  on('turns-off', 'Un objet ou une mémoire s’éteint', [ref('entity', 'Objet', 'signal-flag')]),
  on('changes', 'Un objet ou une mémoire change', [ref('entity', 'Objet', 'entity')]),
  on('connected', 'Le joueur se connecte'),
  on('idle', 'Rien n’est tapé depuis…', [number('seconds', 'Secondes', 1, 600, 20)]),
];

const step = (key: string, label: string, group: string, fields: readonly FieldSpec[] = []) => kind(key, label, group, { do: key }, fields);
const signalValueSpec = (key = 'value'): FieldSpec => ({ key, label: 'Valeur', type: 'value', of: 'memory', from: 'entity' });
/** The steps of a test scenario: what the player or the room does, then what is expected. */
export const scenarioStepKinds: readonly PartKind[] = [
  step('connect', 'Se connecter', 'Faire'),
  step('disconnect', 'Se déconnecter', 'Faire'),
  step('type', 'Taper', 'Faire', [words('text', 'Texte tapé', 200, '')]),
  step('choose', 'Choisir', 'Faire', [ref('choice', 'Choix', 'choice')]),
  step('hint', 'Demander un indice', 'Faire'),
  step('message', 'Un message arrive', 'Faire', [message()]),
  step('signal', 'Un objet ou une mémoire prend une valeur', 'Faire', [ref('entity', 'Objet', 'entity'), signalValueSpec()]),
  step('carry', 'Le robot prend / pose', 'Faire', [ref('item', 'Objet', 'item'), bool('value', 'Porté', ['oui', 'non'])]),
  step('wait', 'Attendre', 'Faire', [number('seconds', 'Secondes', 0, 3600, 1)]),
  step('expect-text', 'Vérifier : le terminal a écrit', 'Vérifier', [words('contains', 'Texte', 200, 'Texte'), { key: 'not', label: 'Inverse (n’a pas écrit)', type: 'enum', values: [['true', 'oui']], optional: true }]),
  step('expect-sent', 'Vérifier : message envoyé', 'Vérifier', [message(), { key: 'not', label: 'Inverse (pas envoyé)', type: 'enum', values: [['true', 'oui']], optional: true }]),
  step('expect-var', 'Vérifier : variable', 'Vérifier', [ref('var', 'Variable', 'var'), { key: 'value', label: 'Valeur', type: 'value', of: 'var', from: 'var' }]),
  step('expect-memory', 'Vérifier : mémoire', 'Vérifier', [ref('memory', 'Mémoire', 'memory'), { key: 'value', label: 'Valeur', type: 'value', of: 'memory', from: 'memory' }]),
  step('expect-mode', 'Vérifier : mode', 'Vérifier', [choose('mode', 'Mode', modeChoices)]),
  step('expect-face', 'Vérifier : expression', 'Vérifier', [choose('face', 'Visage', faceChoices)]),
  step('expect-open', 'Vérifier : session ouverte', 'Vérifier', [bool('value', 'Ouverte', ['oui', 'non'])]),
];

/** The fields of the nodes that hold values (their arrows are {@link nodeOutputs}). */
export const nodeFieldKinds: Readonly<Record<string, readonly FieldSpec[]>> = {
  emit: [message()],
  'wait-signal': [message(), words('text', 'Texte pendant l’attente', 600, undefined, { optional: true }), number('timeout', 'Délai (s, vide : sans fin)', 0.1, 600, 10, { optional: true })],
  wait: [number('seconds', 'Secondes', 0.05, 600, 1)],
  animation: [choose('face', 'Visage', faceChoices, { optional: true }), ref('clip', 'Animation', 'clip', { optional: true })],
  sound: [choose('cue', 'Son', cueChoices)],
  'set-var': [ref('var', 'Variable', 'var'), { key: 'value', label: 'Valeur', type: 'value', of: 'var', from: 'var' }],
  mode: [choose('mode', 'Mode', modeChoices)],
  call: [ref('dialogue', 'Dialogue appelé', 'dialogue')],
  zia: [
    ref('say', 'Réplique type', 'zia-reply'),
    choose('direction', 'Direction montrée', ziaDirections.map(way => [way, `${ZIA_DIRECTIONS[way].symbol} ${ZIA_DIRECTIONS[way].words}`] as const), { optional: true }),
    choose('mood', 'Humeur (vide : celle de la réplique)', ziaMoods.map(mood => [mood, ZIA_MOODS[mood].label] as const), { optional: true }),
  ],
};

// ---- Choices and defaults -----------------------------------------------------------------------

const emptyWords: Readonly<Record<RefSource, string>> = {
  'signal-flag': 'aucun objet oui / non ni drapeau dans le niveau', 'signal-number': 'aucun objet à valeur numérique ni compteur dans le niveau',
  'memory-flag': 'aucun drapeau (mémoires d’Orchestrer)', 'memory-counter': 'aucun compteur (mémoires d’Orchestrer)', 'memory-steps': 'aucune mémoire à étapes',
  memory: 'aucune mémoire (Orchestrer › Mémoires)', step: 'cette mémoire n’a pas d’étapes', clip: 'aucune animation (atelier « Animer »)',
  var: 'aucune variable (onglet Variables)', 'var-flag': 'aucune variable oui / non', 'var-number': 'aucune variable nombre', 'var-text': 'aucune variable texte',
  command: 'aucune commande', dialogue: 'aucun dialogue', node: 'aucun nœud', hint: 'aucun indice', item: 'aucun objet à prendre dans le niveau',
  disk: 'aucune disquette dans le niveau', objective: 'aucune étape d’objectif (Réglages du niveau › Objectifs)', entity: 'aucun objet dans le niveau', choice: 'aucun choix dans les dialogues',
  'zia-reply': 'aucune réplique type', zone: 'aucune zone, plaque ni caméra dans le niveau', block: 'aucun bloc logique (section « Blocs logiques »)', topic: 'aucun fil de discussion',
};
export const emptyText = (source: RefSource) => emptyWords[source];

/** Every message a form may suggest: those already sent or listened to in the room. */
export function knownMessages(context: PartsContext): string[] {
  return messageTable(context.room).map(entry => entry.message);
}

const isLogic = (type: string) => (logicMechanisms as readonly string[]).includes(type);

/**
 * Objects, then memories, then the logic blocks of the wiring (ET, OU, bascule…): a terminal reads
 * them as Orchestrer reads them, so a gate built in « Câblage » is reused instead of rewritten.
 */
function signals(context: PartsContext, kind: 'boolean' | 'number' | undefined): Pair[] {
  const fits = (entity: Parameters<typeof objectSignal>[0]) => (kind ? objectSignal(entity) === kind : objectSignal(entity) !== undefined);
  const objects = reactionObjects(context.room).filter(fits);
  const memories = (context.room.memories ?? []).filter(memory => (kind === undefined ? true : kind === 'boolean' ? memory.kind === 'flag' : memory.kind !== 'flag'));
  const logic = context.room.entities.filter(entity => entity.mechanism && isLogic(entity.mechanism.type) && entity.mechanism.type !== 'animation' && fits(entity));
  return [
    ...objects.map(entity => [entity.id, entity.label] as const),
    ...memories.map(memory => [memory.id, `${memory.label} (mémoire)`] as const),
    ...logic.map(entity => [entity.id, `${entity.label} (câblage)`] as const),
  ];
}

/** The choices of a reference field, given the part being edited (for the dependent ones). */
export function refChoices(context: PartsContext, source: RefSource, item: Item = {}, from?: string): Pair[] {
  const { room, program } = context;
  const memories = room.memories ?? [];
  const variables = program.variables;
  switch (source) {
    case 'signal-flag': return signals(context, 'boolean');
    case 'signal-number': return signals(context, 'number');
    case 'entity': return signals(context, undefined);
    case 'memory': return memories.map(memory => [memory.id, memory.label] as const);
    case 'memory-flag': return memories.filter(memory => memory.kind === 'flag').map(memory => [memory.id, memory.label] as const);
    case 'memory-counter': return memories.filter(memory => memory.kind === 'counter').map(memory => [memory.id, memory.label] as const);
    case 'memory-steps': return memories.filter(memory => memory.kind === 'steps').map(memory => [memory.id, memory.label] as const);
    case 'step': {
      const memory = memories.find(entry => entry.id === item[from ?? 'memory']);
      return memory?.kind === 'steps' ? memory.values.map(value => [value, value] as const) : [];
    }
    case 'clip': return (room.animations?.clips ?? []).map(clip => [clip.id, clip.label] as const);
    case 'var': return variables.map(variable => [variable.id, variable.label] as const);
    case 'var-flag': return variables.filter(variable => variable.kind === 'flag').map(variable => [variable.id, variable.label] as const);
    case 'var-number': return variables.filter(variable => variable.kind === 'number').map(variable => [variable.id, variable.label] as const);
    case 'var-text': return variables.filter(variable => variable.kind === 'text').map(variable => [variable.id, variable.label] as const);
    case 'command': return program.commands.map(command => [command.id, command.name] as const);
    case 'dialogue': return program.dialogues.map(dialogue => [dialogue.id, dialogue.label] as const);
    case 'node': return program.dialogues.find(dialogue => dialogue.id === item[from ?? 'dialogue'])?.nodes.map(node => [node.id, `${node.id} (${node.type})`] as const) ?? [];
    case 'hint': return program.hints.map(hint => [hint.id, `${hint.id} — ${hint.text.slice(0, 40)}`] as const);
    case 'item': return room.entities.filter(entity => entity.mechanism?.type === 'item').map(entity => [entity.id, entity.label] as const);
    case 'disk': return room.entities.filter(entity => entity.mechanism?.type === 'item' && (entity.mechanism as { disk?: unknown }).disk !== undefined).map(entity => [entity.id, entity.label] as const);
    case 'objective': return (room.objectives?.steps ?? []).map(entry => [entry.id, (entry as { label?: string }).label ?? entry.id] as const);
    case 'zone': return room.entities.filter(entity => (presenceTypes as readonly string[]).includes(entity.mechanism?.type ?? '')).map(entity => [entity.id, entity.label] as const);
    case 'block': return program.blocks.map(block => [block.id, block.label] as const);
    case 'topic': return program.topics.map(topic => [topic.id, topic.label] as const);
    case 'zia-reply': return ziaReplyChoices(room.ziaReplies);
    case 'choice': {
      const seen = new Set<string>();
      const result: Pair[] = [];
      for (const dialogue of program.dialogues) for (const node of dialogue.nodes) if (node.type === 'choice') for (const option of node.choices) {
        if (!seen.has(option.id)) { seen.add(option.id); result.push([option.id, `${option.label} (${dialogue.label})`]); }
      }
      return result;
    }
  }
}

/** The type a `value` field takes for the memory or variable it follows. */
export type ValueShape = { readonly type: 'bool'; readonly words: Pair } | { readonly type: 'number'; readonly min: number; readonly max: number } | { readonly type: 'text'; readonly max: number } | { readonly type: 'enum'; readonly values: readonly Pair[] };
export function valueShape(context: PartsContext, spec: Extract<FieldSpec, { type: 'value' }>, item: Item): ValueShape {
  const target = item[spec.from];
  if (spec.of === 'var') {
    const variable = context.program.variables.find(entry => entry.id === target);
    if (variable?.kind === 'flag') return { type: 'bool', words: ['oui', 'non'] };
    if (variable?.kind === 'text') return { type: 'text', max: 80 };
    return { type: 'number', min: -1e6, max: 1e6 };
  }
  const memory = context.room.memories?.find(entry => entry.id === target);
  if (memory?.kind === 'steps') {
    return spec.steps === 'name' ? { type: 'enum', values: memory.values.map(value => [value, value] as const) }
      : { type: 'enum', values: memory.values.map((value, at) => [String(at + 1), `${at + 1} — ${value}`] as const) };
  }
  if (memory?.kind === 'counter') return { type: 'number', min: -9999, max: 9999 };
  if (memory?.kind === 'flag') return { type: 'bool', words: ['oui', 'non'] };
  // An object's own signal (a scenario step): yes/no or a number.
  const entity = context.room.entities.find(entry => entry.id === target);
  if (entity && objectSignal(entity) === 'number') return { type: 'number', min: -1e6, max: 1e6 };
  return { type: 'bool', words: ['allumé', 'éteint'] };
}

/** The first value that fits: yes, 1, empty text, the first step (its name, or its number 1). */
function valueDefault(context: PartsContext, spec: Extract<FieldSpec, { type: 'value' }>, item: Item): unknown {
  const shape = valueShape(context, spec, item);
  if (shape.type === 'bool') return true;
  if (shape.type === 'text') return '';
  if (shape.type === 'number') return 1;
  return spec.steps === 'name' ? shape.values[0]?.[0] ?? '' : 1;
}

/** What an enum choice of a `value` field stores: a step's name, or its number. */
export function valueFromChoice(spec: Extract<FieldSpec, { type: 'value' }>, choice: string): string | number {
  return spec.steps === 'name' ? choice : Number(choice);
}

/** Whether `value` is a choice of the field (references only). */
function fits(context: PartsContext, spec: FieldSpec, item: Item, value: unknown) {
  if (spec.type !== 'ref') return value !== undefined;
  return refChoices(context, spec.source, item, spec.from).some(([key]) => key === value);
}

function fieldDefault(context: PartsContext, spec: FieldSpec, item: Item): unknown {
  switch (spec.type) {
    case 'ref': {
      if (spec.optional) return undefined;
      const first = refChoices(context, spec.source, item, spec.from)[0];
      if (!first) throw new Error(`${spec.label} : ${emptyWords[spec.source]}.`);
      return first[0];
    }
    case 'message': return spec.optional ? undefined : knownMessages(context)[0] ?? 'demande';
    case 'bool': return spec.default ?? true;
    case 'number': return spec.optional ? undefined : spec.default ?? Math.max(spec.min, Math.min(spec.max, 0));
    case 'text': return spec.optional ? undefined : spec.default ?? '';
    case 'enum': return spec.optional ? undefined : spec.values[0]![0];
    case 'value': return valueDefault(context, spec, item);
  }
}

function assign(item: Record<string, unknown>, key: string, value: unknown) {
  if (value === undefined) delete item[key];
  else item[key] = value;
}

/**
 * A new part of a kind, every field at its default (the first reference the room offers). From a
 * previous part, the fields of the same name that still fit are kept (« Jouer » → « Arrêter »
 * keeps its animation). Throws, in words, when the room lacks what the kind must name.
 */
export function blankPart(context: PartsContext, kind: PartKind, previous: Item = {}): Record<string, unknown> {
  const item: Record<string, unknown> = { ...kind.base };
  for (const spec of kind.fields) {
    const kept = previous[spec.key];
    const keep = kept !== undefined && spec.type !== 'value' && fits(context, spec, item, kept) && (spec.type !== 'enum' || spec.values.some(([key]) => key === kept));
    assign(item, spec.key, keep ? kept : fieldDefault(context, spec, item));
  }
  return item;
}

/** One field changed; the fields that follow it (a step of a memory, a node of a dialogue, a value) start again. */
export function setPartField(context: PartsContext, kind: PartKind | readonly FieldSpec[], item: Item, key: string, value: unknown): Record<string, unknown> {
  const fields = 'fields' in kind ? kind.fields : kind;
  const next: Record<string, unknown> = { ...item };
  assign(next, key, value);
  for (const spec of fields) {
    const follows = (spec.type === 'ref' && spec.from === key) || (spec.type === 'value' && spec.from === key);
    if (follows) assign(next, spec.key, spec.type === 'ref' && spec.optional ? undefined : fieldDefault(context, spec, next));
  }
  return next;
}

/** The kind of a part: same fixed entries, required fields present, nothing unknown. */
export function kindOf(kinds: readonly PartKind[], item: Item): PartKind | undefined {
  const keys = Object.keys(item);
  return kinds.find(kind => {
    if (!Object.entries(kind.base).every(([key, value]) => item[key] === value)) return false;
    const allowed = new Set([...Object.keys(kind.base), ...kind.fields.map(spec => spec.key)]);
    if (!keys.every(key => allowed.has(key))) return false;
    return kind.fields.every(spec => isOptional(spec) || item[spec.key] !== undefined);
  });
}

export function isOptional(spec: FieldSpec) {
  return 'optional' in spec && spec.optional === true;
}

/** Parses what a text box holds for a number field; `undefined` when empty (optional fields). */
export function parseNumber(text: string): number | undefined {
  const clean = text.trim().replace(',', '.');
  if (clean === '') return undefined;
  const value = Number(clean);
  return Number.isFinite(value) ? value : undefined;
}

// ---- Conditions as a tree -----------------------------------------------------------------------

/** Where a part of a condition is: indices in groups, `not` through a negation. */
export type ConditionPath = readonly (number | 'not')[];

export const isGroup = (item: TerminalCondition): item is { readonly all: readonly TerminalCondition[] } | { readonly any: readonly TerminalCondition[] } => 'all' in item || 'any' in item;
export const groupItems = (item: TerminalCondition): readonly TerminalCondition[] => ('all' in item ? item.all : 'any' in item ? item.any : []);
const withItems = (group: TerminalCondition, items: readonly TerminalCondition[]): TerminalCondition => ('all' in group ? { all: items } : { any: items });

export function conditionAt(root: TerminalCondition | undefined, path: ConditionPath): TerminalCondition | undefined {
  let item = root;
  for (const part of path) {
    if (!item) return undefined;
    if (part === 'not') item = 'not' in item ? item.not : undefined;
    else item = groupItems(item)[part];
  }
  return item;
}

/**
 * The condition with the part at `path` replaced — or removed when `value` is undefined: a group
 * left empty and a negation left without its part go away with it; the whole condition may end
 * empty (undefined: « toujours »).
 */
export function replaceCondition(root: TerminalCondition | undefined, path: ConditionPath, value: TerminalCondition | undefined): TerminalCondition | undefined {
  if (!path.length) return value;
  if (!root) throw new Error('Condition introuvable.');
  const [head, ...rest] = path;
  if (head === 'not') {
    if (!('not' in root)) throw new Error('Condition introuvable.');
    const inner = replaceCondition(root.not, rest, value);
    return inner === undefined ? undefined : { not: inner };
  }
  const items = groupItems(root);
  if (head === undefined || head >= items.length) throw new Error('Condition introuvable.');
  const inner = replaceCondition(items[head], rest, value);
  const next = inner === undefined ? items.filter((_, at) => at !== head) : items.map((item, at) => (at === head ? inner : item));
  return next.length ? withItems(root, next) : undefined;
}

/** Adds a part: into a group, or beside a single term (they become « toutes »). */
export function addToCondition(root: TerminalCondition | undefined, path: ConditionPath, part: TerminalCondition): TerminalCondition {
  const target = conditionAt(root, path);
  if (!target) {
    if (path.length) throw new Error('Condition introuvable.');
    return part;
  }
  const next = isGroup(target) ? withItems(target, [...groupItems(target), part]) : { all: [target, part] };
  return replaceCondition(root, path, next)!;
}

/** « toutes » ⇄ « au moins une ». */
export function setGroupMode(root: TerminalCondition | undefined, path: ConditionPath, mode: 'all' | 'any'): TerminalCondition | undefined {
  const target = conditionAt(root, path);
  if (!target || !isGroup(target)) throw new Error('Ce n’est pas un groupe.');
  return replaceCondition(root, path, mode === 'all' ? { all: groupItems(target) } : { any: groupItems(target) });
}

/** NON on or off, around the part at `path` (the path of the negation itself when it is on). */
export function toggleNot(root: TerminalCondition | undefined, path: ConditionPath): TerminalCondition | undefined {
  const target = conditionAt(root, path);
  if (!target) throw new Error('Condition introuvable.');
  return replaceCondition(root, path, 'not' in target ? target.not : { not: target });
}

/** How deep groups and negations go (the schema accepts 3). */
export function conditionDepth(item: TerminalCondition | undefined): number {
  if (!item) return 0;
  if ('not' in item) return 1 + conditionDepth(item.not);
  if (isGroup(item)) return 1 + Math.max(0, ...groupItems(item).map(conditionDepth));
  return 0;
}
