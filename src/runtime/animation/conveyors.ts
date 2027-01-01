import type { Entity, Mechanism } from '../../content/room';

type Belt = Extract<Mechanism, { type: 'conveyor' }>;
type Signal = boolean | number;

export interface ConveyorState {
  /** Current belt speed in m/s (signed along the belt axis). */
  speed: number;
  /** Distance the belt has run, in metres (the view scrolls its texture by it). */
  travel: number;
  /** The way a belt that goes both ways (`twoWay`) took last, along its axis. */
  way?: 1 | -1;
}

export interface ConveyorContext {
  /** Value reaching an input port, undefined when nothing is linked to it. */
  input(id: string, port: string): Signal | undefined;
  /** Carries what stands on the belt by (dx, dz); true when something is on it. */
  carry(entity: Entity, dx: number, dz: number): boolean;
  /** Whether R-01 is within `distance` of the belt (round its box). */
  near(entity: Entity, distance: number): boolean;
  /** Which end of the belt R-01 stands beyond along `axis` (−1 or 1), or 0 while it is over it, even in part. */
  beyond(entity: Entity, axis: 'x' | 'z'): -1 | 0 | 1;
}

interface BeltRun {
  readonly entity: Entity;
  readonly config: Belt;
  state: ConveyorState;
  /** The belt whose commands it obeys (TAPIS-4), and the way it runs when that one's speed is positive. */
  lead?: BeltRun;
  way: 1 | -1;
}

const signOf = (value: number) => (value < 0 ? -1 : 1);

/**
 * Functional conveyors: a belt has a speed that follows its command with a fixed acceleration,
 * and carries what stands on its top face. Two numbers of state per belt; no general physics.
 */
export class Conveyors {
  private readonly belts: BeltRun[];

  constructor(entities: readonly Entity[]) {
    this.belts = entities.flatMap(entity => (entity.mechanism?.type === 'conveyor' ? [{ entity, config: entity.mechanism, state: { speed: 0, travel: 0 }, way: 1 as const }] : []));
    for (const belt of this.belts) {
      const lead = belt.config.lead === undefined ? undefined : this.belts.find(item => item !== belt && item.entity.id === belt.config.lead);
      if (!lead) continue;
      belt.lead = lead;
      belt.way = signOf(belt.config.speed) === signOf(lead.config.speed) ? 1 : -1;
    }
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
    for (const belt of this.belts) {
      const { entity, state } = belt;
      const lead = belt.lead;
      // TAPIS-4: the pieces of a line obey its first one; a wire of their own comes before it.
      const input = (port: string) => context.input(entity.id, port) ?? (lead && context.input(lead.entity.id, port));
      const config = lead?.config ?? belt.config;
      const command = input('in');
      // A belt that starts as R-01 comes near (`approach`) runs only while it is there.
      const run = (command === undefined ? config.on : command === true) && (config.approach === undefined || this.nearLine(lead ?? belt, config.approach, context));
      const own = context.input(entity.id, 'speed');
      const asked = own ?? (lead && context.input(lead.entity.id, 'speed'));
      const nominal = typeof asked === 'number' ? Math.max(-3, Math.min(3, asked)) * (own === undefined ? belt.way : 1) : belt.config.speed;
      // Both ways (docs/252): away from the end R-01 stands at; the way it took holds while R-01 rides it.
      if (belt.config.twoWay && run) {
        const end = context.beyond(entity, belt.config.axis);
        if (end) state.way = end === 1 ? -1 : 1;
      }
      const target = run ? (state.way ? Math.abs(nominal) * state.way : nominal) * (input('reverse') === true ? -1 : 1) : 0;
      const change = config.acceleration * seconds;
      state.speed = Math.abs(target - state.speed) <= change ? target : state.speed + Math.sign(target - state.speed) * change;
      const distance = state.speed * seconds;
      if (distance !== 0) {
        // The scroll wraps so the number stays small over a long session (the texture repeats anyway).
        state.travel = (state.travel + distance) % 1024;
        ran = true;
      }
      const { axis } = belt.config;
      outputs.push([entity.id, context.carry(entity, axis === 'x' ? distance : 0, axis === 'z' ? distance : 0)]);
    }
    // The first belt of a line says whether something is anywhere on the line.
    const loaded = new Set(this.belts.flatMap((belt, index) => (belt.lead && outputs[index]![1] ? [belt.lead.entity.id] : [])));
    return { outputs: loaded.size ? outputs.map(output => (loaded.has(output[0]) ? [output[0], true] as const : output)) : outputs, ran };
  }

  /** Whether R-01 is near any belt of the line `lead` commands. */
  private nearLine(lead: BeltRun, distance: number, context: ConveyorContext) {
    return this.belts.some(belt => (belt === lead || belt.lead === lead) && context.near(belt.entity, distance));
  }
}
