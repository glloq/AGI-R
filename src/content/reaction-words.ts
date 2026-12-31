import { inputHeld, isSecondLeaf } from './approach-door';
import { clerkEvents, clerkEventWords } from './clerk';
import { CLERK_GESTURES, clerkGestures } from './clerk-gestures';
import { canCompanion, COMPANION_GESTURES, companionEvents, companionEventWords, companionGestures } from './companion';
import { carriable, courierEvents, courierEventWords, courierOrders, courierOrderWords, placeWords } from './couriers';
import { zPetEvents, zPetEventWords, zPetOrders, zPetOrderWords, zPetGestures } from './z-pet';
import { Z_PET_GESTURES } from './z-pet-gestures';
import { logicMechanisms } from './asset-kit';
import { leadOfBelt } from './belt-lead';
import type { Animations } from './animation/schema';
import { cueLabels, robotActionLabels } from './animation/words';
import { behaviours } from './animation/behaviours';
import { properties } from './animation/properties';
import { motionDuration } from './reaction-clips';
import { plainNumber, plainSeconds } from './mechanism-summary';
import { hasSteps, stepWords } from './mechanism-traits';
import { ports, signalKind, type Entity, type Room } from './room';
import { shownText, unknownValues } from './live-text';
import { spokenPlaces } from './spoken-values';
import { numbersRead } from './reaction-blocks';
import { type ObjectGroup, memoryDisplays, reactionEntities, reactionMemories, readNames, commandedObjects, eachTrigger, termObjects, triggerObjects, type CalcOp, type RobotState, type Value, slimeEventsOf, slimeEventWords, slimeOrders, slimeOrderWords, capsuleEvents, capsuleEventWords, comparisonWords, terminalEventWords, terminalOpWords, walkSteps, type Comparison, type Condition, type Memory, type Motion, type MotionTrack, type Reaction, type RobotCommand, type Step, type Term, type Trigger } from './reactions';
import { inputName } from './wiring-graph';
import { capabilityLabels, capabilityOpLabels } from './level-settings';
import { robotModeLabels, robotModeOpLabels } from './robot-modes';
import { actionText, quoted, releaseText } from './wiring-reading';
import { ZIA_DIRECTIONS, ZIA_INTENTS, ZIA_MOODS, ZIA_NETWORK_WORDS, type ZiaIntent, type ZiaNetwork, type ZiaReply } from './zia';
import { type ZiaKeywords } from './zia-keywords';
import { heardName } from './zia-answers';
import { historyEndingWords, historyTermWords } from './player-history';
import { PLAY_STATS } from './play-stats';
import { aiCast } from './ai-cast';

/**
 * Reactions in words (docs/45 § 9): the sentence on top of a card, the choices of its lists,
 * and the journal of a test. Everything is computed from what is stored; nothing here is stored.
 */
export type ReactionRoom = Pick<Room, 'entities' | 'links'> & {
  readonly animations?: Animations | undefined;
  readonly memories?: readonly Memory[] | undefined;
  readonly reactions?: readonly Reaction[] | undefined;
  readonly terminals?: readonly { readonly id: string; readonly label?: string }[] | undefined;
  readonly motions?: readonly Motion[] | undefined;
  readonly objectGroups?: readonly ObjectGroup[] | undefined;
  readonly ziaReplies?: readonly ZiaReply[] | undefined;
  /** RESEAU-2: the rooms of the plan « Réseau de ZIA » may name. */
  readonly floorPlan?: { readonly rooms: readonly { readonly id: string; readonly label: string }[] } | undefined;
  /** Lot DG-1: the dialogues an action may start. */
  readonly dialogues?: Room['dialogues'];
  readonly ziaKeywords?: ZiaKeywords | undefined;
  readonly settings?: Room['settings'] | undefined;
};

const isLogic = (type: string) => (logicMechanisms as readonly string[]).includes(type);
const entityOf = (room: ReactionRoom, id: string) => room.entities.find(item => item.id === id);
const memoryOf = (room: ReactionRoom, id: string) => room.memories?.find(item => item.id === id);
const clipOf = (room: ReactionRoom, id: string) => room.animations?.clips.find(item => item.id === id);
const entityName = (room: ReactionRoom, id: string) => { const item = entityOf(room, id); return item ? quoted(item.label) : '(objet supprimé)'; };
const memoryName = (room: ReactionRoom, id: string) => { const item = memoryOf(room, id); return item ? quoted(item.label) : '(mémoire supprimée)'; };
const clipName = (room: ReactionRoom, id: string) => { const item = clipOf(room, id); return item ? quoted(item.label) : '(animation supprimée)'; };
const seconds = (value: number) => plainSeconds(value);
const compared = (mode: Comparison, value: number) => `${comparisonWords[mode]} ${plainNumber(value)}`;
/** The number of an object: « vaut 3 », or « est au cran 3 » for a lever, a selector… (LIENS-35). */
const objectCompared = (entity: Pick<Entity, 'mechanism'> | undefined, mode: Comparison, value: number) =>
  hasSteps(entity?.mechanism) && Number.isInteger(value) ? `${stepWords[mode]} ${value}` : compared(mode, value);

// ---- What objects can do in a reaction ---------------------------------------------------------

/** Objects of the room a reaction may name: not the logic blocks of the advanced wiring, nor the second leaf of a door. */
const planRoomName = (room: ReactionRoom, id: string) => { const item = room.floorPlan?.rooms.find(entry => entry.id === id); return item ? quoted(item.label) : '(pièce supprimée)'; };

/** RESEAU-2 (docs/213): where « Réseau de ZIA » acts, and what it may set there (both editors of the action). */
export function ziaNetworkChoices(room: ReactionRoom, step: Extract<Step, { do: 'zia-network' }>) {
  const rooms = room.floorPlan?.rooms ?? [];
  const lost = step.room !== undefined && !rooms.some(item => item.id === step.room);
  const where: (readonly [string, string])[] = [['', 'tout le niveau'], ...rooms.map(item => [item.id, item.label] as const), ...(lost ? [[step.room!, '(pièce supprimée)'] as const] : [])];
  const own = step.room === undefined ? 'celui de chaque pièce' : 'celui de la pièce';
  const values: (readonly [string, string])[] = [['rooms', own], ...([3, 2, 1, 0] as const).map(value => [String(value), step.room === undefined ? `${ZIA_NETWORK_WORDS[value]} partout` : ZIA_NETWORK_WORDS[value]] as const)];
  return {
    where, values,
    setWhere: (id: string): Step => ({ do: 'zia-network', value: step.value, ...(id ? { room: id } : {}) }),
    setValue: (value: string): Step => ({ ...step, value: value === 'rooms' ? 'rooms' : Number(value) }),
  };
}

export const reactionObjects = (room: ReactionRoom) => room.entities.filter(item => !isSecondLeaf(item.id) && (item.slime || item.companion || item.courier || (item.mechanism && !isLogic(item.mechanism.type))));

/** Whether anything fires a laser in this level (docs/165): only then may an object « reçoit un tir laser ». */
export const shotWords = { hit: 'encaisse un tir', parried: 'pare un tir' } as const;
export const firesLaser = (room: Pick<ReactionRoom, 'settings'> & Partial<Pick<ReactionRoom, 'entities'>>) => ['start', 'disk'].includes(room.settings?.capabilities?.laser ?? 'off') || Boolean(room.entities?.some(item => item.slime?.laser));
/** The plain solid things of a level with a laser: they do nothing, but a reaction may start when one is shot. */
export const laserTargets = (room: ReactionRoom) => (firesLaser(room) ? room.entities.filter(item => item.solid && !item.slime && !item.mechanism) : []);

/** The signal of an object: yes/no, a number, or none. */
export const objectSignal = (entity: Pick<Entity, 'mechanism'> | undefined) => (entity?.mechanism ? signalKind(entity.mechanism) : undefined);
export const isInteractive = (entity: Pick<Entity, 'mechanism'> | undefined) => (entity?.mechanism ? ports[entity.mechanism.type].interactive === true : false);
/** A sensor detects (plate, zone, camera…); a command is operated by the player. */
export const detects = (entity: Pick<Entity, 'mechanism'> | undefined) =>
  // CLERK sees R-01 come, whatever E does (CLERK-2).
  objectSignal(entity) === 'boolean' && (!isInteractive(entity) || entity?.mechanism?.type === 'clerk')
  // A camera has an input too: its power, not what it says (LIENS-17, docs/140).
  && (entity?.mechanism?.type === 'security-camera' || entity?.mechanism?.type === 'clerk' || !(entity?.mechanism && ports[entity.mechanism.type].inputs))
  // A display says whether it is seen, not whether something is there (LIENS-21).
  && entity?.mechanism?.type !== 'decal';
/** A display always in sight never changes: it starts nothing (LIENS-21). A hidden one appears. */
const alwaysShown = (entity: Pick<Entity, 'mechanism'>) => entity.mechanism?.type === 'decal' && entity.mechanism.reveal === 'always';
/** An exit ends the level when R-01 takes it: nothing starts from that, only from its lock, if it has one (FINITION-6). */
const isExit = (entity: Pick<Entity, 'mechanism'>) => entity.mechanism?.type === 'exit';
const openExit = (entity: Pick<Entity, 'mechanism'>) => entity.mechanism?.type === 'exit' && !entity.mechanism.locked;
/** What an author would first start a reaction from: a control, a sensor, a slime, a hidden display. */
export const startsReactions = (entity: Pick<Entity, 'mechanism' | 'slime' | 'companion' | 'courier'>) =>
  entity.slime !== undefined || entity.companion !== undefined || entity.courier !== undefined || (isInteractive(entity) && !openExit(entity)) || detects(entity) || (entity.mechanism?.type === 'decal' && !alwaysShown(entity));

/**
 * The yes and no of an object, in the words of what the player sees (LIENS-21, docs/140):
 * it turns on, it turns off, it is on, it is not.
 */
type StateWords = readonly [on: string, off: string, is: string, not: string];
const lit: StateWords = ['s’allume', 's’éteint', 'est allumé', 'est éteint'];
const stateWords: Partial<Record<NonNullable<Entity['mechanism']>['type'], StateWords>> = {
  door: ['s’ouvre', 'se ferme', 'est ouverte', 'est fermée'],
  exit: ['se déverrouille', 'se verrouille', 'est déverrouillée', 'est verrouillée'],
  lamp: lit, projector: lit, 'photo-projector': lit,
  light: ['s’allume', 's’éteint', 'est allumée', 'est éteinte'],
  conveyor: ['se met à tourner', 's’arrête', 'tourne', 'ne tourne pas'],
  'z-pet': ['est réveillé', 'est endormi', 'est réveillé', 'dort'],
  clerk: ['valide le dossier', 'reprend sa validation', 'a validé le dossier', 'n’a pas validé le dossier'],
  decal: ['apparaît', 'disparaît', 'est visible', 'n’est pas visible'],
  // LIENS-36: R-01's shot, or the beam of a laser.
  receiver: ['reçoit un rayon', 'ne reçoit plus de rayon', 'reçoit un rayon', 'ne reçoit pas de rayon'],
};
/** What a terminal says « oui » to: its game won, or its question answered (LIENS-31). */
const solvedWords = (game: boolean): StateWords => game
  ? ['voit son jeu gagné', 'revient à zéro', 'a son jeu gagné', 'n’a pas son jeu gagné']
  : ['reçoit la bonne réponse', 'revient à zéro', 'a reçu la bonne réponse', 'n’a pas reçu la bonne réponse'];
/** A zone that waits for R-01 itself, not for a vehicle or a part (NOUVEL-AUTEUR). */
const awaitsRobot = (entity: Pick<Entity, 'mechanism'> | undefined) =>
  entity?.mechanism?.type === 'zone' && !entity.mechanism.vehicle && !entity.mechanism.part;
/** « R-01 entre dans “Hall” », the words the author chose it by; `also`: several objects keep the common sentence. */
const robotIn = (room: ReactionRoom, item: { entity: string; also?: readonly string[] | undefined; groupId?: string | undefined }, words: string) =>
  item.also || item.groupId || !awaitsRobot(entityOf(room, item.entity)) ? undefined : `R-01 ${words} ${entityName(room, item.entity).replace('« Pièce · ', '« ')}`;
const wordsOf = (entity: Pick<Entity, 'mechanism'> | undefined): StateWords =>
  entity?.mechanism?.type === 'terminal' ? solvedWords(entity.mechanism.grid !== undefined || entity.mechanism.circuit !== undefined || entity.mechanism.table !== undefined) :
  awaitsRobot(entity) ? ['voit R-01 entrer', 'voit R-01 sortir', 'voit R-01', 'ne voit pas R-01'] :
  (entity?.mechanism && stateWords[entity.mechanism.type])
    ?? (detects(entity) ? ['détecte', 'ne détecte plus', 'détecte', 'ne détecte pas'] : ['s’active', 'se désactive', 'est en marche', 'est à l’arrêt']);
/** What the player does to it: a key is picked up, a block pushed, anything else operated. */
const handled = (entity: Pick<Entity, 'mechanism'> | undefined): readonly [done: string, by: string] =>
  entity?.mechanism?.type === 'item' ? ['est ramassé', 'on ramasse'] : entity?.mechanism?.type === 'push-block' ? ['est poussé', 'on pousse'] : entity?.mechanism?.type === 'clerk' ? ['est appelé (E)', 'on appelle (E)'] : entity?.mechanism?.type === 'z-pet' ? ['est touché (E)', 'on touche (E)'] : ['est actionné', 'on actionne'];

/** The inputs of an object that a reaction can command: those no wire holds (« une entrée a un seul maître »). */
export function commandableInputs(room: ReactionRoom, entity: Pick<Entity, 'id' | 'mechanism'>): [string, 'boolean' | 'number'][] {
  if (!entity.mechanism || isLogic(entity.mechanism.type)) return [];
  // A lift's landing doors and lamps (lot ASC-1) follow its cabin: nothing else commands them.
  if (room.entities.some(item => item.mechanism?.type === 'elevator' && item.mechanism.landings?.some(ids => ids.includes(entity.id)))) return [];
  // TAPIS-4: the pieces of a belt line are commanded by its first one.
  if (leadOfBelt(room, entity)) return [];
  const inputs = ports[entity.mechanism.type].inputs ?? {};
  return Object.entries(inputs).filter(([input]) => !inputHeld(room, entity.id, input));
}
/** The inputs held by a wire: the card says so rather than offering a verb that would be refused. */
export const linkedInputs = (room: ReactionRoom, entity: Pick<Entity, 'id' | 'mechanism'>) =>
  Object.keys((entity.mechanism && ports[entity.mechanism.type].inputs) ?? {}).filter(input => inputHeld(room, entity.id, input));

export interface Choice<T> { readonly value: string; readonly label: string; make(): T }

/** The actions an object offers, as the verbs of the game (« Ouvrir », « Fermer », « Basculer »…). */
export function objectActions(room: ReactionRoom, entity: Pick<Entity, 'id' | 'label' | 'model' | 'mechanism' | 'slime' | 'companion' | 'courier'>): Choice<Step>[] {
  const choices: Choice<Step>[] = [];
  if (entity.slime) for (const order of slimeOrders) choices.push({ value: `slime:${order}`, label: slimeOrderWords[order], make: () => ({ do: 'slime', entity: entity.id, order }) });
  if (entity.companion && canCompanion(entity)) for (const gesture of companionGestures) choices.push({ value: `companion:${gesture}`, label: `Geste : ${COMPANION_GESTURES[gesture].label.toLowerCase()}`, make: () => ({ do: 'companion', entity: entity.id, gesture }) });
  if (entity.courier) {
    const own = room.entities.find(item => item.id === entity.id), load = entity.courier.load ?? (own && carriable(own, room.entities)[0]?.id);
    for (const order of courierOrders) if (order === 'carry' ? load : order !== 'drop' || load) choices.push({ value: `courier:${order}`, label: courierOrderWords[order],
      make: () => ({ do: 'courier', entity: entity.id, order, ...(order === 'carry' && !entity.courier!.load ? { load: load! } : {}) }) });
  }
  if (entity.mechanism?.type === 'clerk') choices.push(
    ...clerkGestures.map((gesture): Choice<Step> => ({ value: `clerk:${gesture}`, label: `Geste : ${CLERK_GESTURES[gesture].label.toLowerCase()}`, make: () => ({ do: 'clerk', entity: entity.id, gesture }) })),
    { value: 'clerk:', label: 'Écrire sur l’afficheur', make: () => ({ do: 'clerk', entity: entity.id, text: 'BONJOUR', seconds: 3 }) });
  if (entity.mechanism?.type === 'z-pet') choices.push(
    ...zPetGestures.map((gesture): Choice<Step> => ({ value: `z-pet:${gesture}`, label: `Geste : ${Z_PET_GESTURES[gesture].label.toLowerCase()}`, make: () => ({ do: 'z-pet', entity: entity.id, gesture }) })),
    ...zPetOrders.map((order): Choice<Step> => ({ value: `z-pet!${order}`, label: zPetOrderWords[order], make: () => ({ do: 'z-pet', entity: entity.id, order }) })));
  if (entity.mechanism?.type === 'push-block') choices.push({ value: 'place-block', label: 'Remettre à sa place', make: () => ({ do: 'place-block', entity: entity.id }) });
  for (const [input, type] of commandableInputs(room, entity)) {
    const port = input === 'in' ? '' : ` (${inputName(input)})`;
    if (type === 'number') {
      choices.push({ value: `number:${input}`, label: `Régler${port || ''} à…`, make: () => ({ do: 'set-number', entity: entity.id, input, value: 1 }) });
      continue;
    }
    const on = actionText(room, entity, input).replace(` ${quoted(entity.label)}`, '');
    const off = releaseText(entity, input).replace(` ${quoted(entity.label)}`, '');
    choices.push(
      { value: `on:${input}`, label: on, make: () => ({ do: 'set', entity: entity.id, input, value: true }) },
      { value: `off:${input}`, label: off, make: () => ({ do: 'set', entity: entity.id, input, value: false }) },
      { value: `toggle:${input}`, label: `Basculer${port}`, make: () => ({ do: 'toggle', entity: entity.id, input }) },
      { value: `pulse:${input}`, label: `Donner une impulsion${port}`, make: () => ({ do: 'pulse', entity: entity.id, input }) },
    );
  }
  return choices;
}
/** The value of the verb list for a step on an object. */
export function actionKey(step: Step): string {
  switch (step.do) {
    case 'set': return `${step.value ? 'on' : 'off'}:${step.input}`;
    case 'toggle': return `toggle:${step.input}`;
    case 'pulse': return `pulse:${step.input}`;
    case 'set-number': return `number:${step.input}`;
    case 'slime': return `slime:${step.order}`;
    case 'clerk': return `clerk:${step.gesture ?? ''}`;
    case 'companion': return `companion:${step.gesture}`;
    case 'courier': return `courier:${step.order}`;
    case 'z-pet': return step.order ? `z-pet!${step.order}` : `z-pet:${step.gesture}`;
    default: return step.do;
  }
}

/** Quick creation must target the selected object, never a fallback elsewhere. */
export function reactionShortcuts(room: ReactionRoom, item: Pick<Entity, 'id' | 'label' | 'model' | 'mechanism' | 'slime' | 'companion' | 'courier' | 'solid'>) {
  const available = item.slime || item.companion || item.courier || (item.mechanism && !isLogic(item.mechanism.type));
  return {
    starts: available && startsReactions(item) ? objectTriggers(item)[0] : item.mechanism ? undefined : objectTriggers(item, room)[0],
    commands: available ? objectActions(room, item)[0] : undefined,
  };
}

/** What can trigger a reaction from an object, with the words of its family (§ 9.3); `room`: what the level adds. */
export function objectTriggers(entity: Pick<Entity, 'id' | 'model' | 'mechanism' | 'slime' | 'companion' | 'courier' | 'solid' | 'armor' | 'modeTraits'>, room?: ReactionRoom): Choice<Trigger>[] {
  const choices: Choice<Trigger>[] = [];
  const id = entity.id;
  if (isInteractive(entity) && !isExit(entity)) choices.push({ value: 'activated', label: handled(entity)[0], make: () => ({ on: 'activated', entity: id }) });
  const kind = objectSignal(entity);
  if (kind === 'boolean' && !alwaysShown(entity) && !openExit(entity)) {
    const [on, off, is] = wordsOf(entity);
    choices.push(
      { value: 'turns-on', label: on, make: () => ({ on: 'turns-on', entity: id }) },
      { value: 'turns-off', label: off, make: () => ({ on: 'turns-off', entity: id }) },
      { value: 'held', label: `${is} depuis…`, make: () => ({ on: 'held', entity: id, seconds: 2 }) },
    );
  } else if (kind === 'number') {
    choices.push(
      { value: 'changes', label: 'change', make: () => ({ on: 'changes', entity: id }) },
      { value: 'reaches', label: hasSteps(entity.mechanism) ? 'arrive au cran…' : 'atteint…', make: () => ({ on: 'reaches', entity: id, compare: 'equal', value: 1 }) },
    );
  }
  // HJ-5: a capsule tells when it starts recharging R-01, and when the battery is full.
  if (entity.mechanism?.type === 'capsule') {
    for (const event of capsuleEvents) choices.push({ value: `capsule-${event}`, label: capsuleEventWords[event], make: () => ({ on: 'capsule', entity: id, event }) });
  }
  if (entity.mechanism?.type === 'clerk') {
    for (const event of clerkEvents) choices.push({ value: `clerk-${event}`, label: clerkEventWords[event], make: () => ({ on: 'clerk', entity: id, event }) });
  }
  if (entity.companion) {
    for (const event of companionEvents) if (canCompanion(entity) || !(event === 'staggers' || event === 'falls' || event === 'rises')) choices.push({ value: `companion-${event}`, label: companionEventWords[event], make: () => ({ on: 'companion', entity: id, event }) });
  }
  if (entity.courier) {
    for (const event of courierEvents) choices.push({ value: `courier-${event}`, label: courierEventWords[event], make: () => ({ on: 'courier', entity: id, event }) });
  }
  if (entity.mechanism?.type === 'z-pet') {
    // « est touché » is already there, as for any control.
    for (const event of zPetEvents) if (event !== 'pressed' && event !== 'wakes' && event !== 'sleeps') choices.push({ value: `z-pet-${event}`, label: zPetEventWords[event], make: () => ({ on: 'z-pet', entity: id, event }) });
  }
  if (entity.slime) {
    for (const event of slimeEventsOf(entity.slime)) choices.push({ value: `slime-${event}`, label: slimeEventWords[event], make: () => ({ on: 'slime', entity: id, event }) });
  }
  // Docs/165: anything solid, in a level with a laser (or already named so by a reaction).
  if (room && ((entity.solid && firesLaser(room)) || room.reactions?.some(reaction => reaction.when.some(when => when.on === 'shot' && triggerObjects(when).includes(id))))) {
    choices.push({ value: 'shot', label: 'reçoit un tir laser', make: () => ({ on: 'shot', entity: id }) });
    // Docs/238 § 8: with weak points or several shots to take, each of them tells.
    if (entity.armor || Object.values(entity.modeTraits ?? {}).some(({ armor }) => armor)) for (const how of ['hit', 'parried'] as const) choices.push({ value: `shot-${how}`, label: shotWords[how], make: () => ({ on: 'shot', entity: id, how }) });
  }
  return choices;
}

/** The value of a trigger among its object's choices (`objectTriggers`). */
export const triggerChoice = (trigger: Trigger) => (trigger.on === 'shot' ? (trigger.how ? `shot-${trigger.how}` : 'shot') : trigger.on === 'slime' ? `slime-${trigger.event}` : trigger.on === 'companion' ? `companion-${trigger.event}` : trigger.on === 'courier' ? `courier-${trigger.event}` : trigger.on === 'capsule' ? `capsule-${trigger.event}` : trigger.on === 'clerk' ? `clerk-${trigger.event}` : trigger.on === 'z-pet' ? `z-pet-${trigger.event}` : trigger.on === 'terminal' ? trigger.event : trigger.on === 'mood-becomes' ? `mood-${trigger.mood}` : trigger.on);

/** How an objective says a yes and a no of what it watches: « est ouverte », « est fermée » (CHOIX-30). */
export const goalWords = (entity: Pick<Entity, 'mechanism'> | undefined): readonly [yes: string, no: string] => {
  if (!entity) return ['est à oui', 'est à non'];
  const [, , yes, no] = wordsOf(entity);
  return [yes, no];
};

/** The choice of `objectTerms` a state read on objects is. */
export const termChoice = (term: Extract<Term, { entity: string }>) => ('is' in term ? (term.is ? 'yes' : 'no') : term.compare);

/** The states a condition reads from an object. */
export function objectTerms(entity: Pick<Entity, 'id' | 'mechanism'>): Choice<Term>[] {
  const kind = objectSignal(entity);
  const id = entity.id;
  if (kind === 'boolean') {
    if (alwaysShown(entity)) return [];
    const [, , is, not] = wordsOf(entity);
    return [
      { value: 'yes', label: is, make: () => ({ entity: id, is: true }) },
      { value: 'no', label: not, make: () => ({ entity: id, is: false }) },
    ];
  }
  if (kind === 'number') return (['equal', 'at-least', 'at-most'] as const).map(compare => ({ value: compare, label: `${(hasSteps(entity.mechanism) ? stepWords : comparisonWords)[compare]}…`, make: () => ({ entity: id, compare, value: 1 }) }));
  return [];
}

/** The states of R-01 a condition reads (lot ORCH-M). */
export const robotStateWords: Readonly<Record<RobotState, readonly [is: string, not: string]>> = {
  compact: ['est replié (tank compact)', 'n’est pas replié'], tall: ['est en tank debout', 'n’est pas en tank debout'], humanoid: ['est en humanoïde', 'n’est pas en humanoïde'],
  lamp: ['a sa lampe allumée', 'a sa lampe éteinte'], arms: ['a les bras sortis', 'a les bras rangés'], holding: ['tient un objet', 'ne tient rien'],
};
export const calcSigns: Readonly<Record<CalcOp, string>> = { add: '+', subtract: '−', multiply: '×', divide: '÷', modulo: 'reste de la division par', min: 'au plus', max: 'au moins' };
/** BLOCS-1 (docs/216): a number the block asks for, by its name. */
const paramName = (room: ReactionRoom, id: string) => quoted(room.reactions?.flatMap(item => item.params ?? []).find(param => param.id === id)?.label ?? id);
/** What a call gives its block: « (Lampe : « Voyant bleu », Durée : 2) ». */
function givenText(room: ReactionRoom, step: Extract<Step, { do: 'call' }>): string {
  const params = room.reactions?.find(item => item.id === step.reaction)?.params ?? [];
  const given = (step.with ?? []).map(arg => `${params.find(param => param.id === arg.param)?.label ?? arg.param} : ${'entity' in arg ? entityName(room, arg.entity) : 'memory' in arg ? memoryName(room, arg.memory) : valueText(room, arg.value)}`);
  return given.length ? ` (${given.join(', ')})` : '';
}
/** A value as the author reads it: « 3 », « Levier », « un nombre au hasard de 1 à 6 ». */
export function valueText(room: ReactionRoom, value: Value): string {
  if (typeof value === 'number') return plainNumber(value);
  if ('random' in value) return `un nombre au hasard de ${plainNumber(value.random[0])} à ${plainNumber(value.random[1])}`;
  if ('param' in value) return paramName(room, value.param);
  return 'stat' in value ? `« ${PLAY_STATS[value.stat].label} » (partie)` : 'entity' in value ? entityName(room, value.entity) : memoryName(room, value.memory);
}
/** GROUPES-1 (docs/215): the named group an action commands. */
const groupOf = (room: ReactionRoom, step: Step) => ('groupId' in step && step.groupId ? room.objectGroups?.find(item => item.id === step.groupId) : undefined);
const groupName = (group: ObjectGroup) => `${quoted(group.label)} (${group.members.length} objet${group.members.length > 1 ? 's' : ''})`;
const listed = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names.at(-1)}` : names[0] ?? '');
/** Every object an action commands: « Lampe A », « Lampe B » et « Lampe C ». */
const targetNames = (room: ReactionRoom, step: Step) => {
  const group = groupOf(room, step);
  if (group) return groupName(group);
  return listed(commandedObjects(step).map(id => entityName(room, id)));
};
const reactionName = (room: ReactionRoom, id: string) => { const item = room.reactions?.find(reaction => reaction.id === id); return item ? quoted(item.label) : '(supprimée)'; };

// ---- Sentences ----------------------------------------------------------------------------------

/** GROUPES-2 (docs/215): « un des 9 objets de « Portillons » », « chacun des 2 objets de « Leviers » », or the only object. */
function whoText(room: ReactionRoom, trigger: Trigger | Term): string {
  if (!('entity' in trigger)) return '';
  const one = 'all' in trigger && trigger.all ? 'chacun' : 'un', ids = 'on' in trigger ? triggerObjects(trigger) : termObjects(trigger);
  const group = trigger.groupId ? room.objectGroups?.find(item => item.id === trigger.groupId) : undefined;
  if (!trigger.also) return group ? `l’objet de ${quoted(group.label)}` : entityName(room, trigger.entity);
  return group ? `${one} des ${ids.length} objets de ${quoted(group.label)}` : `${one} des objets ${listed(ids.map(id => entityName(room, id)))}`;
}
export function triggerText(room: ReactionRoom, trigger: Trigger): string {
  const who = () => whoText(room, trigger);
  // « chacun des 3 objets est ouvert »: what all of them are, not what one does.
  const all = 'all' in trigger && trigger.all === true && trigger.also !== undefined;
  switch (trigger.on) {
    case 'activated': return `${handled(entityOf(room, trigger.entity))[1]} ${who()}`;
    case 'turns-on': return robotIn(room, trigger, 'entre dans') ?? `${who()} ${wordsOf(entityOf(room, trigger.entity))[all ? 2 : 0]}`;
    case 'turns-off': return robotIn(room, trigger, 'sort de') ?? `${who()} ${wordsOf(entityOf(room, trigger.entity))[all ? 3 : 1]}`;
    case 'held': return `${robotIn(room, trigger, 'reste dans') ?? `${who()} ${wordsOf(entityOf(room, trigger.entity))[2]}`} depuis ${seconds(trigger.seconds)}`;
    case 'changes': return `${who()} change`;
    case 'reaches': return `${who()} ${trigger.compare === 'equal' && !all ? `${hasSteps(entityOf(room, trigger.entity)?.mechanism) ? 'arrive au cran' : 'atteint'} ${plainNumber(trigger.value)}` : objectCompared(entityOf(room, trigger.entity), trigger.compare, trigger.value)}`;
    case 'clip-starts': return `${clipName(room, trigger.clip)} commence`;
    case 'clip-ends': return `${clipName(room, trigger.clip)} se termine`;
    case 'level-starts': return 'le niveau commence';
    case 'objectives-done': return 'tous les objectifs sont atteints';
    case 'memory-changes': return `${memoryName(room, trigger.memory)} change`;
    case 'memory-reaches': return `${memoryName(room, trigger.memory)} ${trigger.compare === 'equal' ? `atteint ${plainNumber(trigger.value)}` : compared(trigger.compare, trigger.value)}`;
    case 'memory-step': return `${memoryName(room, trigger.memory)} passe à ${quoted(trigger.step)}`;
    case 'message': return `le message ${quoted(trigger.message)} est envoyé`;
    case 'every': return `toutes les ${seconds(trigger.seconds)}`;
    case 'stat-reaches': return `le compteur « ${PLAY_STATS[trigger.stat].label} » ${trigger.compare === 'equal' ? `atteint ${plainNumber(trigger.value)}` : compared(trigger.compare, trigger.value)}`;
    case 'terminal': return `${terminalName(room, trigger.terminal)} ${terminalEventWords[trigger.event]}${trigger.detail ? ` ${quoted(trigger.detail)}` : ''}`;
    case 'slime': return `${who()} ${slimeEventWords[trigger.event]}`;
    case 'shot': return `${who()} ${trigger.how ? shotWords[trigger.how] : 'reçoit un tir laser'}`;
    case 'capsule': return `${who()} ${capsuleEventWords[trigger.event]}`;
    case 'courier': return `${who()} ${courierEventWords[trigger.event]}`;
    case 'companion': return `${who()} ${companionEventWords[trigger.event]}`;
    case 'clerk': return `${who()} ${clerkEventWords[trigger.event]}`;
    case 'z-pet': return `${who()} ${zPetEventWords[trigger.event]}`;
    case 'affection-reaches': return `l’affection de ${aiCast[trigger.who ?? 'zia'].name} ${trigger.compare === 'equal' ? `atteint ${plainNumber(trigger.value)}` : compared(trigger.compare, trigger.value)}`;
    case 'becomes-true': return `il devient vrai que ${conditionText(room, trigger.if)}`;
    case 'mood-becomes': return `${aiCast[trigger.who ?? 'zia'].name} devient ${ZIA_MOODS[trigger.mood].label}`;
  }
}

/** A programmable terminal by its label (docs/47). */
export function terminalName(room: ReactionRoom, id: string) {
  const terminal = room.terminals?.find(item => item.id === id);
  return terminal ? `le terminal ${quoted(terminal.label ?? terminal.id)}` : 'un terminal supprimé';
}

export function termText(room: ReactionRoom, term: Term): string {
  if ('group' in term) return `${term.is ? '' : 'il est faux que '}(${conditionText(room, term.group)})`;
  if ('a' in term) return `${valueText(room, term.a)} ${comparisonWords[term.compare]} ${valueText(room, term.b)}`;
  if ('robot' in term) return `R-01 ${robotStateWords[term.robot][term.is ? 0 : 1]}`;
  if ('stat' in term) return `le compteur « ${PLAY_STATS[term.stat].label} » ${compared(term.compare, term.value)}`;
  if ('played' in term) return `le joueur compte ${comparisonWords[term.compare]} ${plainNumber(term.value)} ${historyTermWords[term.played]}`;
  if ('lastEnding' in term) return `la partie précédente ${term.is ? 'a fini' : 'n’a pas fini'} : ${historyEndingWords[term.lastEnding]}`;
  if ('ziaMood' in term) return `${aiCast[term.who ?? 'zia'].name} ${term.is ? 'est' : 'n’est pas'} ${ZIA_MOODS[term.ziaMood].label}`;
  if ('ziaAffection' in term) return `l’affection de ${aiCast[term.who ?? 'zia'].name} ${compared(term.ziaAffection, term.value)}`;
  if ('ziaHeard' in term) return `${aiCast[term.who ?? 'zia'].name} a entendu ${heardName(room.ziaKeywords, term.ziaHeard)} ${comparisonWords[term.compare]} ${plainNumber(term.value)} fois`;
  if ('clip' in term) return `${clipName(room, term.clip)} est ${term.is === 'running' ? 'en cours' : term.is === 'done' ? 'terminée' : 'au repos'}`;
  if ('entity' in term) {
    const name = whoText(room, term);
    if ('is' in term) return robotIn(room, term, term.is ? 'est dans' : 'n’est pas dans') ?? `${name} ${wordsOf(entityOf(room, term.entity))[term.is ? 2 : 3]}`;
    return `${name} ${objectCompared(entityOf(room, term.entity), term.compare, term.value)}`;
  }
  const name = memoryName(room, term.memory);
  if ('is' in term) return `${name} ${term.is ? 'est à oui' : 'est à non'}`;
  if ('step' in term) return `${name} est à l’étape ${quoted(term.step)}`;
  return `${name} ${compared(term.compare, term.value)}`;
}

export function conditionText(room: ReactionRoom, condition: Pick<Condition, 'mode' | 'count' | 'terms'>): string {
  const terms = condition.terms.map(term => termText(room, term));
  if (terms.length === 1) return terms[0]!;
  const joined = `${terms.slice(0, -1).join(', ')} ${condition.mode === 'all' ? 'et' : 'ou'} ${terms.at(-1)}`;
  return condition.mode === 'at-least' ? `au moins ${condition.count ?? 1} parmi : ${terms.join(', ')}` : joined;
}

const memoryValue = (memory: Memory | undefined, value: boolean | number | string) =>
  typeof value === 'boolean' ? (value ? 'oui' : 'non') : typeof value === 'string' ? quoted(value) : memory?.kind === 'steps' ? quoted(memory.values[value - 1] ?? String(value)) : plainNumber(value);

/** One action, as the author reads it: « Ouvrir « Porte » », « Attendre 2 s », « Répéter 3 fois ». */
export function stepText(room: ReactionRoom, step: Step): string {
  switch (step.do) {
    case 'set': {
      const target = entityOf(room, step.entity);
      if (!target) return '(objet supprimé)';
      const text = step.value ? actionText(room, target, step.input) : releaseText(target, step.input);
      const group = groupOf(room, step);
      if (group) return text.replace(quoted(target.label), () => groupName(group));
      return step.also ? `${text}${step.also.map((id, index) => `${index === step.also!.length - 1 ? ' et' : ','} ${entityName(room, id)}`).join('')}` : text;
    }
    case 'toggle': return `Basculer ${targetNames(room, step)}${step.input === 'in' ? '' : ` (${inputName(step.input)})`}`;
    case 'pulse': return `Donner une impulsion à ${targetNames(room, step)}${step.input === 'in' ? '' : ` (${inputName(step.input)})`}`;
    case 'set-number': return `Régler ${targetNames(room, step)}${step.input === 'in' ? '' : ` (${inputName(step.input)})`} à ${step.from === undefined ? plainNumber(step.value) : valueText(room, step.from)}`;
    case 'wait': return step.from === undefined ? `Attendre ${seconds(step.seconds)}` : `Attendre ${valueText(room, step.from)} (secondes)`;
    case 'wait-until': return `Attendre que ${conditionText(room, step.until)}`;
    case 'wait-clip': return `Attendre la fin de ${clipName(room, step.clip)}`;
    case 'play': return `Jouer ${clipName(room, step.clip)}`;
    case 'stop': return `Arrêter ${clipName(room, step.clip)}`;
    case 'pause': return `Mettre en pause ${clipName(room, step.clip)}`;
    case 'resume': return `Reprendre ${clipName(room, step.clip)}`;
    case 'rewind': return `Remettre au début ${clipName(room, step.clip)}`;
    case 'sound': return `Jouer le son ${quoted(cueLabels[step.cue])}`;
    case 'say': return `Afficher ${quoted(shownText(step.text, room.memories))}${step.style === 'title' ? ' en titre' : step.style === 'big' ? ' en très grand' : step.style === 'party' ? ' en fête (confettis devant l’écran)' : step.style === 'note' ? ' en note' : ''}`;
    case 'set-memory': return `Mettre ${memoryName(room, step.memory)} à ${memoryValue(memoryOf(room, step.memory), step.value)}`;
    case 'add-memory': return step.value >= 0 ? `Ajouter ${plainNumber(step.value)} à ${memoryName(room, step.memory)}` : `Retirer ${plainNumber(-step.value)} à ${memoryName(room, step.memory)}`;
    case 'calc': return `Calculer ${memoryName(room, step.memory)} = ${valueText(room, step.a)}${step.op && step.b !== undefined ? ` ${calcSigns[step.op]} ${valueText(room, step.b)}` : ''}`;
    case 'call': return `Lancer la réaction ${reactionName(room, step.reaction)}${givenText(room, step)}${step.wait ? ' et attendre sa fin' : ''}`;
    case 'choose': return step.by === 'first' ? `Choisir selon ${step.cases.length} cas` : `Choisir ${step.by === 'random' ? 'au hasard' : 'à tour de rôle'} parmi ${step.cases.length} suites`;
    case 'toggle-memory': return `Basculer ${memoryName(room, step.memory)}`;
    case 'send': return `Envoyer le message ${quoted(step.message)}`;
    case 'robot-mode': return `${robotModeOpLabels[step.op]} la forme ${quoted(robotModeLabels[step.mode])}`;
    case 'place-block': return `Remettre ${entityName(room, step.entity)} ${step.at === undefined ? 'à sa place' : `à la place de ${entityName(room, step.at)}`}`;
    case 'capability': return `${capabilityOpLabels[step.op]} la capacité ${quoted(capabilityLabels[step.capability])}`;
    case 'stop-reaction': {
      const target = step.reaction === undefined ? undefined : room.reactions?.find(item => item.id === step.reaction);
      return step.reaction === undefined ? 'Arrêter cette réaction' : `Arrêter la réaction ${target ? quoted(target.label) : '(supprimée)'}`;
    }
    case 'terminal': return `${terminalOpWords[step.op]} ${terminalName(room, step.terminal)}${step.target ? ` : ${quoted(step.target)}` : ''}${step.text ? ` (${quoted(step.text)})` : ''}`;
    case 'repeat': return step.until ? `Répéter jusqu’à ce que ${conditionText(room, step.until)}${step.times === 'forever' ? '' : ` (${step.times} fois au plus)`}` : step.times === 'forever' ? 'Répéter sans fin' : `Répéter ${step.times} fois`;
    case 'if': return `Si ${conditionText(room, step.if)}`;
    case 'animate': return `Animer ${entityName(room, step.entity)} : ${motionSummary(step.tracks)}`;
    case 'motion': {
      const motion = room.motions?.find(item => item.id === step.motion);
      return `Jouer le mouvement ${motion ? quoted(motion.label) : '(supprimé)'} sur ${entityName(room, step.entity)}`;
    }
    case 'behave': {
      const found = behaviours.find(item => item.id === step.behaviour);
      const span = typeof step.for === 'number' ? ` pendant ${seconds(step.for)}` : step.for === 'reaction' ? ' jusqu’à la fin de la réaction' : ' jusqu’à nouvel ordre';
      return `${found ? found.label : 'Mouvement'} de ${entityName(room, step.entity)}${span}`;
    }
    case 'stop-motion': return `Arrêter le mouvement de ${entityName(room, step.entity)}`;
    case 'shot': {
      const subject = step.of === undefined ? (room.animations?.cameras?.find(item => item.id === step.camera)?.label ?? 'une caméra supprimée') : step.of === 'robot' ? 'R-01' : entityName(room, step.of);
      return step.of === undefined ? `Filmer depuis ${quoted(subject)} pendant ${seconds(step.seconds)}` : `Montrer ${subject} (${framingWords[step.framing]}) pendant ${seconds(step.seconds)}`;
    }
    case 'camera-back': return 'Rendre la vue au joueur';
    case 'robot': return robotText(room, step.action);
    case 'zia': return ziaStepText(room, step);
    case 'dialogue': return `Lancer le dialogue ${quoted(room.dialogues?.find(item => item.id === step.dialogue)?.label ?? step.dialogue)}`;
    case 'scores': return step.board === undefined ? 'Afficher les scores sur chaque tableau' : `Afficher les scores sur ${entityName(room, step.board)}`;
    case 'courier': {
      const name = entityName(room, step.entity);
      if (step.order !== 'carry') return `${name} : ${courierOrderWords[step.order].toLowerCase().replace('r-01', 'R-01')}`;
      const sheet = entityOf(room, step.entity)?.courier, load = step.load ?? sheet?.load;
      const to = step.to ?? (load === sheet?.load ? sheet?.to : undefined);
      return `${name} : porter ${load === undefined ? 'une caisse' : entityName(room, load)}${to === undefined ? ' et la garder sur lui' : ` ${placeWords(load, to, room.entities)}`}`;
    }
    case 'companion': return `${entityName(room, step.entity)} : ${COMPANION_GESTURES[step.gesture].label.toLowerCase()}`;
    case 'clerk': return `${entityName(room, step.entity)} : ${[step.gesture && CLERK_GESTURES[step.gesture].label.toLowerCase(), step.text && `affiche « ${step.text} »`].filter(Boolean).join(', ')}`;
    case 'z-pet': return `${entityName(room, step.entity)} : ${[step.order && zPetOrderWords[step.order].toLowerCase(), step.gesture && Z_PET_GESTURES[step.gesture].label.toLowerCase()].filter(Boolean).join(', ')}`;
    case 'slime': return `${slimeOrderWords[step.order]} ${entityName(room, step.entity)}`;
    case 'lose': return `Faire perdre la partie${step.text ? ` (${quoted(shownText(step.text, room.memories))})` : ''}`;
    case 'zia-network': {
      const where = step.room === undefined ? 'partout' : `dans ${planRoomName(room, step.room)}`;
      if (step.value === 'rooms') return step.room === undefined ? 'Rendre à chaque pièce son réseau de ZIA' : `Rendre son réseau de ZIA à ${planRoomName(room, step.room)}`;
      return step.value === 0 ? `Couper le réseau de ZIA ${where}` : `Régler le réseau de ZIA sur « ${ZIA_NETWORK_WORDS[step.value as ZiaNetwork]} » ${where}`;
    }
  }
}

/** How a meaning of ZIA reads after « ZIA … » : « dit de quoi saluer », « dit « Bien vu » ». */
export function ziaReplyWords(say: string, replies: readonly ZiaReply[] | undefined) {
  if (say in ZIA_INTENTS && !replies?.some(reply => reply.id === say)) return `dit de quoi ${ZIA_INTENTS[say as ZiaIntent]}`;
  const own = replies?.find(reply => reply.id === say);
  return own ? `dit ${quoted(own.label)}` : `dit une réplique absente (${say})`;
}

/** « ZIA écrit « Bonjour » (joyeuse, 2 réponses, image) », « Rouge écrit … ». */
function ziaStepText(room: ReactionRoom, step: Extract<Step, { do: 'zia' }>) {
  // Lot ORCH-IA (docs/124): the AI of the cast who writes is named (« Rouge écrit … »).
  const who = aiCast[step.who ?? 'zia'].name;
  const what = step.text ? `${who} écrit ${quoted(shownText(step.text, room.memories))}` : step.say ? `${who} ${ziaReplyWords(step.say, room.ziaReplies)}${step.direction ? ` ${ZIA_DIRECTIONS[step.direction].symbol}` : ''}` : `${who} change d’humeur`;
  const extras = [
    step.mood ? ZIA_MOODS[step.mood].label : '',
    step.affection ? `affection ${step.affection > 0 ? '+' : '−'}${Math.abs(step.affection)}` : '',
    step.choices?.length ? `${step.choices.length} réponse${step.choices.length > 1 ? 's' : ''}` : '',
    step.image ? 'une image' : '',
  ].filter(Boolean);
  return extras.length ? `${what} (${extras.join(', ')})` : what;
}

export const framingWords: Readonly<Record<'wide' | 'medium' | 'close' | 'follow' | 'orbit', string>> = { wide: 'plan large', medium: 'plan moyen', close: 'plan serré', follow: 'en le suivant', orbit: 'en tournant autour' };

/** One action of R-01, in words. */
export function robotText(room: ReactionRoom, action: RobotCommand): string {
  switch (action.do) {
    case 'goto': return `R-01 va en ${plainNumber(action.to[0])} ; ${plainNumber(action.to[1])}`;
    case 'turn': return `R-01 s’oriente à ${plainNumber(action.heading)}°`;
    case 'look': return `R-01 tourne la tête (${plainNumber(action.yaw)}°, ${plainNumber(action.pitch)}°)`;
    case 'head': return `R-01 ${action.direction === 'up' ? 'lève' : 'baisse'} la tête`;
    case 'jump': return 'R-01 saute';
    case 'lamp': return `R-01 ${action.on ? 'allume' : 'éteint'} sa lampe`;
    case 'interact': return `R-01 actionne ${entityName(room, action.entity)}`;
    case 'grip': return 'R-01 saisit ou pose';
    case 'straitjacket': return action.on ? 'R-01 remet sa camisole (pince refusée)' : 'La camisole de R-01 est retirée (bras et pince rendus)';
    case 'jacket-tug': return action.hard ? 'La camisole de R-01 est tirée à fond, elle s’étire' : 'La camisole de R-01 est tirée sans succès';
    case 'jacket-take': return `${entityName(room, action.entity)} prend la camisole de R-01 (bras et pince rendus)`;
    case 'jacket-drop': return action.into ? `La camisole est lancée dans ${entityName(room, action.into)}` : 'La camisole est lâchée';
    case 'arms': return action.out ? 'R-01 sort ses bras' : 'R-01 range ses bras';
    case 'carried': return `R-01 tourne jusqu’au cap ${plainNumber(action.heading)}° avec ce qui le porte`;
    case 'react': return `R-01 réagit (${robotMoodWords[action.mood]})`;
    case 'gesture': return `R-01 fait le geste « ${room.animations?.gestures?.find(gesture => gesture.id === action.gesture)?.label ?? action.gesture} »`;
  }
  return robotActionLabels[(action as RobotCommand).do];
}
export const robotMoodWords = {
  yes: 'oui', no: 'non', answer: 'réponse', wrong: 'erreur', surprise: 'surprise', victory: 'victoire',
  ghost: 'fausse piste', grabbed: 'objet saisi', discouraged: 'découragé', bump: 'choc', proud: 'fier',
  reach: 'hors de portée', boot: 'démarrage', relief: 'soulagé', curious: 'curieux', fear: 'peur',
} as const;

const vectorWords = (value: readonly number[], unit: string) => value.map(item => plainNumber(Math.round(item * 100) / 100)).join(' ; ') + unit;

/**
 * What a mouvement does, read from its first and last keys: « monte de 2 m, tourne de 80°, × 1,1,
 * 2 clés, 5 s ». Exact for two keys; with more, the path between is said by the number of keys.
 */
export function motionSummary(tracks: readonly MotionTrack[]): string {
  const parts = tracks.map(track => {
    const first = track.keys[0]!.v;
    const last = track.keys.at(-1)!.v;
    if (track.property === 'motion.offset' && Array.isArray(first) && Array.isArray(last)) {
      const delta = last.map((item, index) => item - (first[index] ?? 0));
      const moved = delta.map(Math.abs);
      const [dx, dy, dz] = delta as [number, number, number];
      if (moved[0]! < 1e-6 && moved[2]! < 1e-6 && moved[1]! > 1e-6) return `${dy > 0 ? 'monte' : 'descend'} de ${plainNumber(Math.round(Math.abs(dy) * 100) / 100)} m`;
      return `se déplace de ${vectorWords([dx, dy, dz], ' m')}`;
    }
    if (track.property === 'transform.rotation' && Array.isArray(first) && Array.isArray(last)) {
      const delta = last.map((item, index) => item - (first[index] ?? 0));
      const turned = delta.filter(item => Math.abs(item) > 1e-6);
      return turned.length === 1 ? `tourne de ${plainNumber(Math.round(turned[0]! * 10) / 10)}°` : `tourne de ${vectorWords(delta, '°')}`;
    }
    if (track.property === 'transform.scale' && Array.isArray(last)) {
      const same = last.every(item => Math.abs(item - last[0]!) < 1e-6);
      return same ? `× ${plainNumber(Math.round(last[0]! * 100) / 100)}` : `× ${vectorWords(last, '')}`;
    }
    const label = properties[track.property].label.toLowerCase();
    const word = (value: unknown) => typeof value === 'boolean' ? (value ? 'oui' : 'non') : typeof value === 'number' ? plainNumber(Math.round(value * 100) / 100) : Array.isArray(value) ? vectorWords(value, '') : String(value);
    return `${label} ${word(first)} → ${word(last)}`;
  });
  const keys = Math.max(...tracks.map(track => track.keys.length));
  return `${parts.join(', ')} (${keys} clé${keys > 1 ? 's' : ''}, ${seconds(motionDuration(tracks))})`;
}

/** Steps of a list, written in one line; « Répéter » and « Si » with their contents in braces. */
export function stepsText(room: ReactionRoom, steps: readonly Step[]): string {
  return steps.map(step => {
    // When it starts (v35): « avec : » the action above, « N s plus tard : » after a delay.
    const delay = step.delay ? `${seconds(step.delay)} plus tard : ` : '';
    const when = step.start === 'with' ? (delay ? `avec, ${delay}` : 'avec : ') : delay;
    return when + stepLine(step);
  }).join(', ');
  function stepLine(step: Step) {
    const text = stepText(room, step);
    if (step.do === 'choose') return `${text} ${step.cases.map((item, index) => `${item.if && step.by === 'first' ? `si ${conditionText(room, item.if)}` : index + 1} { ${stepsText(room, item.steps)} }`).join(' ')}${step.else ? ` sinon { ${stepsText(room, step.else)} }` : ''}`;
    if (step.do === 'repeat') return `${text} { ${stepsText(room, step.steps)} }`;
    if (step.do === 'if') return `${text} { ${stepsText(room, step.then)} }${step.else ? ` sinon { ${stepsText(room, step.else)} }` : ''}`;
    return text;
  }
}

/** The sentence on top of a card: exactly what is stored, in the order written. */
export function reactionSentence(room: ReactionRoom, reaction: Reaction): string {
  const when = reaction.when.map(trigger => triggerText(room, trigger)).join(', ou quand ');
  const only = reaction.if ? `, seulement si ${conditionText(room, reaction.if)}` : '';
  const once = reaction.once ? ' (une seule fois par partie)' : '';
  return `${when ? `Quand ${when}` : 'Quand une autre réaction l’appelle'}${only}${once} : ${stepsText(room, reaction.do)}.`;
}

/** A short line for the list: its trigger and how many actions. */
export function reactionSummary(room: ReactionRoom, reaction: Reaction): string {
  const count = [...walkSteps(reaction.do)].length;
  const first = reaction.when[0] ? triggerText(room, reaction.when[0]) : '';
  return `${first ? `Quand ${first}` : 'Bloc appelé par d’autres'}${reaction.when.length > 1 ? ` (+${reaction.when.length - 1})` : ''} → ${count === 1 ? stepText(room, reaction.do[0]!) : `${count} actions`}`;
}

export const memoryKindNames: Readonly<Record<Memory['kind'], string>> = { flag: 'drapeau (oui / non)', counter: 'compteur', steps: 'étapes nommées' };

/** The value of a memory, as the list shows it while the level is tested. */
export function memoryText(memory: Memory, value: boolean | number | undefined): string {
  if (value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'oui' : 'non';
  return memory.kind === 'steps' ? memory.values[value - 1] ?? String(value) : plainNumber(value);
}

// ---- Checks (« À vérifier ») ------------------------------------------------------------------

/** What looks unfinished in the reactions of a room, said for each reaction. `elsewhere`: the messages sent by what is not a reaction (dialogues, keywords, terminals). */
export function reactionWarnings(room: ReactionRoom, elsewhere?: () => ReadonlySet<string>): { readonly reaction?: string; readonly memory?: string; readonly text: string }[] {
  const warnings: { reaction?: string; memory?: string; text: string }[] = [];
  const reactions = room.reactions ?? [];
  const sent = new Set<string>();
  const heard = new Set<string>();
  const read = new Set<string>();
  const called = new Set(reactions.flatMap(reaction => [...walkSteps(reaction.do)].flatMap(({ step }) => (step.do === 'call' ? [step.reaction] : []))));
  for (const reaction of reactions) {
    for (const trigger of reaction.when) {
      if (trigger.on === 'message') heard.add(trigger.message);
    }
    // What it reads: its triggers, conditions and values, not what its actions write.
    for (const id of reactionMemories(reaction, true)) read.add(id);
    if (!reaction.when.length && !called.has(reaction.id)) warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} n’a pas de déclencheur et aucune réaction ne l’appelle : elle ne joue jamais.` });
    for (const { step } of walkSteps(reaction.do)) {
      if (step.do === 'send') sent.add(step.message);
      // The player's answer sends its message (the same rule as level-logic.ts).
      if (step.do === 'zia') for (const choice of step.choices ?? []) sent.add(choice.send);
      if (step.do === 'zia-network' && step.room !== undefined && !room.floorPlan?.rooms.some(item => item.id === step.room)) warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} règle le réseau de ZIA dans une pièce supprimée : cette action ne fait rien. Choisissez une autre pièce, ou « tout le niveau ».` });
      if (step.do === 'say' || step.do === 'lose' || step.do === 'zia') for (const name of unknownValues(step.text, room.memories)) warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} : « {${name}} » ne nomme aucune mémoire, le joueur lira ces accolades.` });
      if (step.do === 'repeat' && step.times === 'forever' && ![...walkSteps(step.steps)].some(({ step: inner }) => inner.do === 'wait' || inner.do === 'wait-until' || inner.do === 'wait-clip' || (inner.do === 'call' && inner.wait))) {
        warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} : « Répéter sans fin » sans attente s’arrêtera aussitôt. Ajoutez « Attendre » dans la boucle.` });
      }
    }
    // BLOCS-1: a parameter that changes nothing.
    const objects = reactionEntities(reaction), numbers = numbersRead([reaction.do, reaction.if]);
    for (const param of reaction.params ?? []) if ('entity' in param ? !objects.has(param.entity) : 'memory' in param ? !reactionMemories(reaction).has(param.memory) : !numbers.has(param.id)) {
      warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} : le paramètre ${quoted(param.label)} ne sert dans aucune action. ${'value' in param ? 'Lisez-le avec le maillon à côté d’une valeur.' : 'Nommez son objet dans une action, ou retirez-le.'}` });
    }
    if (reaction.enabled === false) warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} est désactivée : elle ne se déclenche jamais.` });
  }
  const woken = new Set(reactions.flatMap(reaction => [...walkSteps(reaction.do)].flatMap(({ step }) => (step.do === 'slime' && step.order === 'wake' ? [step.entity] : []))));
  for (const reaction of reactions) {
    for (const trigger of reaction.when.flatMap(eachTrigger)) {
      // LIENS-20 (docs/140): a contact that cannot happen.
      const waited = trigger.on === 'slime' && trigger.event === 'touches' ? entityOf(room, trigger.entity) : undefined;
      if (waited?.slime?.temper === 'curious') warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} attend que ${quoted(waited.label)} touche R-01, mais ce slime est curieux : il s’arrête avant. Réglez-le en « Chasseur ».` });
      else if (waited?.slime?.asleep && !woken.has(waited.id)) warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} attend que ${quoted(waited.label)} touche R-01, mais il est endormi au début et aucune réaction ne le réveille.` });
      if (trigger.on === 'message' && !sent.has(trigger.message) && !elsewhere?.().has(trigger.message)) warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} attend le message ${quoted(trigger.message)}, que rien n’envoie.` });
    }
  }
  for (const message of sent) if (!heard.has(message)) warnings.push({ text: `Le message ${quoted(message)} est envoyé, mais aucune réaction ne l’attend.` });
  for (const memory of room.memories ?? []) {
    if (!read.has(memory.id) && !memoryDisplays(room.entities, memory.id).length && !spokenPlaces(room, memory.id).length && !(room as Partial<Pick<Room, 'objectives'>>).objectives?.steps.some(step => step.signal === memory.id)) {
      warnings.push({ memory: memory.id, text: `La mémoire ${quoted(memory.label)} n’est lue par aucune réaction ni aucun objectif.` });
    }
  }
  return warnings;
}

/** A fresh identifier, `base` or `base-2`, `base-3`… not taken in the room. */
/** A name turned into an identifier: « Coupure de courant » → `coupure-de-courant`. */
export const toId = (text: string) =>
  (text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'r').replace(/^[^a-z]/, 'r-$&').slice(0, 56).replace(/-+$/, '');
export function freshId(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const root = toId(base);
  if (!used.has(root)) return root;
  for (let index = 2; ; index++) if (!used.has(`${root}-${index}`)) return `${root}-${index}`;
}
/** Every identifier of a room: objects, memories, reactions (memories may not share an object's name). */
export const roomIds = (room: ReactionRoom) => [...room.entities.map(item => item.id), ...(room.memories ?? []).map(item => item.id), ...(room.reactions ?? []).map(item => item.id)];

// ---- Families, roles and parts of a sentence (the atelier's icons and links) --------------------

/** What starts a reaction, by family: the icon of a list row, the colour of a « Quand » line. */
export type TriggerFamily = 'object' | 'memory' | 'clip' | 'message' | 'time' | 'level' | 'terminal';
export function triggerFamily(trigger: Trigger): TriggerFamily {
  if ('entity' in trigger) return 'object';
  if ('memory' in trigger) return 'memory';
  if ('clip' in trigger) return 'clip';
  if (trigger.on === 'terminal' || trigger.on === 'mood-becomes' || trigger.on === 'affection-reaches') return 'terminal';
  return trigger.on === 'message' ? 'message' : trigger.on === 'every' ? 'time' : 'level';
}
/** What an action does, by family: the icon of a « Faire » line and the entries of « + action ». */
export type StepFamily = 'object' | 'motion' | 'camera' | 'robot' | 'time' | 'memory' | 'clip' | 'sound' | 'say' | 'send' | 'terminal' | 'control';
export function stepFamily(step: Step): StepFamily {
  switch (step.do) {
    case 'set': case 'toggle': case 'pulse': case 'set-number': case 'slime': case 'clerk': case 'z-pet': case 'companion': case 'courier': case 'place-block': return 'object';
    case 'animate': case 'behave': case 'stop-motion': case 'motion': return 'motion';
    case 'shot': case 'camera-back': return 'camera';
    case 'robot': case 'capability': case 'robot-mode': return 'robot';
    case 'wait': case 'wait-until': return 'time';
    case 'set-memory': case 'add-memory': case 'toggle-memory': case 'calc': return 'memory';
    case 'wait-clip': case 'play': case 'stop': case 'pause': case 'resume': case 'rewind': return 'clip';
    case 'sound': return 'sound';
    case 'say': return 'say';
    case 'send': return 'send';
    case 'terminal': case 'zia': case 'zia-network': case 'dialogue': return 'terminal';
    case 'scores': case 'lose': return 'say';
    default: return 'control';
  }
}

/** What a reaction does with an object: it starts on it, reads it, commands it, moves it or shows it. */
export type ObjectRole = 'trigger' | 'condition' | 'action' | 'moved' | 'shown';
export function objectRoles(reaction: Pick<Reaction, 'when' | 'if' | 'do'>, entity: string): Set<ObjectRole> {
  const roles = new Set<ObjectRole>();
  if (reaction.when.some(trigger => triggerObjects(trigger).includes(entity))) roles.add('trigger');
  if (readNames(reaction).some(item => item.entity === entity)) roles.add('condition');
  for (const { step } of walkSteps(reaction.do)) {
    if (step.do === 'animate' || step.do === 'behave' || step.do === 'stop-motion' || step.do === 'motion') { if (step.entity === entity) roles.add('moved'); }
    else if (step.do === 'shot') { if (step.of === entity) roles.add('shown'); }
    else if (step.do === 'robot') { if (step.action.do === 'interact' && step.action.entity === entity) roles.add('action'); }
    else if (('entity' in step && step.entity === entity) || commandedObjects(step).includes(entity)) roles.add('action');
  }
  return roles;
}
/** The reactions of a room that name an object, with what each does with it (an inspector's list). */
export function reactionsOf(room: ReactionRoom, entity: string): { readonly reaction: Reaction; readonly roles: Set<ObjectRole> }[] {
  return (room.reactions ?? []).flatMap(reaction => { const roles = objectRoles(reaction, entity); return roles.size ? [{ reaction, roles }] : []; });
}
/** The reactions that command an input of an object: its only masters (an input has one). */
export function reactionsCommanding(room: ReactionRoom, entity: string, input: string): Reaction[] {
  return (room.reactions ?? []).filter(reaction => [...walkSteps(reaction.do)].some(({ step }) =>
    commandedObjects(step).includes(entity) && 'input' in step && step.input === input));
}
export const roleWords: Readonly<Record<ObjectRole, string>> = { trigger: 'la déclenche', condition: 'est vérifié', action: 'est commandé', moved: 'bouge', shown: 'est montré' };

/**
 * A sentence cut where it names something « between quotes »: the card shows those names as
 * links to the object. Joined again, the parts give the sentence unchanged.
 */
export function sentenceParts(text: string): { readonly text: string; readonly name?: string }[] {
  const parts: { text: string; name?: string }[] = [];
  let at = 0;
  for (const match of text.matchAll(/«\s?([^«»]+?)\s?»/g)) {
    if (match.index > at) parts.push({ text: text.slice(at, match.index) });
    parts.push({ text: match[0], name: match[1]!.trim() });
    at = match.index + match[0].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}
