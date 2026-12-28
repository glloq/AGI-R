import { logicMechanisms } from './asset-kit';
import { animationAdvice } from './animation/advice';
import type { AnimationClip, Animations } from './animation/schema';
import { clipUsage, type ClipUsage } from './animation/usage';
import { cueLabels } from './animation/words';
import { plainNumber, plainSeconds } from './mechanism-summary';
import { hasSteps, stepWords } from './mechanism-traits';
import { gatePorts, ports, type Entity, type Mechanism, type Room } from './room';
import { comparesWith } from './signal-compare';
import { inputName, wiringGraph } from './wiring-graph';
import { readStack, type Stack, type StackStep } from './wiring-stack';

/**
 * A wiring read back as sentences (docs/44, A7): what an author wrote with the rule bar, with
 * the palette or by pulling wires says the same thing here. Reading goes through the blocks a
 * rule makes — inverter, gates, comparator, timers, memory, value — so « Quand (A et B) depuis
 * 3 s : ouvrir « Porte » pendant 5 s » is one line, however many blocks stand behind it.
 * Nothing is stored: the sentences are computed from `entities` and `links`.
 */
export type ReadRoom = Pick<Room, 'entities' | 'links'> & { readonly animations?: Animations | undefined };
type MechanismType = Mechanism['type'];
export type ClipRead = 'done' | 'running';

export const isLogic = (type: string) => (logicMechanisms as readonly string[]).includes(type);
export const quoted = (text: string) => `« ${text} »`;
const usageNames: Readonly<Record<ClipUsage, string>> = { ambience: 'animation', mechanism: 'animation', sequence: 'séquence', cinematic: 'cinématique', robot: 'action du robot' };
export const readNames: Readonly<Record<ClipRead, string>> = { done: 'terminée', running: 'en cours' };

/** What a yes on an input does, by type of object. `%` stands for the quoted name. */
const verbs: Partial<Record<MechanismType, Readonly<Record<string, string>>>> = {
  door: { in: 'Ouvrir %' },
  exit: { in: 'Déverrouiller %' },
  lamp: { in: 'Allumer %' },
  light: { in: 'Allumer %' },
  projector: { in: 'Allumer %' },
  'photo-projector': { in: 'Allumer %' },
  'optical-filter': { in: 'Activer %' },
  elevator: { in: 'Actionner %' },
  articulated: { in: 'Actionner %', value: 'Régler %' },
  conveyor: { in: 'Faire tourner %', reverse: 'Inverser le sens de %', speed: 'Régler la vitesse de %' },
  'part-source': { in: 'Faire tomber les pièces de %' },
  'part-station': { in: 'Faire travailler %' },
  'part-arm': { in: 'Faire travailler %' },
  'part-exit': { in: 'Faire charger une pile neuve par %' },
  latch: { set: 'Mémoriser dans %', reset: 'Effacer %', toggle: 'Inverser %' },
  count: { up: 'Compter +1 dans %', down: 'Compter −1 dans %', reset: 'Remettre % à son minimum' },
  'signal-timer': { in: 'Déclencher %' },
  sequence: { a: 'Avancer % (a)', b: 'Avancer % (b)', c: 'Avancer % (c)', reset: 'Remettre % à zéro' },
  compare: { in: 'Faire comparer par %' },
  not: { in: 'Faire inverser par %' },
  'to-number': { in: 'Commander %' },
  'tick-delay': { in: 'Retarder par %' },
  'number-select': { select: 'Faire choisir %' },
  'boolean-select': { select: 'Faire choisir %' },
};
/** What a no on a held input does, where a stack of actions says it (« éteindre », « fermer »). */
const offVerbs: Partial<Record<MechanismType, Readonly<Record<string, string>>>> = {
  door: { in: 'Fermer %' },
  exit: { in: 'Verrouiller %' },
  lamp: { in: 'Éteindre %' },
  light: { in: 'Éteindre %' },
  projector: { in: 'Éteindre %' },
  'photo-projector': { in: 'Éteindre %' },
  'optical-filter': { in: 'Désactiver %' },
  elevator: { in: 'Relâcher %' },
  articulated: { in: 'Relâcher %' },
  conveyor: { in: 'Arrêter %', reverse: 'Remettre % dans son sens' },
  'part-source': { in: 'Arrêter %' },
  'part-station': { in: 'Arrêter %' },
  'part-arm': { in: 'Arrêter %' },
};
export const clipVerbs: Readonly<Record<string, string>> = {
  start: 'Lancer %', stop: 'Arrêter %', reset: 'Remettre au début %', pause: 'Mettre en pause %', enable: 'Autoriser %',
  reverse: 'Jouer à l’envers %', speed: 'Régler la vitesse de %', progress: 'Régler l’avancement de %',
};

export const clips = (room: ReadRoom) => room.animations?.clips ?? [];
export const clipOf = (room: ReadRoom, id: string | undefined) => clips(room).find(clip => clip.id === id);
export const clipName = (room: ReadRoom, clip: AnimationClip) => `${quoted(clip.label)} (${usageNames[clipUsage(room, clip)]})`;

/** What an input does, in words: « Ouvrir « Porte nord » », « Lancer « Arrivée » (cinématique) ». */
export function actionText(room: ReadRoom, entity: Pick<Entity, 'label' | 'mechanism'>, input: string): string {
  const mechanism = entity.mechanism;
  if (!mechanism) return quoted(entity.label);
  if (mechanism.type === 'animation') {
    const clip = clipOf(room, mechanism.clip);
    // A stack of actions is named as what the author wrote, not as the sequence that carries it.
    const name = clip ? (readStack(room, clip.id) ? `la suite ${quoted(clip.label)}` : clipName(room, clip)) : quoted(entity.label);
    // « Suit le signal »: the clip plays forward while the signal is true and comes back otherwise.
    if (input === 'start' && mechanism.mode === 'follow') return `Jouer ${name} tant que le signal dure`;
    return (clipVerbs[input] ?? `${inputName(input)} de %`).replace('%', name);
  }
  const verb = verbs[mechanism.type]?.[input];
  if (verb) return verb.replace('%', quoted(entity.label));
  const kind = ports[mechanism.type].inputs?.[input];
  const port = input === 'in' ? '' : ` (${inputName(input)})`;
  return `${kind === 'number' ? 'Régler' : 'Activer'} ${quoted(entity.label)}${port}`;
}

/** What a no on a held input does: « Éteindre « Lampe » », « Fermer « Porte » ». */
export function releaseText(entity: Pick<Entity, 'label' | 'mechanism'>, input: string): string {
  const verb = entity.mechanism ? offVerbs[entity.mechanism.type]?.[input] : undefined;
  return verb ? verb.replace('%', quoted(entity.label)) : `Désactiver ${quoted(entity.label)}${input === 'in' ? '' : ` (${inputName(input)})`}`;
}

/** One step of a stack of actions, as the author reads it: « Allumer « Lampe » », « Attendre 2 s ». */
export function stepText(room: ReadRoom, step: StackStep): string {
  const entity = (id: string) => room.entities.find(item => item.id === id);
  const clip = (id: string) => { const found = clipOf(room, id); return found ? clipName(room, found) : '(animation supprimée)'; };
  switch (step.do) {
    case 'set': case 'pulse': {
      const target = entity(step.entity);
      if (!target) return '(objet supprimé)';
      return step.do === 'set' && !step.on ? releaseText(target, step.input) : actionText(room, target, step.input);
    }
    case 'wait': return `Attendre ${plainSeconds(step.seconds)}`;
    case 'wait-signal': return `Attendre que ${quoted(entity(step.entity)?.label ?? '(objet supprimé)')} soit ${step.value ? 'actif' : 'inactif'}`;
    case 'play': return `Lancer ${clip(step.clip)}`;
    case 'stop': return `Arrêter ${clip(step.clip)}`;
    case 'wait-clip': return `Attendre la fin de ${clip(step.clip)}`;
    case 'sound': return `Jouer le son ${quoted(cueLabels[step.cue])}`;
  }
}
const lower = (text: string) => text.charAt(0).toLocaleLowerCase('fr') + text.slice(1);
/** A stack in one line: « allumer « Lampe », attendre 2 s, ouvrir « Porte » (3 fois) ». */
export function stackText(room: ReadRoom, stack: Pick<Stack, 'steps' | 'repeat'>, most = 8): string {
  const said = stack.steps.slice(0, most).map(step => lower(stepText(room, step)));
  if (stack.steps.length > most) said.push(`… (${stack.steps.length} étapes)`);
  const repeat = stack.repeat === 'forever' ? ' (sans fin)' : stack.repeat !== undefined && stack.repeat > 1 ? ` (${stack.repeat} fois)` : '';
  return `${said.join(', ')}${repeat}`;
}

/**
 * A setting met while a sentence is read (docs/44, A8): the number or the word a block holds,
 * where the sentence says it. Changing it there is changing the block — `wiring-edit.ts`.
 */
export type FieldKind = 'seconds' | 'value' | 'max' | 'mode' | 'times' | 'at-least' | 'high' | 'low';
export interface SentenceField {
  /** The block whose setting is read. */
  readonly block: string;
  readonly kind: FieldKind;
  readonly value: number | string;
  /** As the sentence writes it: « 3 », « 0,5 », « vaut au moins ». */
  readonly text: string;
  /** The number compared is a step of a control: « est au cran » instead of « vaut ». */
  readonly steps?: true;
}
/** A sentence in pieces: plain words, and the settings that can be changed in place. */
export type Piece = string | SentenceField;
export const piecesText = (pieces: readonly Piece[]) => pieces.map(piece => (typeof piece === 'string' ? piece : piece.text)).join('');
/** Pieces put end to end; words that touch are one piece. */
function cat(...parts: readonly (Piece | readonly Piece[])[]): Piece[] {
  const out: Piece[] = [];
  for (const piece of parts.flat()) {
    const last = out.at(-1);
    if (typeof piece === 'string' && typeof last === 'string') out[out.length - 1] = last + piece;
    else if (piece !== '') out.push(piece);
  }
  return out;
}
const amount = (block: string, kind: FieldKind, value: number): SentenceField => ({ block, kind, value, text: plainNumber(value) });

/** The words of a comparison an author may swap in place, by mode. */
export const comparisonModes = { equal: 'vaut', 'at-least': 'vaut au moins', 'at-most': 'vaut au plus' } as const;
const asMuch = (words: string) => `${words} autant que`;

/** What a comparator asks, in pieces: « vaut 3 », « vaut au moins 3 », « est entre 2 et 4 ». */
function comparisonPieces(block: string, mechanism: Extract<Mechanism, { type: 'compare' }>, negate: boolean, other?: string, steps = false): Piece[] {
  const margin = mechanism.tolerance ? ` (à ${plainNumber(mechanism.tolerance)} près)` : '';
  const mode = (text: string): SentenceField => ({ block, kind: 'mode', value: mechanism.mode, text });
  // Two numbers compared with each other (v32): « vaut au moins autant que « Total » ».
  if (other !== undefined && comparesWith(mechanism.mode)) {
    if (!negate) return cat(mode(asMuch(comparisonModes[mechanism.mode])), ` ${other}`, mechanism.mode === 'equal' ? margin : '');
    return [mechanism.mode === 'equal' ? `ne vaut pas autant que ${other}${margin}` : mechanism.mode === 'at-least' ? `vaut moins que ${other}` : `vaut plus que ${other}`];
  }
  const value = amount(block, 'value', mechanism.value ?? 0);
  const list = (mechanism.values ?? []).map(plainNumber);
  if (steps && !margin && mechanism.mode !== 'one-of' && Number.isInteger(mechanism.value ?? 0)) {
    if (mechanism.mode === 'between') return cat(`${negate ? 'n’est pas' : 'est'} entre les crans `, value, ' et ', amount(block, 'max', mechanism.max ?? mechanism.value ?? 0));
    if (negate) return cat({ equal: 'n’est pas au cran ', 'at-least': 'est sous le cran ', 'at-most': 'est au-dessus du cran ' }[mechanism.mode], value);
    return cat({ ...mode(stepWords[mechanism.mode]), steps: true }, ' ', value);
  }
  switch (mechanism.mode) {
    case 'equal': return negate ? cat('ne vaut pas ', value, margin) : cat(mode(comparisonModes.equal), ' ', value, margin);
    case 'at-least': return negate ? cat('vaut moins de ', value) : cat(mode(comparisonModes['at-least']), ' ', value);
    case 'at-most': return negate ? cat('vaut plus de ', value) : cat(mode(comparisonModes['at-most']), ' ', value);
    case 'between': return cat(`${negate ? 'n’est pas' : 'est'} entre `, value, ' et ', amount(block, 'max', mechanism.max ?? mechanism.value ?? 0));
    case 'one-of': return [negate ? `ne vaut ni ${list.join(', ni ')}` : `vaut ${list.length > 1 ? `${list.slice(0, -1).join(', ')} ou ${list.at(-1)}` : list[0] ?? '?'}`];
  }
}
/** What a comparator asks, in words. */
export function comparisonWords(mechanism: Extract<Mechanism, { type: 'compare' }>, negate = false, other?: string): string {
  return piecesText(comparisonPieces('', mechanism, negate, other));
}

const sourceOf = (room: ReadRoom, id: string, input: string) => {
  const from = room.links.find(link => link.to === id && link.input === input)?.from;
  return from === undefined ? undefined : room.entities.find(entity => entity.id === from);
};
const emits = (entity: Pick<Entity, 'mechanism'> | undefined) => (entity?.mechanism ? ports[entity.mechanism.type].output : undefined);

/**
 * What a yes/no source says, as the condition of a rule: « « Plaque » est actif », « « Levier »
 * vaut au moins 3 », « « A » est actif et « B » est actif ». The blocks a rule makes are read
 * through; a block that cannot be said in a few words keeps its name (« « Retenir » est actif »).
 */
export function conditionText(room: ReadRoom, entity: Pick<Entity, 'id' | 'label' | 'mechanism'>, negate = false, seen: ReadonlySet<string> = new Set()): string {
  return piecesText(readCondition(room, entity, negate, seen).pieces);
}

/** A condition in pieces, and the word that joins its parts when it has several (« et », « ou », « soit »). */
interface Said { readonly pieces: readonly Piece[]; readonly joined?: 'et' | 'ou' | 'soit' }
/** Several conditions said as one take brackets inside a longer sentence. */
const bracketed = (said: Said) => (said.joined ? cat('(', said.pieces, ')') : said.pieces);
/** Pieces listed with `word` between them. */
const listed = (items: readonly (readonly Piece[])[], word: string) => cat(...items.flatMap((item, index) => (index ? [word, item] : [item])));

function readCondition(room: ReadRoom, entity: Pick<Entity, 'id' | 'label' | 'mechanism'>, negate: boolean, seen: ReadonlySet<string>): Said {
  const mechanism = entity.mechanism;
  const plain: Said = { pieces: [`${quoted(entity.label)} est ${negate ? 'inactif' : 'actif'}`] };
  // A loop through a memory, or a chain too long to read: the block is named.
  if (!mechanism || seen.has(entity.id) || seen.size >= 6) return plain;
  const deeper = new Set(seen).add(entity.id);
  const through = (input: string) => sourceOf(room, entity.id, input);
  if (mechanism.type === 'not') {
    const origin = through('in');
    return origin && emits(origin) === 'boolean' ? readCondition(room, origin, !negate, deeper) : plain;
  }
  if (mechanism.type === 'and' || mechanism.type === 'or' || mechanism.type === 'xor') {
    // `a` and `b` always count; `c` and `d` once linked (v32).
    const sources = gatePorts(port => through(port) !== undefined).map(through);
    if (sources.some(item => !item) || (negate && mechanism.type === 'xor')) return plain;
    const items = sources as Entity[];
    const atLeast = mechanism.type === 'or' ? Math.min(mechanism.atLeast ?? 1, items.length) : mechanism.type === 'and' ? items.length : 0;
    // « Au moins 2 parmi 3 » has no word between its parts: they are listed, never negated one by one.
    if (mechanism.type === 'or' && atLeast > 1 && atLeast < items.length) {
      const list = listed(items.map(item => bracketed(readCondition(room, item, false, deeper))), ', ');
      return { pieces: cat(negate ? 'moins de ' : 'au moins ', amount(entity.id, 'at-least', atLeast), ` de ces ${items.length} conditions sont vraies : `, list), joined: 'soit' };
    }
    // « Not (A and B) » reads as « not A, or not B »: each side is negated and the word changes.
    const all = mechanism.type === 'and' || (mechanism.type === 'or' && atLeast === items.length && atLeast > 1);
    const word = mechanism.type === 'xor' ? 'soit' : all !== negate ? 'et' : 'ou';
    const side = (item: Entity) => {
      const said = readCondition(room, item, negate && mechanism.type !== 'xor', deeper);
      // Conditions joined by another word keep their brackets: « (A ou B) et C ».
      return said.joined && (said.joined !== word || word === 'soit') ? cat('(', said.pieces, ')') : said.pieces;
    };
    if (word === 'soit') {
      return { pieces: items.length > 2 ? cat(`une seule de ces ${items.length} conditions est vraie : `, listed(items.map(side), ', ')) : cat('soit ', side(items[0]!), ', soit ', side(items[1]!), ' (pas les deux)'), joined: word };
    }
    return { pieces: listed(items.map(side), ` ${word} `), joined: word };
  }
  if (mechanism.type === 'signal-timer' && mechanism.mode !== 'repeat') {
    // A timer of a rule is read through: « depuis 3 s » for one that waits, « pendant 5 s » for one that lasts.
    const origin = through('in');
    if (origin && emits(origin) === 'boolean' && !negate) {
      const said = bracketed(readCondition(room, origin, false, deeper));
      const seconds = amount(entity.id, 'seconds', mechanism.seconds);
      return { pieces: mechanism.mode === 'hold' ? cat(said, ' depuis ', seconds, ' s') : cat(said, ' (pendant ', seconds, ' s)') };
    }
  }
  if (mechanism.type === 'compare') {
    const origin = through('in');
    const other = through('with');
    if (origin && emits(origin) === 'number') return { pieces: cat(`${quoted(origin.label)} `, comparisonPieces(entity.id, mechanism, negate, other && emits(other) === 'number' ? quoted(other.label) : undefined, hasSteps(origin.mechanism))) };
  }
  if (mechanism.type === 'sequence') {
    // The same input every time: « trois fois ».
    const first = mechanism.steps[0]!;
    const origin = mechanism.steps.every(step => step === first) ? through(first) : undefined;
    if (origin) return { pieces: cat(`${quoted(origin.label)} ${negate ? 'n’a pas été' : 'a été'} déclenché `, { block: entity.id, kind: 'times', value: mechanism.steps.length, text: String(mechanism.steps.length) }, ' fois') };
  }
  const read = mechanism.type === 'animation' ? 'running' : mechanism.type === 'animation-state' && (mechanism.read === 'done' || mechanism.read === 'running') ? mechanism.read : undefined;
  if (read && (mechanism.type === 'animation' || mechanism.type === 'animation-state')) {
    const clip = clipOf(room, mechanism.clip);
    if (clip) return { pieces: [`${clipName(room, clip)} ${negate ? 'n’est pas' : 'est'} ${readNames[read]}`] };
  }
  if (mechanism.type === 'animation-state' && mechanism.read === 'channel') {
    // The block that carries one input of a stack of actions: the stack is what decides.
    const stack = readStack(room, mechanism.clip);
    if (stack?.bindings.some(binding => binding.reader === entity.id)) return { pieces: [`la suite ${quoted(stack.clip.label)} ${negate ? 'ne le demande pas' : 'le demande'}`] };
  }
  if (mechanism.type === 'game-state' && mechanism.read !== 'objective') {
    return { pieces: [mechanism.read === 'started' ? (negate ? 'le niveau n’a pas commencé' : 'le niveau a commencé') : negate ? 'les objectifs ne sont pas atteints' : 'les objectifs sont atteints'] };
  }
  return plain;
}

type Link = ReadRoom['links'][number];
export interface Sentence {
  /** The wire into the object commanded: what to show in the graph for this sentence. */
  readonly edge: Link;
  /** The entity whose signal decides: lit while the level plays when the condition holds. */
  readonly source: string;
  /** « Quand « Plaque » est actif », « Toujours », « Toutes les 2 s »… */
  readonly when: string;
  /** « Ouvrir « Porte » pendant 5 s ». */
  readonly does: string;
  /** The two, as one sentence. */
  readonly text: string;
  /** The same words in pieces, with the settings that can be changed in place: `when`, then `action` and `tail` (`does`). */
  readonly pieces: { readonly when: readonly Piece[]; readonly action: string; readonly tail: readonly Piece[] };
  /** The stack of actions this rule starts, or takes one command from: its clip. */
  readonly stack?: string;
}
/** Every setting a sentence says, in reading order. */
export const sentenceFields = (sentence: Sentence) => [...sentence.pieces.when, ...sentence.pieces.tail].filter((piece): piece is SentenceField => typeof piece !== 'string');

/**
 * The wire `edge` read as the whole rule that ends there: the condition behind it, the action,
 * and what the blocks on the way add (« pendant 5 s », « et le garder », « à 0,8 (sinon 0,2) »).
 */
export function sentenceOf(room: ReadRoom, edge: Link): Sentence | undefined {
  const target = room.entities.find(entity => entity.id === edge.to);
  let current = room.entities.find(entity => entity.id === edge.from);
  if (!target || !current?.mechanism) return undefined;
  const action = actionText(room, target, edge.input);
  // A rule that starts a stack says its steps; a wire that leaves a stack belongs to it.
  const started = target.mechanism?.type === 'animation' && edge.input === 'start' ? readStack(room, target.mechanism.clip) : undefined;
  const fed = current.mechanism.type === 'animation-state' && current.mechanism.read === 'channel' ? readStack(room, current.mechanism.clip) : undefined;
  const stack = started?.clip.id ?? (fed?.bindings.some(binding => binding.reader === edge.from) ? fed.clip.id : undefined);
  let valued: Piece[] = [];
  const tails: Piece[][] = [];
  let always = false;
  const seen = new Set<string>();
  const condition = (entity: Entity) => readCondition(room, entity, false, new Set()).pieces;
  // Blocks that shape the action rather than the condition, walked back from the object.
  while (current?.mechanism && !seen.has(current.id)) {
    seen.add(current.id);
    const mechanism: Mechanism = current.mechanism;
    const id: string = current.id;
    const into = (input: string) => sourceOf(room, id, input);
    if (mechanism.type === 'to-number') {
      const origin = into('in');
      if (!origin) { valued = cat(valued, ' à ', amount(id, 'low', mechanism.low)); always = true; break; }
      valued = cat(valued, ' à ', amount(id, 'high', mechanism.high), ' (sinon ', amount(id, 'low', mechanism.low), ')');
      current = origin;
    } else if (mechanism.type === 'signal-timer' && mechanism.mode === 'pulse' && into('in')) {
      tails.push(cat('pendant ', amount(id, 'seconds', mechanism.seconds), ' s'));
      current = into('in');
    } else if (mechanism.type === 'latch') {
      const set = into('set');
      const flip = into('toggle');
      const reset = into('reset');
      if (set && !flip) {
        tails.push(reset ? cat('et le garder (effacé quand ', condition(reset), ')') : ['et le garder']);
        current = set;
      } else if (flip && !set) {
        tails.push(reset ? cat('en l’inversant à chaque fois (remis à zéro quand ', condition(reset), ')') : ['en l’inversant à chaque fois']);
        current = flip;
      } else break;
    } else break;
  }
  if (!current?.mechanism) return undefined;
  const tail = cat(valued, ...tails.flatMap(item => [' ', item]), ...(started ? [` — ${stackText(room, started.stack)}`] : []));
  const done = `${action}${piecesText(tail)}`;
  const said = (pieces: readonly Piece[]): Sentence => {
    const when = piecesText(pieces);
    return { edge, source: current!.id, when, does: done, text: `${when} : ${done}`, pieces: { when: pieces, action, tail }, ...(stack !== undefined ? { stack } : {}) };
  };
  if (always) return said(['Toujours']);
  if (emits(current) === 'number') return said([quoted(current.label)]);
  // A repeating timer nothing drives runs by itself.
  if (current.mechanism.type === 'signal-timer' && current.mechanism.mode === 'repeat' && !sourceOf(room, current.id, 'in')) return said(cat('Toutes les ', amount(current.id, 'seconds', current.mechanism.seconds), ' s'));
  return said(cat('Quand ', condition(current)));
}

/** A wire read as the rule it states: « Quand « Plaque » est actif : Ouvrir « Porte » ». */
export function ruleText(room: ReadRoom, edge: { readonly from: string; readonly to: string; readonly input: string }): string {
  return sentenceOf(room, edge)?.text ?? '';
}

export interface SentenceGroup { readonly id: string; readonly label: string; readonly sentences: readonly Sentence[] }

/**
 * Every rule of the room, by puzzle (the groups of the graph): one sentence per wire that
 * commands something of the room — an object, or the controller of an animation. Wires between
 * logic blocks are not listed: they are read inside the sentence they serve.
 */
export function ruleSentences(room: ReadRoom): SentenceGroup[] {
  const graph = wiringGraph(room);
  const groupOf = new Map(graph.nodes.map(node => [node.id, graph.groups[node.group]!]));
  const byGroup = new Map<string, Sentence[]>();
  for (const link of room.links) {
    const target = room.entities.find(entity => entity.id === link.to);
    if (!target?.mechanism || (isLogic(target.mechanism.type) && target.mechanism.type !== 'animation')) continue;
    const sentence = sentenceOf(room, link);
    const group = groupOf.get(link.to);
    if (!sentence || !group) continue;
    const list = byGroup.get(group.id);
    if (list) list.push(sentence); else byGroup.set(group.id, [sentence]);
  }
  return graph.groups.flatMap(group => (byGroup.has(group.id) ? [{ id: group.id, label: group.label, sentences: byGroup.get(group.id)! }] : []));
}

/**
 * The rules an animation takes part in (docs/41, AT-20), in the words of « Orchestrer »: those
 * that command it — the wires into its controllers — and those that read it — every other rule
 * whose condition goes back to one of its blocks (a reading block, or the signal of a controller).
 */
export function clipSentences(room: ReadRoom, clip: string): { readonly commands: readonly Sentence[]; readonly reads: readonly Sentence[] } {
  const controllers = new Set<string>();
  const blocks = new Set<string>();
  for (const entity of room.entities) {
    const mechanism = entity.mechanism;
    if ((mechanism?.type !== 'animation' && mechanism?.type !== 'animation-state' && mechanism?.type !== 'animation-value') || mechanism.clip !== clip) continue;
    blocks.add(entity.id);
    if (mechanism.type === 'animation') controllers.add(entity.id);
  }
  const commands: Sentence[] = [];
  const reads: Sentence[] = [];
  if (!blocks.size) return { commands, reads };
  const feeds = new Map<string, string[]>();
  for (const link of room.links) {
    const list = feeds.get(link.to);
    if (list) list.push(link.from); else feeds.set(link.to, [link.from]);
  }
  const reaches = (from: string) => {
    const seen = new Set<string>();
    const todo = [from];
    for (let id = todo.pop(); id !== undefined; id = todo.pop()) {
      if (blocks.has(id)) return true;
      if (seen.has(id)) continue;
      seen.add(id);
      todo.push(...(feeds.get(id) ?? []));
    }
    return false;
  };
  for (const group of ruleSentences(room)) {
    for (const sentence of group.sentences) {
      if (controllers.has(sentence.edge.to)) commands.push(sentence);
      else if (reaches(sentence.edge.from)) reads.push(sentence);
    }
  }
  return { commands, reads };
}

export interface WiringWarning { readonly id: string; readonly text: string }

/** Inputs a block cannot do without: with none of them driven it never changes. */
const needed: Partial<Record<MechanismType, readonly (readonly string[])[]>> = {
  and: [['a'], ['b']], or: [['a'], ['b']], xor: [['a'], ['b']], not: [['in']], compare: [['in']], 'tick-delay': [['in']],
  latch: [['set', 'toggle']], count: [['up', 'down']], sequence: [['a', 'b', 'c']], sum: [['a'], ['b']],
  'number-select': [['select']], 'boolean-select': [['select']],
};

/**
 * What looks unfinished in the wiring, before the level is tried (docs/44, D2): a block with a
 * needed input left open, a block whose result commands nothing, a step of a sequence that waits
 * for an input nothing drives. Advice, not errors: the room is valid.
 */
export function wiringWarnings(room: ReadRoom): WiringWarning[] {
  const out: WiringWarning[] = [];
  const driven = (id: string, input: string) => room.links.some(link => link.to === id && link.input === input);
  for (const entity of room.entities) {
    const mechanism = entity.mechanism;
    if (!mechanism || !isLogic(mechanism.type)) continue;
    const name = quoted(entity.label);
    for (const group of needed[mechanism.type] ?? []) {
      if (group.some(input => driven(entity.id, input))) continue;
      out.push({ id: entity.id, text: `${name} : ${group.length > 1 ? `aucune de ses entrées « ${group.map(inputName).join(' », « ')} » n’est reliée` : `son entrée « ${inputName(group[0]!)} » n’est pas reliée`}.` });
    }
    if (mechanism.type === 'or' && (mechanism.atLeast ?? 1) > 1) {
      // « Au moins 3 » of two inputs can never hold.
      const linked = gatePorts(port => driven(entity.id, port)).filter(port => driven(entity.id, port)).length;
      if (linked >= 2 && linked < mechanism.atLeast!) out.push({ id: entity.id, text: `${name} demande ${mechanism.atLeast} entrées actives et n’en a que ${linked} de reliées : il ne sera jamais actif.` });
    }
    if (mechanism.type === 'sequence') {
      const open = [...new Set(mechanism.steps)].filter(step => !driven(entity.id, step));
      if (open.length && open.length < new Set(mechanism.steps).size) out.push({ id: entity.id, text: `${name} attend l’entrée « ${open.join(' », « ')} », que rien ne commande : l’ordre ne peut pas être fait.` });
    }
    if (mechanism.type === 'signal-timer' && mechanism.mode !== 'repeat' && !driven(entity.id, 'in')) out.push({ id: entity.id, text: `${name} : son entrée n’est pas reliée, il ne se déclenchera jamais.` });
    // An objective may read a block directly: only a block nothing reads at all is flagged.
    const read = room.links.some(link => link.from === entity.id) || ('objectives' in room && (room as Pick<Room, 'objectives'>).objectives?.steps.some(step => step.signal === entity.id));
    // The controller of an animation commands its clip, whatever reads its output.
    if (ports[mechanism.type].output && !read && mechanism.type !== 'animation') out.push({ id: entity.id, text: `${name} ne commande rien : son résultat ne sert à aucune règle.` });
  }
  // The same remark as the diagnostic of « Animer » (docs/39 § 10.5), on the block it is about:
  // an animation with a controller no signal starts, and that does not start with the level.
  for (const remark of animationAdvice(room)) {
    if (remark.kind === 'no-start-wire' && remark.entity !== undefined) out.push({ id: remark.entity, text: `${remark.text} Écrivez dans Orchestrer une réaction qui la lance (« + Quand… faire… »), ou cochez « Démarre avec le niveau » dans « Animer ».` });
  }
  return out;
}
