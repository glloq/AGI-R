import { logicMechanisms } from './asset-kit';
import { freshId } from './animation/edit';
import type { AnimationClip, Animations } from './animation/schema';
import { clipUsage, type ClipUsage } from './animation/usage';
import { createPiece } from './pieces';
import { ports, signalOrder, type Entity, type Room, type SignalType } from './room';
import { combine, connect, inputName, refusal } from './wiring-graph';

/**
 * Rules of the atelier « Automatiser » as an author says them (docs/41 § 5.2): « Quand [source]
 * est actif, alors [action] ». A rule is a way to *write* links, never a second wiring: sources
 * and actions are read from the entities, the links and the animations of the room, and applying
 * a rule gives back an ordinary room — the links, and the backstage blocks the sentence needs
 * (an inverter, an AND or OR gate, the controller or the state reader of an animation).
 */
export type RuleGroup = 'object' | 'animation' | 'logic';
export const ruleGroupLabels: Readonly<Record<RuleGroup, readonly [sources: string, actions: string]>> = {
  object: ['Objets de la salle', 'Objets de la salle'],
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
  /** A number commanded by a yes/no: the rule needs the two values to give (`RuleOptions.value`). */
  readonly convert?: boolean;
}
export type RuleMode = 'replace' | 'and' | 'or';
export interface RuleOptions {
  readonly negate?: boolean;
  readonly mode?: RuleMode;
  /** « depuis N s »: the condition must have held that long (seconds). */
  readonly since?: number;
  /** « pendant N s »: the action lasts that long from each time the condition comes true. */
  readonly during?: number;
  /** For a number commanded by a yes/no: its value while the condition holds, and otherwise. */
  readonly value?: { readonly high: number; readonly low: number };
}
export interface RuleResult<T> {
  readonly room: T;
  /** Blocks the rule created, all backstage. */
  readonly made: readonly Entity[];
  /** The entity commanded, to select. */
  readonly focus: string;
  readonly text: string;
}

type ClipRead = 'done' | 'running';
type RoomLike = Pick<Room, 'entities' | 'links' | 'spawn'> & { readonly animations?: Animations | undefined };
type MechanismType = NonNullable<Entity['mechanism']>['type'];

const isLogic = (type: string) => (logicMechanisms as readonly string[]).includes(type);
const quoted = (text: string) => `« ${text} »`;
const number = (value: number) => String(Number(value.toFixed(3))).replace('.', ',');
const seconds = (value: number) => `${number(value)} s`;
const usageNames: Readonly<Record<ClipUsage, string>> = { ambience: 'animation', mechanism: 'animation', sequence: 'séquence', cinematic: 'cinématique', robot: 'action du robot' };
const readNames: Readonly<Record<ClipRead, string>> = { done: 'terminée', running: 'en cours' };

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
  latch: { set: 'Mémoriser dans %', reset: 'Effacer %', toggle: 'Inverser %' },
  count: { up: 'Compter +1 dans %', down: 'Compter −1 dans %', reset: 'Remettre % à son minimum' },
};
const clipVerbs: Readonly<Record<string, string>> = {
  start: 'Lancer %', stop: 'Arrêter %', reset: 'Remettre au début %', pause: 'Mettre en pause %', enable: 'Autoriser %',
  reverse: 'Jouer à l’envers %', speed: 'Régler la vitesse de %', progress: 'Régler l’avancement de %',
};

const clips = (room: RoomLike) => room.animations?.clips ?? [];
const clipOf = (room: RoomLike, id: string | undefined) => clips(room).find(clip => clip.id === id);
const clipName = (room: RoomLike, clip: AnimationClip) => `${quoted(clip.label)} (${usageNames[clipUsage(room, clip)]})`;
const controllers = (room: RoomLike, clip: string) => room.entities.filter(entity => entity.mechanism?.type === 'animation' && entity.mechanism.clip === clip);
/** What already says that state of the clip: a state reader, or its controller (whose output is « en cours »). */
const reader = (room: RoomLike, clip: string, read: ClipRead) =>
  room.entities.find(entity => entity.mechanism?.type === 'animation-state' && entity.mechanism.clip === clip && entity.mechanism.read === read)
  ?? (read === 'running' ? controllers(room, clip)[0] : undefined);

/** What an input does, in words: « Ouvrir « Porte nord » », « Lancer « Arrivée » (cinématique) ». */
export function actionText(room: RoomLike, entity: Pick<Entity, 'label' | 'mechanism'>, input: string): string {
  const mechanism = entity.mechanism;
  if (!mechanism) return quoted(entity.label);
  if (mechanism.type === 'animation') {
    const clip = clipOf(room, mechanism.clip);
    const name = clip ? clipName(room, clip) : quoted(entity.label);
    // « Suit le signal »: the clip plays forward while the signal is true and comes back otherwise.
    if (input === 'start' && mechanism.mode === 'follow') return `Jouer ${name} tant que le signal dure`;
    return (clipVerbs[input] ?? `${inputName(input)} de %`).replace('%', name);
  }
  const verb = verbs[mechanism.type]?.[input];
  if (verb) return verb.replace('%', quoted(entity.label));
  const kind = ports[mechanism.type].inputs?.[input];
  const port = input === 'in' ? '' : ` (${inputName(input)})`;
  if (isLogic(mechanism.type)) return `Envoyer à ${quoted(entity.label)}${port}`;
  return `${kind === 'number' ? 'Régler' : 'Activer'} ${quoted(entity.label)}${port}`;
}

/**
 * What a yes/no source says, as the condition of a rule: « « Plaque » est actif », « « Arrivée »
 * (cinématique) est terminée ». An inverter is read through: it says its source is inactive.
 */
function conditionText(room: RoomLike, entity: Pick<Entity, 'id' | 'label' | 'mechanism'>, negate = false): string {
  const mechanism = entity.mechanism;
  if (mechanism?.type === 'not') {
    const origin = room.entities.find(item => item.id === room.links.find(link => link.to === entity.id && link.input === 'in')?.from);
    if (origin && origin.mechanism?.type !== 'not') return conditionText(room, origin, !negate);
  }
  if (mechanism?.type === 'signal-timer' && mechanism.mode !== 'repeat') {
    // A timer of a rule is read through: « depuis 3 s » for one that waits, « pendant 5 s » for one that lasts.
    const origin = room.entities.find(item => item.id === room.links.find(link => link.to === entity.id && link.input === 'in')?.from);
    if (origin && ports[origin.mechanism?.type ?? 'lamp'].output === 'boolean' && !negate) {
      return `${conditionText(room, origin)}${mechanism.mode === 'hold' ? ` depuis ${seconds(mechanism.seconds)}` : ` (pendant ${seconds(mechanism.seconds)})`}`;
    }
  }
  const read = mechanism?.type === 'animation' ? 'running' : mechanism?.type === 'animation-state' && (mechanism.read === 'done' || mechanism.read === 'running') ? mechanism.read : undefined;
  if (read && (mechanism?.type === 'animation' || mechanism?.type === 'animation-state')) {
    const clip = clipOf(room, mechanism.clip);
    if (clip) return `${clipName(room, clip)} ${negate ? 'n’est pas' : 'est'} ${readNames[read]}`;
  }
  return `${quoted(entity.label)} est ${negate ? 'inactif' : 'actif'}`;
}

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
    if (!entity.mechanism || !output || readers.has(entity.id)) continue;
    out.push({ key: entity.id, label: entity.label, subject: entity.label, group: isLogic(entity.mechanism.type) ? 'logic' : 'object', type: output, entity: entity.id });
  }
  return [...out.filter(source => source.group === 'object'), ...states, ...out.filter(source => source.group === 'logic')];
}

/** The inverter that already reads `from`, if the room has one. */
const inverterOf = (room: RoomLike, from: string) => {
  const link = room.links.find(item => item.from === from && item.input === 'in' && room.entities.find(entity => entity.id === item.to)?.mechanism?.type === 'not');
  return link?.to;
};

/**
 * Everything `source` can command, in the order an author looks for it: objects, animations,
 * logic blocks. Left out: inputs of another signal type, the source itself, what it commands
 * already, and what would close a loop without memory.
 */
export function ruleActions(room: RoomLike, source: RuleSource, options: RuleOptions = {}): RuleAction[] {
  const negate = options.negate === true && source.type === 'boolean';
  // The entity whose output the wire will leave: known only when it exists already.
  const from = negate ? (source.entity ? inverterOf(room, source.entity) : undefined) : source.entity;
  const out: RuleAction[] = [];
  for (const entity of room.entities) {
    if (!entity.mechanism || entity.id === source.entity) continue;
    for (const [input, type] of Object.entries(ports[entity.mechanism.type].inputs ?? {})) {
      // A yes/no also sets a number, through a « Valeur » block the rule makes: one value on, one off.
      const convert = type === 'number' && source.type === 'boolean';
      if (type !== source.type && !convert) continue;
      const taken = room.links.find(link => link.to === entity.id && link.input === input)?.from;
      if (convert) {
        if (source.entity !== undefined && !signalOrder(room.entities, [...room.links, { from: source.entity, to: entity.id }])) continue;
        out.push({ key: `${entity.id}/${input}`, label: `${actionText(room, entity, input)} à…`, type, entity: entity.id, input, convert: true,
          group: entity.mechanism.type === 'animation' ? 'animation' : isLogic(entity.mechanism.type) ? 'logic' : 'object', ...(taken ? { taken } : {}) });
        continue;
      }
      if (from !== undefined && (taken === from || refusal(room, from, entity.id, input))) continue;
      // Not yet in the room: only the source can make a loop with what it feeds.
      if (from === undefined && source.entity !== undefined && refusal(room, source.entity, entity.id, input)) continue;
      out.push({
        key: `${entity.id}/${input}`, label: actionText(room, entity, input), type, entity: entity.id, input,
        group: entity.mechanism.type === 'animation' ? 'animation' : isLogic(entity.mechanism.type) ? 'logic' : 'object',
        ...(entity.mechanism.type === 'animation' ? { clip: entity.mechanism.clip } : {}), ...(taken ? { taken } : {}),
      });
    }
  }
  if (source.type === 'boolean') {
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
function block(room: RoomLike, kind: 'not' | 'and' | 'or' | 'signal-timer' | 'to-number', near: readonly number[], label: string, more: Partial<Entity> = {}): Entity {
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

/**
 * The room once the rule « Quand `source` (est actif | est inactif), alors `action` » is written:
 * one change, to commit as one undo step. `mode` says what to do when a yes/no input is driven
 * already: both (`and`), either (`or`), or the new source alone (`replace`, the default).
 */
export function applyRule<T extends RoomLike>(room: T, source: RuleSource, action: RuleAction, options: RuleOptions = {}): RuleResult<T> | { readonly refusal: string } {
  const convert = source.type === 'boolean' && action.type === 'number' && options.value !== undefined;
  if (source.type !== action.type && !convert) return { refusal: action.type === 'boolean' ? 'Cette action attend un oui/non, la source émet un nombre : passez par un comparateur.' : 'Cette action attend un nombre, la source émet un oui/non : passez par un bloc « Valeur ».' };
  let next: T = room;
  const made: Entity[] = [];
  const notes: string[] = [];
  const add = (entity: Entity) => { next = { ...next, entities: [...next.entities, entity] }; made.push(entity); return entity.id; };
  const name = (id: string) => next.entities.find(entity => entity.id === id)?.label ?? id;

  // 1. The source: an entity, or the state of an animation read by a block made on demand.
  let from = source.entity;
  if (from === undefined) {
    const clip = clipOf(next, source.clip);
    if (!clip || !source.read) return { refusal: 'Cette animation n’existe plus.' };
    from = reader(next, clip.id, source.read)?.id ?? add(clipBlock(next, clip, source.read === 'done' ? 'fin' : 'en-cours', `${source.read === 'done' ? 'Fin' : 'En cours'} · ${clip.label}`, { type: 'animation-state', clip: clip.id, read: source.read }));
  }
  const origin = next.entities.find(entity => entity.id === from)!;
  // 2. « est inactif »: through the inverter of that source, made once.
  const negate = options.negate === true;
  if (negate) {
    if (source.type !== 'boolean') return { refusal: '« est inactif » ne vaut que pour un signal oui/non.' };
    const existing = inverterOf(next, origin.id);
    if (existing) from = existing;
    else {
      from = add(block(next, 'not', origin.position, `Inverse · ${origin.label}`));
      next = connect(next, origin.id, from, 'in');
    }
  }

  // 2b. Time, for a yes/no: « depuis N s » waits, « pendant N s » lasts; each is a timer made for this rule.
  const { since, during } = options;
  if ((since || during) && source.type !== 'boolean') return { refusal: '« depuis » et « pendant » ne valent que pour un signal oui/non.' };
  const through = (kind: 'signal-timer' | 'to-number', label: string, mechanism: Entity['mechanism']) => {
    const id = add(block(next, kind, origin.position, label, { mechanism } as Partial<Entity>));
    next = connect(next, from!, id, 'in');
    from = id;
  };
  if (since) through('signal-timer', `Depuis ${seconds(since)} · ${origin.label}`, { type: 'signal-timer', seconds: since, mode: 'hold' });
  if (during) through('signal-timer', `Pendant ${seconds(during)} · ${origin.label}`, { type: 'signal-timer', seconds: during, mode: 'pulse' });

  // 3. The action: an input of an entity, or of the controller of an animation made on demand.
  let to = action.entity;
  if (to === undefined) {
    const clip = clipOf(next, action.clip);
    if (!clip) return { refusal: 'Cette animation n’existe plus.' };
    to = controllers(next, clip.id)[0]?.id ?? add(clipBlock(next, clip, 'controle', `Contrôle · ${clip.label}`, { type: 'animation', clip: clip.id, mode: 'trigger' }));
  }
  const target = next.entities.find(entity => entity.id === to);
  if (!target?.mechanism) return { refusal: 'Cet objet n’existe plus.' };
  // 3b. A number commanded by a yes/no: a « Valeur » block gives one number on, another off.
  if (convert && options.value) through('to-number', `Valeur · ${target.label}`, { type: 'to-number', low: options.value.low, high: options.value.high });
  const why = refusal(next, from, to, action.input);
  if (why) return { refusal: why };
  const before = next.links.find(link => link.to === to && link.input === action.input);
  if (before?.from === from) return { refusal: 'Cette règle existe déjà.' };

  // An animation started by a rule no longer starts by itself.
  if (target.mechanism.type === 'animation' && action.input === 'start' && next.animations) {
    const clip = clipOf(next, target.mechanism.clip);
    if (clip?.autoplay) {
      next = { ...next, animations: { ...next.animations, clips: next.animations.clips.map(item => (item.id === clip.id ? { ...item, autoplay: false } : item)) } };
      notes.push(`${quoted(clip.label)} ne démarre plus avec le niveau`);
    }
  }

  const mode = options.mode ?? 'replace';
  const condition = source.type === 'number' ? quoted(origin.label) : `Quand ${conditionText(next, origin, negate)}${since ? ` depuis ${seconds(since)}` : ''}`;
  const does = `${actionText(next, target, action.input)}${convert && options.value ? ` à ${number(options.value.high)} (sinon ${number(options.value.low)})` : ''}${during ? ` pendant ${seconds(during)}` : ''}`;
  let text: string;
  if (before && mode !== 'replace' && action.type === 'boolean') {
    const word = mode === 'and' ? 'ET' : 'OU';
    const gate = block(next, mode, target.position, `${name(before.from)} ${word} ${name(from)}`);
    made.push(gate);
    next = combine(next, from, to, action.input, gate);
    const other = next.entities.find(entity => entity.id === before.from)!;
    text = `${condition} ${mode === 'and' ? 'et' : 'ou'} ${conditionText(next, other)} : ${does}. Une porte ${word} a été ajoutée en coulisses`;
  } else {
    next = connect(next, from, to, action.input);
    text = `${condition} : ${does}`;
    if (before) text += `, à la place de ${quoted(name(before.from))}`;
  }
  const others = made.filter(entity => entity.mechanism?.type !== 'and' && entity.mechanism?.type !== 'or');
  if (others.length) notes.push(`${others.length > 1 ? 'blocs ajoutés' : 'bloc ajouté'} en coulisses : ${others.map(entity => quoted(entity.label)).join(', ')}`);
  return { room: next, made, focus: to, text: `${text}${notes.length ? ` (${notes.join(' ; ')})` : ''}. Ctrl+Z pour revenir.` };
}

/** A wire read as the rule it states: « Quand « Plaque » est actif : Ouvrir « Porte » ». */
export function ruleText(room: RoomLike, edge: { readonly from: string; readonly to: string; readonly input: string }): string {
  const source = room.entities.find(entity => entity.id === edge.from);
  const target = room.entities.find(entity => entity.id === edge.to);
  if (!source?.mechanism || !target) return '';
  const does = actionText(room, target, edge.input);
  return ports[source.mechanism.type].output === 'number' ? `${quoted(source.label)} : ${does}` : `Quand ${conditionText(room, source)} : ${does}`;
}
