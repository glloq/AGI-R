import type { AiCastId } from '../content/ai-cast';
import * as z from 'zod/mini';
import { compareValue, termHolds, type Memory, type TerminalEvent, type TerminalOp } from '../content/reactions';
import {
  commandNames, DEFAULT_MATCHING, expressionIds, expandedTerms, hintLevels, nextNode, normalizeInput, TERMINAL_LIMITS, typingModes, variableStart,
  type Dialogue, type DialogueNode, type Matcher, type TerminalBlock, type TerminalCommand, type TerminalCondition, type TerminalEffect, type TerminalHint,
  type TerminalInbound, type TerminalMode, type TerminalProgram, type TerminalResponse, type TerminalTerm, type TerminalTopic, type VariableValue,
} from '../content/terminals';
import { currentExpression } from '../content/retired-expressions';
import type { ExpressionId } from '../content/gesture-ids';
import type { CapabilityId } from '../content/level-settings';
import type { animationCues } from '../content/animation/schema';
import { ZIA_MOODS, type ZiaMood, type ZiaReply } from '../content/zia';
import { family } from './families';
import { historyTermValue, type HistoryReader } from '../content/player-history';
import type { StatId } from '../content/play-stats';

/**
 * The engine of one programmable terminal (docs/47 § 5–12, ADR 0088). Pure and deterministic: no
 * DOM, no three.js, no clock of its own, no chance (a « random » variant is a hash). The world
 * steps it with the simulation and hands it the events of the room; the player's UI, the Lab's
 * simulator and the tests drive the very same class.
 *
 * It never touches an object of the room. What it does to the world goes through its host as
 * intentions: a message sent, a memory written, a clip asked for, a sound, its own face.
 *
 * Nothing is evaluated per frame: conditions are read when the player acts, when an event arrives,
 * or when a timer it set expires.
 */

type Signal = boolean | number;
type Cue = (typeof animationCues)[number];
export type ClipStatus = 'idle' | 'playing' | 'paused' | 'done';

export interface TerminalHost {
  /** Signals of the room's objects and memories (memories are signals too). */
  signal(id: string): Signal | undefined;
  memory(id: string): Signal | undefined;
  declared(id: string): Memory | undefined;
  clip(id: string): ClipStatus | undefined;
  carries(item: string): boolean;
  /** The floppy in the terminal's slot (an AGI-R console), or null. */
  disk(): string | null;
  capability(id: CapabilityId): boolean;
  /** Powered (an AGI-R console's own switch; a terminal's state otherwise). */
  powered(): boolean;
  /** Variables of scope « game », shared by every room. */
  global(id: string): VariableValue | undefined;
  setGlobal(id: string, value: VariableValue): void;
  /** v45 (docs/49): this step of the level's objectives is reached. Absent: no objective is. */
  objective?(id: string): boolean;
  /** A name for a signal (diagnostics only). */
  label?(id: string): string;
  // ---- Intentions --------------------------------------------------------------------------
  send(message: string, correlation: number): void;
  writeMemory(id: string, value: Signal | string, mode: 'set' | 'add' | 'toggle'): void;
  clipCommand(command: 'play' | 'stop', clip: string): void;
  sound(cue: Cue): void;
  /** A `terminal` entity's own output; an AGI-R console's power. */
  output(value: boolean): void;
  power(on: boolean): void;
  /** Published on the bus and to Orchestrer's triggers. */
  event(event: TerminalEvent, detail?: string): void;
  /** Z-10: ZIA's mood (shared with her messages), its change, and the author's typical replies. Absent: calm, none. */
  ziaMood?(who?: AiCastId): ZiaMood;
  /** ZA-4: her affection for R-01. */
  ziaAffection?(): number;
  /** ZA-6: how often she heard a keyword or a family. */
  ziaHeard?(id: string): number;
  setZiaMood?(mood: ZiaMood): void;
  ziaReplies?(): readonly ZiaReply[] | undefined;
  /** Z-11: the player's history of this level (absent: a first play). */
  history?(): HistoryReader | undefined;
  /** Z-12: a statistic of this play. */
  stat?(id: StatId): number;
}

// ---- State --------------------------------------------------------------------------------------

export const speakerKinds = ['terminal', 'system', 'error', 'player'] as const;
export interface TerminalLine {
  /** Number of the line (stable: the UI keys its elements on it). */
  readonly n: number;
  readonly from: (typeof speakerKinds)[number];
  readonly text: string;
  readonly at: number;
  readonly face?: ExpressionId | undefined;
}

const finite = z.number();
const value = z.union([z.boolean(), finite, z.string()]);
const frameSchema = z.strictObject({ dialogue: z.string(), node: z.string() });
const waitSchema = z.strictObject({
  kind: z.enum(['choice', 'input', 'signal', 'time']),
  message: z.optional(z.string()),
  until: z.optional(finite),
});
/** An expression of a saved state; one retired since (TF-4) reads as its replacement. */
const savedFace = z.pipe(z.transform((value: unknown) => typeof value === 'string' ? currentExpression(value) : value), z.enum(expressionIds));
const lineSchema = z.strictObject({ n: z.int(), from: z.enum(speakerKinds), text: z.string(), at: finite, face: z.optional(savedFace) });
const sessionSchema = z.strictObject({
  since: finite, input: finite, idleFired: z.boolean(),
  vars: z.record(z.string(), value),
  frame: z.nullable(frameSchema), stack: z.array(frameSchema), wait: z.nullable(waitSchema),
  args: z.array(z.string()),
});
export const terminalStateSchema = z.strictObject({
  mode: z.string(), power: z.boolean(), locked: z.boolean(),
  visits: z.int(), attempts: z.int(), typed: z.int(),
  uses: z.record(z.string(), z.int()),
  used: z.array(z.string()), seen: z.array(z.string()), shown: z.array(z.string()), unlocked: z.array(z.string()),
  enabled: z.record(z.string(), z.boolean()),
  responses: z.record(z.string(), z.int()),
  inboundDone: z.array(z.string()), inboundLast: z.record(z.string(), finite),
  vars: z.record(z.string(), value),
  received: z.array(z.string()),
  face: z.nullable(savedFace), image: z.nullable(z.string()), speaking: finite,
  /** v82 (TF-2): when the face was last asked (a gesture plays from then). */
  faceAt: z._default(finite, 0),
  lines: z.array(lineSchema), seq: z.int(),
  session: z.nullable(sessionSchema),
  suspended: z.nullable(z.strictObject({ frame: frameSchema, stack: z.array(frameSchema) })),
  queue: z.array(z.strictObject({ inbound: z.string(), at: finite, priority: z.int(), correlation: z.int() })),
  notices: z.int(),
  awaits: z.array(z.strictObject({ key: z.string(), message: z.string(), until: z.nullable(finite), correlation: z.int() })),
  delayed: z.array(z.strictObject({ key: z.string(), at: finite, correlation: z.int() })),
  correlation: z.int(),
  /** v45 (docs/49): threads told, threads waiting for a free moment, live threads whose condition held at the last check. */
  told: z._default(z.array(z.string()), []),
  pending: z._default(z.array(z.string()), []),
  armed: z._default(z.array(z.string()), []),
});
export type TerminalState = z.infer<typeof terminalStateSchema>;

// ---- Diagnostics --------------------------------------------------------------------------------

export interface TermTrace { readonly term: TerminalTerm; readonly value: unknown; readonly holds: boolean }
export interface ConditionTrace { readonly holds: boolean; readonly terms: readonly TermTrace[] }
export type DiagnosticKind = 'input' | 'command' | 'response' | 'rejected' | 'effect' | 'signal-out' | 'signal-in' | 'await' | 'confirm' | 'node' | 'inbound' | 'queue' | 'event' | 'hint' | 'error';
export interface Diagnostic {
  readonly time: number;
  readonly kind: DiagnosticKind;
  readonly text: string;
  readonly priority?: number;
  readonly condition?: ConditionTrace;
  readonly correlation?: number;
  /** Microseconds the engine spent on what produced it (input handled, event received). */
  readonly cost?: number;
}
const DIAGNOSTICS = 400;

/** What the player's interface (and the Lab's simulator) shows. */
export interface TerminalView {
  readonly open: boolean;
  readonly mode: TerminalMode;
  readonly lines: readonly TerminalLine[];
  readonly choices: readonly { readonly id: string; readonly label: string }[];
  readonly choiceText?: string | undefined;
  /** The player may type (a command, or the answer of an input node). */
  readonly typing: boolean;
  readonly prompt: string;
  /** Locked by an effect or an order of Orchestrer: nothing typed is interpreted. */
  readonly locked: boolean;
  readonly waiting?: 'signal' | 'time' | 'confirmation' | undefined;
  readonly face?: ExpressionId | undefined;
  readonly image?: string | null | undefined;
  /** Messages kept for the next connection (and discreet notices). */
  readonly stored: number;
  readonly notices: number;
  readonly hints: boolean;
  readonly revision: number;
}

export type ConnectResult = { readonly ok: true } | { readonly ok: false; readonly reason: string };

/** FNV-1a: the « random » variants, the same in every replay. */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

const SPEAK_SECONDS_PER_CHAR = 0.035;
const LINES_KEPT = 200;
/** Live threads read more than signals: checked this often too (docs/49), never at every frame. */
const TOPIC_CHECK_SECONDS = 0.25;

export class TerminalEngine {
  private state: TerminalState;
  private readonly dialogues: ReadonlyMap<string, Dialogue>;
  private readonly commands: readonly TerminalCommand[];
  private readonly patterns = new Map<string, RegExp>();
  private readonly hints: ReadonlyMap<string, TerminalHint>;
  private readonly inbound: ReadonlyMap<string, TerminalInbound>;
  private readonly topics: ReadonlyMap<string, TerminalTopic>;
  private readonly blocks: ReadonlyMap<string, TerminalBlock>;
  /** Threads told as soon as their condition becomes true (checked on events and every 0.25 s). */
  private readonly live: readonly TerminalTopic[];
  private nextCheck = 0;
  private readonly responsesByKey = new Map<string, TerminalResponse>();
  /** Messages and signals an inbound reaction listens to (the manager only hands those). */
  readonly listens: ReadonlySet<string>;
  readonly entities: ReadonlySet<string>;
  private now = 0;
  private tracing = false;
  readonly diagnostics: Diagnostic[] = [];
  /** Messages sent, in order (the simulator and scenarios read them; bounded). */
  readonly sent: { message: string; time: number; correlation: number }[] = [];
  revision = 0;

  constructor(readonly program: TerminalProgram, private readonly host: TerminalHost) {
    this.dialogues = new Map(program.dialogues.map(dialogue => [dialogue.id, dialogue]));
    this.commands = program.commands.map((command, index) => ({ command, index }))
      .sort((a, b) => b.command.priority - a.command.priority || a.index - b.index).map(item => item.command);
    for (const command of program.commands) {
      if (command.pattern) this.patterns.set(command.id, new RegExp(`^(?:${command.pattern})$`, program.matching.case ? 'u' : 'iu'));
      command.responses.forEach(response => this.responsesByKey.set(`c:${command.id}/${response.id}`, response));
      if (command.otherwise) this.responsesByKey.set(`c:${command.id}/:otherwise`, command.otherwise);
    }
    program.greeting.forEach(response => this.responsesByKey.set(`g:${response.id}`, response));
    program.unknown.forEach(response => this.responsesByKey.set(`u:${response.id}`, response));
    program.inbound.forEach(inbound => this.responsesByKey.set(`i:${inbound.id}`, inbound.response));
    program.topics.forEach(topic => this.responsesByKey.set(`t:${topic.id}`, topic.response));
    this.topics = new Map(program.topics.map(topic => [topic.id, topic]));
    this.blocks = new Map(program.blocks.map(block => [block.id, block]));
    this.live = program.topics.filter(topic => topic.when === 'live');
    this.hints = new Map(program.hints.map(hint => [hint.id, hint]));
    this.inbound = new Map(program.inbound.map(item => [item.id, item]));
    const listens = new Set<string>();
    const entities = new Set<string>();
    for (const item of program.inbound) {
      if (item.on.on === 'message') listens.add(item.on.message);
      if ('entity' in item.on) entities.add(item.on.entity);
    }
    for (const dialogue of program.dialogues) for (const node of dialogue.nodes) if (node.type === 'wait-signal') listens.add(node.message);
    // A live thread hears what its condition reads (blocks opened): told on the event, not a tick later.
    for (const topic of this.live) {
      for (const term of expandedTerms(program, topic.if)) {
        if ('entity' in term) entities.add(term.entity);
        else if ('memory' in term) entities.add(term.memory);
        else if ('zone' in term) entities.add(term.zone);
        else if ('received' in term) listens.add(term.received);
      }
    }
    for (const { response } of this.allResponses()) if (response.await) listens.add(response.await.message);
    this.listens = listens;
    this.entities = entities;
    this.state = this.initial();
  }

  private *allResponses() {
    for (const [key, response] of this.responsesByKey) yield { key, response };
  }

  private initial(): TerminalState {
    return {
      mode: this.program.mode, power: this.program.power, locked: this.program.mode === 'locked',
      visits: 0, attempts: 0, typed: 0, uses: {}, used: [], seen: [], shown: [], unlocked: [], enabled: {}, responses: {},
      inboundDone: [], inboundLast: {},
      vars: Object.fromEntries(this.program.variables.filter(variable => variable.scope === 'terminal').map(variable => [variable.id, variableStart(variable)])),
      received: [], face: null, faceAt: 0, image: null, speaking: -1, lines: [], seq: 0, session: null, suspended: null,
      queue: [], notices: 0, awaits: [], delayed: [], correlation: 0,
      told: [], pending: [], armed: [],
    };
  }

  // ---- Reading ---------------------------------------------------------------------------------

  get mode(): TerminalMode {
    return this.state.mode as TerminalMode;
  }

  get open() {
    return this.state.session !== null;
  }

  get face(): ExpressionId | undefined {
    return this.state.face ?? this.program.idleFace;
  }

  /** World time the face was last asked at: a gesture plays from then (TF-2). */
  get faceAt() {
    return this.state.faceAt;
  }

  /** Shows an expression or starts a gesture. */
  private showFace(face: ExpressionId) {
    this.state.face = face;
    this.state.faceAt = this.now;
  }

  /** The face reaction of the program to an event (TF-2), if it sets one. */
  private react(event: keyof NonNullable<TerminalProgram['faceReactions']>) {
    const face = this.program.faceReactions?.[event];
    if (face) this.showFace(face);
  }

  /** Until when the face « speaks » (the screen moves its mouth while text appears). */
  get speakingUntil() {
    return this.state.speaking;
  }

  get image() {
    return this.state.image;
  }

  get powered() {
    return this.host.powered();
  }

  variable(id: string): VariableValue | undefined {
    const declared = this.program.variables.find(variable => variable.id === id);
    if (!declared) return undefined;
    if (declared.scope === 'game') return this.host.global(id) ?? variableStart(declared);
    if (declared.scope === 'session') return this.state.session?.vars[id] ?? variableStart(declared);
    return this.state.vars[id] ?? variableStart(declared);
  }

  get counters() {
    const { visits, attempts, typed, notices } = this.state;
    return { visits, attempts, typed, notices, stored: this.state.queue.length };
  }

  trace(on: boolean) {
    this.tracing = on;
    if (!on) this.diagnostics.length = 0;
  }

  private diagnose(kind: DiagnosticKind, text: string, extra: Omit<Diagnostic, 'time' | 'kind' | 'text'> = {}) {
    if (!this.tracing) return;
    if (this.diagnostics.length >= DIAGNOSTICS) this.diagnostics.shift();
    this.diagnostics.push({ time: this.now, kind, text, ...extra });
  }

  /** Why the terminal cannot be used now, or undefined. */
  unavailable(): string | undefined {
    if (!this.host.powered() || this.mode === 'off') return this.program.offText ?? 'Terminal hors service.';
    return undefined;
  }

  view(): TerminalView {
    const session = this.state.session;
    const node = session?.frame ? this.node(session.frame) : undefined;
    const waiting = session?.wait;
    const choices = node?.type === 'choice' && waiting?.kind === 'choice' ? this.choicesOf(node) : [];
    const typing = session !== null && this.host.powered() && (waiting?.kind === 'input' || ((typingModes as readonly string[]).includes(this.mode) && !this.state.locked && waiting?.kind !== 'signal' && waiting?.kind !== 'time'));
    const confirmation = this.state.awaits.length > 0;
    return {
      open: session !== null, mode: this.mode, lines: this.state.lines, choices,
      choiceText: node?.type === 'choice' ? node.text : undefined,
      typing, prompt: this.program.prompt, locked: this.state.locked,
      waiting: waiting?.kind === 'signal' ? 'signal' : waiting?.kind === 'time' ? 'time' : confirmation ? 'confirmation' : undefined,
      face: this.face, image: this.state.image,
      stored: this.state.queue.length, notices: this.state.notices,
      hints: this.availableHints().some(hint => !this.state.shown.includes(hint.id)),
      revision: this.revision,
    };
  }

  // ---- Conditions --------------------------------------------------------------------------------

  private termValue(term: TerminalTerm): { value: unknown; holds: boolean } {
    if ('entity' in term || 'memory' in term || 'clip' in term) {
      const reader = {
        signal: (id: string) => this.host.signal(id), memory: (id: string) => this.host.memory(id),
        declared: (id: string) => this.host.declared(id), clip: (id: string) => this.host.clip(id),
      };
      const value = 'entity' in term ? this.host.signal(term.entity) : 'memory' in term ? this.host.memory(term.memory) : this.host.clip(term.clip);
      return { value, holds: termHolds(term, reader) };
    }
    if ('var' in term) {
      const value = this.variable(term.var);
      if ('is' in term) return { value, holds: (value === true) === term.is };
      if ('equals' in term) return { value, holds: typeof value === 'string' && normalizeInput(value, this.program.matching) === normalizeInput(term.equals, this.program.matching) };
      return { value, holds: typeof value === 'number' && compareValue(term.compare, value, term.value) };
    }
    if ('count' in term) {
      const session = this.state.session;
      const value = term.count === 'visits' ? this.state.visits : term.count === 'attempts' ? this.state.attempts
        : term.count === 'commands' ? this.state.typed : term.count === 'time' ? this.now
          : term.count === 'session' ? (session ? this.now - session.since : 0) : this.currentUses;
      return { value, holds: compareValue(term.compare, value, term.value) };
    }
    if ('command' in term) { const used = this.state.used.includes(term.command); return { value: used, holds: used === term.used }; }
    if ('dialogue' in term) { const seen = this.state.seen.includes(term.dialogue); return { value: seen, holds: seen === term.seen }; }
    if ('hint' in term) { const shown = this.state.shown.includes(term.hint); return { value: shown, holds: shown === term.shown }; }
    if ('carries' in term) { const carried = this.host.carries(term.carries); return { value: carried, holds: carried }; }
    if ('disk' in term) { const disk = this.host.disk(); return { value: disk, holds: disk === term.disk }; }
    if ('capability' in term) { const can = this.host.capability(term.capability); return { value: can, holds: can }; }
    if ('mode' in term) return { value: this.mode, holds: this.mode === term.mode };
    if ('received' in term) { const got = this.state.received.includes(term.received); return { value: got, holds: got }; }
    if ('zone' in term) { const inside = this.host.signal(term.zone) === true; return { value: inside, holds: inside === term.is }; }
    if ('objective' in term) { const done = this.host.objective?.(term.objective) === true; return { value: done, holds: done === term.done }; }
    if ('ziaMood' in term || 'played' in term || 'lastEnding' in term || 'stat' in term || 'ziaAffection' in term || 'ziaHeard' in term) {
      // Z-10 / Z-11: her mood, the player's history: read as Orchestrer reads them.
      const reader = {
        signal: (id: string) => this.host.signal(id), memory: (id: string) => this.host.memory(id),
        declared: (id: string) => this.host.declared(id), clip: (id: string) => this.host.clip(id),
        ziaMood: (who?: AiCastId) => this.host.ziaMood?.(who) ?? 'neutral', history: () => this.host.history?.(), stat: (id: StatId) => this.host.stat?.(id) ?? 0,
        ziaAffection: () => this.host.ziaAffection?.() ?? 50, ziaHeard: (id: string) => this.host.ziaHeard?.(id) ?? 0,
      };
      return { value: 'ziaMood' in term ? reader.ziaMood() : 'ziaAffection' in term ? reader.ziaAffection() : 'ziaHeard' in term ? reader.ziaHeard(term.ziaHeard) : 'stat' in term ? reader.stat(term.stat) : 'played' in term ? historyTermValue(reader.history(), term.played) : reader.history()?.history.ending ?? 'none', holds: termHolds(term, reader) };
    }
    if ('topic' in term) { const told = this.state.told.includes(term.topic); return { value: told, holds: told === term.told }; }
    if ('block' in term) {
      // A block is read like a term; the validator refuses cycles, the depth guard stops any left.
      const block = this.blocks.get(term.block);
      if (!block || this.blockDepth >= TERMINAL_LIMITS.blocks) return { value: undefined, holds: false };
      const known = this.blockValues?.get(term.block);
      if (known !== undefined) return { value: known, holds: known === term.is };
      this.blockDepth++;
      try {
        const value = this.walkCondition(block.if);
        this.blockValues?.set(term.block, value);
        return { value, holds: value === term.is };
      } finally { this.blockDepth--; }
    }
    const arg = this.state.session?.args[term.arg];
    return { value: arg, holds: arg !== undefined && (term.equals === undefined || arg === normalizeInput(term.equals, this.program.matching)) };
  }

  private currentUses = 0;

  private blockDepth = 0;
  /** During one check of the live threads, each block is read once (nothing changes meanwhile). */
  private blockValues: Map<string, boolean> | undefined;
  private traced: TermTrace[] | undefined;

  private walkCondition(item: TerminalCondition): boolean {
    if ('all' in item) { let ok = true; for (const part of item.all) if (!this.walkCondition(part)) ok = false; return ok; }
    if ('any' in item) { let ok = false; for (const part of item.any) if (this.walkCondition(part)) ok = true; return ok; }
    if ('not' in item) return !this.walkCondition(item.not);
    const { value, holds } = this.termValue(item);
    // The terms of a block are traced inside it: the trace shows the block's own term only.
    if (this.traced && this.blockDepth === 0) this.traced.push({ term: item, value, holds });
    return holds;
  }

  /** Evaluates a condition (with every term traced when the Lab's diagnostics are on). */
  evaluate(condition: TerminalCondition | undefined): ConditionTrace {
    if (!condition) return { holds: true, terms: [] };
    const outer = this.traced;
    const terms: TermTrace[] = [];
    this.traced = this.tracing ? terms : undefined;
    try {
      return { holds: this.walkCondition(condition), terms };
    } finally { this.traced = outer; }
  }

  private holds(condition: TerminalCondition | undefined) {
    return this.evaluate(condition).holds;
  }

  // ---- Output ----------------------------------------------------------------------------------

  private print(from: TerminalLine['from'], text: string, face?: ExpressionId) {
    const line: TerminalLine = { n: ++this.state.seq, from, text, at: this.now, ...(face ? { face } : {}) };
    this.state.lines.push(line);
    if (this.state.lines.length > LINES_KEPT) this.state.lines.splice(0, this.state.lines.length - LINES_KEPT);
    if (from === 'terminal') this.state.speaking = this.now + Math.min(8, text.length * SPEAK_SECONDS_PER_CHAR);
    if (face) this.showFace(face);
    this.revision++;
    if (from !== 'player') this.host.event('shown', from);
  }

  private variant(key: string, texts: readonly string[], repeat: TerminalResponse['repeat']) {
    const count = this.state.responses[key] ?? 0;
    if (!texts.length) return undefined;
    if (repeat === 'random') return texts[hash(`${this.program.id}/${key}/${count}`) % texts.length];
    if (repeat === 'evolve') return texts[Math.min(count, texts.length - 1)];
    return texts[count % texts.length];
  }

  /** Says a response: words, face, effects, then the confirmation it waits for and its dialogue. */
  private respond(key: string, response: TerminalResponse, correlation = this.nextCorrelation(), replace = true) {
    if (response.delay && response.delay > 0) {
      this.state.delayed.push({ key, at: this.now + response.delay, correlation });
      if (this.program.idleFace === undefined) this.showFace('thinking');
      this.diagnose('response', `réponse « ${response.id} » différée de ${response.delay} s`, { correlation });
      this.revision++;
      return;
    }
    const text = this.variant(key, response.text, response.repeat);
    this.state.responses[key] = (this.state.responses[key] ?? 0) + 1;
    if (response.face) this.showFace(response.face);
    if (text) this.print(response.as, text, response.face);
    for (const effect of response.effects) this.apply(effect, correlation);
    if (response.await) {
      const { message, timeout } = response.await;
      this.state.awaits.push({ key, message, until: timeout === undefined ? null : this.now + timeout, correlation });
      this.print('system', 'En attente de confirmation…');
      this.diagnose('await', `en attente de « ${message} »`, { correlation });
    }
    if (response.goto) this.start(response.goto.dialogue, response.goto.node, replace);
  }

  private nextCorrelation() {
    return ++this.state.correlation;
  }

  // ---- Effects ---------------------------------------------------------------------------------

  private setVariable(id: string, value: VariableValue) {
    const declared = this.program.variables.find(variable => variable.id === id);
    if (!declared) return;
    if (declared.scope === 'game') this.host.setGlobal(id, value);
    else if (declared.scope === 'session') { if (this.state.session) this.state.session.vars[id] = value; }
    else this.state.vars[id] = value;
    this.host.event('variable', id);
  }

  apply(effect: TerminalEffect, correlation = 0) {
    this.diagnose('effect', describeEffect(effect), { correlation });
    switch (effect.do) {
      case 'send':
        this.host.send(effect.message, correlation);
        if (this.sent.length >= 200) this.sent.shift();
        this.sent.push({ message: effect.message, time: this.now, correlation });
        this.diagnose('signal-out', `signal émis : ${effect.message}`, { correlation });
        break;
      case 'set-memory': this.host.writeMemory(effect.memory, effect.value, 'set'); break;
      case 'add-memory': this.host.writeMemory(effect.memory, effect.value, 'add'); break;
      case 'toggle-memory': this.host.writeMemory(effect.memory, false, 'toggle'); break;
      case 'set-var': this.setVariable(effect.var, effect.value); break;
      case 'add-var': {
        const current = this.variable(effect.var);
        if (typeof current === 'number') this.setVariable(effect.var, current + effect.value);
        break;
      }
      case 'face': this.showFace(effect.face); break;
      case 'sound': this.host.sound(effect.cue); break;
      case 'play': case 'stop': this.host.clipCommand(effect.do, effect.clip); break;
      case 'image': this.state.image = effect.image; break;
      case 'mode': this.setMode(effect.mode); break;
      case 'enable-command': this.state.enabled[effect.command] = true; break;
      case 'disable-command': this.state.enabled[effect.command] = false; break;
      case 'unlock-hint': if (!this.state.unlocked.includes(effect.hint)) this.state.unlocked.push(effect.hint); break;
      case 'hint': this.showHint(); break;
      case 'goto': this.start(effect.dialogue, effect.node, true); break;
      case 'print': this.print(effect.as, effect.text); break;
      case 'output': this.host.output(effect.value); break;
      case 'power': this.host.power(effect.on); if (!effect.on) this.close('power'); break;
      case 'lock': this.state.locked = true; break;
      case 'unlock': this.state.locked = false; if (this.mode === 'locked') this.setMode(this.program.mode === 'locked' ? 'hybrid' : this.program.mode); break;
      case 'reset': this.resetSession(); break;
      case 'close': this.close('effect'); break;
    }
    this.revision++;
  }

  private setMode(mode: TerminalMode) {
    if (this.state.mode === mode) return;
    this.state.mode = mode;
    if (mode === 'locked') this.state.locked = true;
    this.host.event('mode', mode);
    if (mode === 'off') this.close('mode');
  }

  // ---- Sessions ---------------------------------------------------------------------------------

  /** The player connects (the robot is at the terminal). */
  connect(time: number): ConnectResult {
    this.now = time;
    const reason = this.unavailable();
    if (reason) return { ok: false, reason };
    if (this.state.session) return { ok: true };
    this.state.visits++;
    this.state.notices = 0;
    this.state.session = {
      since: time, input: time, idleFired: false,
      vars: Object.fromEntries(this.program.variables.filter(variable => variable.scope === 'session').map(variable => [variable.id, variableStart(variable)])),
      frame: null, stack: [], wait: null, args: [],
    };
    this.host.event('connected');
    this.diagnose('event', `connexion (visite ${this.state.visits})`);
    this.react('connect');
    if (this.state.locked && this.program.lockedText) this.print('system', this.program.lockedText);
    // Greeting: the first response that applies (first visit, a later one, after a given step…).
    const greeting = this.select(this.program.greeting.map(response => ({ key: `g:${response.id}`, response })));
    if (greeting) this.respond(greeting.key, greeting.response);
    // What arrived while the player was away, by priority then in order.
    this.deliverStored();
    for (const inbound of this.program.inbound) if (inbound.on.on === 'connected') this.trigger(inbound, this.nextCorrelation());
    // A thread: one waiting since the player left, or else the first that applies now (docs/49).
    if (!this.state.suspended) this.tellAtConnection();
    if (this.state.suspended) {
      const { frame, stack } = this.state.suspended;
      this.state.suspended = null;
      this.print('system', 'Reprise de la conversation.');
      this.state.session.stack = stack;
      this.enter(frame);
    } else if (!this.state.session.frame && this.program.start) this.start(this.program.start, undefined, false);
    this.checkTopics();
    this.revision++;
    return { ok: true };
  }

  /** The player leaves (Échap, the robot walks away, the room changes). A dialogue waiting for them is kept. */
  disconnect(time: number) {
    this.now = time;
    this.close('player');
  }

  private close(why: string) {
    const session = this.state.session;
    if (!session) return;
    const frame = session.frame;
    // A conversation left while it waits for the player resumes at the next visit.
    if (frame && (session.wait?.kind === 'choice' || session.wait?.kind === 'input')) this.state.suspended = { frame, stack: session.stack };
    this.state.session = null;
    this.state.face = null;
    this.react('disconnect');
    this.host.event('disconnected', why);
    this.diagnose('event', `déconnexion (${why})`);
    this.revision++;
  }

  private resetSession() {
    const session = this.state.session;
    this.state.lines = [];
    this.state.suspended = null;
    if (session) {
      session.frame = null;
      session.stack = [];
      session.wait = null;
      session.vars = Object.fromEntries(this.program.variables.filter(variable => variable.scope === 'session').map(variable => [variable.id, variableStart(variable)]));
    }
    this.revision++;
  }

  // ---- Dialogues --------------------------------------------------------------------------------

  private node(frame: { dialogue: string; node: string }): DialogueNode | undefined {
    return this.dialogues.get(frame.dialogue)?.nodes.find(node => node.id === frame.node);
  }

  private choicesOf(node: Extract<DialogueNode, { type: 'choice' }>) {
    return node.choices.filter(choice => !(choice.once && this.state.responses[`k:${choice.id}`]) && this.holds(choice.if)).map(choice => ({ id: choice.id, label: choice.label }));
  }

  /** Starts a dialogue (at its first node, or `node`); `replace` drops the one in progress. */
  start(dialogue: string, node?: string, replace = true) {
    const target = this.dialogues.get(dialogue);
    const session = this.state.session;
    if (!target || !session) return;
    if (replace) session.stack = [];
    if (!this.state.seen.includes(dialogue)) this.state.seen.push(dialogue);
    this.host.event('dialogue-start', dialogue);
    this.diagnose('node', `dialogue « ${target.label} »`);
    this.enter({ dialogue, node: node ?? target.nodes[0]!.id });
  }

  /** Where the dialogue goes after `node` when it names `next` (or the next node of the list). */
  private follow(dialogue: string, next: string | undefined, from: string) {
    const target = this.dialogues.get(dialogue)!;
    const index = target.nodes.findIndex(node => node.id === from);
    return next ?? nextNode(target, index);
  }

  private enter(frame: { dialogue: string; node: string } | null) {
    const session = this.state.session;
    if (!session) return;
    session.frame = frame;
    session.wait = null;
    this.run();
  }

  /** Runs the dialogue until it waits for the player, a signal or time, or ends. */
  private run() {
    for (let budget = TERMINAL_LIMITS.perStep; budget > 0; budget--) {
      const session = this.state.session;
      if (!session || !session.frame || session.wait) return;
      const { dialogue } = session.frame;
      const node = this.node(session.frame);
      if (!node) { this.endDialogue(); continue; }
      this.diagnose('node', `${dialogue} › ${node.id} (${node.type})`);
      const go = (next: string | undefined) => {
        const target = this.follow(dialogue, next, node.id);
        if (target === undefined) this.endDialogue();
        else session.frame = { dialogue, node: target };
      };
      switch (node.type) {
        case 'message': {
          const key = `n:${dialogue}/${node.id}`;
          const text = this.variant(key, node.text, node.repeat);
          this.state.responses[key] = (this.state.responses[key] ?? 0) + 1;
          if (text) this.print(node.as, text, node.face);
          go(node.next);
          break;
        }
        case 'choice':
          if (node.text) this.print('terminal', node.text);
          if (!this.choicesOf(node).length) { go(undefined); break; }
          session.wait = { kind: 'choice' };
          return;
        case 'input':
          if (node.text) this.print('terminal', node.text);
          session.wait = { kind: 'input' };
          return;
        case 'condition': go(this.holds(node.if) ? node.then : node.else ?? this.follow(dialogue, undefined, node.id)); break;
        case 'branch': {
          const branch = node.branches.find(item => this.holds(item.if));
          go(branch ? branch.next : node.else ?? this.follow(dialogue, undefined, node.id));
          break;
        }
        case 'action': for (const effect of node.effects) this.apply(effect, this.nextCorrelation()); if (session.frame?.node === node.id && session.frame.dialogue === dialogue) go(node.next); break;
        case 'emit': this.apply({ do: 'send', message: node.message }, this.nextCorrelation()); go(node.next); break;
        case 'wait-signal':
          if (node.text) this.print('system', node.text);
          session.wait = { kind: 'signal', message: node.message, ...(node.timeout !== undefined ? { until: this.now + node.timeout } : {}) };
          return;
        case 'wait':
          session.wait = { kind: 'time', until: this.now + node.seconds };
          return;
        case 'hint': this.showHint(); go(node.next); break;
        case 'animation':
          if (node.face) this.showFace(node.face);
          if (node.clip) this.host.clipCommand('play', node.clip);
          go(node.next);
          break;
        case 'sound': this.host.sound(node.cue); go(node.next); break;
        case 'zia': {
          // Z-10: a line of that meaning in her mood, drawn by the program, the node and its use (the same in every replay).
          const key = `n:${dialogue}/${node.id}`;
          const count = this.state.responses[key] ?? 0;
          this.state.responses[key] = count + 1;
          const said = family('ai').ziaSays(node.say, node.mood ?? this.host.ziaMood?.() ?? 'neutral', hash(`${this.program.id}/${key}/${count}`), this.host.ziaReplies?.(), node.direction);
          const mood = node.mood ?? said?.mood;
          if (mood) this.host.setZiaMood?.(mood);
          if (said) this.print('terminal', said.symbol ? `${said.symbol}  ${said.text}` : said.text, ZIA_MOODS[mood ?? this.host.ziaMood?.() ?? 'neutral'].face);
          go(node.next);
          break;
        }
        case 'set-var': this.setVariable(node.var, node.value); go(node.next); break;
        case 'mode': this.setMode(node.mode); go(node.next); break;
        case 'call': {
          if (session.stack.length >= TERMINAL_LIMITS.stack) { this.print('error', 'Pile de dialogues pleine.'); this.endDialogue(); break; }
          const back = this.follow(dialogue, node.next, node.id);
          session.stack.push(back === undefined ? { dialogue: '', node: '' } : { dialogue, node: back });
          const target = this.dialogues.get(node.dialogue);
          if (!target) { this.endDialogue(); break; }
          if (!this.state.seen.includes(node.dialogue)) this.state.seen.push(node.dialogue);
          this.host.event('dialogue-start', node.dialogue);
          session.frame = { dialogue: node.dialogue, node: target.nodes[0]!.id };
          break;
        }
        case 'return': this.endDialogue(); break;
        case 'end': session.stack = []; this.endDialogue(); break;
      }
      this.revision++;
    }
    // Never stuck: a dialogue that never waits stops here and says so.
    this.diagnose('error', `plus de ${TERMINAL_LIMITS.perStep} nœuds sans attente : dialogue arrêté (boucle ?)`);
    this.print('error', 'Boucle de dialogue interrompue.');
    this.endDialogue(true);
  }

  /** The end of a dialogue: back to the caller, or nothing in progress. */
  private endDialogue(all = false) {
    const session = this.state.session;
    if (!session) return;
    const ended = session.frame?.dialogue;
    if (ended) this.host.event('dialogue-end', ended);
    let back = all ? undefined : session.stack.pop();
    while (back && !back.dialogue) back = session.stack.pop();
    if (all) session.stack = [];
    session.frame = back ?? null;
    session.wait = null;
  }

  // ---- Threads of discussion (v45, docs/49) -------------------------------------------------------

  /** A thread may still be told: never told yet, or one told each time its moment comes. */
  private untold(topic: TerminalTopic) {
    return !topic.once || !this.state.told.includes(topic.id);
  }

  /** Highest priority first; same priority, the order of the program (never chance). */
  private byPriority(topics: readonly TerminalTopic[]) {
    const order = new Map(this.program.topics.map((topic, index) => [topic.id, index]));
    return [...topics].sort((a, b) => b.priority - a.priority || order.get(a.id)! - order.get(b.id)!);
  }

  /** Tells a thread: its response (words, effects, and usually a conversation). */
  private tell(topic: TerminalTopic, correlation = this.nextCorrelation()) {
    this.state.pending = this.state.pending.filter(id => id !== topic.id);
    if (!this.state.told.includes(topic.id)) this.state.told.push(topic.id);
    this.diagnose('response', `fil « ${topic.label} » raconté`, { correlation });
    this.host.event('topic', topic.id);
    this.respond(`t:${topic.id}`, topic.response, correlation, true);
  }

  /** At connection: a thread kept for the player first, else the first connection thread whose condition holds. */
  private tellAtConnection() {
    const waiting = this.byPriority(this.state.pending.flatMap(id => this.topics.get(id) ?? []));
    let next = waiting[0];
    if (!next) {
      for (const topic of this.byPriority(this.program.topics.filter(item => item.when === 'connection' && this.untold(item)))) {
        const condition = this.evaluate(topic.if);
        this.diagnose(condition.holds ? 'response' : 'rejected', `fil « ${topic.label} » : ${condition.holds ? 'sa condition est vraie' : 'condition fausse'}`, { priority: topic.priority, condition });
        if (condition.holds) { next = topic; break; }
      }
    }
    if (next) this.tell(next);
  }

  /**
   * Live threads: a condition that has just become true keeps its thread for the player (told at
   * once if the player is there and free). Edges only: a thread is told again only after its
   * condition was false (and when it is not « once »).
   */
  private checkTopics() {
    this.blockValues = new Map();
    try {
      for (const topic of this.live) {
        const holds = this.untold(topic) && this.holds(topic.if);
        const armed = this.state.armed.includes(topic.id);
        if (holds && !armed) {
          this.state.armed.push(topic.id);
          if (!this.state.pending.includes(topic.id)) this.state.pending.push(topic.id);
          this.diagnose('event', `fil « ${topic.label} » : sa condition devient vraie`);
          this.revision++;
        } else if (!holds && armed) this.state.armed = this.state.armed.filter(id => id !== topic.id);
      }
    } finally { this.blockValues = undefined; }
    this.flushTopics();
  }

  /** A thread waiting is told when the player is there and no conversation is in progress. */
  private flushTopics() {
    const session = this.state.session;
    if (!session || session.frame || !this.state.pending.length || this.unavailable() !== undefined) return;
    const [next] = this.byPriority(this.state.pending.flatMap(id => this.topics.get(id) ?? []));
    if (next) { this.tell(next); this.revision++; }
  }

  /** Threads told so far (the Lab shows them). */
  get toldTopics(): readonly string[] {
    return this.state.told;
  }

  // ---- The player acts ------------------------------------------------------------------------------

  /** A line typed by the player: the answer of an input node, or a command. */
  submit(text: string, time: number) {
    this.now = time;
    const started = performance.now();
    const session = this.state.session;
    if (!session || text.length > 200) return false;
    session.input = time;
    session.idleFired = false;
    const typed = text.trim();
    if (!typed) return false;
    this.print('player', typed);
    this.diagnose('input', `saisie : ${typed}`);
    const node = session.frame ? this.node(session.frame) : undefined;
    if (node?.type === 'input' && session.wait?.kind === 'input') {
      const { dialogue } = session.frame!;
      session.wait = null;
      if (this.matches(node.accept, typed)) {
        this.host.event('accepted', node.id);
        for (const effect of node.effects) this.apply(effect, this.nextCorrelation());
        const next = this.follow(dialogue, node.next, node.id);
        if (session.frame?.node === node.id) {
          if (next === undefined) this.endDialogue();
          else session.frame = { dialogue, node: next };
        }
      } else {
        this.state.attempts++;
        this.host.event('rejected', node.id);
        this.print('error', node.failText ?? 'Réponse refusée.');
        if (node.fail) session.frame = { dialogue, node: node.fail };
        else session.wait = { kind: 'input' };
      }
      this.run();
    } else if (!this.view().typing) {
      this.print('error', this.mode === 'auth' ? 'Identification requise.' : this.state.locked ? (this.program.lockedText ?? 'Terminal verrouillé.') : this.mode === 'event' ? 'Séquence en cours.' : 'Saisie indisponible : choisissez une réponse.');
    } else this.interpret(typed);
    this.checkTopics();
    this.diagnose('input', 'traitement terminé', { cost: Math.round((performance.now() - started) * 1000) });
    this.revision++;
    return true;
  }

  private matches(matcher: Matcher, text: string) {
    const normalized = normalizeInput(text, this.program.matching);
    if (matcher.match === 'pattern' && matcher.pattern) return new RegExp(`^(?:${matcher.pattern})$`, this.program.matching.case ? 'u' : 'iu').test(normalized);
    if (matcher.match === 'exact') return matcher.accept.some(answer => answer.trim() === text.trim());
    if (matcher.match === 'keywords') {
      const words = normalized.split(' ');
      return matcher.accept.length > 0 && matcher.accept.every(answer => words.includes(normalizeInput(answer, this.program.matching)));
    }
    return matcher.accept.some(answer => normalizeInput(answer, this.program.matching) === normalized);
  }

  /** The command a line names, with its arguments (normalized), or undefined. */
  private find(line: string): { command: TerminalCommand; args: string[] } | undefined {
    const matching = this.program.matching ?? DEFAULT_MATCHING;
    const normalized = normalizeInput(line, matching);
    const words = normalized.split(' ').filter(Boolean);
    const [head, ...rest] = words;
    for (const command of this.commands) {
      if (!this.holds(command.showIf)) continue;
      const names = commandNames(command, matching);
      switch (command.match) {
        case 'exact': if ([command.name, ...command.aliases].includes(line.trim().split(/\s+/)[0]!)) return { command, args: rest }; break;
        case 'normalized': if (head !== undefined && names.includes(head)) return { command, args: rest }; break;
        case 'keywords': {
          const at = words.findIndex(item => names.includes(item));
          if (at >= 0) return { command, args: words.filter((_, index) => index !== at) };
          break;
        }
        case 'pattern': if (this.patterns.get(command.id)?.test(normalized)) return { command, args: rest }; break;
      }
    }
    return undefined;
  }

  /** Usable now (enabled and its condition true). */
  commandEnabled(command: TerminalCommand) {
    return (this.state.enabled[command.id] ?? command.enabled) && this.holds(command.enabledIf);
  }

  private interpret(line: string) {
    const session = this.state.session!;
    this.state.typed++;
    const normalized = normalizeInput(line, this.program.matching);
    const head = normalized.split(' ')[0] ?? '';
    const help = this.program.help;
    if (help.mode !== 'off' && help.names.map(name => normalizeInput(name, this.program.matching)).includes(head)) {
      this.diagnose('command', 'Commande : help');
      this.print('terminal', this.helpText());
      this.host.event('command', 'help');
      return;
    }
    const found = this.find(line);
    if (!found) {
      if (this.mode === 'diagnostic' && (head === 'status' || head === 'diagnostic')) return this.printStatus();
      this.state.attempts++;
      this.diagnose('rejected', `Commande inconnue : ${line}`);
      this.host.event('command', 'unknown');
      this.react('unknown');
      const chosen = this.select(this.program.unknown.map(response => ({ key: `u:${response.id}`, response })));
      if (chosen) this.respond(chosen.key, chosen.response);
      else this.print('error', `Commande inconnue : « ${head} ». Tapez help.`);
      return;
    }
    const { command, args } = found;
    session.args = args;
    this.diagnose('command', `Commande : ${command.name}${args.length ? ` ${args.join(' ')}` : ''}`);
    this.host.event('command', command.id);
    if (this.state.locked) {
      this.state.attempts++;
      this.print('error', this.program.lockedText ?? 'Terminal verrouillé.');
      return;
    }
    if (!this.commandEnabled(command)) {
      this.state.attempts++;
      this.host.event('rejected', command.id);
      this.diagnose('rejected', `commande verrouillée : ${command.name}`);
      this.print('error', command.lockedText ?? `Commande « ${command.name} » verrouillée.`);
      return;
    }
    const uses = this.state.uses[command.id] ?? 0;
    if (command.maxUses !== undefined && uses >= command.maxUses) {
      this.host.event('rejected', command.id);
      this.print('error', command.exhaustedText ?? `Commande « ${command.name} » épuisée.`);
      return;
    }
    const spec = command.args;
    const min = spec?.min ?? 0;
    const max = spec?.max ?? (spec ? 1 : 3);
    const valuesOk = !spec?.values || args.every(arg => spec.values!.map(item => normalizeInput(item, this.program.matching)).includes(arg));
    if (args.length < min || args.length > max || !valuesOk) {
      this.state.attempts++;
      this.host.event('rejected', command.id);
      this.print('error', command.argsText ?? `Usage : ${spec?.usage ?? command.name}`);
      return;
    }
    this.state.uses[command.id] = uses + 1;
    this.currentUses = uses + 1;
    if (!this.state.used.includes(command.id)) this.state.used.push(command.id);
    const chosen = this.select(command.responses.map(response => ({ key: `c:${command.id}/${response.id}`, response })));
    if (chosen) {
      this.host.event('accepted', command.id);
      this.respond(chosen.key, chosen.response);
    } else if (command.otherwise) {
      this.state.attempts++;
      this.host.event('rejected', command.id);
      this.diagnose('response', 'réponse de secours');
      this.respond(`c:${command.id}/:otherwise`, command.otherwise);
    } else {
      this.host.event('rejected', command.id);
      this.print('system', 'Aucune réponse.');
    }
  }

  /**
   * The response that applies: the highest priority whose condition holds and that may still be
   * said; same priority, the first in the list (never chance). Every candidate is traced.
   */
  private select(candidates: readonly { key: string; response: TerminalResponse }[]) {
    const ordered = candidates.map((item, index) => ({ ...item, index }))
      .sort((a, b) => b.response.priority - a.response.priority || a.index - b.index);
    for (const [rank, item] of ordered.entries()) {
      const { response, key } = item;
      if (response.repeat === 'once' && (this.state.responses[key] ?? 0) > 0) {
        this.diagnose('rejected', `Réponse ${String(rank + 1).padStart(2, '0')} « ${response.id} » : déjà donnée (une fois)`, { priority: response.priority });
        continue;
      }
      const condition = this.evaluate(response.if);
      if (!condition.holds) {
        this.diagnose('rejected', `Réponse ${String(rank + 1).padStart(2, '0')} « ${response.id} » : rejetée`, { priority: response.priority, condition });
        continue;
      }
      this.diagnose('response', `Réponse ${String(rank + 1).padStart(2, '0')} « ${response.id} » : acceptée`, { priority: response.priority, condition });
      return item;
    }
    return undefined;
  }

  /** The help as the terminal's settings say (auto, custom, mixed, partial). */
  helpText() {
    const { mode, text } = this.program.help;
    if (mode === 'custom') return text ?? '';
    const lines: string[] = [];
    for (const command of this.program.commands) {
      if (command.help === 'hidden' || !this.holds(command.showIf)) continue;
      const locked = !this.commandEnabled(command);
      lines.push(`  ${command.name.padEnd(12)}${locked ? '[VERROUILLÉ] ' : ''}${command.description ?? ''}`.trimEnd());
    }
    const list = lines.length ? `Commandes disponibles :\n${lines.join('\n')}` : 'Aucune commande disponible.';
    if (mode === 'partial') return `${text ? `${text}\n` : ''}${list}\n  ▒▒▒▒▒▒▒▒   [secteur illisible]`;
    return mode === 'mixed' && text ? `${text}\n${list}` : list;
  }

  private printStatus() {
    const ids = new Set<string>();
    for (const command of this.program.commands) for (const response of command.responses) for (const term of termsOf(response.if)) if ('entity' in term) ids.add(term.entity);
    const lines = [...ids].map(id => `  ${(this.host.label?.(id) ?? id).padEnd(24)} ${String(this.host.signal(id) ?? '—')}`);
    this.print('system', lines.length ? `État des équipements :\n${lines.join('\n')}` : 'Aucun équipement surveillé.');
  }

  /** The player picks a choice of the open dialogue. */
  choose(choiceId: string, time: number) {
    this.now = time;
    const session = this.state.session;
    if (!session?.frame || session.wait?.kind !== 'choice') return false;
    const node = this.node(session.frame);
    if (node?.type !== 'choice') return false;
    const choice = node.choices.find(item => item.id === choiceId);
    if (!choice || !this.choicesOf(node).some(item => item.id === choiceId)) return false;
    session.input = time;
    session.idleFired = false;
    session.wait = null;
    this.state.responses[`k:${choice.id}`] = (this.state.responses[`k:${choice.id}`] ?? 0) + 1;
    this.print('player', choice.label);
    this.host.event('choice', choice.id);
    const { dialogue } = session.frame;
    for (const effect of choice.effects) this.apply(effect, this.nextCorrelation());
    if (session.frame?.node === node.id) {
      const next = this.follow(dialogue, choice.next, node.id);
      if (next === undefined) this.endDialogue();
      else session.frame = { dialogue, node: next };
    }
    this.run();
    this.checkTopics();
    this.revision++;
    return true;
  }

  // ---- Hints ------------------------------------------------------------------------------------

  /** Hints that may be given now: available, unlocked, not obsolete, their delay and attempts reached. */
  availableHints(): TerminalHint[] {
    return this.program.hints.filter(hint => (!hint.locked || this.state.unlocked.includes(hint.id))
      && (hint.after === undefined || this.now >= hint.after)
      && (hint.afterAttempts === undefined || this.state.attempts >= hint.afterAttempts)
      && this.holds(hint.if) && !(hint.obsoleteIf && this.holds(hint.obsoleteIf)));
  }

  /** Shows the next hint (lowest level not shown yet); `force` shows one hint whatever its state (Lab). */
  showHint(force?: string) {
    const hint = force ? this.hints.get(force) : this.availableHints().filter(item => !this.state.shown.includes(item.id)).sort((a, b) => a.level - b.level)[0];
    if (!hint) {
      this.print('system', 'Aucun nouvel indice pour le moment.');
      return false;
    }
    if (!this.state.shown.includes(hint.id)) this.state.shown.push(hint.id);
    this.react('hint');
    if (hint.image) this.state.image = hint.image;
    this.print('terminal', `[Indice ${hint.level} — ${hintLevels[hint.level - 1]}] ${hint.text}`, hint.face);
    this.host.event('hint', hint.id);
    this.diagnose('hint', `indice « ${hint.id} » (niveau ${hint.level})`);
    return true;
  }

  requestHint(time: number) {
    this.now = time;
    if (!this.state.session) return false;
    return this.showHint();
  }

  // ---- Events of the room ------------------------------------------------------------------------

  /**
   * A message (custom signal) or a signal change reaches the terminal. Confirmations awaited,
   * dialogues waiting for it, then inbound reactions, in the order of the program.
   */
  receive(event: { kind: 'message'; message: string } | { kind: 'signal'; entity: string; value: Signal; before: Signal | undefined }, time: number) {
    this.now = time;
    const started = performance.now();
    const correlation = this.nextCorrelation();
    if (event.kind === 'message') {
      if (!this.state.received.includes(event.message)) this.state.received.push(event.message);
      this.host.event('received', event.message);
      this.react('message');
      this.diagnose('signal-in', `Événement reçu : ${event.message}`, { correlation });
      // A confirmation of a request: the real execution, not the request.
      for (const wait of this.state.awaits.filter(item => item.message === event.message)) {
        this.state.awaits.splice(this.state.awaits.indexOf(wait), 1);
        const response = this.responsesByKey.get(wait.key);
        this.diagnose('confirm', `confirmation reçue : ${event.message}`, { correlation: wait.correlation });
        if (response?.await?.face) this.showFace(response.await.face);
        if (response?.await?.text) this.say(response.await.text, response.await.face);
      }
      const session = this.state.session;
      if (session?.wait?.kind === 'signal' && session.wait.message === event.message && session.frame) {
        const node = this.node(session.frame);
        session.wait = null;
        if (node?.type === 'wait-signal') {
          const next = this.follow(session.frame.dialogue, node.next, node.id);
          if (next === undefined) this.endDialogue(); else session.frame = { dialogue: session.frame.dialogue, node: next };
        }
        this.run();
      }
    }
    for (const inbound of this.program.inbound) {
      const on = inbound.on;
      const hit = event.kind === 'message' ? on.on === 'message' && on.message === event.message
        : 'entity' in on && on.entity === event.entity && (on.on === 'changes' || (on.on === 'turns-on' ? event.value === true : event.value !== true && event.before === true));
      if (hit) this.trigger(inbound, correlation);
    }
    this.checkTopics();
    if (this.tracing && event.kind === 'message') this.diagnose('signal-in', 'traité', { correlation, cost: Math.round((performance.now() - started) * 1000) });
    this.revision++;
  }

  /** Says text where the player sees it now, or keeps it for the next connection. */
  private say(text: string, face?: ExpressionId) {
    this.print('terminal', text, face);
  }

  private trigger(inbound: TerminalInbound, correlation: number) {
    if (inbound.once && this.state.inboundDone.includes(inbound.id)) return;
    const last = this.state.inboundLast[inbound.id];
    if (inbound.cooldown !== undefined && last !== undefined && this.now - last < inbound.cooldown) {
      this.diagnose('inbound', `réaction « ${inbound.id} » ignorée : délai minimal`, { correlation });
      return;
    }
    const condition = this.evaluate(inbound.if);
    if (!condition.holds) {
      this.diagnose('inbound', `réaction « ${inbound.id} » : condition fausse`, { correlation, condition });
      return;
    }
    const unavailable = this.unavailable() !== undefined;
    if (inbound.strategy === 'ignore' && unavailable) return;
    this.state.inboundLast[inbound.id] = this.now;
    if (inbound.once) this.state.inboundDone.push(inbound.id);
    const open = this.state.session !== null && !unavailable;
    const key = `i:${inbound.id}`;
    this.diagnose('inbound', `Réaction exécutée : ${inbound.id} (${inbound.strategy})`, { correlation, condition });
    switch (inbound.strategy) {
      case 'visual':
        if (inbound.response.face) this.showFace(inbound.response.face);
        for (const effect of inbound.response.effects) this.apply(effect, correlation);
        break;
      case 'sound':
        if (!inbound.response.effects.some(effect => effect.do === 'sound')) this.host.sound('detect');
        for (const effect of inbound.response.effects) this.apply(effect, correlation);
        break;
      case 'silent': for (const effect of inbound.response.effects) this.apply(effect, correlation); break;
      case 'append': case 'ignore': if (open) this.respond(key, inbound.response, correlation); else this.store(inbound, correlation); break;
      case 'store': this.store(inbound, correlation); if (open) this.deliverStored(); break;
      case 'notify': if (open) this.respond(key, inbound.response, correlation); else { this.store(inbound, correlation); this.state.notices++; } break;
      case 'interrupt': {
        const session = this.state.session;
        if (!open || !session) { this.store(inbound, correlation); break; }
        // The open dialogue is paused where it waits, then resumed after the interruption.
        const paused = session.frame;
        if (paused) session.stack.push(paused);
        session.frame = null;
        session.wait = null;
        this.print('system', '— Interruption —');
        // Its dialogue is called: when it ends, the paused one takes over again.
        this.respond(key, inbound.response, correlation, false);
        if (!session.frame && session.stack.length && paused) {
          session.stack.pop();
          this.print('system', 'Reprise.');
          this.enter(paused);
        } else this.run();
        break;
      }
      case 'priority':
        if (!open) { this.store(inbound, correlation); break; }
        this.respond(key, inbound.response, correlation);
        break;
    }
    this.revision++;
  }

  /** Keeps a reaction for the next connection: deduplicated, bounded, the least urgent dropped. */
  private store(inbound: TerminalInbound, correlation: number) {
    const queue = this.state.queue;
    if (inbound.dedupe && queue.some(item => item.inbound === inbound.id)) {
      this.diagnose('queue', `déjà en attente : ${inbound.id}`, { correlation });
      return;
    }
    queue.push({ inbound: inbound.id, at: this.now, priority: inbound.priority, correlation });
    if (queue.length > this.program.queue) {
      let drop = 0;
      queue.forEach((item, index) => { if (item.priority < queue[drop]!.priority) drop = index; });
      this.diagnose('queue', `file pleine : « ${queue[drop]!.inbound} » abandonnée`, { correlation });
      queue.splice(drop, 1);
    }
    this.diagnose('queue', `message en attente : ${inbound.id}`, { correlation });
  }

  /** At connection: what was kept, by priority then in arrival order; expired or no longer true, dropped. */
  private deliverStored() {
    if (!this.state.session || !this.state.queue.length) return;
    const queue = this.state.queue.map((item, index) => ({ item, index })).sort((a, b) => b.item.priority - a.item.priority || a.index - b.index).map(({ item }) => item);
    this.state.queue = [];
    for (const item of queue) {
      const inbound = this.inbound.get(item.inbound);
      if (!inbound) continue;
      if (inbound.expires !== undefined && this.now - item.at > inbound.expires) { this.diagnose('queue', `expiré : ${item.inbound}`); continue; }
      if (inbound.reevaluate && !this.holds(inbound.if)) { this.diagnose('queue', `n’est plus vrai : ${item.inbound}`); continue; }
      this.respond(`i:${inbound.id}`, inbound.response, item.correlation);
    }
  }

  /** An order of Orchestrer (docs/47 § 9). */
  order(op: TerminalOp, target: string | undefined, text: string | undefined, time: number) {
    this.now = time;
    this.diagnose('event', `ordre d’Orchestrer : ${op}${target ? ` ${target}` : ''}`);
    switch (op) {
      case 'say': case 'append':
        // Said now when the session is open; otherwise in the history for the next visit, with a notice.
        if (!text) break;
        if (!this.state.session && op === 'say') this.state.notices++;
        this.print('terminal', text);
        break;
      case 'dialogue': if (target) this.start(target, undefined, true); break;
      case 'mode': if (text && isMode(text)) this.setMode(text); break;
      case 'enable-command': if (target) this.state.enabled[target] = true; break;
      case 'disable-command': if (target) this.state.enabled[target] = false; break;
      case 'unlock-hint': if (target && !this.state.unlocked.includes(target)) this.state.unlocked.push(target); break;
      case 'face': if (text && (expressionIds as readonly string[]).includes(text)) this.showFace(text as ExpressionId); break;
      case 'image': this.state.image = text ?? null; break;
      case 'power-on': this.host.power(true); if (this.mode === 'off') this.setMode(this.program.mode === 'off' ? 'hybrid' : this.program.mode); break;
      case 'power-off': this.host.power(false); this.close('power'); break;
      case 'lock': this.state.locked = true; break;
      case 'unlock': this.apply({ do: 'unlock' }); break;
      case 'reset': this.resetSession(); break;
      case 'close': this.close('automatiser'); break;
      case 'set-var': {
        if (!target || text === undefined) break;
        const declared = this.program.variables.find(variable => variable.id === target);
        if (!declared) break;
        const value = declared.kind === 'flag' ? text === 'true' || text === 'oui' : declared.kind === 'number' ? Number(text) : text;
        if (typeof value !== 'number' || Number.isFinite(value)) this.setVariable(target, value);
        break;
      }
    }
    this.revision++;
  }

  /** Time passes: waits, timeouts of confirmations, delayed responses, idle reactions. */
  step(time: number) {
    this.now = time;
    const session = this.state.session;
    if (session?.wait?.until !== undefined && time + 1e-9 >= session.wait.until && session.frame) {
      const node = this.node(session.frame);
      const { dialogue } = session.frame;
      session.wait = null;
      if (node?.type === 'wait-signal') {
        const next = node.timeoutNext ?? this.follow(dialogue, node.next, node.id);
        if (next === undefined) this.endDialogue(); else session.frame = { dialogue, node: next };
      } else if (node) {
        const next = this.follow(dialogue, 'next' in node ? node.next : undefined, node.id);
        if (next === undefined) this.endDialogue(); else session.frame = { dialogue, node: next };
      }
      this.run();
      this.revision++;
    }
    if (this.state.awaits.length) {
      for (const wait of this.state.awaits.filter(item => item.until !== null && time + 1e-9 >= item.until)) {
        this.state.awaits.splice(this.state.awaits.indexOf(wait), 1);
        const response = this.responsesByKey.get(wait.key);
        this.diagnose('await', `pas de confirmation de « ${wait.message} »`, { correlation: wait.correlation });
        this.print('error', response?.await?.timeoutText ?? 'Aucune confirmation reçue.');
      }
    }
    if (this.state.delayed.length) {
      for (const due of this.state.delayed.filter(item => time + 1e-9 >= item.at)) {
        this.state.delayed.splice(this.state.delayed.indexOf(due), 1);
        const response = this.responsesByKey.get(due.key);
        if (response) this.respond(due.key, { ...response, delay: 0 }, due.correlation);
      }
    }
    // Live threads read more than signals (variables, items carried, objectives): checked every 0.25 s too.
    if ((this.live.length || this.state.pending.length) && time + 1e-9 >= this.nextCheck) {
      this.nextCheck = time + TOPIC_CHECK_SECONDS;
      this.checkTopics();
    }
    if (session && !session.idleFired) {
      for (const inbound of this.program.inbound) {
        if (inbound.on.on === 'idle' && time - session.input >= inbound.on.seconds) {
          session.idleFired = true;
          this.trigger(inbound, this.nextCorrelation());
        }
      }
    }
  }

  /** Whether `step` has anything to do (the manager skips idle terminals). */
  get busy() {
    const session = this.state.session;
    return this.state.awaits.length > 0 || this.state.delayed.length > 0 || session?.wait?.until !== undefined
      || (session !== null && this.program.inbound.some(inbound => inbound.on.on === 'idle'))
      || this.live.some(topic => this.untold(topic)) || (session !== null && this.state.pending.length > 0);
  }

  // ---- Save --------------------------------------------------------------------------------------

  /** The state to save: the last lines only (enough to resume a conversation). */
  snapshot(): TerminalState {
    const state = structuredClone(this.state);
    state.lines = state.lines.slice(-TERMINAL_LIMITS.history);
    return state;
  }

  restore(input: unknown): boolean {
    const parsed = terminalStateSchema.safeParse(input);
    if (!parsed.success) return false;
    const state = parsed.data;
    if (!isMode(state.mode)) return false;
    const frames = [state.session?.frame, ...(state.session?.stack ?? []), state.suspended?.frame].filter((frame): frame is { dialogue: string; node: string } => !!frame && frame.dialogue !== '');
    if (!frames.every(frame => this.node(frame))) return false;
    if (!state.queue.every(item => this.inbound.has(item.inbound))) return false;
    // Threads removed from the program since the save are forgotten (their state means nothing).
    state.pending = state.pending.filter(id => this.topics.has(id));
    state.armed = state.armed.filter(id => this.topics.has(id));
    this.state = state;
    this.revision++;
    return true;
  }
}

const isMode = (value: string): value is TerminalMode => (['dialogue', 'command', 'hybrid', 'reading', 'auth', 'diagnostic', 'locked', 'off', 'event'] as const).includes(value as TerminalMode);

function termsOf(condition: TerminalCondition | undefined): TerminalTerm[] {
  if (!condition) return [];
  if ('all' in condition) return condition.all.flatMap(termsOf);
  if ('any' in condition) return condition.any.flatMap(termsOf);
  if ('not' in condition) return termsOf(condition.not);
  return [condition];
}

/** A short text of an effect, for the diagnostics. */
export function describeEffect(effect: TerminalEffect): string {
  switch (effect.do) {
    case 'send': return `envoyer ${effect.message}`;
    case 'set-memory': return `mémoire ${effect.memory} = ${String(effect.value)}`;
    case 'add-memory': return `mémoire ${effect.memory} + ${effect.value}`;
    case 'toggle-memory': return `basculer ${effect.memory}`;
    case 'set-var': return `variable ${effect.var} = ${String(effect.value)}`;
    case 'add-var': return `variable ${effect.var} + ${effect.value}`;
    case 'face': return `expression ${effect.face}`;
    case 'sound': return `son ${effect.cue}`;
    case 'play': return `animation ${effect.clip}`;
    case 'stop': return `arrêter ${effect.clip}`;
    case 'image': return `image ${effect.image ?? 'aucune'}`;
    case 'mode': return `mode ${effect.mode}`;
    case 'enable-command': return `activer ${effect.command}`;
    case 'disable-command': return `désactiver ${effect.command}`;
    case 'unlock-hint': return `débloquer l’indice ${effect.hint}`;
    case 'hint': return 'indice suivant';
    case 'goto': return `aller au dialogue ${effect.dialogue}${effect.node ? ` › ${effect.node}` : ''}`;
    case 'print': return `afficher « ${effect.text.slice(0, 40)} »`;
    case 'output': return `sortie ${effect.value ? 'oui' : 'non'}`;
    case 'power': return effect.on ? 'allumer' : 'éteindre';
    default: return effect.do;
  }
}
