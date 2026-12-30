import { isZPet, Z_PET_ALONE, Z_PET_CHAT, Z_PET_MET, Z_PET_PATIENCE, type ZPetEvent, type ZPetMechanism, type zPetOrders, type ZPetGesture } from '../content/z-pet';
import { Z_PET_GESTURES } from '../content/z-pet-gestures';
import type { Entity } from '../content/room';

export interface ZPetState {
  awake: boolean;
  /** A reaction put it to sleep: it wakes up only when one says so. */
  held?: true | undefined;
  /** R-01 is close. */
  near: boolean;
  /** Seconds since R-01 left; since it last made a gesture; since it last greeted or called R-01. */
  alone: number;
  idle: number;
  met: number;
  /** How many answers and remarks it made: which one comes next. */
  turn: number;
  /** E pressed lately: how many times, how long ago the first was. */
  pressed: number;
  since: number;
  /** What it is doing, how long it has been at it and how long it lasts (s). */
  doing?: { gesture: ZPetGesture; seconds: number; lasts: number } | undefined;
}
export interface ZPetHost {
  input(id: string, port: string): boolean | number | undefined;
  /** Where R-01 is, live. */
  readonly player: readonly number[];
  /** Where the toy is, live. */
  position(id: string): readonly number[];
  /** Out of action in the mode it is in: asleep to everything. */
  out(entity: Entity): boolean;
  /** R-01 made a noise near enough for it. */
  hears(entity: Entity, at: readonly number[]): boolean;
  event(entity: string, event: ZPetEvent): void;
  /** It starts a gesture, heard by the page; undefined: it goes quiet at once. */
  sound(entity: string, gesture: ZPetGesture | undefined): void;
}
interface Item { readonly entity: Entity; readonly config: ZPetMechanism; state: ZPetState }

const ANSWERS: readonly ZPetGesture[] = ['joy', 'curious', 'laugh', 'chat', 'surprise', 'dance'];
const REMARKS: readonly ZPetGesture[] = ['look', 'chat', 'ears', 'curious', 'wink', 'call'];

/**
 * The Z-PETs of a level (lot Z-PET-1, docs/199). What it does follows R-01, E and its input; the
 * same level played the same way does the same: nothing is drawn at random.
 */
export class ZPets {
  private readonly items: Item[];

  constructor(entities: readonly Entity[], private readonly host: ZPetHost) {
    this.items = entities.filter(isZPet).map(entity => ({ entity, config: entity.mechanism, state: { awake: false, near: false, alone: 0, idle: 0, met: Z_PET_MET, turn: 0, pressed: 0, since: 0 } }));
  }

  get count() { return this.items.length; }
  private find(id: string) { return this.items.find(({ entity }) => entity.id === id); }
  outputs(): (readonly [string, boolean])[] { return this.items.map(({ entity, state }) => [entity.id, state.awake] as const); }

  /** What it is doing, for its picture. */
  show(id: string) {
    const item = this.find(id);
    if (!item) return undefined;
    const { awake, near, doing } = item.state;
    return { awake, near, ...(doing ? { gesture: { id: doing.gesture, seconds: doing.seconds * (item.config.pace ?? 1) } } : {}) };
  }

  private play(item: Item, gesture: ZPetGesture, sound = true) {
    const { state, config } = item;
    state.doing = { gesture, seconds: 0, lasts: Z_PET_GESTURES[gesture].seconds / (config.pace ?? 1) };
    state.idle = 0;
    if (sound) this.host.sound(item.entity.id, gesture);
  }

  private sleep(item: Item) {
    if (item.state.doing) this.host.sound(item.entity.id, undefined);
    delete item.state.doing;
    item.state.awake = false;
    this.host.event(item.entity.id, 'sleeps');
  }

  private allowed({ entity, state }: Item) { return !state.held && !this.host.out(entity) && this.host.input(entity.id, 'in') !== false; }

  /** A reaction asks for a gesture, or puts it to sleep or wakes it up. Asleep on order, it does nothing else. */
  order(id: string, { gesture, order }: { readonly gesture?: ZPetGesture | undefined; readonly order?: (typeof zPetOrders)[number] | undefined }) {
    const item = this.find(id);
    if (!item) return false;
    const { state } = item;
    if (order === 'sleep') {
      state.held = true;
      if (state.awake) this.sleep(item);
    } else if (order === 'wake') delete state.held;
    if (!this.allowed(item)) return true;
    if ((order === 'wake' || gesture) && !state.awake) this.wake(item);
    if (gesture) this.play(item, gesture);
    return true;
  }

  private wake(item: Item) {
    item.state.awake = true;
    item.state.alone = 0;
    item.state.idle = 0;
    this.host.event(item.entity.id, 'wakes');
  }

  /** Whether E does something: not while something keeps it asleep. */
  receives(id: string) {
    const item = this.find(id);
    return item !== undefined && (this.allowed(item) || this.host.out(item.entity));
  }

  /** E: it answers, one thing after the other; pressed again and again, it has had enough. */
  call(id: string) {
    const item = this.find(id);
    if (!item) return false;
    // Out of action, it is touched all the same: a reaction may repair it.
    if (this.host.out(item.entity)) return true;
    if (!this.allowed(item)) return false;
    const { state } = item;
    if (!state.awake) this.wake(item);
    state.pressed = state.pressed ? state.pressed + 1 : 1;
    if (state.pressed === 1) state.since = 0;
    if (state.pressed >= Z_PET_PATIENCE[0]) {
      state.pressed = 0;
      this.play(item, 'no');
      this.host.event(id, 'annoyed');
      return true;
    }
    this.play(item, ANSWERS[state.turn++ % ANSWERS.length]!);
    this.host.event(id, 'pressed');
    return true;
  }

  private sees({ entity, config }: Item) {
    const { player } = this.host, at = this.host.position(entity.id);
    return (Math.hypot(player[0]! - at[0]!, player[2]! - at[2]!) < config.range && Math.abs(player[1]! - at[1]!) < 1.2) || this.host.hears(entity, at);
  }

  step(seconds: number) {
    let moved = false;
    for (const item of this.items) {
      const { state, config, entity } = item, near = !this.host.out(entity) && this.sees(item);
      const was = `${state.awake} ${state.doing?.gesture}`;
      const came = near && !state.near, left = !near && state.near;
      state.near = near;
      state.alone = near ? 0 : state.alone + seconds;
      state.met += seconds;
      state.since += seconds;
      if (state.since > Z_PET_PATIENCE[1]) state.pressed = 0;
      if (state.doing && (state.doing.seconds += seconds) >= state.doing.lasts) delete state.doing;
      if (!this.allowed(item)) {
        if (state.awake) this.sleep(item);
      } else if (!state.awake) {
        if (near) this.wake(item);
      }
      if (state.awake) {
        if (!state.doing) state.idle += seconds;
        // It greets whoever comes, and calls whoever goes, not each time R-01 crosses its line.
        const greets = state.met >= Z_PET_MET;
        if (came || left) {
          if (greets && !state.doing) { this.play(item, came ? 'hello' : 'call'); state.met = 0; }
          this.host.event(entity.id, came ? 'sees' : 'leaves');
        } else if (state.alone >= Z_PET_ALONE) {
          // Tired first, then asleep.
          if (state.alone - seconds < Z_PET_ALONE) this.play(item, 'tired');
          else if (!state.doing) this.sleep(item);
        } else if (near && !config.calm && !state.doing && state.idle >= Z_PET_CHAT) this.play(item, REMARKS[state.turn++ % REMARKS.length]!);
      }
      if (was !== `${state.awake} ${state.doing?.gesture}`) moved = true;
    }
    return { outputs: this.outputs(), moved };
  }

  get state(): Record<string, ZPetState> {
    return Object.fromEntries(this.items.map(({ entity, state }) => [entity.id, structuredClone(state)]));
  }

  /** Absent in a save made before the toy was put there: it starts afresh. */
  restore(state: Readonly<Record<string, ZPetState>> = {}) {
    if (!Object.keys(state).every(id => this.find(id))) return false;
    for (const item of this.items) if (state[item.entity.id]) item.state = structuredClone(state[item.entity.id]!);
    return true;
  }
}
