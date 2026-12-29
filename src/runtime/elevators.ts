import type { Entity, Mechanism } from '../content/room';

type Lift = Extract<Mechanism, { type: 'elevator' }>;

export interface ElevatorState {
  /** Current height above the authored position, in metres (0 … travel). */
  offset: number;
  /** -1 going down, 0 waiting, 1 going up (cycle and auto modes). */
  direction: -1 | 0 | 1;
  /** Seconds left before leaving a stop. */
  wait: number;
  /** The stop called from its panel (lot ESC-3, auto mode), as a height over the bottom. */
  goal?: number;
  /** Way it was going when it stopped between the ends (cycle mode with stops). */
  heading?: -1 | 1;
  /** Seconds its landing doors have been shut before it leaves a floor (lot ASC-1). */
  closing?: number;
  /** Seconds its doors have stood open at the floor where it waits (lot ASC-3, `doorTime`). */
  opened?: number;
}

/** How long a lift with landing doors waits, doors shut, before it leaves a floor (s, lot ASC-1). */
export const DOORS_CLOSE = 1.2;

export interface ElevatorContext {
  /** Signal-mode input (`in` port). */
  input(id: string): boolean;
  /** Robot standing on the platform (auto mode). */
  rider(entity: Entity): boolean;
  /** True when moving the platform to `offset` would hit the robot or another solid. */
  blocked(entity: Entity, offset: number): boolean;
  /** Called once the platform moved by `delta` (carries what rests on it). */
  moved?(entity: Entity, delta: number): void;
  /** Its landing doors all shut (lot ASC-1): absent, a lift never waits for them. */
  shut?(entity: Entity): boolean;
}

/**
 * Vertical platforms. The state is three numbers per lift; everything else is derived. Movement
 * is kinematic and stops (never pushes) when the robot or a solid is in the way.
 */
export class Elevators {
  private readonly lifts: { entity: Entity; config: Lift; state: ElevatorState }[];
  /** The « présent » lamps (ASC-3): lit while the cabin is at their floor, its doors shut or not. */
  private readonly lamps: ReadonlySet<string>;

  constructor(entities: readonly Entity[]) {
    this.lamps = new Set(entities.flatMap(entity => (entity.mechanism?.type === 'lamp' ? [entity.id] : [])));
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

  /** The same by the lift's id. */
  offsetOf(id: string) {
    return this.lifts.find(lift => lift.entity.id === id)?.state.offset;
  }

  /** Whether it waits, sent nowhere (docs/232: a mobile robot may call it, or get on). */
  idle(id: string) {
    const state = this.lifts.find(lift => lift.entity.id === id)?.state;
    return state?.direction === 0 && state.goal === undefined;
  }

  /** The heights it stops at (lot ESC-3): the bottom, its stops, the top. */
  points(entity: Entity): number[] {
    const lift = this.lifts.find(item => item.entity === entity);
    return lift ? stopsOf(lift.config) : [];
  }

  /**
   * Calls an auto lift to one of its stops (lot ESC-3: a floor of its panel); false when it has no
   * such stop, or does not answer calls (signal, cycle).
   */
  call(id: string, offset: number) {
    const lift = this.lifts.find(item => item.entity.id === id);
    if (!lift || lift.config.mode !== 'auto') return false;
    const point = stopsOf(lift.config).find(value => Math.abs(value - offset) < 1e-6);
    if (point === undefined) return false;
    // Already there: its doors stay open a while longer (its pause starts again).
    if (Math.abs(point - lift.state.offset) < 1e-6 && lift.state.direction === 0) {
      lift.state.wait = lift.config.dwell;
      // ASC-3: doors shut by their timer open again, as a real lift called at its floor.
      if (lift.state.opened !== undefined) lift.state.opened = 0;
      return true;
    }
    lift.state.goal = point;
    lift.state.direction = point > lift.state.offset ? 1 : point < lift.state.offset ? -1 : 0;
    lift.state.wait = 0;
    return true;
  }

  /**
   * What each floor shows of the cabin (lot ASC-1): the doors and lamps of a landing are on while
   * the cabin waits at that floor, not called elsewhere; off as soon as it is. With `doorTime` (lot
   * ASC-3) the doors close by themselves after that time; the lamp, the doors and the cabin's door
   * go together (the lamp then says only that the cabin is there: lit while its doors are open).
   */
  landings(): (readonly [string, boolean])[] {
    // The cabin's own doors are on every floor's list (ASC-2): open where it waits, whichever floor.
    const all = new Map<string, boolean>();
    for (const [id, here] of this.lifts.flatMap(({ config, state }) => {
      if (!config.landings?.length) return [];
      const points = stopsOf(config);
      const waiting = state.direction === 0 && state.goal === undefined;
      const shut = doorsTimedOut(config, state);
      return config.landings.flatMap((ids, index) => {
        const point = points[index];
        const here = waiting && point !== undefined && Math.abs(point - state.offset) < 1e-6;
        return ids.map(id => [id, here && (!shut || this.lamps.has(id))] as const);
      });
    })) all.set(id, (all.get(id) ?? false) || here);
    return [...all];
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
      // ASC-3: the time its doors have stood open at this floor, counted while it waits there.
      if (config.doorTime !== undefined) {
        const still = state.direction === 0 && state.goal === undefined && stopsOf(config).some(point => Math.abs(point - state.offset) < 1e-6);
        if (still) state.opened = (state.opened ?? 0) + seconds;
        else delete state.opened;
      }
      const target = this.target(lift, seconds, context);
      if (target === undefined || Math.abs(target - state.offset) < 1e-9) continue;
      // Lot ASC-1: at a floor, it leaves once its landing doors are shut and have had time to close.
      if (config.landings?.length && context.shut && stopsOf(config).some(point => Math.abs(point - state.offset) < 1e-6)) {
        state.closing = context.shut(entity) ? (state.closing ?? 0) + seconds : 0;
        if (state.closing < DOORS_CLOSE - 1e-9) continue;
      }
      delete state.closing;
      const step = Math.sign(target - state.offset) * Math.min(Math.abs(target - state.offset), config.speed * seconds);
      const next = state.offset + step;
      if (context.blocked(entity, next)) continue;
      const before = state.offset;
      state.offset = Math.abs(next - target) < 1e-9 ? target : next;
      context.moved?.(entity, state.offset - before);
      if (state.offset === target && config.mode !== 'signal') {
        if (state.direction) state.heading = state.direction;
        state.direction = 0;
        state.wait = config.dwell;
        if (state.goal === target) delete state.goal;
      }
      moved = true;
    }
    return moved;
  }

  private target({ entity, config, state }: (typeof this.lifts)[number], seconds: number, context: ElevatorContext) {
    if (config.mode === 'signal') return context.input(entity.id) ? config.travel : 0;
    // Stops, landing buttons or a floor called from the panel: the lift of several floors (ESC-3, ESC-4).
    if (config.stops?.length || config.calls?.length || state.goal !== undefined) return this.multiStop({ entity, config, state }, seconds, context);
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

  /**
   * A lift with stops between its ends (lot ESC-3). `cycle`: from stop to stop, waiting at each,
   * turning back at the ends. `auto`: to the stop called; else, ridden, up to the top; left alone
   * away from the bottom, back down to it after its pause.
   */
  private multiStop({ entity, config, state }: (typeof this.lifts)[number], seconds: number, context: ElevatorContext) {
    const points = stopsOf(config);
    const next = (way: -1 | 1) => (way > 0 ? points.find(value => value > state.offset + 1e-9) : [...points].reverse().find(value => value < state.offset - 1e-9));
    if (config.mode === 'auto') {
      if (state.goal !== undefined) return state.goal;
      if (state.direction !== 0) return state.direction > 0 ? config.travel : 0;
      const atBottom = state.offset <= 1e-9;
      const riding = context.rider(entity);
      // A cabin with landing doors (lot ASC-1) goes where its panel sends it, as a real one.
      if (riding && state.offset < config.travel - 1e-9 && atBottom && !config.landings?.length) {
        state.direction = 1;
        return config.travel;
      }
      if (riding) {
        state.wait = config.dwell;
        return undefined;
      }
      // With landing buttons (ESC-4) it waits where it was left: it is called back from any floor.
      if (atBottom || config.calls?.some(Boolean)) return undefined;
      state.wait = Math.max(0, state.wait - seconds);
      if (state.wait > 0) return undefined;
      state.direction = -1;
      return 0;
    }
    if (state.direction !== 0) return next(state.direction) ?? state.offset;
    state.wait = Math.max(0, state.wait - seconds);
    if (state.wait > 0) return undefined;
    const atTop = state.offset >= config.travel - 1e-9;
    const way: -1 | 1 = atTop ? -1 : state.offset <= 1e-9 ? 1 : state.heading ?? 1;
    state.direction = way;
    return next(way);
  }
}

/** Its doors closed by their timer (lot ASC-3). */
const doorsTimedOut = (config: Lift, state: ElevatorState) => config.doorTime !== undefined && (state.opened ?? 0) >= config.doorTime - 1e-9;

/** The heights a lift stops at, bottom and top included, in order. */
export function stopsOf(config: Lift): number[] {
  return [0, ...(config.stops ?? []).filter(value => value > 1e-6 && value < config.travel - 1e-6), config.travel].sort((a, b) => a - b);
}
