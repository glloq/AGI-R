import {
  commandedObjects, compareValue, eachTrigger, memoryStart, outlives, operandValue, termNames, termObjects,
  type Condition, type Reaction, type Step, type Term, type Trigger,
} from './reactions';
import type { Entity, Room } from './room';

/**
 * What may act in a level, given what R-01 may touch: a control needs him, a gate its inputs, a
 * reaction one of its triggers and its condition, a flag somebody to raise it. It only grows: call
 * `grow` until nothing changes, touch something more, and again.
 *
 * Two readers, one rule each time it is the same:
 * - the export (level-reach.ts) leans to « it may »: what this file does not know always acts;
 * - `strict` (level-journey.ts, docs/230) tells when: a conversation speaks once something starts
 *   it, a memory counts once something writes it, a nested action needs the conditions around it.
 *
 * Pure: read from the room, never stored.
 */
export interface LevelMeans {
  /** What R-01 may touch: filled by the caller. */
  readonly touched: Set<string>;
  /** Objects whose output may be « yes », reactions that may play, animations that may run. */
  readonly live: ReadonlySet<string>;
  readonly firing: ReadonlySet<Reaction>;
  readonly playing: ReadonlySet<Clip>;
  /** Every name in what plays: what may be commanded, said, raised. */
  readonly commanded: ReadonlySet<string>;
  /** One round; whether anything new may act. */
  grow(on?: { fires?(reaction: Reaction): void; names?(wanted: ReadonlySet<string>): void }): boolean;
}
export type Clip = NonNullable<Room['animations']>['clips'][number];

/** Every string of a value. */
export function strings(value: unknown, into: Set<string> = new Set()) {
  if (typeof value === 'string') into.add(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, into);
  else if (value && typeof value === 'object') for (const item of Object.values(value)) strings(item, into);
  return into;
}
/** What an item names besides itself. */
export const ownNames = (item: { readonly id: string; readonly label: string }) => ({ ...item, id: undefined, label: undefined });

/** Strict: what answers R-01's hands, wheels, eyes or lamp where it stands. */
const FELT: ReadonlySet<string> = new Set(['plate', 'weight-plate', 'step-button', 'selector', 'keypad', 'lever', 'crank', 'receiver', 'light-sensor', 'decal',
  'photo-clue', 'photo-reader', 'photo-matrix', 'photo-projector', 'item', 'push-block', 'z-pet', 'capsule']);

/** Strict: the actions that may be reached, the lists inside a « Si » only when it may hold. */
export function doable(steps: readonly Step[], may: (condition: Pick<Condition, 'mode' | 'count' | 'terms'>) => boolean): Step[] {
  const out: Step[] = [];
  for (const step of steps) {
    if (step.do === 'wait-until') { if (!may(step.until)) return out; continue; }
    if (step.do === 'if') out.push(...may(step.if) ? doable(step.then, may) : [], ...doable(step.else ?? [], may));
    else if (step.do === 'choose') {
      for (const item of step.cases) if (step.by !== 'first' || !item.if || may(item.if)) out.push(...doable(item.steps, may));
      out.push(...doable(step.else ?? [], may));
    } else if (step.do === 'repeat') out.push(...doable(step.steps, may));
    else out.push(step);
  }
  return out;
}
/** Strict: « couper » never opens anything. */
const cuts = (step: Step) => step.do === 'set' && !step.value;

export function levelMeans(room: Room, { strict = false }: { readonly strict?: boolean } = {}): LevelMeans & { conditionMay(condition: Pick<Condition, 'mode' | 'count' | 'terms'> | undefined): boolean; triggerMay(trigger: Trigger): boolean } {
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const reactions = (room.reactions ?? []).filter(reaction => reaction.enabled !== false);
  const memories = new Map((room.memories ?? []).map(memory => [memory.id, memory]));
  const terminals = room.terminals ?? [];
  const dialogues = room.dialogues ?? [];
  const clips = room.animations?.clips ?? [];
  const linksTo = new Map<string, Room['links']>();
  for (const link of room.links) linksTo.set(link.to, [...linksTo.get(link.to) ?? [], link]);

  const touched = new Set<string>();
  const live = new Set<string>();
  const firing = new Set<Reaction>();
  const playing = new Set<Clip>();
  let commanded = new Set<string>();
  let said = new Set<string>();
  /** Names in every place that may send a message or raise a flag besides the reactions. */
  const mechanisms = room.entities.map(entity => entity.mechanism);
  const elsewhere = strings([strict ? [] : room.dialogues, room.ziaKeywords, room.ziaReplies, mechanisms]);
  const inReactions = strings(reactions.map(reaction => reaction.do));
  const inTerminals = strings(terminals);
  const inDialogues = strict ? strings(dialogues.map(item => item.nodes)) : new Set<string>();
  /** A conversation nothing starts by its name is started in a way this file does not know. */
  const speaks = (id: string) => said.has(id) || elsewhere.has(id) || !(inReactions.has(id) || inTerminals.has(id));

  const acts = (id: string) => !entities.has(id) || live.has(id);
  const isSaid = (id: string) => said.has(id) || elsewhere.has(id);
  const raised = (id: string) => {
    const memory = memories.get(id);
    return !memory || memory.kind !== 'flag' || memory.initial || outlives(memory) || isSaid(id);
  };
  /** Strict: a memory something writes, or kept from another play. */
  const written = (id: string) => { const memory = memories.get(id); return !memory || outlives(memory) || isSaid(id) || said.has(`${id}=false`); };
  const stepMay = (id: string, step: string) => {
    const memory = memories.get(id);
    if (!memory || memory.kind !== 'steps' || outlives(memory)) return true;
    return memory.values.indexOf(step) + 1 === memoryStart(memory) || said.has(`${id}=${step}`) || said.has(`${id}=*`);
  };
  /** Strict: a condition that reads numbers holds from the start, or once something changes one of them. */
  const numbersMay = (term: Exclude<Term, { group: unknown }>): boolean => {
    const names = termNames(term);
    if (names.some(({ entity, memory }) => (entity !== undefined && acts(entity)) || (memory !== undefined && written(memory)))) return true;
    const read = { signal: () => undefined, memory: (id: string) => { const memory = memories.get(id); return memory && memoryStart(memory); }, declared: () => undefined, clip: () => undefined };
    if ('a' in term) return (typeof term.a === 'object' && 'stat' in term.a) || (typeof term.b === 'object' && 'stat' in term.b) || compareValue(term.compare, operandValue(term.a, read), operandValue(term.b, read));
    if ('memory' in term && 'compare' in term) return compareValue(term.compare, Number(read.memory(term.memory) ?? 0), term.value);
    // A lever nobody touched yet stands at its first notch.
    return !('entity' in term) || !('compare' in term) || [0, 1].some(value => compareValue(term.compare, value, term.value));
  };
  const termMay = (term: Term): boolean => {
    if ('group' in term) return !term.is || conditionMay(term.group);
    if ('entity' in term && term.also) {
      // GROUPES-3: one of the objects is enough, or each must be able to.
      const { also: _also, all, ...one } = term;
      void _also;
      const may = (entity: string) => termMay({ ...one, entity });
      return all ? termObjects(term).every(may) : termObjects(term).some(may);
    }
    if ('is' in term && term.is === true) return 'entity' in term ? acts(term.entity) : 'memory' in term ? raised(term.memory) : true;
    if (!strict) return true;
    if ('memory' in term && 'step' in term) return stepMay(term.memory, term.step);
    if ('clip' in term) return term.is === 'idle' || [...playing].some(clip => clip.id === term.clip) || !clips.some(clip => clip.id === term.clip);
    return 'a' in term || (('memory' in term || 'entity' in term) && 'compare' in term) ? numbersMay(term) : true;
  };
  const conditionMay = (condition: Pick<Condition, 'mode' | 'count' | 'terms'> | undefined): boolean => {
    if (!condition) return true;
    const may = condition.terms.filter(termMay).length;
    return condition.mode === 'any' ? may > 0 : may >= (condition.mode === 'at-least' ? condition.count ?? 1 : condition.terms.length);
  };
  /** GROUPES-2: one of the objects is enough, or each must be able to. */
  const triggerMay = (whole: Trigger): boolean => ('all' in whole && whole.all ? eachTrigger(whole).every(oneMay) : eachTrigger(whole).some(oneMay));
  const near = (id: string) => touched.has(id) || commanded.has(id) || !entities.has(id);
  const oneMay = (trigger: Trigger): boolean => {
    switch (trigger.on) {
      case 'activated': return near(trigger.entity);
      case 'turns-on': case 'turns-off': case 'held': return acts(trigger.entity) && raised(trigger.entity);
      // A message nobody writes in the level may come from the engine.
      case 'message': return isSaid(trigger.message) || !(inReactions.has(trigger.message) || inTerminals.has(trigger.message) || inDialogues.has(trigger.message));
      case 'terminal': {
        const program = terminals.find(item => item.id === trigger.terminal || item.entity === trigger.terminal);
        return !program || touched.has(program.entity) || commanded.has(program.entity) || commanded.has(program.id);
      }
      default: return !strict || laterMay(trigger);
    }
  };
  /** Strict: the instants the export takes for granted. */
  const laterMay = (trigger: Trigger): boolean => {
    switch (trigger.on) {
      case 'changes': case 'reaches': return acts(trigger.entity);
      case 'slime': case 'companion': case 'courier': case 'clerk': case 'z-pet': case 'capsule': case 'shot': return near(trigger.entity);
      case 'clip-starts': case 'clip-ends': return [...playing].some(clip => clip.id === trigger.clip) || !clips.some(clip => clip.id === trigger.clip);
      case 'memory-changes': case 'memory-reaches': return written(trigger.memory);
      case 'memory-step': return stepMay(trigger.memory, trigger.step);
      case 'becomes-true': return conditionMay(trigger.if);
      default: return true;
    }
  };
  /** Strict: a counter only opens an exit once what it asks for besides the file is there (docs/197). */
  const grants = (link: Room['links'][number]) => { const when = counterAsks(entities.get(link.from), link.to); return when === undefined || acts(when); };
  /** Whether the output of an object may ever be something else than its rest « no ». */
  const mayAct = (entity: Entity): boolean => {
    const { id, mechanism } = entity;
    if (commanded.has(id)) return true;
    if (!mechanism) return !strict || touched.has(id);
    const links = linksTo.get(id) ?? [];
    const input = (port: string) => links.some(link => (link.input ?? 'in') === port && acts(link.from) && (!strict || grants(link)));
    const wired = (port: string) => links.some(link => (link.input ?? 'in') === port);
    switch (mechanism.type) {
      case 'switch': return mechanism.initial || touched.has(id);
      case 'timed-button': case 'terminal': case 'counter': case 'ai-console': case 'zone': case 'facing-sensor': case 'security-camera': return touched.has(id);
      case 'speaker': return touched.has(id) || input('in');
      case 'socket': {
        const item = entities.get(mechanism.item);
        return touched.has(id) && (!item || touched.has(item.id) || commanded.has(item.id) || (item.mechanism?.type === 'item' && item.mechanism.carry !== undefined));
      }
      case 'door': return input('in');
      case 'and': return ['a', 'b', 'c', 'd'].every(port => port === 'a' || port === 'b' ? input(port) : !wired(port) || input(port));
      case 'or': case 'xor': return ['a', 'b', 'c', 'd'].some(input);
      case 'boolean-select': return input('a') || input('b');
      case 'signal-timer': return input('in') || (mechanism.mode === 'repeat' && !wired('in'));
      case 'tick-delay': return mechanism.initial || input('in');
      case 'latch': return mechanism.initial || input('set') || input('toggle');
      default:
        if (!strict) return true;
        if (mechanism.type === 'not') return true;
        if (mechanism.type === 'clerk') return touched.has(id) && (!wired('in') || input('in'));
        if (mechanism.type === 'exit') return !mechanism.locked || input('in');
        if (mechanism.type === 'elevator') return mechanism.mode !== 'signal' || input('in');
        if (mechanism.type === 'sequence') return ['a', 'b', 'c'].every(port => !wired(port) || input(port));
        return FELT.has(mechanism.type) ? touched.has(id) : !links.length || links.some(link => acts(link.from));
    }
  };

  /** What the reactions and the terminals that may play do; strict, only what they may get to. */
  const doing = () => {
    const programs = terminals.filter(program => touched.has(program.entity) || commanded.has(program.entity) || commanded.has(program.id));
    if (!strict) return strings([[...firing].map(reaction => reaction.do), programs]);
    const names = strings(programs);
    for (const reaction of firing) for (const step of doable(reaction.do, conditionMay)) {
      if (cuts(step)) continue;
      if (step.do === 'set-memory' && step.value === false) { names.add(`${step.memory}=false`); continue; }
      strings(step, names);
      if (step.do === 'set-memory') names.add(`${step.memory}=${String(step.value)}`);
      else if (step.do === 'add-memory' || step.do === 'calc') names.add(`${step.memory}=*`);
    }
    for (let before = -1; before !== names.size;) {
      before = names.size;
      for (const dialogue of dialogues) if (names.has(dialogue.id) || speaks(dialogue.id)) strings(dialogue.nodes, names);
    }
    return names;
  };

  return {
    touched, live, firing, playing, conditionMay, triggerMay,
    get commanded() { return commanded; },
    grow(on = {}) {
      let changed = false;
      const size = said.size;
      // A block has no trigger of its own: it runs when what may act names it (« Appeler un bloc », docs/173).
      for (const reaction of reactions) if (!firing.has(reaction) && conditionMay(reaction.if) && (isSaid(reaction.id) || reaction.when.some(triggerMay))) {
        firing.add(reaction);
        changed = true;
        on.fires?.(reaction);
      }
      // Whatever these name may move, light up, be raised or be said.
      said = doing();
      const spoken = strict ? [] : [room.dialogues];
      const wanted = strings([[...playing].map(ownNames), spoken, mechanisms], new Set(said));
      for (const clip of clips) if (!playing.has(clip) && (clip.autoplay || wanted.has(clip.id))) { playing.add(clip); changed = true; }
      on.names?.(wanted);
      commanded = strings([[...playing].map(ownNames), spoken, room.entities.flatMap(entity => entity.mechanism?.type === 'elevator' ? [entity.mechanism.landings] : [])], new Set(said));
      for (const entity of room.entities) if (!live.has(entity.id) && mayAct(entity)) { live.add(entity.id); changed = true; }
      return changed || (strict && said.size !== size);
    },
  };
}

/** What a counter (CLERK) waits for before it opens this door, besides R-01's file. */
export const counterAsks = (entity: Pick<Entity, 'mechanism'> | undefined, door: string) =>
  (entity?.mechanism?.type === 'clerk' ? entity.mechanism.exits?.find(exit => exit.door === door)?.when : undefined);

/** The objects an action opens, lights or starts through an input. */
export const startedBy = (step: Step): readonly string[] => (cuts(step) ? [] : commandedObjects(step));
