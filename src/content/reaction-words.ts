import { logicMechanisms } from './asset-kit';
import type { Animations } from './animation/schema';
import { cueLabels } from './animation/words';
import { plainNumber, plainSeconds } from './mechanism-summary';
import { ports, signalKind, type Entity, type Room } from './room';
import { comparisonWords, terminalEventWords, terminalOpWords, walkSteps, type Comparison, type Condition, type Memory, type Reaction, type Step, type Term, type Trigger } from './reactions';
import { inputName } from './wiring-graph';
import { actionText, quoted, releaseText } from './wiring-reading';

/**
 * Reactions in words (docs/45 § 9): the sentence on top of a card, the choices of its lists,
 * and the journal of a test. Everything is computed from what is stored; nothing here is stored.
 */
export type ReactionRoom = Pick<Room, 'entities' | 'links'> & {
  readonly animations?: Animations | undefined;
  readonly memories?: readonly Memory[] | undefined;
  readonly reactions?: readonly Reaction[] | undefined;
  readonly terminals?: readonly { readonly id: string; readonly label?: string }[] | undefined;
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

// ---- What objects can do in a reaction ---------------------------------------------------------

/** Objects of the room a reaction may name: not the logic blocks of the advanced wiring. */
export const reactionObjects = (room: ReactionRoom) => room.entities.filter(item => item.mechanism && !isLogic(item.mechanism.type));

/** The signal of an object: yes/no, a number, or none. */
export const objectSignal = (entity: Pick<Entity, 'mechanism'> | undefined) => (entity?.mechanism ? signalKind(entity.mechanism) : undefined);
export const isInteractive = (entity: Pick<Entity, 'mechanism'> | undefined) => (entity?.mechanism ? ports[entity.mechanism.type].interactive === true : false);
/** A sensor detects (plate, zone, camera…); a command is operated by the player. */
export const detects = (entity: Pick<Entity, 'mechanism'> | undefined) =>
  objectSignal(entity) === 'boolean' && !isInteractive(entity) && !(entity?.mechanism && ports[entity.mechanism.type].inputs);

/** The inputs of an object that a reaction can command: those no wire holds (« une entrée a un seul maître »). */
export function commandableInputs(room: ReactionRoom, entity: Pick<Entity, 'id' | 'mechanism'>): [string, 'boolean' | 'number'][] {
  if (!entity.mechanism || isLogic(entity.mechanism.type)) return [];
  const inputs = ports[entity.mechanism.type].inputs ?? {};
  return Object.entries(inputs).filter(([input]) => !room.links.some(link => link.to === entity.id && (link.input ?? 'in') === input));
}
/** The inputs held by a wire: the card says so rather than offering a verb that would be refused. */
export const linkedInputs = (room: ReactionRoom, entity: Pick<Entity, 'id' | 'mechanism'>) =>
  Object.keys((entity.mechanism && ports[entity.mechanism.type].inputs) ?? {}).filter(input => room.links.some(link => link.to === entity.id && (link.input ?? 'in') === input));

export interface Choice<T> { readonly value: string; readonly label: string; make(): T }

/** The actions an object offers, as the verbs of the game (« Ouvrir », « Fermer », « Basculer »…). */
export function objectActions(room: ReactionRoom, entity: Pick<Entity, 'id' | 'label' | 'mechanism'>): Choice<Step>[] {
  const choices: Choice<Step>[] = [];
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
    default: return step.do;
  }
}

/** What can trigger a reaction from an object, with the words of its family (§ 9.3). */
export function objectTriggers(entity: Pick<Entity, 'id' | 'mechanism'>): Choice<Trigger>[] {
  const choices: Choice<Trigger>[] = [];
  const id = entity.id;
  if (isInteractive(entity)) choices.push({ value: 'activated', label: 'est actionné', make: () => ({ on: 'activated', entity: id }) });
  const kind = objectSignal(entity);
  if (kind === 'boolean') {
    const sensor = detects(entity);
    choices.push(
      { value: 'turns-on', label: sensor ? 'détecte' : 'passe à oui', make: () => ({ on: 'turns-on', entity: id }) },
      { value: 'turns-off', label: sensor ? 'ne détecte plus' : 'passe à non', make: () => ({ on: 'turns-off', entity: id }) },
      { value: 'held', label: sensor ? 'détecte depuis…' : 'est à oui depuis…', make: () => ({ on: 'held', entity: id, seconds: 2 }) },
    );
  } else if (kind === 'number') {
    choices.push(
      { value: 'changes', label: 'change', make: () => ({ on: 'changes', entity: id }) },
      { value: 'reaches', label: 'atteint…', make: () => ({ on: 'reaches', entity: id, compare: 'equal', value: 1 }) },
    );
  }
  return choices;
}

/** The states a condition reads from an object. */
export function objectTerms(entity: Pick<Entity, 'id' | 'mechanism'>): Choice<Term>[] {
  const kind = objectSignal(entity);
  const id = entity.id;
  if (kind === 'boolean') {
    const sensor = detects(entity);
    return [
      { value: 'yes', label: sensor ? 'détecte' : 'est à oui', make: () => ({ entity: id, is: true }) },
      { value: 'no', label: sensor ? 'ne détecte pas' : 'est à non', make: () => ({ entity: id, is: false }) },
    ];
  }
  if (kind === 'number') return (['equal', 'at-least', 'at-most'] as const).map(compare => ({ value: compare, label: `${comparisonWords[compare]}…`, make: () => ({ entity: id, compare, value: 1 }) }));
  return [];
}

// ---- Sentences ----------------------------------------------------------------------------------

export function triggerText(room: ReactionRoom, trigger: Trigger): string {
  switch (trigger.on) {
    case 'activated': return `on actionne ${entityName(room, trigger.entity)}`;
    case 'turns-on': return `${entityName(room, trigger.entity)} ${detects(entityOf(room, trigger.entity)) ? 'détecte' : 'passe à oui'}`;
    case 'turns-off': return `${entityName(room, trigger.entity)} ${detects(entityOf(room, trigger.entity)) ? 'ne détecte plus' : 'passe à non'}`;
    case 'held': return `${entityName(room, trigger.entity)} ${detects(entityOf(room, trigger.entity)) ? 'détecte' : 'est à oui'} depuis ${seconds(trigger.seconds)}`;
    case 'changes': return `${entityName(room, trigger.entity)} change`;
    case 'reaches': return `${entityName(room, trigger.entity)} ${trigger.compare === 'equal' ? `atteint ${plainNumber(trigger.value)}` : `passe à ${compared(trigger.compare, trigger.value)}`}`;
    case 'clip-starts': return `${clipName(room, trigger.clip)} commence`;
    case 'clip-ends': return `${clipName(room, trigger.clip)} se termine`;
    case 'level-starts': return 'le niveau commence';
    case 'objectives-done': return 'tous les objectifs sont atteints';
    case 'memory-changes': return `${memoryName(room, trigger.memory)} change`;
    case 'memory-reaches': return `${memoryName(room, trigger.memory)} ${trigger.compare === 'equal' ? `atteint ${plainNumber(trigger.value)}` : `passe à ${compared(trigger.compare, trigger.value)}`}`;
    case 'memory-step': return `${memoryName(room, trigger.memory)} passe à ${quoted(trigger.step)}`;
    case 'message': return `le message ${quoted(trigger.message)} est envoyé`;
    case 'every': return `toutes les ${seconds(trigger.seconds)}`;
    case 'terminal': return `${terminalName(room, trigger.terminal)} ${terminalEventWords[trigger.event]}${trigger.detail ? ` ${quoted(trigger.detail)}` : ''}`;
  }
}

/** A programmable terminal by its label (docs/46). */
export function terminalName(room: ReactionRoom, id: string) {
  const terminal = room.terminals?.find(item => item.id === id);
  return terminal ? `le terminal ${quoted(terminal.label ?? terminal.id)}` : 'un terminal supprimé';
}

export function termText(room: ReactionRoom, term: Term): string {
  if ('clip' in term) return `${clipName(room, term.clip)} est ${term.is === 'running' ? 'en cours' : term.is === 'done' ? 'terminée' : 'au repos'}`;
  if ('entity' in term) {
    const name = entityName(room, term.entity);
    if ('is' in term) return `${name} ${detects(entityOf(room, term.entity)) ? (term.is ? 'détecte' : 'ne détecte pas') : term.is ? 'est à oui' : 'est à non'}`;
    return `${name} ${compared(term.compare, term.value)}`;
  }
  const name = memoryName(room, term.memory);
  if ('is' in term) return `${name} ${term.is ? 'est à oui' : 'est à non'}`;
  if ('step' in term) return `${name} est à l’étape ${quoted(term.step)}`;
  return `${name} ${compared(term.compare, term.value)}`;
}

export function conditionText(room: ReactionRoom, condition: Condition): string {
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
      return step.value ? actionText(room, target, step.input) : releaseText(target, step.input);
    }
    case 'toggle': return `Basculer ${entityName(room, step.entity)}${step.input === 'in' ? '' : ` (${inputName(step.input)})`}`;
    case 'pulse': return `Donner une impulsion à ${entityName(room, step.entity)}${step.input === 'in' ? '' : ` (${inputName(step.input)})`}`;
    case 'set-number': return `Régler ${entityName(room, step.entity)}${step.input === 'in' ? '' : ` (${inputName(step.input)})`} à ${plainNumber(step.value)}`;
    case 'wait': return `Attendre ${seconds(step.seconds)}`;
    case 'wait-until': return `Attendre que ${conditionText(room, step.until)}`;
    case 'wait-clip': return `Attendre la fin de ${clipName(room, step.clip)}`;
    case 'play': return `Jouer ${clipName(room, step.clip)}`;
    case 'stop': return `Arrêter ${clipName(room, step.clip)}`;
    case 'pause': return `Mettre en pause ${clipName(room, step.clip)}`;
    case 'resume': return `Reprendre ${clipName(room, step.clip)}`;
    case 'rewind': return `Remettre au début ${clipName(room, step.clip)}`;
    case 'sound': return `Jouer le son ${quoted(cueLabels[step.cue])}`;
    case 'say': return `Afficher ${quoted(step.text)}`;
    case 'set-memory': return `Mettre ${memoryName(room, step.memory)} à ${memoryValue(memoryOf(room, step.memory), step.value)}`;
    case 'add-memory': return step.value >= 0 ? `Ajouter ${plainNumber(step.value)} à ${memoryName(room, step.memory)}` : `Retirer ${plainNumber(-step.value)} à ${memoryName(room, step.memory)}`;
    case 'toggle-memory': return `Basculer ${memoryName(room, step.memory)}`;
    case 'send': return `Envoyer le message ${quoted(step.message)}`;
    case 'stop-reaction': {
      const target = step.reaction === undefined ? undefined : room.reactions?.find(item => item.id === step.reaction);
      return step.reaction === undefined ? 'Arrêter cette réaction' : `Arrêter la réaction ${target ? quoted(target.label) : '(supprimée)'}`;
    }
    case 'terminal': return `${terminalOpWords[step.op]} ${terminalName(room, step.terminal)}${step.target ? ` : ${quoted(step.target)}` : ''}${step.text ? ` (${quoted(step.text)})` : ''}`;
    case 'repeat': return step.times === 'forever' ? 'Répéter sans fin' : `Répéter ${step.times} fois`;
    case 'if': return `Si ${conditionText(room, step.if)}`;
  }
}

/** Steps of a list, written in one line; « Répéter » and « Si » with their contents in braces. */
export function stepsText(room: ReactionRoom, steps: readonly Step[]): string {
  return steps.map(step => {
    const text = stepText(room, step);
    if (step.do === 'repeat') return `${text} { ${stepsText(room, step.steps)} }`;
    if (step.do === 'if') return `${text} { ${stepsText(room, step.then)} }${step.else ? ` sinon { ${stepsText(room, step.else)} }` : ''}`;
    return text;
  }).join(', ');
}

/** The sentence on top of a card: exactly what is stored, in the order written. */
export function reactionSentence(room: ReactionRoom, reaction: Reaction): string {
  const when = reaction.when.map(trigger => triggerText(room, trigger)).join(', ou quand ');
  const only = reaction.if ? `, seulement si ${conditionText(room, reaction.if)}` : '';
  const once = reaction.once ? ' (une seule fois par partie)' : '';
  return `Quand ${when}${only}${once} : ${stepsText(room, reaction.do)}.`;
}

/** A short line for the list: its trigger and how many actions. */
export function reactionSummary(room: ReactionRoom, reaction: Reaction): string {
  const count = [...walkSteps(reaction.do)].length;
  const first = reaction.when[0] ? triggerText(room, reaction.when[0]) : '';
  return `Quand ${first}${reaction.when.length > 1 ? ` (+${reaction.when.length - 1})` : ''} → ${count === 1 ? stepText(room, reaction.do[0]!) : `${count} actions`}`;
}

export const memoryKindNames: Readonly<Record<Memory['kind'], string>> = { flag: 'drapeau (oui / non)', counter: 'compteur', steps: 'étapes nommées' };

/** The value of a memory, as the list shows it while the level is tested. */
export function memoryText(memory: Memory, value: boolean | number | undefined): string {
  if (value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'oui' : 'non';
  return memory.kind === 'steps' ? memory.values[value - 1] ?? String(value) : plainNumber(value);
}

// ---- Checks (« À vérifier ») ------------------------------------------------------------------

/** What looks unfinished in the reactions of a room, said for each reaction. */
export function reactionWarnings(room: ReactionRoom): { readonly reaction?: string; readonly memory?: string; readonly text: string }[] {
  const warnings: { reaction?: string; memory?: string; text: string }[] = [];
  const reactions = room.reactions ?? [];
  const sent = new Set<string>();
  const heard = new Set<string>();
  const read = new Set<string>();
  for (const reaction of reactions) {
    for (const trigger of reaction.when) {
      if (trigger.on === 'message') heard.add(trigger.message);
      if ('memory' in trigger) read.add(trigger.memory);
    }
    const terms = [reaction.if, ...[...walkSteps(reaction.do)].map(({ step }) => (step.do === 'if' ? step.if : step.do === 'wait-until' ? step.until : undefined))];
    for (const condition of terms) for (const term of condition?.terms ?? []) if ('memory' in term) read.add(term.memory);
    for (const { step } of walkSteps(reaction.do)) {
      if (step.do === 'send') sent.add(step.message);
      if (step.do === 'repeat' && step.times === 'forever' && ![...walkSteps(step.steps)].some(({ step: inner }) => inner.do === 'wait' || inner.do === 'wait-until' || inner.do === 'wait-clip')) {
        warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} : « Répéter sans fin » sans attente s’arrêtera aussitôt. Ajoutez « Attendre » dans la boucle.` });
      }
    }
    if (reaction.enabled === false) warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} est désactivée : elle ne se déclenche jamais.` });
  }
  for (const reaction of reactions) {
    for (const trigger of reaction.when) {
      if (trigger.on === 'message' && !sent.has(trigger.message)) warnings.push({ reaction: reaction.id, text: `${quoted(reaction.label)} attend le message ${quoted(trigger.message)}, qu’aucune réaction n’envoie.` });
    }
  }
  for (const message of sent) if (!heard.has(message)) warnings.push({ text: `Le message ${quoted(message)} est envoyé, mais aucune réaction ne l’attend.` });
  for (const memory of room.memories ?? []) {
    if (!read.has(memory.id) && !(room as Partial<Pick<Room, 'objectives'>>).objectives?.steps.some(step => step.signal === memory.id)) {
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
export type TriggerFamily = 'object' | 'memory' | 'clip' | 'message' | 'time' | 'level';
export function triggerFamily(trigger: Trigger): TriggerFamily {
  if ('entity' in trigger) return 'object';
  if ('memory' in trigger) return 'memory';
  if ('clip' in trigger) return 'clip';
  return trigger.on === 'message' ? 'message' : trigger.on === 'every' ? 'time' : 'level';
}
/** What an action does, by family: the icon of a « Faire » line and the entries of « + action ». */
export type StepFamily = 'object' | 'time' | 'memory' | 'clip' | 'sound' | 'say' | 'send' | 'control';
export function stepFamily(step: Step): StepFamily {
  switch (step.do) {
    case 'set': case 'toggle': case 'pulse': case 'set-number': return 'object';
    case 'wait': case 'wait-until': return 'time';
    case 'set-memory': case 'add-memory': case 'toggle-memory': return 'memory';
    case 'wait-clip': case 'play': case 'stop': case 'pause': case 'resume': case 'rewind': return 'clip';
    case 'sound': return 'sound';
    case 'say': return 'say';
    case 'send': return 'send';
    default: return 'control';
  }
}

/** What a reaction does with an object: it starts on it, reads it, or commands it. */
export type ObjectRole = 'trigger' | 'condition' | 'action';
export function objectRoles(reaction: Pick<Reaction, 'when' | 'if' | 'do'>, entity: string): Set<ObjectRole> {
  const roles = new Set<ObjectRole>();
  if (reaction.when.some(trigger => 'entity' in trigger && trigger.entity === entity)) roles.add('trigger');
  const conditions = [reaction.if, ...[...walkSteps(reaction.do)].map(({ step }) => (step.do === 'if' ? step.if : step.do === 'wait-until' ? step.until : undefined))];
  if (conditions.some(condition => condition?.terms.some(term => 'entity' in term && term.entity === entity))) roles.add('condition');
  if ([...walkSteps(reaction.do)].some(({ step }) => 'entity' in step && step.entity === entity)) roles.add('action');
  return roles;
}
/** The reactions of a room that name an object, with what each does with it (an inspector's list). */
export function reactionsOf(room: ReactionRoom, entity: string): { readonly reaction: Reaction; readonly roles: Set<ObjectRole> }[] {
  return (room.reactions ?? []).flatMap(reaction => { const roles = objectRoles(reaction, entity); return roles.size ? [{ reaction, roles }] : []; });
}
/** The reactions that command an input of an object: its only masters (an input has one). */
export function reactionsCommanding(room: ReactionRoom, entity: string, input: string): Reaction[] {
  return (room.reactions ?? []).filter(reaction => [...walkSteps(reaction.do)].some(({ step }) =>
    (step.do === 'set' || step.do === 'toggle' || step.do === 'pulse' || step.do === 'set-number') && step.entity === entity && step.input === input));
}
export const roleWords: Readonly<Record<ObjectRole, string>> = { trigger: 'la déclenche', condition: 'est vérifié', action: 'est commandé' };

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
