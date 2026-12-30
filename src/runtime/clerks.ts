import { CLERK_PRESS, CLERK_SECONDS, clerkExits, clerkText, exitCondition, exitLetter, isClerk, type ClerkEvent, type ClerkMechanism, type ClerkPhase } from '../content/clerk';
import { CLERK_GESTURES, type ClerkGesture } from '../content/clerk-gestures';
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
  /** R-01 presented itself (E). */
  called?: true | undefined;
  /** How many times E was pressed while it looked at the file. */
  pestered?: number | undefined;
  /** A gesture or words asked by a reaction, or its own answer to E (`own`: it ends with the phase). */
  asked?: { gesture?: ClerkGesture | undefined; text?: string | undefined; seconds: number; lasts: number; own?: true | undefined } | undefined;
}
interface Exit { readonly door: Entity; readonly source: string; readonly when: string | undefined }
interface Item { readonly entity: Entity; readonly config: ClerkMechanism; readonly exits: readonly Exit[]; state: ClerkState; /** The exits open now, the one that opened last at the end: that is the one it shows. */ opened: readonly Exit[]; /** The noise it hears now is told already. */ heard?: boolean }
export interface ClerkHost {
  input(id: string, port: string): boolean | number | undefined;
  signal(id: string): boolean | number | undefined;
  /** Where R-01 is, live. */
  readonly player: readonly number[];
  /** Out of action in the mode it is in: it sees nobody. */
  out(entity: Entity): boolean;
  /** R-01 just made a noise near enough of it (`entity.hears`, docs/238 § 8). */
  hears(entity: Entity, at: readonly number[]): boolean;
  event(entity: string, event: ClerkEvent): void;
  /** Words the player reads. */
  say(text: string): void;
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
      }), opened: [],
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

  /** The exits open now, in the order they opened (a game taken up again: those that wait for a condition last). */
  private openings(item: Item) {
    const open = item.exits.filter(exit => this.isOpen(item, exit));
    if (open.length !== item.opened.length || open.some(exit => !item.opened.includes(exit))) {
      const fresh = open.filter(exit => !item.opened.includes(exit)).reverse().sort((a, b) => Number(a.when !== undefined) - Number(b.when !== undefined));
      item.opened = [...item.opened.filter(exit => open.includes(exit)), ...fresh];
    }
    return item.opened;
  }

  /** What the counter is doing, and what its display says. */
  show(id: string) {
    const item = this.items.find(({ entity }) => entity.id === id);
    if (!item) return undefined;
    const { phase, seconds, asked } = item.state;
    const open = item.exits.length > 1 ? item.exits.map((exit, index) => (this.isOpen(item, exit) ? exitLetter(index) : '')).join('') : '';
    const exit = this.openings(item).at(-1)?.door.position;
    return {
      phase, seconds, text: this.host.out(item.entity) ? 'FERME' : asked?.text ?? clerkText(phase, seconds, item.config.code, open, item.config.call), exit,
      ...(asked?.gesture ? { gesture: { id: asked.gesture, seconds: asked.seconds } } : {}),
    };
  }

  /** A reaction asks for a gesture or words; the counter goes on with R-01's file meanwhile. */
  order(id: string, { gesture, text, seconds }: { readonly gesture?: ClerkGesture | undefined; readonly text?: string | undefined; readonly seconds?: number | undefined }) {
    const item = this.items.find(({ entity }) => entity.id === id);
    if (!item) return false;
    if (this.host.out(item.entity)) return true;
    item.state.asked = { ...(gesture ? { gesture } : {}), ...(text ? { text } : {}), seconds: 0, lasts: seconds ?? (gesture ? CLERK_GESTURES[gesture].seconds : 3) };
    return true;
  }

  /** Whether E does something here: R-01 stands before it, and it is not stamping. */
  receives(id: string) {
    const item = this.items.find(({ entity }) => entity.id === id);
    return item !== undefined && item.state.phase !== 'stamp' && this.before(item);
  }

  /** E: the file is presented, or again; the way out shown again; pressed during the check, it loses patience. */
  call(id: string) {
    if (!this.receives(id)) return false;
    const { state, entity } = this.items.find(item => item.entity.id === id)!;
    // Out of action, it is touched all the same: a reaction may repair it.
    if (this.host.out(entity)) return true;
    const answer = (gesture: ClerkGesture, text?: string) => { state.asked = { gesture, ...(text ? { text } : {}), seconds: 0, lasts: CLERK_GESTURES[gesture].seconds, own: true }; };
    if (state.phase === 'open') {
      state.seconds = 0;
      answer('point');
    } else if (state.phase === 'check') {
      const times = state.pestered = (state.pestered ?? 0) + 1;
      answer(times === 1 ? 'patience' : times === 2 ? 'knock' : 'facepalm', times === 1 ? 'PATIENCE' : times === 2 ? 'SILENCE' : 'SOUPIR');
      this.host.event(id, 'pestered');
    } else state.called = true;
    return true;
  }

  /** A noise while it works at nobody's file: it asks for silence, once for each. */
  private listen(item: Item) {
    const { entity, state } = item, [x, y, z] = entity.position;
    const heard = entity.hears !== undefined && !this.host.out(entity) && this.host.hears(entity, [x, y - entity.size[1] / 2, z]);
    const fresh = heard && !item.heard;
    item.heard = heard;
    if (!fresh || state.asked || (state.phase !== 'work' && state.phase !== 'next')) return false;
    state.asked = { gesture: 'knock', text: 'SILENCE', seconds: 0, lasts: CLERK_GESTURES.knock.seconds, own: true };
    this.host.event(entity.id, 'hears');
    return true;
  }

  private sees(item: Item) { return !this.host.out(item.entity) && this.before(item); }
  /** R-01 stands before the counter, on its floor. */
  private before({ entity, config }: Item) {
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
      this.openings(item);
      const seen = this.sees(item);
      const good = this.host.input(entity.id, 'in') !== false
        && (!item.exits.length || item.exits.some(exit => exit.when === undefined || this.host.signal(exit.when) === true));
      const go = (phase: ClerkPhase) => {
        const left = !seen && !['work', 'next'].includes(state.phase);
        Object.assign(state, { phase, seconds: 0 });
        delete state.called;
        delete state.pestered;
        if (state.asked?.own) delete state.asked;
        moved = true;
        if (left) this.host.event(entity.id, 'leaves');
        if (phase === 'check') this.host.event(entity.id, 'checks');
      };
      state.seconds += seconds;
      if (state.asked && (state.asked.seconds += seconds) >= state.asked.lasts) { delete state.asked; moved = true; }
      const over = (phase: keyof typeof CLERK_SECONDS) => state.seconds >= CLERK_SECONDS[phase] - 1e-9;
      if (this.listen(item)) moved = true;
      switch (state.phase) {
        case 'work': case 'next':
          if (seen) {
            go(state.granted ? 'open' : 'greet');
            this.host.event(entity.id, 'arrives');
          } else if (state.phase === 'next' && over('next')) go('work');
          break;
        case 'greet': if (!seen) go('work'); else if (state.called || (!config.call && over('greet'))) go('check'); break;
        case 'check':
          if (!seen) go('work');
          else if (over('check')) {
            go(good ? 'stamp' : 'denied');
            if (!good) {
              this.host.event(entity.id, 'denied');
              if (config.refusal) this.host.say(config.refusal);
            }
          }
          break;
        case 'stamp':
          // The stamp falls whatever R-01 does.
          if (!state.granted && state.seconds >= CLERK_PRESS - 1e-9) { state.granted = true; moved = true; this.host.event(entity.id, 'stamps'); }
          if (over('stamp')) go('open');
          break;
        // Turned down: another look as soon as the file is good (or at E), else when R-01 comes back.
        case 'denied': if (!seen && over('denied')) go('work'); else if (seen && (state.called || (!config.call && good && over('denied')))) go('check'); break;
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
    return Object.fromEntries(this.items.map(({ entity, state }) => [entity.id, structuredClone(state)]));
  }

  /** Absent in a save made before the counter was put there: it starts afresh. */
  restore(state: Readonly<Record<string, ClerkState>> = {}) {
    if (!Object.keys(state).every(id => this.items.some(item => item.entity.id === id))) return false;
    for (const item of this.items) if (state[item.entity.id]) item.state = structuredClone(state[item.entity.id]!);
    return true;
  }
}
