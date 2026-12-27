import { COMPANION_GESTURES, type Companion, type CompanionEvent, type CompanionGesture } from '../content/companion';
import type { Entity } from '../content/room';

export interface CompanionState {
  /** R-01 is near. */
  near: boolean;
  /** R-01 stands in its way. */
  held: boolean;
  /** The gesture asked by a reaction. */
  asked?: { gesture: CompanionGesture; seconds: number; lasts: number } | undefined;
}
interface Item { readonly entity: Entity; readonly config: Companion; state: CompanionState; /** Seconds since its route was last stopped by R-01. */ free: number }
export interface CompanionHost {
  /** Where R-01 is, live. */
  readonly player: readonly number[];
  locate(entity: Entity): readonly number[];
  event(entity: string, event: CompanionEvent): void;
}

/** R-01 is gone once it is this much further than where it was seen (m): it does not come and go on the line. */
const MARGIN = 0.25;
/** How long the way must be clear before R-01 is said to stop it again (s). */
const CLEAR = 1;

/** The quadrupeds that mind R-01 (lot CHIEN-1, docs/201). What they draw follows; it decides nothing. */
export class Companions {
  private readonly items: ReadonlyMap<string, Item>;

  constructor(entities: readonly Entity[], private readonly host: CompanionHost) {
    this.items = new Map(entities.flatMap(entity => (entity.companion ? [[entity.id, { entity, config: entity.companion, state: { near: false, held: false }, free: CLEAR }]] : [])));
  }

  /** What it does now, for its picture. */
  show(id: string) {
    const item = this.items.get(id);
    if (!item) return undefined;
    const { near, asked } = item.state;
    return { watch: near && item.config.watch === true, ...(asked ? { gesture: { id: asked.gesture, seconds: asked.seconds, lasts: asked.lasts } } : {}) };
  }

  order(id: string, gesture: CompanionGesture, seconds?: number) {
    const item = this.items.get(id);
    if (!item) return false;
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
      const at = this.host.locate(entity);
      const away = Math.hypot(player[0]! - at[0]!, player[2]! - at[2]!), level = Math.abs(player[1]! - (at[1]! - entity.size[1] / 2)) < 0.8;
      const near = level && away < config.range + (state.near ? MARGIN : 0);
      if (near !== state.near) {
        state.near = near;
        moved = true;
        this.host.event(entity.id, near ? 'arrives' : 'leaves');
      }
      item.free += seconds;
      if (state.held && item.free > CLEAR) state.held = false;
      if (state.asked) {
        moved = true;
        if ((state.asked.seconds += seconds) >= state.asked.lasts - 1e-9) delete state.asked;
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
    }
    return true;
  }
}
