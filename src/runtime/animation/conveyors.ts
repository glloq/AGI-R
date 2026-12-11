import type { Entity, Mechanism } from '../../content/room';

type Belt = Extract<Mechanism, { type: 'conveyor' }>;
type Signal = boolean | number;

export interface ConveyorState {
  /** Current belt speed in m/s (signed along the belt axis). */
  speed: number;
  /** Distance the belt has run, in metres (the view scrolls its texture by it). */
  travel: number;
}

export interface ConveyorContext {
  /** Value reaching an input port, undefined when nothing is linked to it. */
  input(id: string, port: string): Signal | undefined;
  /** Carries what stands on the belt by (dx, dz); true when something is on it. */
  carry(entity: Entity, dx: number, dz: number): boolean;
  /** Whether R-01 is within `distance` of the belt (round its box). */
  near(entity: Entity, distance: number): boolean;
}

/**
 * Functional conveyors: a belt has a speed that follows its command with a fixed acceleration,
 * and carries what stands on its top face. Two numbers of state per belt; no general physics.
 */
export class Conveyors {
  private readonly belts: { entity: Entity; config: Belt; state: ConveyorState }[];

  constructor(entities: readonly Entity[]) {
    this.belts = entities.flatMap(entity => (entity.mechanism?.type === 'conveyor' ? [{ entity, config: entity.mechanism, state: { speed: 0, travel: 0 } }] : []));
  }

  get count() {
    return this.belts.length;
  }

  get state(): Record<string, ConveyorState> {
    return Object.fromEntries(this.belts.map(({ entity, state }) => [entity.id, { ...state }]));
  }

  restore(state: Record<string, ConveyorState> | undefined) {
    if (!state) return true;
    if (!Object.keys(state).every(id => this.belts.some(belt => belt.entity.id === id))) return false;
    for (const belt of this.belts) {
      const saved = state[belt.entity.id];
      if (saved) belt.state = { ...saved };
    }
    return true;
  }

  /** Distance run by belt `id` (0 for anything else). */
  travel(id: string) {
    return this.belts.find(belt => belt.entity.id === id)?.state.travel ?? 0;
  }

  speed(id: string) {
    return this.belts.find(belt => belt.entity.id === id)?.state.speed ?? 0;
  }

  /** Advances every belt by one tick. Returns each belt's output (something is on it) and whether a belt ran. */
  advance(seconds: number, context: ConveyorContext) {
    const outputs: (readonly [string, boolean])[] = [];
    let ran = false;
    for (const { entity, config, state } of this.belts) {
      const command = context.input(entity.id, 'in');
      // A belt that starts as R-01 comes near (`approach`) runs only while it is there.
      const run = (command === undefined ? config.on : command === true) && (config.approach === undefined || context.near(entity, config.approach));
      const asked = context.input(entity.id, 'speed');
      const nominal = typeof asked === 'number' ? Math.max(-3, Math.min(3, asked)) : config.speed;
      const target = run ? nominal * (context.input(entity.id, 'reverse') === true ? -1 : 1) : 0;
      const change = config.acceleration * seconds;
      state.speed = Math.abs(target - state.speed) <= change ? target : state.speed + Math.sign(target - state.speed) * change;
      const distance = state.speed * seconds;
      if (distance !== 0) {
        // The scroll wraps so the number stays small over a long session (the texture repeats anyway).
        state.travel = (state.travel + distance) % 1024;
        ran = true;
      }
      outputs.push([entity.id, context.carry(entity, config.axis === 'x' ? distance : 0, config.axis === 'z' ? distance : 0)]);
    }
    return { outputs, ran };
  }
}
