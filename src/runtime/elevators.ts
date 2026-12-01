import type { Entity, Mechanism } from '../content/room';

type Lift = Extract<Mechanism, { type: 'elevator' }>;

export interface ElevatorState {
  /** Current height above the authored position, in metres (0 … travel). */
  offset: number;
  /** -1 going down, 0 waiting, 1 going up (cycle and auto modes). */
  direction: -1 | 0 | 1;
  /** Seconds left before leaving a stop. */
  wait: number;
}

export interface ElevatorContext {
  /** Signal-mode input (`in` port). */
  input(id: string): boolean;
  /** Robot standing on the platform (auto mode). */
  rider(entity: Entity): boolean;
  /** True when moving the platform to `offset` would hit the robot or another solid. */
  blocked(entity: Entity, offset: number): boolean;
  /** Called once the platform moved by `delta` (carries what rests on it). */
  moved?(entity: Entity, delta: number): void;
}

/**
 * Vertical platforms. The state is three numbers per lift; everything else is derived. Movement
 * is kinematic and stops (never pushes) when the robot or a solid is in the way.
 */
export class Elevators {
  private readonly lifts: { entity: Entity; config: Lift; state: ElevatorState }[];

  constructor(entities: readonly Entity[]) {
    this.lifts = entities.flatMap(entity => entity.mechanism?.type === 'elevator'
      ? [{ entity, config: entity.mechanism, state: { offset: 0, direction: 0 as const, wait: entity.mechanism.dwell } }]
      : []);
  }

  get count() {
    return this.lifts.length;
  }

  offset(entity: Entity) {
    return this.lifts.find(lift => lift.entity === entity)?.state.offset;
  }

  atTop() {
    return this.lifts.map(({ entity, config, state }) => [entity.id, state.offset >= config.travel - 1e-6] as const);
  }

  get state(): Record<string, ElevatorState> {
    return Object.fromEntries(this.lifts.map(({ entity, state }) => [entity.id, { ...state }]));
  }

  restore(state: Record<string, ElevatorState>) {
    const ids = Object.keys(state);
    if (ids.length !== this.lifts.length) return ids.length === 0;
    for (const lift of this.lifts) {
      const saved = state[lift.entity.id];
      if (!saved || saved.offset < -1e-9 || saved.offset > lift.config.travel + 1e-9 || saved.wait < 0) return false;
    }
    for (const lift of this.lifts) lift.state = { ...state[lift.entity.id]! };
    return true;
  }

  /** Advances every lift by one tick; returns true when one of them moved. */
  advance(seconds: number, context: ElevatorContext) {
    let moved = false;
    for (const lift of this.lifts) {
      const { entity, config, state } = lift;
      const target = this.target(lift, seconds, context);
      if (target === undefined || Math.abs(target - state.offset) < 1e-9) continue;
      const step = Math.sign(target - state.offset) * Math.min(Math.abs(target - state.offset), config.speed * seconds);
      const next = state.offset + step;
      if (context.blocked(entity, next)) continue;
      const before = state.offset;
      state.offset = Math.abs(next - target) < 1e-9 ? target : next;
      context.moved?.(entity, state.offset - before);
      if (state.offset === target && config.mode !== 'signal') {
        state.direction = 0;
        state.wait = config.dwell;
      }
      moved = true;
    }
    return moved;
  }

  private target({ entity, config, state }: (typeof this.lifts)[number], seconds: number, context: ElevatorContext) {
    if (config.mode === 'signal') return context.input(entity.id) ? config.travel : 0;
    if (state.direction !== 0) return state.direction > 0 ? config.travel : 0;
    const atTop = state.offset >= config.travel - 1e-9;
    if (config.mode === 'auto') {
      const riding = context.rider(entity);
      if (!atTop && riding) {
        state.direction = 1;
        return config.travel;
      }
      if (atTop && !riding) {
        state.wait = Math.max(0, state.wait - seconds);
        if (state.wait > 0) return undefined;
        state.direction = -1;
        return 0;
      }
      if (atTop) state.wait = config.dwell;
      return undefined;
    }
    // Cycle: wait at each end, then travel to the other one.
    state.wait = Math.max(0, state.wait - seconds);
    if (state.wait > 0) return undefined;
    state.direction = atTop ? -1 : 1;
    return atTop ? 0 : config.travel;
  }
}
