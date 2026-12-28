import type { Entity, Mechanism } from '../content/room';

type AiConsole = Extract<Mechanism, { type: 'ai-console' }>;

/** Durable state of one AGI-R console: power and the floppy in its slot (times in world seconds). */
export interface ConsoleState {
  power: boolean;
  disk: string | null;
  poweredAt: number;
  diskAt: number;
}

/**
 * Power and floppy slot of every AGI-R console. One floppy per slot; a floppy is either in the
 * inventory, in one slot, or in the room, never in two places (World moves it atomically).
 */
export class Consoles {
  private readonly states = new Map<string, ConsoleState>();
  private readonly configs = new Map<string, AiConsole>();

  constructor(entities: readonly Entity[]) {
    for (const entity of entities) {
      if (entity.mechanism?.type !== 'ai-console') continue;
      this.configs.set(entity.id, entity.mechanism);
      this.states.set(entity.id, { power: entity.mechanism.power, disk: null, poweredAt: -Infinity, diskAt: -Infinity });
    }
  }

  get any() { return this.states.size > 0; }

  get(id: string): Readonly<ConsoleState> | undefined {
    return this.states.get(id);
  }

  /** The console holding this floppy, if any. */
  holding(disk: string) {
    for (const [id, state] of this.states) if (state.disk === disk) return id;
    return undefined;
  }

  /** Output: powered with an accepted floppy inside. */
  output(id: string) {
    const state = this.states.get(id);
    return Boolean(state?.power && state.disk && this.configs.get(id)?.accepts.includes(state.disk));
  }

  /** Applies a change and returns how to undo it (World rolls back a refused output). */
  change(id: string, next: Partial<ConsoleState>) {
    const state = this.states.get(id)!;
    const before = { ...state };
    Object.assign(state, next);
    return () => Object.assign(state, before);
  }

  get state(): Record<string, ConsoleState> {
    return Object.fromEntries([...this.states].map(([id, state]) => [id, {
      ...state, poweredAt: Number.isFinite(state.poweredAt) ? state.poweredAt : -1, diskAt: Number.isFinite(state.diskAt) ? state.diskAt : -1,
    }]));
  }

  /** Restores every console; rejects unknown consoles and a floppy in two slots. */
  restore(state: Record<string, ConsoleState>, isDisk: (id: string) => boolean) {
    const disks = Object.values(state).flatMap(entry => entry.disk ? [entry.disk] : []);
    if (!Object.keys(state).every(id => this.states.has(id)) || !disks.every(isDisk) || new Set(disks).size !== disks.length) return false;
    for (const [id, entry] of Object.entries(state)) {
      this.states.set(id, { ...entry, poweredAt: entry.poweredAt < 0 ? -Infinity : entry.poweredAt, diskAt: entry.diskAt < 0 ? -Infinity : entry.diskAt });
    }
    return true;
  }
}
