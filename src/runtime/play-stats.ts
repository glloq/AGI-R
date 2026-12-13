import type { StatId } from '../content/play-stats';

type Vec3 = readonly [number, number, number];

/** What the statistics read of the world each tick (all already known to it). */
export interface StatsSource {
  readonly player: Vec3;
  /** Seconds of play. */
  readonly time: number;
  /** Vertical speed (0 on the ground). */
  readonly fall: number;
  /** Battery left, 0 to 1 (1 without battery rule). */
  readonly battery: number;
  readonly boosting: boolean;
  readonly holding: boolean;
  readonly objectives: number;
  readonly room: string | undefined;
  readonly ziaMessages: number;
}

/** A drop counted from this height (m); a high one from this one. */
const DROP = 0.5;
const HIGH_DROP = 2;
/** A move longer than this in one tick is a teleport or a respawn, not driving (m). */
const TELEPORT = 1;

/** Where the robot and the counters stood at the last tick: [x, z, battery, boosting, holding, rising]. */
type Track = [number, number, number, number, number, number];

export interface PlayStatsState {
  values: Partial<Record<StatId, number>>;
  rooms: string[];
  /** The last tick seen (saved: a replay from a snapshot counts the same). */
  track?: Track | undefined;
  /** Highest point of the current flight (m). */
  peak?: number | undefined;
}

/**
 * The statistics of the play (lot Z-12): counted from the world's state each tick, deterministic,
 * saved with the world. Events the state does not show (a jump, a shock, a fall into a pit, an
 * object actioned, a photo, an answer to ZIA) are added by the world where they happen.
 */
export class PlayStats {
  state: PlayStatsState = { values: {}, rooms: [] };

  constructor(private readonly recorded: ReadonlySet<StatId>) {}

  add(id: StatId, amount = 1) {
    if (!this.recorded.has(id) || amount === 0) return;
    this.state.values[id] = (this.state.values[id] ?? 0) + amount;
  }

  private max(id: StatId, value: number) {
    if (this.recorded.has(id) && value > (this.state.values[id] ?? 0)) this.state.values[id] = value;
  }

  value(id: StatId) {
    return this.state.values[id] ?? 0;
  }

  observe(world: StatsSource) {
    const [x, y, z] = world.player;
    const last = this.state.track;
    let rising = false;
    if (last) {
      const [lx, lz, battery, boosting, holding, rose] = last;
      const way = Math.hypot(x - lx, z - lz);
      if (way < TELEPORT) this.add('distance', way);
      const change = world.battery - battery;
      if (change < 0) this.add('battery-used', -change * 100);
      rising = change > 1e-9;
      if (rising && !rose) this.add('charges');
      if (world.boosting && !boosting) this.add('lamp-boosts');
      if (world.holding && !holding) this.add('pickups');
    }
    this.state.track = [x, z, world.battery, world.boosting ? 1 : 0, world.holding ? 1 : 0, rising ? 1 : 0];
    // A flight: its highest point, then the drop when it lands.
    if (world.fall !== 0) this.state.peak = Math.max(this.state.peak ?? y, y);
    else if (this.state.peak !== undefined) {
      const drop = this.state.peak - y;
      delete this.state.peak;
      if (drop >= DROP) this.add('drops');
      if (drop >= HIGH_DROP) this.add('high-drops');
      this.max('drop-max', drop);
    }
    if (this.recorded.has('time')) this.state.values.time = world.time;
    this.max('objectives', world.objectives);
    this.max('zia-messages', world.ziaMessages);
    if (world.room && !this.state.rooms.includes(world.room)) {
      this.state.rooms.push(world.room);
      this.max('rooms', this.state.rooms.length);
    }
  }

  snapshot(): PlayStatsState | undefined {
    const state = this.state;
    if (!Object.keys(state.values).length && !state.rooms.length && !state.track) return undefined;
    return { values: { ...state.values }, rooms: [...state.rooms], ...(state.track ? { track: [...state.track] as Track } : {}), ...(state.peak !== undefined ? { peak: state.peak } : {}) };
  }

  restore(state: PlayStatsState | undefined) {
    this.state = state ? { values: { ...state.values }, rooms: [...state.rooms], ...(state.track ? { track: [...state.track] as Track } : {}), ...(state.peak !== undefined ? { peak: state.peak } : {}) } : { values: {}, rooms: [] };
  }
}
