import { COMPANION_GESTURES, type Companion, type CompanionEvent, type CompanionGesture } from '../content/companion';
import type { Entity } from '../content/room';

type Position = Entity['position'];

export interface CompanionState {
  /** R-01 is near. */
  near: boolean;
  /** R-01 stands in its way. */
  held: boolean;
  /** The gesture asked by a reaction. */
  asked?: { gesture: CompanionGesture; seconds: number; lasts: number; /** Thrown to its right (1) or its left (-1) by a blow of R-01. */ side?: 1 | -1 | undefined } | undefined;
}
interface Item { readonly entity: Entity; readonly config: Companion; state: CompanionState; /** Seconds since its route was last stopped by R-01. */ free: number; /** Seconds since it last saw R-01 with nothing between them. */ hidden: number }
export interface CompanionHost {
  /** Where R-01 is, live. */
  readonly player: readonly number[];
  locate(entity: Entity): readonly number[];
  /** How tall R-01 stands now (m). */
  height(): number;
  /** Whether nothing solid stands between two points, the quadruped itself left out. */
  clear(from: Position, to: Position, ignored: string): boolean;
  /** Out of action in the mode it is in: it minds nobody. */
  out(entity: Entity): boolean;
  /** R-01 made a noise near enough for it. */
  hears(entity: Entity, at: readonly number[]): boolean;
  event(entity: string, event: CompanionEvent): void;
}

/** R-01 is gone once it is this much further than where it was seen (m): it does not come and go on the line. */
const MARGIN = 0.25;
/** How long the way must be clear before R-01 is said to stop it again (s). */
const CLEAR = 1;
/** How long R-01 may go behind something before it is lost from sight (s). */
const LOST = 0.5;
/** What it takes to go down and to get up (s), less the time it lies there. */
const FALLS = 1.7;
/** Where its eyes are, over the middle of its box (share of its height). */
const EYES = 0.3;

/** The quadrupeds that mind R-01 (lot CHIEN-1, docs/201). What they draw follows; it decides nothing. */
export class Companions {
  private readonly items: ReadonlyMap<string, Item>;

  constructor(entities: readonly Entity[], private readonly host: CompanionHost) {
    this.items = new Map(entities.flatMap(entity => (entity.companion ? [[entity.id, { entity, config: entity.companion, state: { near: false, held: false }, free: CLEAR, hidden: 0 }]] : [])));
  }

  /** What it does now, for its picture. */
  show(id: string) {
    const item = this.items.get(id);
    if (!item) return undefined;
    const { near, asked } = item.state;
    return { watch: near && item.config.watch === true && !asked?.side, ...(asked ? { gesture: { id: asked.gesture, seconds: asked.seconds, lasts: asked.lasts, ...(asked.side ? { side: asked.side } : {}) } } : {}) };
  }

  /** Its eyes meet the middle of R-01, or the top of its head over a low obstacle. */
  private sees(entity: Entity, at: readonly number[]) {
    const [x, y, z] = this.host.player, height = this.host.height();
    const eyes: Position = [at[0]!, at[1]! + entity.size[1] * EYES, at[2]!];
    return [0.5, 0.95].some(share => this.host.clear(eyes, [x!, y! + height * share, z!], entity.id));
  }

  /**
   * R-01 runs into its side: it staggers, or falls and gets up (docs/238 § 9). `force`: the speed R-01
   * lost against it (m/s); `yaw`: where its front is; one met by its front or its back holds. `lasts`: how long the
   * version its author made of the movement lasts.
   */
  knocked(id: string, force: number, yaw: number, lasts: (gesture: CompanionGesture) => number | undefined) {
    const item = this.items.get(id), knock = item?.config.knock;
    if (!item || !knock || this.host.out(item.entity)) return;
    const at = this.host.locate(item.entity), x = this.host.player[0]! - at[0]!, z = this.host.player[2]! - at[2]!;
    const ahead = x * Math.sin(yaw) + z * Math.cos(yaw), aside = x * Math.cos(yaw) - z * Math.sin(yaw);
    if (Math.abs(ahead) >= Math.abs(aside)) return;
    // From its left, to its right.
    const side = aside > 0 ? 1 : -1;
    const { asked } = item.state, gesture = force >= knock.falls ? 'fall' : 'stagger';
    // On the ground already; or staggering, and no worse.
    if (asked?.side && (asked.gesture === 'fall' || gesture === 'stagger')) return;
    item.state.asked = { gesture, seconds: 0, lasts: lasts(gesture) ?? (gesture === 'fall' ? FALLS + knock.down : COMPANION_GESTURES.stagger.seconds), side };
    this.host.event(id, gesture === 'fall' ? 'falls' : 'staggers');
  }

  order(id: string, gesture: CompanionGesture, seconds?: number) {
    const item = this.items.get(id);
    if (!item) return false;
    // Knocked over, it gets up first.
    if (this.host.out(item.entity) || item.state.asked?.side) return true;
    item.state.asked = { gesture, seconds: 0, lasts: seconds ?? COMPANION_GESTURES[gesture].seconds };
    return true;
  }

  /** Whether it stays where it is: a gesture that needs its feet, or it waits for R-01. */
  stays(id: string) {
    const item = this.items.get(id);
    if (!item) return false;
    const { asked, near } = item.state;
    return (asked !== undefined && !('moves' in COMPANION_GESTURES[asked.gesture])) || (near && item.config.wait === true);
  }

  /** R-01 was in its way in this tick. */
  stopped(id: string) {
    const item = this.items.get(id);
    if (!item) return;
    item.free = 0;
    if (item.state.held) return;
    item.state.held = true;
    this.host.event(id, 'blocked');
  }

  step(seconds: number) {
    let moved = false;
    for (const item of this.items.values()) {
      const { state, config, entity } = item, { player } = this.host;
      if (this.host.out(entity)) { if (state.near || state.asked) { state.near = false; delete state.asked; moved = true; } continue; }
      const at = this.host.locate(entity);
      const away = Math.hypot(player[0]! - at[0]!, player[2]! - at[2]!), level = Math.abs(player[1]! - (at[1]! - entity.size[1] / 2)) < 0.8;
      const close = level && away < config.range + (state.near ? MARGIN : 0);
      item.hidden = close && this.sees(entity, at) ? 0 : item.hidden + seconds;
      const near = (close && (state.near ? item.hidden < LOST : item.hidden === 0)) || this.host.hears(entity, at);
      if (near !== state.near) {
        state.near = near;
        moved = true;
        this.host.event(entity.id, near ? 'arrives' : 'leaves');
      }
      item.free += seconds;
      if (state.held && item.free > CLEAR) state.held = false;
      if (state.asked) {
        moved = true;
        if ((state.asked.seconds += seconds) >= state.asked.lasts - 1e-9) {
          const rises = state.asked.side && state.asked.gesture === 'fall';
          delete state.asked;
          if (rises) this.host.event(entity.id, 'rises');
        }
      }
    }
    return moved;
  }

  snapshot(): Record<string, CompanionState> {
    return Object.fromEntries([...this.items].map(([id, { state }]) => [id, structuredClone(state)]));
  }

  /** Absent in a save made before the quadruped minded R-01: it starts afresh. */
  restore(state: Readonly<Record<string, CompanionState>> = {}) {
    if (!Object.keys(state).every(id => this.items.has(id))) return false;
    for (const [id, item] of this.items) {
      item.state = state[id] ? structuredClone(state[id]) : { near: false, held: false };
      item.free = item.state.held ? 0 : CLEAR;
      item.hidden = 0;
    }
    return true;
  }
}
