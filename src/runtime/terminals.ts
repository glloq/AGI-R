import type { EventBus } from '../core/bus';
import type { TerminalOp } from '../content/reactions';
import type { TerminalProgram } from '../content/terminals';
import type { TerminalsState } from './terminals-state';
import { TerminalEngine, type TerminalHost } from './terminal-engine';
import type { WorldEvent } from './world-events';

type Signal = boolean | number;

/**
 * The programmable terminals of one room (docs/47). Made only when the room has programs: a room
 * without any pays nothing. It listens to the world's bus for the messages and signals its
 * programs name (one filtered subscription, released by {@link Terminals.dispose}), keeps them for
 * the next tick, and steps only the terminals that wait for time.
 */
export class Terminals {
  readonly engines: ReadonlyMap<string, TerminalEngine>;
  private readonly byEntity = new Map<string, TerminalEngine>();
  private inbox: WorldEvent[] = [];
  private readonly last = new Map<string, Signal | undefined>();
  private readonly messages = new Set<string>();
  private readonly signals = new Set<string>();
  private readonly release: () => void;
  /** Power of the `terminal` entities (an AGI-R console keeps its own). */
  readonly powers = new Map<string, boolean>();

  constructor(programs: readonly TerminalProgram[], host: (program: TerminalProgram) => TerminalHost, private readonly bus: EventBus<WorldEvent>, read: (id: string) => Signal | undefined) {
    const engines = new Map<string, TerminalEngine>();
    for (const program of programs) {
      const engine = new TerminalEngine(program, host(program));
      engines.set(program.id, engine);
      this.byEntity.set(program.entity, engine);
      for (const message of engine.listens) this.messages.add(message);
      for (const entity of engine.entities) this.signals.add(entity);
    }
    this.engines = engines;
    for (const id of this.signals) this.last.set(id, read(id));
    this.release = bus.subscribe(event => this.inbox.push(event), {
      owner: 'terminals',
      filter: event => (event.kind === 'message' && this.messages.has(event.message)) || (event.kind === 'signal' && this.signals.has(event.entity)),
    });
  }

  of(entity: string) {
    return this.byEntity.get(entity);
  }

  get(id: string) {
    return this.engines.get(id);
  }

  /** The events of the last tick, then the timers of the terminals that wait. */
  step(time: number) {
    if (this.inbox.length) {
      const events = this.inbox;
      this.inbox = [];
      for (const event of events) {
        if (event.kind === 'message') {
          for (const engine of this.engines.values()) {
            // A terminal does not hear its own messages (no echo loop).
            if (event.source !== `terminal:${engine.program.id}` && engine.listens.has(event.message)) engine.receive({ kind: 'message', message: event.message }, time);
          }
        } else if (event.kind === 'signal') {
          const before = this.last.get(event.entity);
          this.last.set(event.entity, event.value);
          for (const engine of this.engines.values()) if (engine.entities.has(event.entity)) engine.receive({ kind: 'signal', entity: event.entity, value: event.value, before }, time);
        }
      }
    }
    for (const engine of this.engines.values()) if (engine.busy) engine.step(time);
  }

  order(order: { terminal: string; op: TerminalOp; target?: string | undefined; text?: string | undefined }, time: number) {
    this.engines.get(order.terminal)?.order(order.op, order.target, order.text, time);
  }

  /** Closes every open session (the room is left). */
  disconnectAll(time: number) {
    for (const engine of this.engines.values()) if (engine.open) engine.disconnect(time);
  }

  get revision() {
    let revision = 0;
    for (const engine of this.engines.values()) revision += engine.revision;
    return revision;
  }

  snapshot(): TerminalsState {
    return {
      engines: Object.fromEntries([...this.engines].map(([id, engine]) => [id, engine.snapshot()])),
      powers: Object.fromEntries(this.powers),
      inbox: this.inbox.filter((event): event is Extract<WorldEvent, { kind: 'message' | 'signal' }> => event.kind !== 'terminal').map(event => ({ ...event })),
    };
  }

  restore(state: TerminalsState, read: (id: string) => Signal | undefined): boolean {
    if (!Object.keys(state.engines).every(id => this.engines.has(id))) return false;
    for (const [id, saved] of Object.entries(state.engines)) if (!this.engines.get(id)!.restore(saved)) return false;
    for (const [id, on] of Object.entries(state.powers)) this.powers.set(id, on);
    this.inbox = state.inbox.map(event => ({ ...event }));
    for (const id of this.signals) this.last.set(id, read(id));
    return true;
  }

  /** Releases the bus subscription (the room is unloaded): nothing of the terminals stays subscribed. */
  dispose() {
    this.release();
    this.bus.release('terminals');
  }
}

// The schema of the saved state stays apart (`terminals-state.ts`): a save is read without the engine.
export { terminalsStateSchema, type GameVariables, type TerminalsState } from './terminals-state';
