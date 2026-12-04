import { addClip, clipReferences, clipUsers, newClip, removeClip } from './animation/edit';
import { animationCues, ANIMATION_LIMITS, type AnimationClip, type AnimationTrack } from './animation/schema';
import { ports, ROOM_LIMITS, type Entity, type Room } from './room';
import { combine, connect } from './wiring-graph';
import { clipOf, clips, isLogic, quoted, stackText, stepText, type ReadRoom } from './wiring-reading';
import { block, writeRule, type Rule, type RuleAction, type RuleResult, type RuleStep } from './wiring-rules';
import { readStack, STACK, stackInputKind, stackTimeline, targetKey, type Stack, type StackBinding, type StackStep } from './wiring-stack';

/**
 * Writing a stack of actions into a room (docs/44 § 9, A13; ADR 0077): the clip its steps give,
 * one backstage block per input commanded (it reads the signal track of that input), and the
 * ordinary rule that starts the clip. Everything here gives back an ordinary room, to commit as
 * one undo step; `wiring-stack.ts` reads it back.
 */
type RoomLike = ReadRoom & Pick<Room, 'spawn'>;
type Refusal = { readonly refusal: string };

/** After « alors »: the action that stands for a stack still to be written. */
export const STACK_KEY = '@stack';
export const stackAction: RuleAction = { key: STACK_KEY, label: 'une suite d’actions…', group: 'animation', type: 'boolean', input: 'start' };

export type StackOptionGroup = 'wait' | 'object' | 'logic' | 'animation' | 'sound';
export const stackGroupLabels: Readonly<Record<StackOptionGroup, string>> = { wait: 'Attendre', object: 'Objets de la salle', logic: 'Mémoires et compteurs', animation: 'Animations', sound: 'Sons' };
/** One thing a step can be, as the list of the stack editor offers it. */
export interface StackOption {
  readonly key: string;
  readonly label: string;
  readonly group: StackOptionGroup;
  /** The step chosen; a wait keeps the seconds or the signal the author then gives. */
  readonly step: StackStep;
  /** What commands this input already: the stack joins it (either one). */
  readonly taken?: string;
}

/** What tells two choices of the list apart (a wait in seconds or for a signal is one choice each). */
export function stepKey(step: StackStep): string {
  switch (step.do) {
    case 'set': return `set:${targetKey(step)}:${step.on ? 1 : 0}`;
    case 'pulse': return `pulse:${targetKey(step)}`;
    case 'wait': return 'wait';
    case 'wait-signal': return 'wait-signal';
    case 'sound': return `sound:${step.cue}`;
    default: return `${step.do}:${step.clip}`;
  }
}

const endless = (clip: AnimationClip) => clip.loop !== 'none' && clip.repeat === undefined;

/** Yes/no signals a stack can wait for: what the room emits, objects first. */
export function stackSignals(room: ReadRoom, self?: string): { readonly id: string; readonly label: string }[] {
  const own = new Set(self === undefined ? [] : clipUsers(room, self).map(entity => entity.id));
  const emitters = room.entities.filter(entity => entity.mechanism && ports[entity.mechanism.type].output === 'boolean' && !own.has(entity.id));
  return [...emitters.filter(entity => !isLogic(entity.mechanism!.type)), ...emitters.filter(entity => isLogic(entity.mechanism!.type))].map(entity => ({ id: entity.id, label: entity.label }));
}

/**
 * Everything a step of a stack can be, in the order an author looks for it: the waits, the
 * objects of the room (a held input gives two choices: « allumer », « éteindre »), the memories
 * and counters, the other animations, the sounds. `self`: the clip of the stack being changed.
 */
export function stackOptions(room: ReadRoom, self?: string): StackOption[] {
  const out: StackOption[] = [{ key: 'wait', label: 'Attendre… (secondes)', group: 'wait', step: { do: 'wait', seconds: 2 } }];
  const signals = stackSignals(room, self);
  if (signals.length) out.push({ key: 'wait-signal', label: 'Attendre que…', group: 'wait', step: { do: 'wait-signal', entity: signals[0]!.id, value: true } });
  const others = clips(room).filter(clip => clip.id !== self);
  const add = (group: StackOptionGroup, step: StackStep, taken?: string) => out.push({ key: stepKey(step), label: stepText(room, step), group, step, ...(taken !== undefined ? { taken } : {}) });
  for (const clip of others) if (!endless(clip)) add('wait', { do: 'wait-clip', clip: clip.id });
  const own = new Set(self === undefined ? [] : readStack(room, self)?.bindings.map(binding => binding.key) ?? []);
  for (const group of ['object', 'logic'] as const) {
    for (const entity of room.entities) {
      if (!entity.mechanism || isLogic(entity.mechanism.type) !== (group === 'logic')) continue;
      for (const input of Object.keys(ports[entity.mechanism.type].inputs ?? {})) {
        const kind = stackInputKind(entity.mechanism.type, input);
        if (!kind) continue;
        const key = targetKey({ entity: entity.id, input });
        // What the stack itself commands is not « already commanded ».
        const driver = own.has(key) ? undefined : room.links.find(link => link.to === entity.id && (link.input ?? 'in') === input)?.from;
        const taken = driver === undefined ? undefined : room.entities.find(item => item.id === driver)?.label;
        if (kind === 'pulse') add(group, { do: 'pulse', entity: entity.id, input }, taken);
        else for (const on of [true, false]) add(group, { do: 'set', entity: entity.id, input, on }, taken);
      }
    }
  }
  for (const clip of others) for (const act of ['play', 'stop'] as const) add('animation', { do: act, clip: clip.id });
  for (const cue of animationCues) add('sound', { do: 'sound', cue });
  return out;
}

/** « Suite 1 », « Suite 2 »: the first name no animation of the room bears. */
export function nextStackLabel(room: ReadRoom): string {
  const taken = new Set(clips(room).map(clip => clip.label));
  for (let index = 1; ; index++) if (!taken.has(`Suite ${index}`)) return `Suite ${index}`;
}

/** Why the stack cannot be written (undefined: it can). The same bounds as the animation schema, said first. */
export function stackIssue(room: ReadRoom, stack: Stack, self?: string): string | undefined {
  const label = stack.label.trim();
  if (!label || label.length > 60) return 'Donnez un nom à la suite (60 caractères au plus).';
  if (!stack.steps.some(step => step.do !== 'wait')) return 'Une suite fait au moins une chose : ajoutez une action (allumer, ouvrir, lancer une animation, jouer un son…).';
  if (stack.steps.length > STACK.steps) return `Une suite compte au plus ${STACK.steps} étapes : lancez une seconde suite depuis la première, ou écrivez la séquence dans « Animer ».`;
  if (stack.repeat !== undefined && stack.repeat !== 'forever' && !(Number.isInteger(stack.repeat) && stack.repeat >= 1 && stack.repeat <= STACK.maxRepeat)) return `« Répéter » : de 2 à ${STACK.maxRepeat} fois, ou sans fin.`;
  for (const step of stack.steps) {
    if (step.do === 'set' || step.do === 'pulse') {
      const mechanism = room.entities.find(entity => entity.id === step.entity)?.mechanism;
      if (!mechanism) return 'Une étape commande un objet qui n’existe plus : choisissez-en un autre, ou retirez-la.';
      if (stackInputKind(mechanism.type, step.input) !== (step.do === 'set' ? 'level' : 'pulse')) return 'Une étape commande une entrée qu’une suite ne sait pas tenir : choisissez l’action dans la liste.';
    } else if (step.do === 'wait') {
      if (!(step.seconds >= STACK.minWait && step.seconds <= STACK.maxWait)) return `« Attendre » : de ${String(STACK.minWait).replace('.', ',')} à ${STACK.maxWait} secondes.`;
    } else if (step.do === 'wait-signal') {
      const mechanism = room.entities.find(entity => entity.id === step.entity)?.mechanism;
      if (!mechanism || ports[mechanism.type].output !== 'boolean') return '« Attendre que… » : choisissez un objet qui donne un signal oui/non.';
    } else if (step.do === 'sound') {
      if (!animationCues.includes(step.cue)) return 'Ce son n’existe pas.';
    } else {
      const clip = clipOf(room, step.clip);
      if (!clip || clip.id === self) return clip ? 'Une suite ne se lance ni ne s’attend elle-même : pour recommencer, utilisez « Répéter ».' : 'Une étape nomme une animation qui n’existe plus : choisissez-en une autre, ou retirez-la.';
      if (step.do === 'wait-clip' && endless(clip)) return `${quoted(clip.label)} tourne sans fin : la suite l’attendrait pour toujours.`;
    }
  }
  const timeline = stackTimeline(stack.steps);
  if (timeline.duration > ANIMATION_LIMITS.duration) return `Une suite dure au plus ${ANIMATION_LIMITS.duration} secondes en tout (les attentes d’un signal ou d’une animation ne comptent pas).`;
  if (timeline.events.length > 64) return 'Une suite compte au plus 64 attentes, sons et commandes d’animation.';
  if (timeline.channels.length + (timeline.events.length ? 1 : 0) > ANIMATION_LIMITS.tracks) return `Une suite commande au plus ${ANIMATION_LIMITS.tracks - 1} entrées différentes.`;
  return undefined;
}

/**
 * What an author may not expect of a stack that repeats: each turn starts from scratch, so an
 * input the stack holds at the end of a turn without commanding it at its very start is released
 * for the beginning of the next one.
 */
export function stackRemarks(room: ReadRoom, stack: Stack): string[] {
  if (stack.repeat === undefined || stack.repeat === 1) return [];
  const released = stackTimeline(stack.steps).channels.filter(channel => channel.keys.length > 1 && !channel.keys[0]!.v && channel.keys[0]!.t === 0 && channel.keys.at(-1)!.v && channel.keys[1]!.t > 0);
  const names = released.map(channel => {
    const cut = channel.key.lastIndexOf('/');
    return quoted(room.entities.find(entity => entity.id === channel.key.slice(0, cut))?.label ?? channel.key.slice(0, cut));
  });
  return names.length ? [`chaque tour repart du début : ${names.join(', ')} ${names.length > 1 ? 'sont relâchés' : 'est relâché'} jusqu’à l’étape qui ${names.length > 1 ? 'les' : 'le'} commande de nouveau`] : [];
}

const isGate = (type: string) => type === 'and' || type === 'or';

/** The room without a reading block of a stack; the gate that joined it to another command goes too. */
function unplug<T extends RoomLike>(room: T, reader: string): { room: T; removed: Entity[] } {
  const block = room.entities.find(entity => entity.id === reader);
  if (!block) return { room, removed: [] };
  const removed = [block];
  const wire = room.links.find(link => link.from === reader);
  let entities = room.entities.filter(entity => entity.id !== reader);
  let links = room.links.filter(link => link.from !== reader && link.to !== reader);
  const gate = wire && entities.find(entity => entity.id === wire.to);
  if (gate?.backstage === true && gate.mechanism && isGate(gate.mechanism.type)) {
    const into = links.filter(link => link.to === gate.id);
    const out = links.filter(link => link.from === gate.id);
    // « A ou la suite » without the stack is A: the gate has nothing left to join.
    if (into.length === 1 && out.length === 1) {
      links = [...links.filter(link => link !== into[0] && link !== out[0]), { ...out[0]!, from: into[0]!.from }];
      entities = entities.filter(entity => entity.id !== gate.id);
      removed.push(gate);
    }
  }
  return { room: { ...room, entities, links }, removed };
}

interface Placed<T> { readonly room: T; readonly clip: string; readonly made: Entity[]; readonly removed: Entity[]; readonly joined: string[] }

/**
 * The room with the clip of the stack written (a new clip, or `id` rewritten in place) and its
 * reading blocks brought in line: one per input commanded — kept when it exists, made and wired
 * when it is new, removed when the stack no longer commands its input.
 */
function place<T extends RoomLike>(room: T, id: string | undefined, stack: Stack, bindings: readonly StackBinding[]): Placed<T> {
  const timeline = stackTimeline(stack.steps);
  const label = stack.label.trim().slice(0, 60);
  const existing = clipOf(room, id);
  const base = existing ?? newClip(room.animations, label);
  const channels = timeline.channels.map(channel => ({ ...channel, binding: bindings.find(binding => binding.key === channel.key), name: '' }));
  // The name of a track the stack no longer needs is free again.
  const names = new Set(channels.flatMap(channel => (channel.binding ? [channel.binding.channel] : [])));
  const fresh = () => {
    for (let index = 1; ; index++) if (!names.has(`sortie-${index}`)) { names.add(`sortie-${index}`); return `sortie-${index}`; }
  };
  for (const channel of channels) channel.name = channel.binding?.channel ?? fresh();
  const target = (key: string) => { const cut = key.lastIndexOf('/'); return { entity: key.slice(0, cut), input: key.slice(cut + 1) }; };
  const entityOf = (current: ReadRoom, entity: string) => current.entities.find(item => item.id === entity);
  const tracks: AnimationTrack[] = channels.map(channel => ({
    id: `signal-${channel.name}`, label: (entityOf(room, target(channel.key).entity)?.label ?? channel.name).slice(0, 60), enabled: true,
    type: 'signal', channel: channel.name, kind: 'boolean', keys: channel.keys.map(key => ({ t: key.t, v: key.v })),
  }));
  if (timeline.events.length) tracks.push({ id: 'etapes', label: 'Étapes', enabled: true, type: 'events', events: [...timeline.events] });
  const repeats = stack.repeat !== undefined && stack.repeat !== 1;
  // Whether it starts with the level and where « Animer » files it are the author's: kept.
  const clip: AnimationClip = {
    id: base.id, label, ...(base.folder !== undefined ? { folder: base.folder } : {}), duration: timeline.duration, delay: 0, speed: 1, loop: repeats ? 'loop' : 'none',
    ...(typeof stack.repeat === 'number' && stack.repeat > 1 ? { repeat: stack.repeat } : {}), end: 'hold', autoplay: base.autoplay, phase: 0, priority: 0, tracks,
  };
  const animations = existing ? { ...room.animations!, clips: room.animations!.clips.map(item => (item.id === clip.id ? clip : item)) } : addClip(room.animations, clip);
  let next: T = { ...room, animations };
  const made: Entity[] = [];
  const removed: Entity[] = [];
  const joined: string[] = [];
  // A stack renamed: the blocks that bear its name follow.
  if (existing && existing.label !== label) {
    next = { ...next, entities: next.entities.map(entity => (entity.mechanism && 'clip' in entity.mechanism && entity.mechanism.clip === clip.id && entity.backstage === true && entity.label.includes(existing.label)
      ? { ...entity, label: entity.label.replace(existing.label, label).slice(0, 80) } : entity)) };
  }
  for (const binding of bindings) {
    if (channels.some(channel => channel.binding === binding)) continue;
    const result = unplug(next, binding.reader);
    next = result.room;
    removed.push(...result.removed);
  }
  for (const channel of channels) {
    if (channel.binding) continue;
    const { entity, input } = target(channel.key);
    const commanded = entityOf(next, entity)!;
    const reader = block(next, 'or', commanded.position, `${label} · ${channel.name.replace('-', ' ')}`, { mechanism: { type: 'animation-state', clip: clip.id, read: 'channel', channel: channel.name } } as Partial<Entity>);
    next = { ...next, entities: [...next.entities, reader] };
    made.push(reader);
    const before = next.links.find(link => link.to === entity && (link.input ?? 'in') === input);
    if (before) {
      // Commanded already: either one. The stack never takes an input away from a rule.
      const other = entityOf(next, before.from)?.label ?? before.from;
      const gate = block(next, 'or', commanded.position, `${other} OU ${reader.label}`);
      made.push(gate);
      joined.push(commanded.label);
      next = combine(next, reader.id, entity, input, gate);
    } else next = connect(next, reader.id, entity, input);
  }
  return { room: next, clip: clip.id, made, removed, joined };
}

const plural = (count: number, one: string, many: string) => (count > 1 ? `${count} ${many}` : one);
const tooBig = (room: ReadRoom) => (room.entities.length > ROOM_LIMITS.entities || room.links.length > ROOM_LIMITS.links
  ? `Une salle contient au plus ${ROOM_LIMITS.entities} objets et ${ROOM_LIMITS.links} fils, blocs en coulisses compris : la suite en demanderait davantage.` : undefined);
const sideNotes = (room: ReadRoom, stack: Stack, placed: Placed<unknown>) => [
  ...(placed.joined.length ? [`${placed.joined.map(quoted).join(', ')} ${placed.joined.length > 1 ? 'étaient déjà commandés' : 'était déjà commandé'} : la suite s’y ajoute (l’un OU l’autre)`] : []),
  ...stackRemarks(room, stack),
];

/**
 * The room once the rule is written with a stack as one of its actions (the step whose action is
 * `stackAction`): the clip of the stack, its reading blocks, then the ordinary rule that starts it.
 */
export function writeStack<T extends RoomLike>(room: T, rule: Rule, stack: Stack): RuleResult<T> | Refusal {
  const issue = stackIssue(room, stack);
  if (issue) return { refusal: issue };
  if (clips(room).length >= ANIMATION_LIMITS.clips) return { refusal: `Une salle contient au plus ${ANIMATION_LIMITS.clips} animations, et une suite en est une.` };
  const placed = place(room, undefined, stack, []);
  const start: RuleAction = { ...stackAction, key: `@${placed.clip}/start`, clip: placed.clip };
  const swap = (steps: readonly RuleStep[]) => steps.map(step => (step.action.key === STACK_KEY ? { ...step, action: start } : step));
  const result = writeRule(placed.room, { ...rule, steps: swap(rule.steps), ...(rule.otherwise ? { otherwise: swap(rule.otherwise) } : {}) });
  if ('refusal' in result) return result;
  const big = tooBig(result.room);
  if (big) return { refusal: big };
  const notes = [`la suite est une séquence d’« Animer », portée par ${plural(placed.made.length, 'un autre bloc', 'autres blocs')} en coulisses`, ...sideNotes(result.room, stack, placed)];
  return { room: result.room, made: [...placed.made, ...result.made], focus: result.focus, text: `${result.text.replace(/\.? ?Ctrl\+Z pour revenir\.$/, '')}. ${notes.map(note => note.charAt(0).toUpperCase() + note.slice(1)).join('. ')}. Ctrl+Z pour revenir.` };
}

export interface StackChange<T> { readonly room: T; readonly made: readonly Entity[]; readonly removed: readonly Entity[]; readonly text: string }

/** The room once the stack carried by `clip` says `stack` instead: the same clip, the same rule that starts it. */
export function rewriteStack<T extends RoomLike>(room: T, clip: string, stack: Stack): StackChange<T> | Refusal {
  const read = readStack(room, clip);
  if (!read) return { refusal: 'Cette suite a été changée dans « Animer » : c’est désormais une séquence, qui se règle là-bas.' };
  const issue = stackIssue(room, stack, clip);
  if (issue) return { refusal: issue };
  const placed = place(room, clip, stack, read.bindings);
  const big = tooBig(placed.room);
  if (big) return { refusal: big };
  const notes = sideNotes(placed.room, stack, placed);
  return { room: placed.room, made: placed.made, removed: placed.removed, text: `Suite ${quoted(stack.label.trim())} modifiée — ${stackText(placed.room, readStack(placed.room, clip)?.stack ?? stack)}${notes.length ? ` (${notes.join(' ; ')})` : ''}. Ctrl+Z pour revenir.` };
}

/** The room without the stack: its clip, its reading blocks, its controller, and their wires. */
export function removeStack<T extends RoomLike>(room: T, clip: string): { room: T; removed: Entity[] } {
  const read = readStack(room, clip);
  let next = room;
  const removed: Entity[] = [];
  for (const binding of read?.bindings ?? []) {
    const result = unplug(next, binding.reader);
    next = result.room;
    removed.push(...result.removed);
  }
  const users = clipUsers(next, clip);
  return { room: removeClip(next, clip).room, removed: [...removed, ...users] };
}

type Link = ReadRoom['links'][number];
/**
 * What deleting a rule means for the stacks of the room (`before`: the room with the rule,
 * `after`: without it and without the blocks that only served it — `gone`). The rule that started
 * a stack takes the stack with it when nothing else commands or reads it; a rule that carried one
 * command of a stack takes that command out of the stack.
 */
export function settleStacks<T extends RoomLike>(before: T, after: T, wire: Link, gone: readonly Entity[]): { room: T; removed: Entity[]; note: string } | Refusal {
  let next = after;
  const removed: Entity[] = [];
  const notes: string[] = [];
  const target = before.entities.find(entity => entity.id === wire.to);
  if (target?.mechanism?.type === 'animation' && (wire.input ?? 'in') === 'start') {
    const read = readStack(before, target.mechanism.clip);
    if (read) {
      const own = new Set([target.id, ...read.bindings.map(binding => binding.reader)]);
      const alone = !read.clip.autoplay && !next.links.some(link => link.to === target.id) && clipUsers(next, read.clip.id).every(entity => own.has(entity.id))
        && !next.links.some(link => link.from === target.id) && !(next.animations && clipReferences(next.animations, read.clip.id).length);
      if (alone) {
        const result = removeStack(next, read.clip.id);
        next = result.room;
        removed.push(...result.removed);
        notes.push(`la suite ${quoted(read.clip.label)} est retirée avec ${result.removed.length > 1 ? `ses ${result.removed.length} blocs` : 'son bloc'} en coulisses`);
      } else notes.push(`la suite ${quoted(read.clip.label)} reste : elle sert encore ailleurs, ou démarre avec le niveau`);
    }
  }
  // Reading blocks of stacks that went with the rule: their steps go out of their stacks.
  const lost = new Map<string, Set<string>>();
  for (const entity of gone) {
    if (entity.mechanism?.type !== 'animation-state' || entity.mechanism.read !== 'channel') continue;
    const set = lost.get(entity.mechanism.clip);
    if (set) set.add(entity.id); else lost.set(entity.mechanism.clip, new Set([entity.id]));
  }
  for (const [clip, readers] of lost) {
    const read = readStack(before, clip);
    if (!read || !clipOf(next, clip)) continue;
    const keys = new Set(read.bindings.filter(binding => readers.has(binding.reader)).map(binding => binding.key));
    const steps = read.stack.steps.filter(step => !((step.do === 'set' || step.do === 'pulse') && keys.has(targetKey(step))));
    if (!steps.some(step => step.do !== 'wait')) return { refusal: `Cette règle porte la seule action de la suite ${quoted(read.clip.label)} : supprimez plutôt la règle qui lance la suite, ou modifiez la suite.` };
    next = place(next, clip, { ...read.stack, steps }, read.bindings.filter(binding => !readers.has(binding.reader))).room;
    notes.push(`la suite ${quoted(read.clip.label)} ne commande plus cette entrée`);
  }
  return { room: next, removed, note: notes.length ? ` ; ${notes.join(' ; ')}` : '' };
}
