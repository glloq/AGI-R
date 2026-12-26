import { CLERK_PRESS, CLERK_SECONDS, clerkExits, clerkText, exitCondition, exitLetter, isClerk, type ClerkEvent, type ClerkMechanism, type ClerkPhase } from '../content/clerk';
import type { Entity, Room } from '../content/room';
import { frontYaw } from './facing';
import { commandSource } from './reaction-state';

export interface ClerkState {
  phase: ClerkPhase;
  /** Seconds in this phase. */
  seconds: number;
  /** The file is stamped: its exits are open. Kept when R-01 walks away. */
  granted: boolean;
  /** R-01 stands in one of its exits. */
  crossing: boolean;
}
interface Exit { readonly door: Entity; readonly source: string; readonly when: string | undefined }
interface Item { readonly entity: Entity; readonly config: ClerkMechanism; readonly exits: readonly Exit[]; state: ClerkState }
export interface ClerkHost {
  input(id: string, port: string): boolean | number | undefined;
  signal(id: string): boolean | number | undefined;
  /** Where R-01 is, live. */
  readonly player: readonly number[];
  event(entity: string, event: ClerkEvent | 'stamps'): void;
}

/** Closer than this to the middle of a door, R-01 is in it; further than `LEFT`, it went through (m). */
const IN = 0.35, LEFT = 0.8;
/** The wire of an exit that asks for more than the file comes from here. */
const exitSource = (clerk: string, door: string) => commandSource(`${clerk}/${door}/exit`);

/**
 * The counters of a level (lot CLERK-1, docs/197): each sees R-01 come before it, checks its file,
 * then stamps it or turns it down. What it draws follows; nothing is decided by the animation.
 */
export class Clerks {
  private readonly items: Item[];

  /** `links` are those of the world: the wire of an exit with a condition is given its own source. */
  constructor(entities: readonly Entity[], links: Room['links'], private readonly host: ClerkHost) {
    const byId = new Map(entities.map(entity => [entity.id, entity]));
    this.items = entities.filter(isClerk).map(entity => ({
      entity, config: entity.mechanism, state: { phase: 'work', seconds: 0, granted: false, crossing: false },
      exits: clerkExits(entity.id, links).flatMap(id => {
        const door = byId.get(id);
        const when = exitCondition(entity.mechanism, id);
        return door ? [{ door, when, source: when === undefined ? entity.id : exitSource(entity.id, id) }] : [];
      }),
    }));
  }

  get count() { return this.items.length; }

  /** The wires of a level, those of the conditional exits moved to their own source. */
  static wires(entities: readonly Entity[], links: Room['links']): Room['links'] {
    const clerks = new Map(entities.filter(isClerk).map(entity => [entity.id, entity.mechanism]));
    return links.map(link => {
      const clerk = link.input === 'in' ? clerks.get(link.from) : undefined;
      return clerk && exitCondition(clerk, link.to) !== undefined ? { ...link, from: exitSource(link.from, link.to) } : link;
    });
  }

  /** Values of its outputs now: itself, then each conditional exit. */
  outputs(): (readonly [string, boolean])[] {
    return this.items.flatMap(item => [[item.entity.id, item.state.granted] as const,
      ...item.exits.filter(exit => exit.when !== undefined).map(exit => [exit.source, this.isOpen(item, exit)] as const)]);
  }

  private isOpen({ state }: Item, exit: Exit) {
    return state.granted && (exit.when === undefined || this.host.signal(exit.when) === true);
  }

  /** What the counter is doing, and what its display says. */
  show(id: string) {
    const item = this.items.find(({ entity }) => entity.id === id);
    if (!item) return undefined;
    const { phase, seconds } = item.state;
    const open = item.exits.length > 1 ? item.exits.map((exit, index) => (this.isOpen(item, exit) ? exitLetter(index) : '')).join('') : '';
    return { phase, seconds, text: clerkText(phase, seconds, item.config.code, open) };
  }

  /** R-01 stands before the counter, on its floor. */
  private sees({ entity, config }: Item) {
    const { player } = this.host;
    const yaw = frontYaw(entity), sin = Math.sin(yaw), cos = Math.cos(yaw);
    const dx = player[0]! - entity.position[0], dz = player[2]! - entity.position[2];
    const ahead = dx * sin + dz * cos - entity.size[2] / 2, aside = Math.abs(dx * cos - dz * sin);
    return ahead > -0.1 && ahead < config.range && aside < entity.size[0] / 2 + 0.2 && Math.abs(player[1]! - (entity.position[1] - entity.size[1] / 2)) < 0.8;
  }

  private distance(door: Entity) {
    const { player } = this.host;
    const gap = (axis: 0 | 2) => Math.max(0, Math.abs(player[axis]! - door.position[axis]) - door.size[axis] / 2);
    return Math.abs(player[1]! - door.position[1]) > door.size[1] / 2 + 0.6 ? Infinity : Math.hypot(gap(0), gap(2));
  }

  step(seconds: number) {
    let moved = false;
    for (const item of this.items) {
      const { state, config, entity } = item;
      const seen = this.sees(item);
      const good = this.host.input(entity.id, 'in') !== false
        && (!item.exits.length || item.exits.some(exit => exit.when === undefined || this.host.signal(exit.when) === true));
      const go = (phase: ClerkPhase) => { state.phase = phase; state.seconds = 0; moved = true; };
      state.seconds += seconds;
      const over = (phase: keyof typeof CLERK_SECONDS) => state.seconds >= CLERK_SECONDS[phase] - 1e-9;
      switch (state.phase) {
        case 'work': case 'next':
          if (seen) {
            go(state.granted ? 'open' : 'greet');
            this.host.event(entity.id, 'arrives');
          } else if (state.phase === 'next' && over('next')) go('work');
          break;
        case 'greet': if (!seen) go('work'); else if (over('greet')) go('check'); break;
        case 'check':
          if (!seen) go('work');
          else if (over('check')) {
            go(good ? 'stamp' : 'denied');
            if (!good) this.host.event(entity.id, 'denied');
          }
          break;
        case 'stamp':
          // The stamp falls whatever R-01 does.
          if (!state.granted && state.seconds >= CLERK_PRESS - 1e-9) { state.granted = true; moved = true; this.host.event(entity.id, 'stamps'); }
          if (over('stamp')) go('open');
          break;
        // Turned down: another look as soon as the file is good, else when R-01 comes back.
        case 'denied': if (!seen && over('denied')) go('work'); else if (seen && good && over('denied')) go('check'); break;
        case 'open': if (!seen) go('next'); break;
      }
      // Through an exit, then well clear of it: never shut on R-01.
      if (state.granted && item.exits.length) {
        const near = Math.min(...item.exits.filter(exit => this.isOpen(item, exit)).map(exit => this.distance(exit.door)));
        if (near < IN) state.crossing = true;
        else if (state.crossing && near > LEFT) {
          state.crossing = false;
          this.host.event(entity.id, 'passed');
          if (config.shut) { state.granted = false; go('next'); }
        }
      }
    }
    return { outputs: this.outputs(), moved };
  }

  get state(): Record<string, ClerkState> {
    return Object.fromEntries(this.items.map(({ entity, state }) => [entity.id, { ...state }]));
  }

  /** Absent in a save made before the counter was put there: it starts afresh. */
  restore(state: Readonly<Record<string, ClerkState>> = {}) {
    if (!Object.keys(state).every(id => this.items.some(item => item.entity.id === id))) return false;
    for (const item of this.items) if (state[item.entity.id]) item.state = { ...state[item.entity.id]! };
    return true;
  }
}
