import { blockId, writtenStep } from '../content/reaction-blocks';
import type { RobotModeId, RobotModeOp } from '../content/robot-modes';
import type { AiCastId } from '../content/ai-cast';
import type { ClerkEvent } from '../content/clerk';
import type { CompanionEvent } from '../content/companion';
import type { CourierEvent } from '../content/couriers';
import type { ZPetEvent } from '../content/z-pet';
import {
  calculate, commandedObjects, triggerObjects, compareValue, conditionHolds, memoryStart, operandValue, REACTION_LIMITS, type ClipCommand, type Condition, type Memory, type Reaction, type RobotState, type Step,
  type TermReader, type TerminalEvent, type Trigger, type Value, type CapsuleEvent, type SlimeEvent, type SlimeOrder,
  type SayStyle,
} from '../content/reactions';
import { liveText } from '../content/live-text';
import type { animationCues } from '../content/animation/schema';
import type { CapabilityId, CapabilityOp } from '../content/level-settings';
import type { ZiaMood, ZiaNetwork } from '../content/zia';
import type { CarriedMemories, HistoryReader } from '../content/player-history';
import type { StatId } from '../content/play-stats';
import type { Countdown } from './announcements';
import { commandSource, type ReactionState } from './reaction-state';
import { stepWaitsForClip, type ReactionClips } from '../content/reaction-clips';

/**
 * The runner of the reactions of a room (docs/45, ADR 0078). Stepped once per simulation tick,
 * after the signals: it finds the events of the tick, starts the reactions they trigger and runs
 * every reaction in progress until it waits. Fixed order (the list of the room), fixed step; what is
 * drawn « au hasard » is a hash of the instant and of the draws so far: a game replays identically. Its whole state is a few numbers per reaction, saved with
 * the world.
 *
 * Each reaction is compiled once into a flat list of operations with jumps (« Répéter » and
 * « Si » become counters and jumps), so a reaction in progress is a position, a wait and counters.
 *
 * What it commands goes through `ReactionHost.command`: the world holds one virtual source per
 * input commanded, as a link would. Memories are outputs of the world too (objectives read them).
 */

type Signal = boolean | number;
type Cue = (typeof animationCues)[number];
export type ClipStatus = 'idle' | 'playing' | 'paused' | 'done';

export interface ReactionHost {
  signal(entity: string): Signal | undefined;
  clipStatus(clip: string): ClipStatus | undefined;
  clip(command: ClipCommand, clip: string): void;
  objectivesDone(): boolean;
  /** Commits values of virtual sources and memories; false when the world refused them (a door on the robot). */
  command(updates: readonly (readonly [string, Signal])[]): boolean;
  sound(cue: Cue): void;
  say(text: string, seconds: number, style?: SayStyle): void;
  /** v41 (docs/47): an order to a programmable terminal (the terminal decides what it does with it). */
  terminal?(order: Extract<Step, { do: 'terminal' }>): void;
  /** A message was sent (the world publishes it on its bus, for the terminals and the diagnostics). */
  sent?(message: string, reaction: string): void;
  /** Reveals, hides, breaks, repairs, switches off or on, or installs a robot capability (ADR 0087). */
  capability(op: CapabilityOp, id: CapabilityId): void;
  /** « ZIA écrit » and her network (lots Z-3 to Z-7, docs/72 § 7). */
  zia?(step: Extract<Step, { do: 'zia' }>): void;
  ziaNetwork?(value: ZiaNetwork | 'rooms', room?: string): void;
  /** Lot DG-1 (docs/98): starts a dialogue of the level's AIs. */
  dialogue?(id: string): void;
  /** Lot Z-13: a score board (absent: every one) comes on. */
  scores?(board: string | undefined): void;
  /** LIENS-15: the play is lost, for the reason the author gives. */
  lose?(text: string | undefined): void;
  /** SLIME-2: a slime falls asleep, wakes up or goes home. */
  slime?(entity: string, order: SlimeOrder): void;
  /** CHIEN-1: a quadruped makes a gesture. */
  companion?(order: Extract<Step, { do: 'companion' }>): void;
  courier?(order: Extract<Step, { do: 'courier' }>): void;
  /** CLERK-2: a counter makes a gesture or writes on its display. */
  clerk?(order: Extract<Step, { do: 'clerk' }>): void;
  /** Z-PET-1: a Z-PET makes a gesture, falls asleep or wakes up. */
  zPet?(order: Extract<Step, { do: 'z-pet' }>): void;
  /** ADR 0255: a mode of the robot unlocked or locked. */
  robotMode?(op: RobotModeOp, mode: RobotModeId): void;
  /** ADR 0255: a push-block sent to a marker's place, or back to its own. */
  placeBlock?(entity: string, at: string | undefined): void;
  /** Her mood, read by the condition « Humeur de ZIA » (Z-10). */
  ziaMood?(who?: AiCastId): ZiaMood;
  /** The player's history of this level, read by the conditions « Le joueur… » (Z-11). */
  history?(): HistoryReader | undefined;
  /** A statistic of this play (Z-12). */
  stat?(id: StatId): number;
  /** Her affection for R-01 (ZA-4). */
  ziaAffection?(who?: AiCastId): number;
  /** ZA-6: how often she heard a keyword or a family. */
  ziaHeard?(id: string, who?: AiCastId): number;
  /** Lot ORCH-M: a state of R-01 (its shape, its lamp, what it holds). */
  robot?(state: RobotState): boolean;
}

/** What the runner needs of the clips made from the reactions (content/reaction-clips.ts). */
export type ReactionClipIndex = Pick<ReactionClips, 'clipOf' | 'byEntity' | 'shots'>;
const NO_CLIPS: ReactionClipIndex = { clipOf: new Map(), byEntity: new Map(), shots: [] };

// ---- Compilation --------------------------------------------------------------------------------

type Op =
  | { readonly op: 'do'; readonly step: Step }
  | { readonly op: 'count'; readonly counter: number; readonly times: number | 'forever' }
  | { readonly op: 'loop'; readonly counter: number; readonly to: number }
  /** Before each turn of « Répéter jusqu'à ce que » (lot ORCH-M): out of the loop as soon as it holds. */
  | { readonly op: 'until'; readonly condition: Condition; to: number }
  /** « Choisir » (lot ORCH-M): where each case starts, then where to go when none is taken. */
  | { readonly op: 'choose'; readonly step: Extract<Step, { do: 'choose' }>; readonly key: string; readonly to: readonly number[]; readonly none: number }
  /** The thread waits for the end of the reaction it called (lot ORCH-M). */
  | { readonly op: 'called'; readonly reaction: string }
  | { readonly op: 'unless'; readonly condition: Condition; readonly to: number }
  | { readonly op: 'jump'; readonly to: number }
  /** « … s plus tard »: the thread waits before the action (v35). */
  | { readonly op: 'pause'; readonly seconds: number }
  /** The thread waits for the clip its action started (a mouvement, a shot, R-01). */
  | { readonly op: 'await'; readonly step: Step }
  /** Actions that start together: one thread each, from `branches` (index, delay); the thread goes on at `join`. */
  | { readonly op: 'fork'; readonly branches: readonly (readonly [number, number])[]; readonly join: number }
  /** The thread waits until every thread its `fork` started has ended. */
  | { readonly op: 'join' }
  /** End of a thread started by a `fork`. */
  | { readonly op: 'end' };

interface Program { readonly ops: readonly Op[]; readonly counters: number }

/**
 * Flat list of operations. A group of actions that start together (« avec la précédente », v35)
 * becomes a `fork`: one branch per action, each ending with `end`, then a `join`. A list without
 * any timing compiles exactly as before v35, so a game saved before restores.
 */
function compile(steps: readonly Step[]): Program {
  const ops: Op[] = [];
  let counters = 0;
  const one = (step: Step) => {
    if (step.do === 'repeat') {
      const counter = counters++;
      ops.push({ op: 'count', counter, times: step.times });
      const start = ops.length;
      const until = step.until && { op: 'until' as const, condition: step.until, to: -1 };
      if (until) ops.push(until);
      emit(step.steps);
      ops.push({ op: 'loop', counter, to: start });
      if (until) until.to = ops.length;
    } else if (step.do === 'choose') {
      const at = ops.length;
      ops.push({ op: 'jump', to: -1 });
      const exits: number[] = [];
      const to: number[] = [];
      for (const steps of [...step.cases.map(item => item.steps), step.else ?? []]) {
        to.push(ops.length);
        emit(steps);
        exits.push(ops.length);
        ops.push({ op: 'jump', to: -1 });
      }
      for (const exit of exits) ops[exit] = { op: 'jump', to: ops.length };
      ops[at] = { op: 'choose', step, key: String(at), to: to.slice(0, -1), none: to.at(-1)! };
    } else if (step.do === 'if') {
      const test = ops.length;
      ops.push({ op: 'jump', to: -1 });
      emit(step.then);
      let skip = -1;
      if (step.else) { skip = ops.length; ops.push({ op: 'jump', to: -1 }); }
      ops[test] = { op: 'unless', condition: step.if, to: ops.length };
      if (step.else) {
        emit(step.else);
        ops[skip] = { op: 'jump', to: ops.length };
      }
    } else {
      ops.push({ op: 'do', step });
      if (stepWaitsForClip(step)) ops.push({ op: 'await', step });
      if (step.do === 'call' && step.wait) ops.push({ op: 'called', reaction: step.reaction });
    }
  };
  const emit = (list: readonly Step[]) => {
    for (let index = 0; index < list.length;) {
      let end = index + 1;
      while (end < list.length && list[end]!.start === 'with') end++;
      const group = list.slice(index, end);
      index = end;
      if (group.length === 1) {
        const step = group[0]!;
        if (step.delay) ops.push({ op: 'pause', seconds: step.delay });
        one(step);
        continue;
      }
      const fork = ops.length;
      ops.push({ op: 'jump', to: -1 });
      const branches: [number, number][] = [];
      for (const step of group) {
        branches.push([ops.length, step.delay ?? 0]);
        one(step);
        ops.push({ op: 'end' });
      }
      ops[fork] = { op: 'fork', branches, join: ops.length };
      ops.push({ op: 'join' });
    }
  };
  emit(steps);
  return { ops, counters };
}

// ---- State --------------------------------------------------------------------------------------

interface Thread { id: number; pc: number; wait: number; parent: number; pending: number }
interface Instance { pc: number; wait: number; counters: number[]; queued: boolean; threads?: Thread[]; pending?: number; owned?: string[] }

/** One fact of the journal of the atelier (docs/45 § 11.5), kept only while traced. */
/** One fact of the journal; `step` is an action done, phrased by the atelier (the runtime has no words for objects). */
export interface ReactionLogEntry { readonly time: number; readonly reaction?: string; readonly text: string; readonly step?: Step }
const LOG_SIZE = 200;
/** Turns of « Répéter sans fin »: a number a save can hold (a tick each turn: more than a year of play). */
const FOREVER = 1e9;

export interface ReactionRoom {
  readonly reactions?: readonly Reaction[] | undefined;
  readonly memories?: readonly Memory[] | undefined;
  readonly entities: readonly { readonly id: string; readonly mechanism?: { readonly type: string; readonly on?: boolean } | undefined }[];
}

export class Reactions {
  private readonly reactions: readonly Reaction[];
  private readonly programs: readonly Program[];
  private readonly memories: ReadonlyMap<string, Memory>;
  private readonly timed: readonly Extract<Memory, { kind: 'counter' }>[];
  /** Signals the triggers compare from one tick to the next. */
  private readonly watched: readonly string[];
  private readonly clipsWatched: readonly string[];
  /** `entity/input` → its type, every input some reaction commands. */
  readonly inputs: ReadonlyMap<string, 'boolean' | 'number'>;
  private state: ReactionState;
  private activated = new Set<string>();
  /** Reactions started by hand from the atelier while the level is tested (« Lancer maintenant »). */
  private manual = new Set<string>();
  /** The time of the last step (s of simulation), for the journal of what is done by hand. */
  private now = 0;
  private tracing = false;
  readonly log: ReactionLogEntry[] = [];
  /** Incremented whenever something visible to the atelier changed (a start, an action, an end). */
  revision = 0;

  constructor(room: ReactionRoom, inputs: ReadonlyMap<string, 'boolean' | 'number'>, private readonly host: ReactionHost, private readonly made: ReactionClipIndex = NO_CLIPS) {
    this.reactions = room.reactions ?? [];
    this.programs = this.reactions.map(reaction => compile(reaction.do));
    this.memories = new Map((room.memories ?? []).map(memory => [memory.id, memory]));
    this.timed = (room.memories ?? []).filter(memory => memory.kind === 'counter' && memory.hud !== undefined) as Extract<Memory, { kind: 'counter' }>[];
    this.inputs = inputs;
    const watched = new Set<string>();
    const clips = new Set<string>();
    for (const reaction of this.reactions) {
      for (const trigger of reaction.when) {
        for (const id of triggerObjects(trigger)) watched.add(id);
        if ('memory' in trigger) watched.add(trigger.memory);
        if ('clip' in trigger) clips.add(trigger.clip);
      }
    }
    this.watched = [...watched];
    this.clipsWatched = [...clips];
    this.state = {
      started: false, objectives: false, last: {}, held: {}, clocks: {},
      memories: Object.fromEntries((room.memories ?? []).map(memory => [memory.id, memoryStart(memory)])),
      commanded: {}, pulses: {}, messages: [], done: [], running: {},
    };
  }

  /** Values the world starts with: memories, and lights commanded by reactions keep their configured state. */
  initialOutputs(room: ReactionRoom): [string, Signal][] {
    const outputs: [string, Signal][] = Object.entries(this.state.memories);
    for (const [key, type] of this.inputs) {
      const [entity] = key.split('/');
      const mechanism = room.entities.find(item => item.id === entity)?.mechanism;
      if (type === 'boolean' && mechanism?.type === 'light' && key.endsWith('/in') && mechanism.on === true) {
        this.state.commanded[key] = true;
        outputs.push([commandSource(key), true]);
      }
    }
    return outputs;
  }

  /** The first signals of the room, before any tick: an input already on at the start is not an event. */
  prime() {
    for (const id of this.watched) this.state.last[id] = this.value(id) ?? false;
    for (const clip of this.clipsWatched) this.state.last[`clip:${clip}`] = this.host.clipStatus(clip) ?? 'idle';
  }

  /** The player operated `entity` (E, a step, a number, an answer): « est actionné » on the next step. */
  /** CLERK-1: a counter received R-01, turned it down or saw it leave. */
  clerk(entity: string, event: ClerkEvent) {
    this.activated.add(`clerk:${entity}:${event}`);
  }
  /** CHIEN-1: a quadruped saw R-01 come or go, or was stopped by it. */
  companion(entity: string, event: CompanionEvent) {
    this.activated.add(`companion:${entity}:${event}`);
  }
  /** ROBOTS-3: a mobile robot joined R-01, took its crate, put it down… */
  courier(entity: string, event: CourierEvent) {
    this.activated.add(`courier:${entity}:${event}`);
  }
  /** Z-PET-1: a Z-PET woke up, saw R-01, was touched… */
  zPet(entity: string, event: ZPetEvent) {
    this.activated.add(`z-pet:${entity}:${event}`);
  }
  /** HJ-5: a capsule started charging R-01, or filled its battery (read at the next tick). */
  capsule(entity: string, event: CapsuleEvent) {
    this.activated.add(`capsule:${entity}:${event}`);
  }

  /** SLIME-1 (docs/147): a slime saw R-01, lost it or touched it. */
  slime(entity: string, event: SlimeEvent) {
    this.activated.add(`slime:${entity}:${event}`);
  }

  /** Docs/165: a laser shot, of R-01 or of another object, stopped on it. */
  shot(entity: string, how?: 'hit' | 'parried') {
    this.activated.add(`shot:${entity}${how ? `:${how}` : ''}`);
  }

  activate(entity: string) {
    this.activated.add(entity);
  }

  /** Starts a reaction at the next step, whatever its triggers and its condition (a tool of the test). */
  launch(reaction: string) {
    if (this.reactions.some(item => item.id === reaction)) this.manual.add(reaction);
  }

  /** Ends a reaction in progress (a tool of the test); what it commanded stays as it is. */
  halt(reaction: string) {
    const playing = this.playing(reaction);
    if (!playing.length) return;
    for (const id of playing) this.drop(id);
    this.note(this.now, 'arrêtée à la main', reaction);
  }

  /** Ends a run: the clips it owns (« jusqu'à la fin de la réaction ») stop with it. */
  private drop(reaction: string) {
    const instance = this.state.running[reaction];
    if (!instance) return;
    delete this.state.running[reaction];
    for (const clip of instance.owned ?? []) this.host.clip('stop', clip);
  }

  /** « Prendre la main » (v35): the strongest lock of the reactions running now. */
  get lock(): 'move' | 'all' | undefined {
    let lock: 'move' | undefined;
    for (const reaction of this.reactions) {
      if (!reaction.lock || !this.state.running[reaction.id]) continue;
      if (reaction.lock === 'all') return 'all';
      lock = 'move';
    }
    return lock;
  }

  trace(on: boolean) {
    this.tracing = on;
    if (!on) this.log.length = 0;
  }

  private note(time: number, text: string, reaction?: string, step?: Step) {
    this.revision++;
    if (!this.tracing) return;
    if (this.log.length >= LOG_SIZE) this.log.shift();
    this.log.push({ time, text, ...(reaction ? { reaction: blockId(reaction) } : {}), ...(step ? { step: writtenStep(step) } : {}) });
  }

  // ---- Reading -------------------------------------------------------------------------------

  private value(id: string): Signal | undefined {
    return this.memories.has(id) ? this.state.memories[id] : this.host.signal(id);
  }

  /** What conditions read: the world's signals and this room's memories (shared with the terminals). */
  readonly reader: TermReader = {
    signal: id => this.host.signal(id),
    memory: id => this.state.memories[id],
    declared: id => this.memories.get(id),
    clip: id => this.host.clipStatus(id),
    ziaMood: who => this.host.ziaMood?.(who) ?? 'neutral',
    history: () => this.host.history?.(),
    stat: id => this.host.stat?.(id) ?? 0,
    ziaAffection: who => this.host.ziaAffection?.(who) ?? 50,
    ziaHeard: (id, who) => this.host.ziaHeard?.(id, who) ?? 0,
    robot: state => this.host.robot?.(state) ?? false,
  };

  /** 0 to 1 (excluded), from the instant, the draws so far and the plays of the level: the same game draws the same. */
  private chance(): number {
    const draw = this.state.draws ?? 0;
    this.state.draws = draw + 1;
    let hash = Math.imul(Math.round(this.now * 1000) + 1, 2654435761) ^ Math.imul(draw + 1, 1597334677) ^ Math.imul((this.host.history?.()?.history.plays ?? 0) + 1, 3812015801);
    hash = Math.imul(hash ^ (hash >>> 15), hash | 1);
    hash ^= hash + Math.imul(hash ^ (hash >>> 7), hash | 61);
    return ((hash ^ (hash >>> 14)) >>> 0) / 4294967296;
  }

  /** The number a value gives now. */
  private read(value: Value): number {
    if (typeof value !== 'object' || !('random' in value)) return operandValue(value, this.reader);
    const [least, most] = value.random;
    return least + Math.floor(this.chance() * (most - least + 1));
  }

  /** The case a « Choisir » takes; -1: none (its « sinon »). */
  private pick(step: Extract<Step, { do: 'choose' }>, key: string): number {
    if (step.by === 'first') return step.cases.findIndex(item => item.if && this.condition(item.if));
    if (step.by === 'random') return Math.floor(this.chance() * step.cases.length);
    const turn = (this.state.turns?.[key] ?? 0) % step.cases.length;
    this.state.turns = { ...this.state.turns, [key]: turn + 1 };
    return turn;
  }

  /** A message sent by someone else (a terminal): « Quand « X » est envoyé » at the next step. */
  post(message: string) {
    if (!this.state.messages.includes(message)) this.state.messages.push(message);
  }

  /** Something happened at a terminal (v41): the triggers « Quand le terminal… » at the next step. */
  terminalEvent(terminal: string, event: TerminalEvent, detail?: string) {
    this.activated.add(`terminal:${terminal}:${event}:${detail ?? ''}`);
    this.activated.add(`terminal:${terminal}:${event}:*`);
  }

  /** Z-11: the memories kept between plays (« gardée entre les parties »), as they are now. */
  keptMemories(): Record<string, boolean | number> {
    const kept: Record<string, boolean | number> = {};
    for (const memory of this.memories.values()) {
      const value = this.state.memories[memory.id];
      if (memory.keep && value !== undefined) kept[memory.id] = value;
    }
    return kept;
  }

  /** Z-11: what the previous play left in the kept memories, put back before the level starts. */
  restoreKept(values: Readonly<Record<string, boolean | number>>) {
    const updates = new Map<string, Signal>();
    for (const [id, value] of Object.entries(values)) {
      const memory = this.memories.get(id);
      if (!memory?.keep || (memory.kind === 'flag') !== (typeof value === 'boolean')) continue;
      this.remember(id, value, updates);
    }
    this.flush(updates);
  }

  /** SOUVENIR-1: the memories found again in the other levels, by their shared name; undefined without any. */
  carriedMemories(): CarriedMemories | undefined {
    let carried: CarriedMemories | undefined;
    for (const memory of this.memories.values()) {
      const value = this.state.memories[memory.id];
      // A step goes by its name: the levels need not list the same ones, nor in the same order.
      const said = memory.kind === 'steps' ? memory.values[Number(value) - 1] : value;
      if (memory.carry !== undefined && said !== undefined) (carried ??= {})[memory.carry] = said;
    }
    return carried;
  }

  /** SOUVENIR-1: what another level left under these names, put back before the level starts. */
  restoreCarried(values: Readonly<CarriedMemories>) {
    const updates = new Map<string, Signal>();
    for (const memory of this.memories.values()) {
      if (memory.carry === undefined || !Object.hasOwn(values, memory.carry)) continue;
      const said = values[memory.carry];
      if (memory.kind === 'steps') {
        const step = typeof said === 'string' ? memory.values.indexOf(said) + 1 : 0;
        if (step) this.remember(memory.id, step, updates);
      } else if (typeof said === (memory.kind === 'flag' ? 'boolean' : 'number')) this.remember(memory.id, said as Signal, updates);
    }
    this.flush(updates);
  }

  /** Memories written by a terminal (docs/47): the same state, the same clamps, through the world. */
  writeMemory(id: string, value: Signal | string, mode: 'set' | 'add' | 'toggle') {
    const memory = this.memories.get(id);
    if (!memory) return false;
    const updates = new Map<string, Signal>();
    const current = this.state.memories[id];
    if (mode === 'toggle') this.remember(id, current !== true, updates);
    else if (mode === 'add') { if (typeof current === 'number' && typeof value === 'number') this.remember(id, current + value, updates); }
    else if (memory.kind === 'steps' && typeof value === 'string') {
      const index = memory.values.indexOf(value);
      if (index >= 0) this.remember(id, index + 1, updates);
    } else if (typeof value !== 'string') this.remember(id, value, updates);
    this.flush(updates);
    return updates.size > 0;
  }

  condition(condition: Condition): boolean {
    return conditionHolds(condition, this.reader);
  }

  // ---- One tick -------------------------------------------------------------------------------

  step(time: number, seconds: number) {
    this.now = time;
    const fired = this.events(seconds);
    const updates = new Map<string, Signal>();
    // Pulses end first: an action of this tick may start a new one on the same input.
    for (const [key, until] of Object.entries(this.state.pulses)) {
      if (time + 1e-9 < until) continue;
      delete this.state.pulses[key];
      this.set(key, false, updates);
    }
    this.reactions.forEach((reaction, index) => {
      if (fired[index]) this.trigger(index, time);
      // By hand: neither its triggers nor its condition are asked, as a block clicked in Scratch.
      if (this.manual.delete(reaction.id)) this.start(index, time, 'lancée à la main');
    });
    this.reactions.forEach((reaction, index) => {
      const instance = this.state.running[reaction.id];
      if (instance) this.run(index, instance, time, seconds, updates);
    });
    this.flush(updates);
  }

  /** Which reactions the events of this tick trigger (by index). */
  private events(seconds: number): boolean[] {
    const now = new Map<string, Signal | string>();
    for (const id of this.watched) now.set(id, this.value(id) ?? false);
    for (const clip of this.clipsWatched) now.set(`clip:${clip}`, this.host.clipStatus(clip) ?? 'idle');
    const last = this.state.last;
    const starting = !this.state.started;
    this.state.started = true;
    const done = this.host.objectivesDone();
    const completed = done && !this.state.objectives;
    this.state.objectives = done;
    const messages = new Set(this.state.messages);
    this.state.messages = [];
    const activated = this.activated;
    this.activated = new Set();
    const fired = this.reactions.map((reaction, index) => {
      let hit = false;
      reaction.when.forEach((trigger, at) => {
        const key = `${index}.${at}`, ids = triggerObjects(trigger);
        const fires = (at: string, objects: readonly string[]) => { if (this.fires(trigger, at, objects, now, last, seconds, starting, completed, messages, activated)) hit = true; };
        // GROUPES-2: each object on its own (every stay is timed), or all of them as one.
        if (ids.length > 1 && !('all' in trigger && trigger.all)) ids.forEach(id => fires(`${key}:${id}`, [id]));
        else fires(key, ids);
      });
      return hit;
    });
    for (const [id, value] of now) last[id] = value;
    return fired;
  }

  private fires(trigger: Trigger, key: string, objects: readonly string[], now: ReadonlyMap<string, Signal | string>, last: Record<string, Signal | string>,
    seconds: number, starting: boolean, completed: boolean, messages: ReadonlySet<string>, activated: ReadonlySet<string>): boolean {
    const before = (id: string) => last[id];
    const [entity = ''] = objects;
    const on = (id: string) => now.get(id) === true, wasOn = (id: string) => before(id) === true;
    switch (trigger.on) {
      case 'activated': return activated.has(entity);
      case 'slime': return activated.has(`slime:${entity}:${trigger.event}`);
      case 'shot': return activated.has(`shot:${entity}${trigger.how ? `:${trigger.how}` : ''}`);
      case 'courier': return activated.has(`courier:${entity}:${trigger.event}`);
      case 'companion': return activated.has(`companion:${entity}:${trigger.event}`);
      case 'clerk': return activated.has(`clerk:${entity}:${trigger.event}`);
      case 'z-pet': return activated.has(`z-pet:${entity}:${trigger.event}`);
      case 'capsule': return activated.has(`capsule:${entity}:${trigger.event}`);
      case 'turns-on': return objects.every(on) && !objects.every(wasOn);
      case 'turns-off': return !objects.some(on) && objects.some(wasOn);
      case 'held': {
        if (!objects.every(on)) { delete this.state.held[key]; return false; }
        const held = this.state.held[key] ?? 0;
        if (held < 0) return false;
        const next = held + seconds;
        // Fired once per stay: -1 until the signal falls again.
        if (next + 1e-9 >= trigger.seconds) { this.state.held[key] = -1; return true; }
        this.state.held[key] = next;
        return false;
      }
      case 'changes': return now.get(entity) !== before(entity);
      case 'memory-changes': return now.get(trigger.memory) !== before(trigger.memory);
      case 'reaches': case 'memory-reaches': {
        const ids = trigger.on === 'reaches' ? objects : [trigger.memory];
        const meets = (item: unknown) => typeof item === 'number' && compareValue(trigger.compare, item, trigger.value);
        return ids.every(id => meets(now.get(id))) && !ids.every(id => meets(before(id)));
      }
      case 'memory-step': {
        const memory = this.memories.get(trigger.memory);
        const wanted = memory?.kind === 'steps' ? memory.values.indexOf(trigger.step) + 1 : -1;
        return now.get(trigger.memory) === wanted && before(trigger.memory) !== wanted;
      }
      case 'clip-starts': return now.get(`clip:${trigger.clip}`) === 'playing' && before(`clip:${trigger.clip}`) !== 'playing' && before(`clip:${trigger.clip}`) !== 'paused';
      case 'clip-ends': return now.get(`clip:${trigger.clip}`) === 'done' && before(`clip:${trigger.clip}`) !== 'done';
      case 'level-starts': return starting;
      case 'objectives-done': return completed;
      case 'message': return messages.has(trigger.message);
      case 'terminal': return activated.has(`terminal:${trigger.terminal}:${trigger.event}:${trigger.detail ?? '*'}`);
      case 'stat-reaches': {
        const value = this.host.stat?.(trigger.stat) ?? 0;
        const prior = last[`stat:${key}`];
        last[`stat:${key}`] = value;
        const meets = (item: unknown) => typeof item === 'number' && compareValue(trigger.compare, item, trigger.value);
        return meets(value) && !meets(prior);
      }
      case 'mood-becomes': {
        // ORCH-IA: fired when her mood turns into this one (not at the first look, where nothing changed).
        const value = this.host.ziaMood?.(trigger.who ?? 'zia') ?? 'neutral';
        const prior = last[`mood:${key}`];
        last[`mood:${key}`] = value;
        return prior !== undefined && prior !== value && value === trigger.mood;
      }
      case 'affection-reaches': {
        // ORCH-IA-2: as « stat-reaches », on the affection of one AI of the cast (50 at first).
        const value = this.host.ziaAffection?.(trigger.who ?? 'zia') ?? 50;
        const prior = last[`affection:${key}`];
        last[`affection:${key}`] = value;
        const meets = (item: unknown) => typeof item === 'number' && compareValue(trigger.compare, item, trigger.value);
        return prior !== undefined && meets(value) && !meets(prior);
      }
      case 'becomes-true': {
        // Lot ORCH-M: what already holds when the level starts is not an event.
        const holds = this.condition(trigger.if);
        const prior = last[`if:${key}`];
        last[`if:${key}`] = holds;
        return holds && prior === false;
      }
      case 'every': {
        const phase = (this.state.clocks[key] ?? 0) + seconds;
        const hit = phase + 1e-9 >= trigger.seconds;
        this.state.clocks[key] = hit ? Math.max(0, phase - trigger.seconds) : phase;
        return hit;
      }
    }
  }

  /** A reaction is triggered: started, unless it may not be now. */
  private trigger(index: number, time: number) {
    const reaction = this.reactions[index]!;
    if (reaction.enabled === false || (reaction.once && this.state.done.includes(reaction.id))) return;
    if (reaction.if && !this.condition(reaction.if)) {
      this.note(time, 'déclenchée, condition fausse : rien n’est fait', reaction.id);
      return;
    }
    const running = this.state.running[reaction.id];
    if (running) {
      if (reaction.rerun === 'ignore') return;
      if (reaction.rerun === 'queue') { running.queued = true; this.note(time, 'déclenchée pendant qu’elle se déroule : elle rejouera ensuite', reaction.id); return; }
    }
    this.start(index, time, running ? 'relancée' : 'lancée');
  }

  private start(index: number, time: number, how: string) {
    const reaction = this.reactions[index]!;
    if (reaction.once && !this.state.done.includes(reaction.id)) this.state.done.push(reaction.id);
    this.drop(reaction.id);
    this.state.running[reaction.id] = { pc: 0, wait: 0, counters: new Array<number>(this.programs[index]!.counters).fill(0), queued: false };
    this.note(time, how, reaction.id);
  }

  /**
   * Runs one reaction in progress: every thread (the main one, then those its groups started, in
   * the order they started) goes on until it waits. Passes repeat while a thread moves, so the
   * action after a group starts in the tick the group ends. One budget of actions for the whole
   * reaction per tick.
   */
  private run(index: number, instance: Instance, time: number, seconds: number, updates: Map<string, Signal>) {
    const reaction = this.reactions[index]!;
    const threads = (): Thread[] => instance.threads ?? [];
    // Waits run down once per tick, before any action; threads born this tick start their delay next tick.
    const tick = (cursor: { wait: number }) => {
      if (cursor.wait > 0) cursor.wait = cursor.wait - seconds > 1e-9 ? cursor.wait - seconds : 0;
    };
    tick(instance);
    for (const thread of threads()) tick(thread);
    const budget = { left: REACTION_LIMITS.perTick };
    for (let pass = 0; pass < 8; pass++) {
      let moved = false;
      const main = this.thread(index, instance, instance, 0, time, updates, budget);
      if (main.result === 'gone') return;
      if (main.result === 'done') {
        this.drop(reaction.id);
        this.note(time, 'terminée', reaction.id);
        if (instance.queued) this.start(index, time, 'relancée (en attente)');
        return;
      }
      if (main.result === 'spent') break;
      moved ||= main.moved;
      for (let at = 0; at < threads().length; at++) {
        const thread = threads()[at]!;
        const run = this.thread(index, instance, thread, thread.id, time, updates, budget);
        if (run.result === 'gone') return;
        if (run.result === 'spent') break;
        moved ||= run.moved;
        if (run.result === 'end') {
          threads().splice(at--, 1);
          if (thread.parent === 0) instance.pending = Math.max(0, (instance.pending ?? 0) - 1);
          else {
            const parent = threads().find(item => item.id === thread.parent);
            if (parent) parent.pending = Math.max(0, parent.pending - 1);
          }
          moved = true;
        }
      }
      if (budget.left <= 0) break;
      if (!moved) return;
    }
    if (budget.left > 0) return;
    // A « Répéter » without any wait: stopped, said in the journal and by « À vérifier ».
    this.drop(reaction.id);
    this.note(time, `arrêtée : plus de ${REACTION_LIMITS.perTick} actions dans un seul instant (un « Répéter » sans attente ?)`, reaction.id);
  }

  /** One thread goes on until it waits ('held'), ends ('end', 'done' for the main one) or the budget is spent. */
  private thread(index: number, instance: Instance, cursor: { pc: number; wait: number; pending?: number }, id: number, time: number,
    updates: Map<string, Signal>, budget: { left: number }): { result: 'held' | 'end' | 'done' | 'gone' | 'spent'; moved: boolean } {
    const reaction = this.reactions[index]!;
    const { ops } = this.programs[index]!;
    let moved = false;
    if (cursor.wait > 0) return { result: 'held', moved };
    while (budget.left > 0) {
      if (this.state.running[reaction.id] !== instance) return { result: 'gone', moved };
      const op = ops[cursor.pc];
      if (!op) return { result: 'done', moved };
      if (op.op === 'join' && (cursor.pending ?? 0) > 0) return { result: 'held', moved };
      if (op.op === 'await') {
        const clip = this.made.clipOf.get(op.step);
        const status = clip === undefined ? undefined : this.host.clipStatus(clip);
        if (status === 'playing' || status === 'paused') return { result: 'held', moved };
      }
      if (op.op === 'called' && this.state.running[op.reaction]) return { result: 'held', moved };
      if (op.op === 'end') return { result: 'end', moved: true };
      budget.left--;
      moved = true;
      switch (op.op) {
        case 'count': instance.counters[op.counter] = op.times === 'forever' ? FOREVER : op.times; cursor.pc++; break;
        case 'loop': {
          const left = (instance.counters[op.counter] ?? 0) - 1;
          instance.counters[op.counter] = left;
          cursor.pc = left > 0 ? op.to : cursor.pc + 1;
          break;
        }
        case 'until': cursor.pc = this.condition(op.condition) ? op.to : cursor.pc + 1; break;
        case 'choose': cursor.pc = op.to[this.pick(op.step, `${reaction.id}/${op.key}`)] ?? op.none; break;
        case 'unless': cursor.pc = this.condition(op.condition) ? cursor.pc + 1 : op.to; break;
        case 'jump': cursor.pc = op.to; break;
        case 'pause': cursor.pc++; cursor.wait = op.seconds; return { result: 'held', moved };
        case 'await': case 'join': case 'called': cursor.pc++; break;
        case 'fork': {
          const threads = instance.threads ?? (instance.threads = []);
          let next = Math.max(0, ...threads.map(thread => thread.id));
          for (const [pc, delay] of op.branches) threads.push({ id: ++next, pc, wait: delay, parent: id, pending: 0 });
          cursor.pending = (cursor.pending ?? 0) + op.branches.length;
          cursor.pc = op.join;
          break;
        }
        case 'do':
          if (this.act(op.step, reaction, instance, cursor, time, updates)) return { result: this.state.running[reaction.id] === instance ? 'held' : 'gone', moved };
          break;
      }
    }
    return { result: 'spent', moved };
  }

  /** Does one action; true when the thread must wait (it stays on this action or the next). */
  private act(step: Step, reaction: Reaction, instance: Instance, cursor: { pc: number; wait: number }, time: number, updates: Map<string, Signal>): boolean {
    switch (step.do) {
      case 'set': case 'toggle': case 'pulse': case 'set-number': {
        const number = step.do !== 'set-number' ? 0 : step.from === undefined ? step.value : this.read(step.from);
        for (const entity of commandedObjects(step)) {
          const key = `${entity}/${step.input}`;
          this.set(key, step.do === 'set' ? step.value : step.do === 'pulse' ? true : step.do === 'toggle' ? !(updates.get(commandSource(key)) ?? this.state.commanded[key] ?? false) : number, updates);
          if (step.do === 'pulse') this.state.pulses[key] = time + REACTION_LIMITS.pulse;
        }
        break;
      }
      case 'wait':
        cursor.pc++;
        cursor.wait = step.from === undefined ? step.seconds : Math.max(0.05, Math.min(REACTION_LIMITS.wait, this.read(step.from)));
        this.note(time, '', reaction.id, step);
        return true;
      case 'wait-until':
        if (!this.condition(step.until)) return true;
        break;
      case 'wait-clip': {
        const status = this.host.clipStatus(step.clip);
        if (status === 'playing' || status === 'paused') return true;
        break;
      }
      case 'play': case 'stop': case 'pause': case 'resume': case 'rewind': this.host.clip(step.do, step.clip); break;
      case 'animate': case 'motion': case 'shot': case 'robot': case 'behave': {
        const clip = this.made.clipOf.get(step);
        if (clip === undefined) break;
        this.host.clip('play', clip);
        if (step.do === 'behave' && step.for === 'reaction' && !(instance.owned ?? []).includes(clip)) (instance.owned ??= []).push(clip);
        break;
      }
      case 'stop-motion': for (const clip of this.made.byEntity.get(step.entity) ?? []) this.host.clip('stop', clip); break;
      case 'camera-back': for (const clip of this.made.shots) this.host.clip('stop', clip); break;
      case 'sound': this.host.sound(step.cue); break;
      case 'say': this.host.say(this.words(step.text), step.seconds, step.style); break;
      case 'zia': this.host.zia?.(step); break;
      case 'dialogue': this.host.dialogue?.(step.dialogue); break;
      case 'zia-network': this.host.ziaNetwork?.(step.value as ZiaNetwork | 'rooms', step.room); break;
      case 'scores': this.host.scores?.(step.board); break;
      case 'lose': this.host.lose?.(step.text && this.words(step.text)); break;
      case 'slime': this.host.slime?.(step.entity, step.order); break;
      case 'companion': this.host.companion?.(step); break;
      case 'courier': this.host.courier?.(step); break;
      case 'clerk': this.host.clerk?.(step); break;
      case 'z-pet': this.host.zPet?.(step); break;
      case 'robot-mode': this.host.robotMode?.(step.op, step.mode); break;
      case 'place-block': this.host.placeBlock?.(step.entity, step.at); break;
      case 'capability': this.host.capability(step.op, step.capability); break;
      case 'set-memory': {
        const memory = this.memories.get(step.memory);
        const value = memory?.kind === 'steps' && typeof step.value === 'string' ? memory.values.indexOf(step.value) + 1 : step.value;
        if (typeof value !== 'string') this.remember(step.memory, value, updates);
        break;
      }
      case 'add-memory': {
        const value = this.state.memories[step.memory];
        if (typeof value === 'number') this.remember(step.memory, value + step.value, updates);
        break;
      }
      case 'calc': {
        const a = this.read(step.a);
        this.remember(step.memory, step.op && step.b !== undefined ? calculate(step.op, a, this.read(step.b)) : a, updates);
        break;
      }
      case 'call': this.trigger(this.reactions.findIndex(item => item.id === step.reaction), time); break;
      case 'toggle-memory': this.remember(step.memory, this.state.memories[step.memory] !== true, updates); break;
      case 'send':
        if (!this.state.messages.includes(step.message)) this.state.messages.push(step.message);
        this.host.sent?.(step.message, reaction.id);
        break;
      case 'terminal': this.host.terminal?.(step); break;
      case 'stop-reaction': {
        // A block is stopped whatever its calls gave it (BLOCS-1).
        const targets = step.reaction === undefined ? [reaction.id] : this.playing(step.reaction);
        for (const target of targets) {
          this.drop(target);
          this.note(time, 'arrêtée', target);
        }
        if (targets.includes(reaction.id)) return true;
        break;
      }
      default: break;
    }
    // Only an action that ends shows in the journal: a wait in progress would fill it every step.
    if (this.tracing) this.note(time, '', reaction.id, step);
    cursor.pc++;
    return false;
  }

  private set(key: string, value: Signal, updates: Map<string, Signal>) {
    this.state.commanded[key] = value;
    updates.set(commandSource(key), value);
  }

  private remember(id: string, value: Signal, updates: Map<string, Signal>) {
    const memory = this.memories.get(id);
    if (!memory) return;
    const kept = memory.kind === 'counter' && typeof value === 'number' ? Math.max(memory.min, Math.min(memory.max, value))
      : memory.kind === 'steps' && typeof value === 'number' ? Math.max(1, Math.min(memory.values.length, Math.round(value))) : value;
    this.state.memories[id] = kept;
    updates.set(id, kept);
  }

  /**
   * Hands the values of this tick to the world in one go. A value the world refuses (a door that
   * would close on the robot) is kept as wanted and tried again at the next tick.
   */
  private flush(updates: Map<string, Signal>) {
    // Inputs a former tick could not set yet are tried again.
    for (const [key, value] of Object.entries(this.state.commanded)) {
      const id = commandSource(key);
      if (!updates.has(id) && this.pending.has(id)) updates.set(id, value);
    }
    if (!updates.size) return;
    const all = [...updates];
    if (this.host.command(all)) { this.pending.clear(); return; }
    this.pending.clear();
    for (const update of all) if (!this.host.command([update])) this.pending.add(update[0]);
  }
  private readonly pending = new Set<string>();

  // ---- Reading for the atelier and the tests ---------------------------------------------------

  /** The action a reaction is at (its main thread, or the first thread of the group it waits for), or undefined when it is not running. */
  /** What plays for a reaction of the level: itself, or the copies of its block (BLOCS-1), the latest call last. */
  private playing(reaction: string): string[] {
    return Object.keys(this.state.running).filter(id => blockId(id) === reaction);
  }

  progress(reaction: string): { readonly step: Step | undefined; readonly wait: number } | undefined {
    const at = this.current(reaction);
    return at && { step: at[0]?.step, wait: at[0]?.wait ?? 0 };
  }

  /** Every action a reaction is doing now, one per thread (several when actions go together). */
  current(reaction: string): { readonly step: Step | undefined; readonly wait: number }[] | undefined {
    const id = this.playing(reaction).at(-1);
    const instance = id === undefined ? undefined : this.state.running[id];
    if (!instance) return undefined;
    const index = this.reactions.findIndex(item => item.id === id);
    const { ops } = this.programs[index]!;
    const stepAt = (pc: number) => {
      const op = ops[pc];
      if (op?.op === 'do' || op?.op === 'await') return op.step;
      if (op?.op === 'pause') { const next = ops[pc + 1]; return next?.op === 'do' ? next.step : undefined; }
      return undefined;
    };
    const all = [{ step: stepAt(instance.pc), wait: Math.max(0, instance.wait) }, ...(instance.threads ?? []).map(thread => ({ step: stepAt(thread.pc), wait: Math.max(0, thread.wait) }))];
    const doing = all.flatMap(item => (item.step ? [{ ...item, step: writtenStep(item.step) }] : []));
    return doing.length ? doing : [all[0]!];
  }

  get running(): readonly string[] {
    return [...new Set(Object.keys(this.state.running).map(blockId))];
  }

  memory(id: string): Signal | undefined {
    return this.state.memories[id];
  }

  /** VALEURS-1: a text with the values its memories have now. */
  words(text: string): string {
    return liveText(text, this.reader.declared, this.reader.memory);
  }

  /** The countdowns on the screen now: the counters shown to the player (`hud`) that are above zero. */
  countdowns(): readonly Countdown[] {
    return this.timed.flatMap(({ id, label, hud }) => {
      const value = this.state.memories[id];
      return typeof value === 'number' && value > 0 ? [{ id, label, seconds: hud === 'tenths' ? value / 10 : value, tenths: hud === 'tenths' }] : [];
    });
  }

  snapshot(): ReactionState {
    return structuredClone(this.state);
  }

  /** Takes a saved state; false when it names a reaction, a memory or an input this room does not have. */
  restore(state: ReactionState | undefined): boolean {
    if (!state) return true;
    const ids = new Set(this.reactions.map(reaction => reaction.id));
    if (!Object.keys(state.running).every(id => ids.has(id)) || !state.done.every(id => ids.has(id))) return false;
    if (!Object.keys(state.memories).every(id => this.memories.has(id))) return false;
    if (!Object.keys(state.commanded).every(key => this.inputs.has(key))) return false;
    for (const [id, instance] of Object.entries(state.running)) {
      const program = this.programs[this.reactions.findIndex(reaction => reaction.id === id)]!;
      if (instance.pc > program.ops.length || instance.counters.length !== program.counters) return false;
      if ((instance.threads ?? []).some(thread => thread.pc >= program.ops.length)) return false;
    }
    this.state = structuredClone({ ...state, memories: { ...this.state.memories, ...state.memories } });
    this.pending.clear();
    this.revision++;
    return true;
  }

  /** Outputs of the world after a restore: memories and the inputs commanded. */
  outputs(): [string, Signal][] {
    return [...Object.entries(this.state.memories), ...Object.entries(this.state.commanded).map(([key, value]) => [commandSource(key), value] as [string, Signal])];
  }
}
