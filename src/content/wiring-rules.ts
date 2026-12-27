import { isSecondLeaf } from './approach-door';
import { leadOfBelt } from './belt-lead';
import { freshId } from './animation/edit';
import type { AnimationClip } from './animation/schema';
import { comparisonSummary, plainSeconds } from './mechanism-summary';
import { createPiece } from './pieces';
import { ports, signalOrder, type Entity, type Mechanism, type Room, type SignalType } from './room';
import { combine, connect, refusal } from './wiring-graph';
import { actionText, clipName, clipOf, clips, clipVerbs, isLogic, quoted, readNames, sentenceOf, type ClipRead, type ReadRoom } from './wiring-reading';

export { actionText, ruleText } from './wiring-reading';

/**
 * Rules of the atelier « Orchestrer » as an author says them (docs/41 § 5.2, docs/44 § 9 A):
 * « Quand [conditions] alors [actions], sinon [actions] ». A rule is a way to *write* links,
 * never a second wiring: sources and actions are read from the entities, the links and the
 * animations of the room, and writing a rule gives back an ordinary room — the links, and the
 * backstage blocks the sentence needs (inverter, comparator, gates, timers, memory, value, the
 * controller or the state reader of an animation). What was written is read back by
 * `wiring-reading.ts`, block by block: nothing remembers that a sentence made it.
 */
export type RuleGroup = 'object' | 'animation' | 'logic';
export const ruleGroupLabels: Readonly<Record<RuleGroup, readonly [sources: string, actions: string]>> = {
  object: ['Objets du niveau', 'Objets du niveau'],
  animation: ['Animations, cinématiques, robot', 'Animations, cinématiques, robot'],
  logic: ['Blocs logiques', 'Blocs logiques'],
};

export interface RuleSource {
  /** An entity id, or `@clip:read` for the state of an animation. */
  readonly key: string;
  /** The whole condition for a state of an animation (« … est terminée »), the name of the object otherwise. */
  readonly label: string;
  /** What the condition is about: the object, or the animation (« « Arrivée » (cinématique) »). */
  readonly subject: string;
  /** State of an animation only: « terminée », « en cours ». */
  readonly state?: string;
  readonly group: RuleGroup;
  readonly type: SignalType;
  /** The entity that emits the signal; absent while the state reader of the clip does not exist yet. */
  readonly entity?: string;
  readonly clip?: string;
  readonly read?: ClipRead;
}
export interface RuleAction {
  /** `entity/input`, or `@clip/input` for an animation that has no controller yet. */
  readonly key: string;
  readonly label: string;
  readonly group: RuleGroup;
  readonly type: SignalType;
  /** The entity commanded; absent while the controller of the clip does not exist yet. */
  readonly entity?: string;
  readonly input: string;
  readonly clip?: string;
  /** What drives this input today. */
  readonly taken?: string;
  /** A number commanded by a yes/no: the rule needs the two values to give (`RuleStep.value`). */
  readonly convert?: boolean;
}
export type RuleMode = 'replace' | 'and' | 'or';
/** A number read as a yes/no: « vaut 3 », « vaut au moins 3 », « est entre 2 et 4 ». */
export interface Comparison {
  readonly mode: 'equal' | 'at-least' | 'at-most' | 'between';
  readonly value: number;
  readonly max?: number;
  /** The entity whose number is compared with, in place of `value` (not for « entre »). */
  readonly with?: string;
}
/** One condition of a rule: a source, and what is asked of it. */
export interface RuleCondition {
  readonly source: RuleSource;
  /** « est inactif », « n’est pas… ». */
  readonly negate?: boolean;
  /** For a source that emits a number: the comparison that makes it a yes/no. */
  readonly compare?: Comparison;
  /** « a été déclenché N fois » (2 to 16): true from the Nth time on. */
  readonly times?: number;
  /** « depuis N s »: the condition must have held that long (seconds). */
  readonly since?: number;
}
/** How long the action holds once the condition came true. */
export type RuleHold = 'while' | 'keep' | 'toggle';
/** One action of a rule. */
export interface RuleStep {
  readonly action: RuleAction;
  /** « pendant N s »: the action lasts that long from each time the condition comes true. */
  readonly during?: number;
  /** `keep`: once and for all (a memory); `toggle`: flipped each time the condition comes true. */
  readonly hold?: RuleHold;
  /** For a number commanded by a yes/no: its value while the condition holds, and otherwise. */
  readonly value?: { readonly high: number; readonly low: number };
  /** What to do when the yes/no input is driven already: both, either, or this rule alone (the default). */
  readonly mode?: RuleMode;
}
export interface Rule {
  /** One to four conditions. Several: yes/no only, joined by `join` in one gate. */
  readonly conditions: readonly RuleCondition[];
  readonly join?: 'and' | 'or';
  /** « Au moins N de ces conditions » (2 or more, fewer than the conditions): it takes the place of `join`. */
  readonly atLeast?: number;
  readonly steps: readonly RuleStep[];
  /** « sinon »: what is done while the conditions do not hold. */
  readonly otherwise?: readonly RuleStep[];
}
/** The one-condition, one-action rule of the first version of the sentence. */
export interface RuleOptions {
  readonly negate?: boolean;
  readonly mode?: RuleMode;
  readonly since?: number;
  readonly during?: number;
  readonly value?: { readonly high: number; readonly low: number };
  /** `ruleActions` only: the condition will be a yes/no whatever the source emits (a comparison, several conditions). */
  readonly yesNo?: boolean;
  /** `ruleActions` only: blocks will stand between the source and the action, so nothing is « already commanded » by it. */
  readonly indirect?: boolean;
}
export interface RuleResult<T> {
  readonly room: T;
  /** Blocks the rule created, all backstage. */
  readonly made: readonly Entity[];
  /** The entity commanded, to select. */
  readonly focus: string;
  readonly text: string;
}

type RoomLike = ReadRoom & Pick<Room, 'spawn'>;
type Kind = Mechanism['type'];

const controllers = (room: RoomLike, clip: string) => room.entities.filter(entity => entity.mechanism?.type === 'animation' && entity.mechanism.clip === clip);
/** What already says that state of the clip: a state reader, or its controller (whose output is « en cours »). */
const reader = (room: RoomLike, clip: string, read: ClipRead) =>
  room.entities.find(entity => entity.mechanism?.type === 'animation-state' && entity.mechanism.clip === clip && entity.mechanism.read === read)
  ?? (read === 'running' ? controllers(room, clip)[0] : undefined);

/** Everything that can stand after « Quand »: what emits a signal, and the states of the animations. */
export function ruleSources(room: RoomLike): RuleSource[] {
  const out: RuleSource[] = [];
  const readers = new Set<string>();
  const states: RuleSource[] = [];
  for (const clip of clips(room)) {
    // An endless loop is never done.
    const reads: readonly ClipRead[] = clip.loop !== 'none' && clip.repeat === undefined ? ['running'] : ['done', 'running'];
    for (const read of reads) {
      const existing = reader(room, clip.id, read);
      if (existing) readers.add(existing.id);
      const subject = clipName(room, clip);
      states.push({ key: `@${clip.id}:${read}`, label: `${subject} est ${readNames[read]}`, subject, state: readNames[read], group: 'animation', type: 'boolean', clip: clip.id, read, ...(existing ? { entity: existing.id } : {}) });
    }
  }
  for (const entity of room.entities) {
    const output = entity.mechanism ? ports[entity.mechanism.type].output : undefined;
    // A state reader is listed once, by what it reads.
    if (!entity.mechanism || !output || readers.has(entity.id) || isSecondLeaf(entity.id)) continue;
    out.push({ key: entity.id, label: entity.label, subject: entity.label, group: isLogic(entity.mechanism.type) ? 'logic' : 'object', type: output, entity: entity.id });
  }
  return [...out.filter(source => source.group === 'object'), ...states, ...out.filter(source => source.group === 'logic')];
}

/** The block of `type` that already reads `from` on its input `in` and suits `same`, if the room has one. */
function readerOf(room: RoomLike, from: string, type: Kind, same: (mechanism: Mechanism) => boolean = () => true) {
  return room.links.find(link => {
    if (link.from !== from || link.input !== 'in') return false;
    const mechanism = room.entities.find(entity => entity.id === link.to)?.mechanism;
    return mechanism?.type === type && same(mechanism);
  })?.to;
}
/** The inverter that already reads `from`, if the room has one. */
const inverterOf = (room: RoomLike, from: string) => readerOf(room, from, 'not');

/**
 * Everything `source` can command, in the order an author looks for it: objects, animations,
 * logic blocks. Left out: inputs of another signal type, the source itself, what it commands
 * already, and what would close a loop without memory.
 */
export function ruleActions(room: RoomLike, source: RuleSource, options: RuleOptions = {}): RuleAction[] {
  const kind: SignalType = options.yesNo ? 'boolean' : source.type;
  const negate = options.negate === true && kind === 'boolean';
  // The entity whose output the wire will leave: known only when it exists already and nothing stands between.
  const from = options.indirect || kind !== source.type ? undefined : negate ? (source.entity ? inverterOf(room, source.entity) : undefined) : source.entity;
  const out: RuleAction[] = [];
  for (const entity of room.entities) {
    if (!entity.mechanism || entity.id === source.entity || leadOfBelt(room, entity)) continue;
    for (const [input, type] of Object.entries(ports[entity.mechanism.type].inputs ?? {})) {
      // A yes/no also sets a number, through a « Valeur » block the rule makes: one value on, one off.
      const convert = type === 'number' && kind === 'boolean';
      if (type !== kind && !convert) continue;
      const taken = room.links.find(link => link.to === entity.id && link.input === input)?.from;
      const group: RuleGroup = entity.mechanism.type === 'animation' ? 'animation' : isLogic(entity.mechanism.type) ? 'logic' : 'object';
      // Not yet in the room: only the source can make a loop with what it feeds.
      const loops = () => source.entity !== undefined && !signalOrder(room.entities, [...room.links.filter(link => link.to !== entity.id || link.input !== input), { from: source.entity, to: entity.id }]);
      if (convert) {
        // A comparator reads a number that varies: a yes/no turned into two values has nothing to compare.
        if (entity.mechanism.type === 'compare' || loops()) continue;
        out.push({ key: `${entity.id}/${input}`, label: `${actionText(room, entity, input)} à…`, type, entity: entity.id, input, convert: true, group, ...(taken ? { taken } : {}) });
        continue;
      }
      if (from !== undefined ? taken === from || refusal(room, from, entity.id, input) !== undefined : loops()) continue;
      out.push({
        key: `${entity.id}/${input}`, label: actionText(room, entity, input), type, entity: entity.id, input, group,
        ...(entity.mechanism.type === 'animation' ? { clip: entity.mechanism.clip } : {}), ...(taken ? { taken } : {}),
      });
    }
  }
  if (kind === 'boolean') {
    for (const clip of clips(room)) {
      // An animation nothing commands yet: the rule makes its controller.
      if (controllers(room, clip.id).length || clip.id === source.clip) continue;
      for (const input of ['start', 'stop']) out.push({ key: `@${clip.id}/${input}`, label: clipVerbs[input]!.replace('%', clipName(room, clip)), group: 'animation', type: 'boolean', input, clip: clip.id });
    }
  }
  const order: readonly RuleGroup[] = ['object', 'animation', 'logic'];
  return out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

const round = (value: number) => Number(value.toFixed(2));
/** A backstage logic block next to `near`: it only exists for the signal graph. */
export function block(room: RoomLike, kind: Kind, near: readonly number[], label: string, more: Partial<Entity> = {}): Entity {
  const piece = createPiece(room, kind, round((near[0] ?? 0) + 0.3), round((near[2] ?? 0) + 0.3));
  return { ...piece, label: label.slice(0, 80), ...more, backstage: true } as Entity;
}
/** Where the blocks of a clip stand: next to what it animates, or at the robot's start. */
function clipAnchor(room: RoomLike, clip: AnimationClip): readonly number[] {
  const target = clip.tracks.flatMap(track => (track.type === 'keys' || track.type === 'behaviour' ? track.targets : []))[0];
  return room.entities.find(entity => entity.id === target)?.position ?? room.spawn;
}
const clipBlock = (room: RoomLike, clip: AnimationClip, name: string, label: string, mechanism: Entity['mechanism']) =>
  block(room, 'or', clipAnchor(room, clip), label, { id: freshId(`${name}-${clip.id}`.slice(0, 50), room.entities.map(entity => entity.id)), mechanism } as Partial<Entity>);

class Refused extends Error {}
/** One action once wired, as it reads back. */
interface Written { readonly to: string; readonly when: string; readonly does: string }
/** Actions that share their condition say it once: « Quand A : X ; Y ». */
function said(written: readonly Written[]): string {
  let text = '';
  written.forEach((item, i) => { text += i === 0 ? `${item.when} : ${item.does}` : item.when === written[i - 1]!.when ? ` ; ${item.does}` : ` ; ${item.when} : ${item.does}`; });
  return text;
}
const refuse = (why: string): never => { throw new Refused(why); };

/**
 * The room once the rule is written: one change, to commit as one undo step. Every condition
 * becomes one yes/no signal (through a comparator, an inverter, a counter of times, a timer, as
 * asked), several are joined by gates, and each action is wired to the result — through a memory,
 * a timer or a value block when the action asks for one.
 */
export function writeRule<T extends RoomLike>(room: T, rule: Rule): RuleResult<T> | { readonly refusal: string } {
  let next: T = room;
  const made: Entity[] = [];
  /** Gates that join this rule to what commanded an input already: told apart, as one short note. */
  const joined: ('ET' | 'OU')[] = [];
  const silent = new Set<Entity>();
  const notes: string[] = [];
  const add = (entity: Entity) => { next = { ...next, entities: [...next.entities, entity] }; made.push(entity); return entity.id; };
  const entityOf = (id: string) => next.entities.find(entity => entity.id === id)!;
  const name = (id: string) => next.entities.find(entity => entity.id === id)?.label ?? id;
  /** A new block fed by `from` on `input`; gives its id. */
  const through = (from: string, kind: Kind, label: string, mechanism: Entity['mechanism'], input = 'in') => {
    const id = add(block(next, kind, entityOf(from).position, label, { mechanism } as Partial<Entity>));
    next = connect(next, from, id, input);
    return id;
  };

  /** The entity whose output says the condition; `number` when it is a number that commands by its value. */
  const signalOf = (condition: RuleCondition): { readonly id: string; readonly type: SignalType; readonly subject: string } => {
    const { source } = condition;
    // The source: an entity, or the state of an animation read by a block made on demand.
    let from = source.entity;
    if (from === undefined) {
      const clip = clipOf(next, source.clip);
      if (!clip || !source.read) return refuse('Cette animation n’existe plus.');
      from = reader(next, clip.id, source.read)?.id ?? add(clipBlock(next, clip, source.read === 'done' ? 'fin' : 'en-cours', `${source.read === 'done' ? 'Fin' : 'En cours'} · ${clip.label}`, { type: 'animation-state', clip: clip.id, read: source.read }));
    }
    const origin = entityOf(from);
    let type = source.type;
    if (condition.compare) {
      if (type !== 'number') refuse('« vaut », « au moins », « au plus » et « entre » ne valent que pour un nombre.');
      const { mode, value, max } = condition.compare;
      if (mode === 'between' && !(max !== undefined && max >= value)) refuse('« Entre » : la seconde valeur doit être au moins égale à la première.');
      const other = condition.compare.with === undefined ? undefined : next.entities.find(entity => entity.id === condition.compare!.with);
      if (condition.compare.with !== undefined) {
        // Two numbers compared with each other: the second one enters the comparator by `with`.
        if (mode === 'between') refuse('« Entre » compare à deux valeurs écrites, pas à un autre nombre.');
        if (!other?.mechanism || ports[other.mechanism.type].output !== 'number') refuse('Choisissez le nombre auquel comparer : un objet qui émet un nombre.');
        if (other!.id === from) refuse('Un nombre ne se compare pas à lui-même.');
        const mechanism = { type: 'compare', mode, value: 0 } as Extract<Mechanism, { type: 'compare' }>;
        from = through(from, 'compare', `${origin.label} ${comparisonSummary(mechanism, other!.label)}`, mechanism);
        const why = refusal(next, other!.id, from, 'with');
        if (why) refuse(why);
        next = connect(next, other!.id, from, 'with');
      } else {
        const mechanism = { type: 'compare', mode, value, ...(mode === 'between' ? { max } : {}) } as Extract<Mechanism, { type: 'compare' }>;
        // The same question asked of the same number is one block.
        const same = (item: Mechanism) => item.type === 'compare' && item.mode === mode && item.value === value && (mode !== 'between' || item.max === max) && !item.tolerance;
        const free = (id: string) => !next.links.some(link => link.to === id && link.input === 'with');
        const known = readerOf(next, from, 'compare', same);
        from = known !== undefined && free(known) ? known : through(from, 'compare', `${origin.label} ${comparisonSummary(mechanism)}`, mechanism);
      }
      type = 'boolean';
    }
    const asked = condition.negate === true || condition.times !== undefined || Boolean(condition.since);
    if (asked && type !== 'boolean') refuse('« est inactif », « depuis » et « N fois » ne valent que pour un signal oui/non.');
    // « est inactif »: through the inverter of that signal, made once.
    if (condition.negate) from = inverterOf(next, from) ?? through(from, 'not', `Inverse · ${name(from)}`, { type: 'not' });
    if (condition.times !== undefined) {
      const times = Math.round(condition.times);
      if (!(times >= 2 && times <= 16)) refuse('« N fois » : de 2 à 16 fois.');
      from = through(from, 'sequence', `${times} fois · ${origin.label}`, { type: 'sequence', steps: Array.from({ length: times }, () => 'a' as const) }, 'a');
    }
    // « depuis N s »: a timer that waits, made for this rule.
    if (condition.since) from = through(from, 'signal-timer', `Depuis ${plainSeconds(condition.since)} · ${origin.label}`, { type: 'signal-timer', seconds: condition.since, mode: 'hold' });
    return { id: from, type, subject: origin.label };
  };

  /** Wires one action to the signal `start` (said `subject` in the names of blocks); gives what it commands and the sentence written. */
  const act = (start: string, type: SignalType, subject: string, step: RuleStep): Written => {
    const { action } = step;
    let from = start;
    const convert = type === 'boolean' && action.type === 'number' && step.value !== undefined;
    if (type !== action.type && !convert) refuse(action.type === 'boolean' ? 'Cette action attend un oui/non, la source émet un nombre : donnez-lui une valeur à atteindre (« vaut », « au moins »…).' : 'Cette action attend un nombre, la source émet un oui/non : donnez les deux valeurs (« à… sinon… »).');
    if ((step.during || (step.hold && step.hold !== 'while')) && (type !== 'boolean' || convert)) refuse('« pendant », « et le garder » et « en inversant » ne valent que pour une action oui/non.');
    // The action: an input of an entity, or of the controller of an animation made on demand.
    let to = action.entity;
    if (to === undefined) {
      const clip = clipOf(next, action.clip);
      if (!clip) return refuse('Cette animation n’existe plus.');
      to = controllers(next, clip.id)[0]?.id ?? add(clipBlock(next, clip, 'controle', `Contrôle · ${clip.label}`, { type: 'animation', clip: clip.id, mode: 'trigger' }));
    }
    const target = next.entities.find(entity => entity.id === to);
    if (!target?.mechanism) return refuse('Cet objet n’existe plus.');
    // « pendant N s »: a timer that lasts; a memory keeps the action, or flips it each time.
    if (step.during) from = through(from, 'signal-timer', `Pendant ${plainSeconds(step.during)} · ${subject}`, { type: 'signal-timer', seconds: step.during, mode: 'pulse' });
    if (step.hold === 'keep') from = through(from, 'latch', `Garde · ${target.label}`, { type: 'latch', initial: false }, 'set');
    if (step.hold === 'toggle') from = through(from, 'latch', `Bascule · ${target.label}`, { type: 'latch', initial: false }, 'toggle');
    // A number commanded by a yes/no: a « Valeur » block gives one number on, another off.
    if (convert && step.value) from = through(from, 'to-number', `Valeur · ${target.label}`, { type: 'to-number', low: step.value.low, high: step.value.high });
    const why = refusal(next, from, to, action.input);
    if (why) refuse(why);
    const before = next.links.find(link => link.to === to && link.input === action.input);
    if (before?.from === from) refuse('Cette règle existe déjà.');
    // An animation started by a rule no longer starts by itself.
    if (target.mechanism.type === 'animation' && action.input === 'start' && next.animations) {
      const clip = clipOf(next, target.mechanism.clip);
      if (clip?.autoplay) {
        next = { ...next, animations: { ...next.animations, clips: next.animations.clips.map(item => (item.id === clip.id ? { ...item, autoplay: false } : item)) } };
        notes.push(`${quoted(clip.label)} ne démarre plus avec le niveau`);
      }
    }
    const mode = step.mode ?? 'replace';
    const gated = before !== undefined && mode !== 'replace' && action.type === 'boolean' && !convert;
    if (gated) {
      const word = mode === 'and' ? 'ET' : 'OU';
      const gate = block(next, mode, target.position, `${name(before.from)} ${word} ${name(from)}`);
      made.push(gate);
      silent.add(gate);
      joined.push(word);
      next = combine(next, from, to, action.input, gate);
    } else next = connect(next, from, to, action.input);
    const edge = next.links.find(link => link.to === to && link.input === action.input)!;
    const read = sentenceOf(next, edge);
    return { to, when: read?.when ?? '', does: `${read?.does ?? ''}${before && !gated ? `, à la place de ${quoted(name(before.from))}` : ''}` };
  };

  try {
    if (!rule.conditions.length || !rule.steps.length) return { refusal: 'Choisissez la source (« Quand »), puis l’action (« alors »).' };
    const signals = rule.conditions.map(signalOf);
    if (signals.length > 1 && signals.some(signal => signal.type !== 'boolean')) refuse('Plusieurs conditions : chacune doit être un oui/non (donnez une valeur à atteindre aux nombres).');
    // Several conditions: one gate that takes them all (v32) — « toutes », « au moins une », « au moins N ».
    let from = signals[0]!.id;
    const type = signals[0]!.type;
    let subject = signals[0]!.subject;
    if (signals.length > 4) refuse('Une règle prend au plus quatre conditions.');
    if (rule.atLeast !== undefined && !(Number.isInteger(rule.atLeast) && rule.atLeast >= 2 && rule.atLeast < signals.length)) refuse('« Au moins N » : de 2 à une de moins que le nombre de conditions.');
    if (signals.length > 1) {
      if (new Set(signals.map(signal => signal.id)).size < signals.length) refuse('La même condition est écrite deux fois.');
      const any = rule.atLeast !== undefined || rule.join === 'or';
      const names = signals.map(signal => name(signal.id));
      const label = rule.atLeast !== undefined ? `Au moins ${rule.atLeast} de ${signals.length} · ${names[0]}…` : names.join(any ? ' OU ' : ' ET ');
      const gate = add(block(next, any ? 'or' : 'and', entityOf(signals.at(-1)!.id).position, label.length > 60 ? `${label.slice(0, 59)}…` : label,
        rule.atLeast !== undefined ? ({ mechanism: { type: 'or', atLeast: rule.atLeast } } as Partial<Entity>) : {}));
      signals.forEach((signal, index) => { next = connect(next, signal.id, gate, 'abcd'[index]!); });
      from = gate;
      subject = name(gate);
    }
    const written = rule.steps.map(step => act(from, type, subject, step));
    let otherwise: Written[] = [];
    if (rule.otherwise?.length) {
      if (type !== 'boolean') refuse('« Sinon » ne vaut que pour une condition oui/non.');
      const inverse = inverterOf(next, from) ?? through(from, 'not', `Inverse · ${name(from)}`, { type: 'not' });
      otherwise = rule.otherwise.map(step => act(inverse, 'boolean', name(inverse), step));
    }
    let text = said(written);
    // « Sinon » is the same condition, the other way round: only what is done is said.
    if (otherwise.length) text += `. Sinon : ${otherwise.map(item => item.does).join(' ; ')}`;
    if (joined.length) text += `. ${joined.length > 1 ? 'Des portes ont été ajoutées' : `Une porte ${joined[0]} a été ajoutée`} en coulisses`;
    const listed = made.filter(entity => !silent.has(entity));
    if (listed.length > 3) notes.push(`${listed.length} blocs ajoutés en coulisses`);
    else if (listed.length) notes.push(`${listed.length > 1 ? 'blocs ajoutés' : 'bloc ajouté'} en coulisses : ${listed.map(entity => quoted(entity.label)).join(', ')}`);
    return { room: next, made, focus: written[0]!.to, text: `${text}${notes.length ? ` (${notes.join(' ; ')})` : ''}. Ctrl+Z pour revenir.` };
  } catch (error) {
    if (error instanceof Refused) return { refusal: error.message };
    throw error;
  }
}

/**
 * The room once the rule « Quand `source` (est actif | est inactif), alors `action` » is written:
 * the one-condition, one-action form of `writeRule`. `mode` says what to do when a yes/no input
 * is driven already: both (`and`), either (`or`), or the new source alone (`replace`, the default).
 */
export function applyRule<T extends RoomLike>(room: T, source: RuleSource, action: RuleAction, options: RuleOptions = {}): RuleResult<T> | { readonly refusal: string } {
  return writeRule(room, {
    conditions: [{ source, ...(options.negate ? { negate: true } : {}), ...(options.since ? { since: options.since } : {}) }],
    steps: [{ action, ...(options.during ? { during: options.during } : {}), ...(options.value ? { value: options.value } : {}), ...(options.mode ? { mode: options.mode } : {}) }],
  });
}
