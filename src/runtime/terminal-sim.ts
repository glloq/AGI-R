import { commandedInputs, memoryStart, type Memory, type Reaction } from '../content/reactions';
import { normalizeInput, type ScenarioStep, type TerminalProgram, type TerminalScenario, type VariableValue } from '../content/terminals';
import type { CapabilityId } from '../content/level-settings';
import { ZIA_MOODS, type ZiaMood, type ZiaReply } from '../content/zia';
import { SandboxCheck } from '../core/sandbox-check';
import { Reactions } from './reactions';
import { TerminalEngine, type TerminalLine, type TerminalState } from './terminal-engine';

type Signal = boolean | number;

/** The room as the simulator needs it: no geometry, no renderer. */
export interface SimRoom {
  readonly entities: readonly { readonly id: string; readonly label: string; readonly mechanism?: { readonly type: string; readonly power?: unknown } | undefined }[];
  readonly memories?: readonly Memory[] | undefined;
  readonly reactions?: readonly Reaction[] | undefined;
  readonly terminals?: readonly TerminalProgram[] | undefined;
  /** v45 (docs/49): the level's objectives, followed as in the game (a thread may wait for a step). */
  readonly objectives?: {
    readonly order: 'sequence' | 'any';
    readonly steps: readonly { readonly id: string; readonly signal: string; readonly expected: Signal; readonly tolerance?: number | undefined }[];
  } | undefined;
  /** Z-10: ZIA's typical replies written by the author. */
  readonly ziaReplies?: readonly ZiaReply[] | undefined;
}

export interface SimSetup {
  readonly signals?: Readonly<Record<string, Signal>>;
  readonly carries?: readonly string[];
  readonly capabilities?: readonly CapabilityId[];
  readonly visits?: number;
  /** Plays the room's reactions too (Automatiser answers the terminal's requests). Default: true. */
  readonly reactions?: boolean;
}

/** One fact of the simulator's timeline (docs/47 § 15). */
export interface SimEvent {
  readonly time: number;
  readonly kind: 'sent' | 'received' | 'terminal' | 'signal' | 'memory' | 'player' | 'note';
  readonly text: string;
  readonly correlation?: number;
}

/** What the simulator recorded the author doing, to replay it (§ 14 « Rejouer »). */
export type SimAction =
  | { readonly do: 'connect' } | { readonly do: 'disconnect' } | { readonly do: 'type'; readonly text: string }
  | { readonly do: 'choose'; readonly choice: string } | { readonly do: 'hint' } | { readonly do: 'message'; readonly message: string }
  | { readonly do: 'signal'; readonly entity: string; readonly value: Signal } | { readonly do: 'carry'; readonly item: string; readonly value: boolean }
  | { readonly do: 'wait'; readonly seconds: number } | { readonly do: 'power'; readonly value: boolean };

const TICK = 1 / 30;

/**
 * The light simulation of a terminal (docs/47 § 14): the real {@link TerminalEngine}, and — unless
 * turned off — the room's real reactions runner, in an isolated state of signals, memories, items
 * and time. Nothing of the room document nor of a save is touched: the Lab edits a dialogue, makes
 * a new simulator, replays what was recorded.
 */
export class TerminalSimulator {
  readonly engine: TerminalEngine;
  private readonly values = new Map<string, Signal>();
  private readonly carried: Set<string>;
  private readonly capabilities: Set<CapabilityId>;
  private readonly globals = new Map<string, VariableValue>();
  private readonly memories: ReadonlyMap<string, Memory>;
  private readonly reactions: Reactions | undefined;
  private objectives: SandboxCheck | undefined;
  private readonly labels: ReadonlyMap<string, string>;
  private power: boolean;
  private disk: string | null = null;
  private ziaMood: ZiaMood = 'neutral';
  private pendingTerminal: string[] = [];
  time = 0;
  paused = false;
  readonly timeline: SimEvent[] = [];
  readonly recorded: SimAction[] = [];
  readonly sent: string[] = [];

  constructor(readonly room: SimRoom, readonly program: TerminalProgram, readonly setup: SimSetup = {}) {
    this.memories = new Map((room.memories ?? []).map(memory => [memory.id, memory]));
    for (const memory of room.memories ?? []) this.values.set(memory.id, memoryStart(memory));
    for (const [id, value] of Object.entries(setup.signals ?? {})) this.values.set(id, value);
    this.carried = new Set(setup.carries ?? []);
    this.capabilities = new Set(setup.capabilities ?? []);
    this.labels = new Map(room.entities.map(entity => [entity.id, entity.label]));
    const driven = room.entities.find(entity => entity.id === program.entity);
    this.power = driven?.mechanism?.type === 'ai-console' ? driven.mechanism.power !== false : program.power;
    for (const terminal of room.terminals ?? []) for (const variable of terminal.variables) {
      if (variable.scope === 'game' && variable.initial !== undefined) this.globals.set(variable.id, variable.initial);
    }
    this.engine = new TerminalEngine(program, {
      signal: id => this.value(id),
      memory: id => this.value(id),
      declared: id => this.memories.get(id),
      clip: () => 'idle',
      carries: item => this.carried.has(item),
      disk: () => this.disk,
      capability: id => this.capabilities.has(id),
      powered: () => this.power,
      global: id => this.globals.get(id),
      setGlobal: (id, value) => { this.globals.set(id, value); },
      label: id => this.labels.get(id) ?? this.memories.get(id)?.label ?? id,
      objective: step => {
        const index = room.objectives?.steps.findIndex(item => item.id === step) ?? -1;
        return index >= 0 && this.objectives?.proven.includes(index) === true;
      },
      send: (message, correlation) => {
        this.sent.push(message);
        this.note('sent', `signal émis : ${message}`, correlation);
        this.reactions?.post(message);
      },
      writeMemory: (id, value, mode) => this.writeMemory(id, value, mode),
      clipCommand: (command, clip) => this.note('note', `animation ${command === 'play' ? 'demandée' : 'arrêtée'} : ${clip}`),
      sound: cue => this.note('note', `son : ${cue}`),
      output: value => this.note('signal', `sortie du terminal : ${value ? 'oui' : 'non'}`),
      power: on => { this.power = on; this.note('note', on ? 'allumé' : 'éteint'); },
      event: (event, detail) => { if (event !== 'shown') this.note('terminal', `terminal.${event}${detail ? ` ${detail}` : ''}`); },
      ziaMood: () => this.ziaMood,
      setZiaMood: mood => {
        if (mood !== this.ziaMood) this.note('note', `humeur de ZIA : ${ZIA_MOODS[mood].label}`);
        this.ziaMood = mood;
      },
      ziaReplies: () => room.ziaReplies,
    });
    this.engine.trace(true);
    if (setup.visits) for (let i = 0; i < setup.visits; i++) { this.engine.connect(0); this.engine.disconnect(0); }
    if (setup.visits) this.engine.restore({ ...this.engine.snapshot(), lines: [] });
    // Automatiser in the same isolated state: requests are answered as in the game.
    const reactions = setup.reactions !== false && room.reactions?.length ? room.reactions : undefined;
    if (reactions || room.memories?.length) {
      const inputs = commandedInputs(reactions ?? []);
      this.reactions = new Reactions({ ...room, reactions: reactions ?? [] }, inputs, {
        signal: id => this.value(id),
        ziaMood: () => this.ziaMood,
        clipStatus: () => 'idle',
        clip: () => undefined,
        objectivesDone: () => false,
        command: updates => {
          for (const [id, value] of updates) this.change(id, value, 'automatiser');
          return true;
        },
        sound: cue => this.note('note', `son (Automatiser) : ${cue}`),
        say: text => this.note('note', `sous-titre : ${text}`),
        capability: (op, capability) => this.note('note', `capacité du robot (Automatiser) : ${capability} ${op}`),
        terminal: order => {
          if (order.terminal === program.id) this.engine.order(order.op, order.target, order.text, this.time);
          this.note('note', `ordre d’Automatiser au terminal ${order.terminal} : ${order.op}${order.target ? ` ${order.target}` : ''}`);
        },
        sent: (message, reaction) => {
          this.note('sent', `Automatiser (${reaction}) envoie ${message}`);
          this.pendingTerminal.push(message);
        },
      });
      for (const [id, value] of this.reactions.initialOutputs(room as never)) this.values.set(id, value);
      this.reactions.prime();
      // The test's starting state wins over the memories' declared start.
      for (const [id, value] of Object.entries(setup.signals ?? {})) if (this.memories.has(id)) this.reactions.writeMemory(id, value, 'set');
    }
    const objectives = room.objectives;
    if (objectives?.steps.length) {
      this.objectives = new SandboxCheck(objectives.steps.map(step => (step.tolerance === undefined ? [step.signal, step.expected] as const : [step.signal, step.expected, step.tolerance] as const)), id => this.value(id), objectives.order);
    }
  }

  private note(kind: SimEvent['kind'], text: string, correlation?: number) {
    if (this.timeline.length >= 500) this.timeline.shift();
    this.timeline.push({ time: this.time, kind, text, ...(correlation !== undefined ? { correlation } : {}) });
  }

  private change(id: string, value: Signal, by: string) {
    // A memory belongs to Automatiser's runner when there is one: written there, it comes back here.
    if (this.reactions && this.memories.has(id) && by !== 'automatiser') {
      this.reactions.writeMemory(id, value, 'set');
      return;
    }
    const before = this.values.get(id);
    if (Object.is(before, value)) return;
    this.values.set(id, value);
    this.objectives?.observe(id, value);
    this.note(this.memories.has(id) ? 'memory' : 'signal', `${this.labels.get(id) ?? this.memories.get(id)?.label ?? id} = ${String(value)} (${by})`);
    if (this.engine.entities.has(id)) this.engine.receive({ kind: 'signal', entity: id, value, before }, this.time);
  }

  private writeMemory(id: string, value: Signal | string, mode: 'set' | 'add' | 'toggle') {
    const memory = this.memories.get(id);
    if (!memory) return;
    if (this.reactions) { this.reactions.writeMemory(id, value, mode); return; }
    const current = this.values.get(id);
    let next: Signal | undefined;
    if (mode === 'toggle') next = current !== true;
    else if (mode === 'add') next = typeof current === 'number' && typeof value === 'number' ? current + value : undefined;
    else next = memory.kind === 'steps' && typeof value === 'string' ? memory.values.indexOf(value) + 1 : typeof value === 'string' ? undefined : value;
    if (next !== undefined) this.change(id, next, 'terminal');
  }

  value(id: string): Signal | undefined {
    return this.reactions && this.memories.has(id) ? this.reactions.memory(id) : this.values.get(id);
  }

  get lines(): readonly TerminalLine[] {
    return this.engine.view().lines;
  }

  // ---- Author's actions --------------------------------------------------------------------------

  act(action: SimAction) {
    this.recorded.push(action);
    switch (action.do) {
      case 'connect': {
        const result = this.engine.connect(this.time);
        this.note('player', result.ok ? 'connexion' : `connexion refusée : ${result.reason}`);
        break;
      }
      case 'disconnect': this.engine.disconnect(this.time); this.note('player', 'déconnexion'); break;
      case 'type': this.note('player', `saisie : ${action.text}`); this.engine.submit(action.text, this.time); break;
      case 'choose': this.note('player', `choix : ${action.choice}`); this.engine.choose(action.choice, this.time); break;
      case 'hint': this.engine.requestHint(this.time); break;
      case 'message':
        this.note('received', `Événement injecté : ${action.message}`);
        this.engine.receive({ kind: 'message', message: action.message }, this.time);
        this.reactions?.post(action.message);
        break;
      case 'signal': this.change(action.entity, action.value, 'simulation'); break;
      case 'carry': if (action.value) this.carried.add(action.item); else this.carried.delete(action.item); this.note('note', `${action.item} ${action.value ? 'porté' : 'retiré'}`); break;
      case 'power': this.power = action.value; if (!action.value) this.engine.order('power-off', undefined, undefined, this.time); this.note('note', action.value ? 'alimentation rétablie' : 'perte d’alimentation'); break;
      case 'wait': this.advance(action.seconds); break;
    }
    // What the reactions answer at once (a message sent back) arrives with the next tick.
    this.tick();
  }

  /** One tick of 1/30 s: Automatiser, then the terminal hears what was sent, then its timers. */
  tick() {
    this.time += TICK;
    this.reactions?.step(this.time, TICK);
    const messages = this.pendingTerminal;
    this.pendingTerminal = [];
    for (const message of messages) if (this.engine.listens.has(message)) this.engine.receive({ kind: 'message', message }, this.time);
    this.engine.step(this.time);
  }

  advance(seconds: number) {
    if (this.paused) return;
    const ticks = Math.round(seconds / TICK);
    for (let i = 0; i < ticks; i++) this.tick();
  }

  /** Runs until something the terminal shows changes (or a minute passes): « événement suivant ». */
  /** Runs until the terminal changes (a timer, a confirmation, an expiry…), a minute at most: the time then, or undefined. */
  nextEvent(): number | undefined {
    const revision = this.engine.revision;
    for (let i = 0; i < 1800 && this.engine.revision === revision; i++) this.tick();
    return this.engine.revision === revision ? undefined : this.time;
  }

  /** A state to come back to (§ 14 « Sauvegarder un état de test »). */
  save(): SimSave {
    return {
      engine: this.engine.snapshot(), values: Object.fromEntries(this.values), carried: [...this.carried], power: this.power, time: this.time,
      globals: Object.fromEntries(this.globals), reactions: this.reactions?.snapshot(),
    };
  }

  load(save: SimSave) {
    this.engine.restore(save.engine);
    this.values.clear();
    for (const [id, value] of Object.entries(save.values)) this.values.set(id, value);
    this.carried.clear();
    for (const id of save.carried) this.carried.add(id);
    this.globals.clear();
    for (const [id, value] of Object.entries(save.globals)) this.globals.set(id, value);
    this.power = save.power;
    this.time = save.time;
    if (save.reactions) this.reactions?.restore(save.reactions);
  }
}

export interface SimSave {
  readonly engine: TerminalState;
  readonly values: Record<string, Signal>;
  readonly carried: string[];
  readonly power: boolean;
  readonly time: number;
  readonly globals: Record<string, VariableValue>;
  readonly reactions?: ReturnType<Reactions['snapshot']> | undefined;
}

/** A simulator in the same state, after replaying `actions` (a dialogue edited, the test again: § 14). */
export function replaySimulation(room: SimRoom, program: TerminalProgram, actions: readonly SimAction[], setup?: SimSetup) {
  const simulator = new TerminalSimulator(room, program, setup);
  for (const action of actions) simulator.act(action);
  return simulator;
}

// ---- Scenarios ------------------------------------------------------------------------------------

export interface ScenarioResult {
  readonly scenario: string;
  readonly pass: boolean;
  readonly steps: readonly { readonly index: number; readonly step: ScenarioStep; readonly ok: boolean; readonly detail?: string }[];
  readonly simulator: TerminalSimulator;
}

/**
 * Plays a scenario on a fresh simulator: every action, and after each, the expectations that
 * follow it. Text is looked for in the lines said since the last action (normalized: case and
 * accents do not count), messages in what the terminal sent since the last action.
 */
export function runScenario(room: SimRoom, scenario: TerminalScenario): ScenarioResult {
  const program = room.terminals?.find(item => item.id === scenario.terminal);
  if (!program) throw new Error(`Terminal absent : ${scenario.terminal}`);
  const simulator = new TerminalSimulator(room, program, scenario.setup);
  const steps: { index: number; step: ScenarioStep; ok: boolean; detail?: string }[] = [];
  let linesFrom = 0;
  let sentFrom = 0;
  const said = () => simulator.lines.filter(line => line.n > linesFrom && line.from !== 'player').map(line => line.text).join('\n');
  scenario.steps.forEach((step, index) => {
    const check = (ok: boolean, detail: string) => steps.push({ index, step, ok, ...(ok ? {} : { detail }) });
    switch (step.do) {
      case 'expect-text': {
        const text = normalizeInput(said());
        const found = text.includes(normalizeInput(step.contains));
        check(step.not ? !found : found, step.not ? `« ${step.contains} » a été affiché` : `« ${step.contains} » attendu, affiché : ${said() || '(rien)'}`);
        break;
      }
      case 'expect-sent': {
        const found = simulator.sent.slice(sentFrom).includes(step.message);
        check(step.not ? !found : found, step.not ? `« ${step.message} » a été émis` : `« ${step.message} » attendu, émis : ${simulator.sent.slice(sentFrom).join(', ') || '(rien)'}`);
        break;
      }
      case 'expect-var': { const value = simulator.engine.variable(step.var); check(value === step.value, `variable ${step.var} = ${String(value)}`); break; }
      case 'expect-memory': { const value = simulator.value(step.memory); check(value === step.value, `mémoire ${step.memory} = ${String(value)}`); break; }
      case 'expect-mode': check(simulator.engine.mode === step.mode, `mode ${simulator.engine.mode}`); break;
      case 'expect-face': check(simulator.engine.face === step.face, `expression ${simulator.engine.face ?? 'aucune'}`); break;
      case 'expect-open': check(simulator.engine.open === step.value, `session ${simulator.engine.open ? 'ouverte' : 'fermée'}`); break;
      default: {
        linesFrom = simulator.lines.at(-1)?.n ?? 0;
        sentFrom = simulator.sent.length;
        simulator.act(step);
        steps.push({ index, step, ok: true });
      }
    }
  });
  return { scenario: scenario.id, pass: steps.every(item => item.ok), steps, simulator };
}

/** Every scenario of a terminal (or of the room). */
export function runScenarios(room: SimRoom & { readonly terminalScenarios?: readonly TerminalScenario[] | undefined }, terminal?: string) {
  return (room.terminalScenarios ?? []).filter(scenario => terminal === undefined || scenario.terminal === terminal).map(scenario => runScenario(room, scenario));
}
