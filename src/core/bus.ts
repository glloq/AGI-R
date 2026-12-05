/**
 * The engine's event bus (docs/02 « EventBus typé », docs/47 § 3). Events are queued by `emit` and
 * delivered by `flush` in a fixed order: first emitted, first delivered; listeners in the order
 * they subscribed. Nothing is delivered during `emit`, so a listener never runs inside another
 * system's mutation.
 *
 * Added for the programmable terminals (docs/47), all optional and backward compatible:
 * - subscriptions that end after one delivery (`once`), that only see some events (`filter`), and
 *   that belong to an `owner` (an object, a room, a terminal), all released at once by `release`
 *   when that owner is destroyed or its room unloaded;
 * - a per-flush limit that either throws (default, the former behaviour) or defers what is left to
 *   the next flush (`overflow: 'defer'`), so a frame never handles more than `limit` events;
 * - cascades: an event emitted by a listener is one level deeper than the event it handles; past
 *   `maxDepth` it is dropped and journaled (recursion guard);
 * - loops over time: with a `key`, the same key delivered more than `loopLimit` times within
 *   `loopWindow` flushes is dropped and journaled (a terminal and a reaction answering each other
 *   every tick);
 * - an optional journal (ring buffer), off by default: the Lab turns it on for its diagnostics.
 *
 * No DOM, no three.js, no clock: the caller decides when to flush (the world, at the end of a tick).
 */

export interface SubscribeOptions<T> {
  /** Delivered once, then released. */
  readonly once?: boolean;
  /** Released with every other subscription of the same owner by {@link EventBus.release}. */
  readonly owner?: string;
  /** Only the events it accepts are delivered (cheap test, no side effect). */
  readonly filter?: (event: T) => boolean;
}

export interface BusOptions<T> {
  /** Events handled per flush (cascades included). */
  readonly limit?: number;
  /** Past the limit: throw (default) or keep the rest for the next flush. */
  readonly overflow?: 'throw' | 'defer';
  /** Deepest cascade accepted (an event emitted while handling one emitted while handling…). */
  readonly maxDepth?: number;
  /** Key of an event for the loop guard (absent, or undefined for an event: no loop guard). */
  readonly key?: (event: T) => string | undefined;
  /** Same key delivered more than this within `loopWindow` flushes: dropped. */
  readonly loopLimit?: number;
  readonly loopWindow?: number;
}

export interface BusJournalEntry<T> {
  /** Number of the flush that handled (or dropped) it. */
  readonly flush: number;
  readonly event: T;
  readonly depth: number;
  /** Listeners it reached. */
  readonly delivered: number;
  readonly dropped?: 'depth' | 'loop';
}

interface Subscription<T> {
  readonly listener: (event: T) => void;
  readonly options: SubscribeOptions<T> | undefined;
}

const JOURNAL_SIZE = 256;

export class EventBus<T> {
  // Queued events and their cascade depth, side by side (no object per event on the hot path).
  private pending: T[] = [];
  private pendingDepth: number[] = [];
  private readonly listeners = new Set<Subscription<T>>();
  private readonly options: BusOptions<T>;
  /** Depth of the event being delivered (−1 outside a flush). */
  private depth = -1;
  private flushes = 0;
  private windowStart = 0;
  private readonly seen = new Map<string, number>();
  private journaling = false;
  readonly journal: BusJournalEntry<T>[] = [];
  /** Events dropped by the guards since the bus was made (diagnostics). */
  dropped = 0;

  constructor(options: BusOptions<T> = {}) {
    this.options = options;
  }

  subscribe(listener: (event: T) => void, options?: SubscribeOptions<T>) {
    const subscription: Subscription<T> = { listener, options };
    this.listeners.add(subscription);
    return () => this.listeners.delete(subscription);
  }

  /** Releases every subscription of `owner` (a destroyed object, an unloaded room); returns how many. */
  release(owner: string) {
    let count = 0;
    for (const subscription of this.listeners) {
      if (subscription.options?.owner !== owner) continue;
      this.listeners.delete(subscription);
      count++;
    }
    return count;
  }

  /** Subscriptions alive (tests: nothing left after a room is unloaded). */
  subscriptions(owner?: string) {
    let count = 0;
    for (const subscription of this.listeners) if (owner === undefined || subscription.options?.owner === owner) count++;
    return count;
  }

  get queued() {
    return this.pending.length;
  }

  emit(event: T) {
    this.pending.push(event);
    this.pendingDepth.push(this.depth + 1);
  }

  /** Keeps a journal of what is delivered and dropped (the Lab's diagnostics); off clears it. */
  trace(on: boolean) {
    this.journaling = on;
    if (!on) this.journal.length = 0;
  }

  private note(entry: BusJournalEntry<T>) {
    if (!this.journaling) return;
    if (this.journal.length >= JOURNAL_SIZE) this.journal.shift();
    this.journal.push(entry);
  }

  /** Delivers the queued events (and those their listeners emit), in order. */
  flush(limit = this.options.limit ?? 256) {
    const flush = ++this.flushes;
    const { key, loopLimit = 60, loopWindow = 30, maxDepth = 32 } = this.options;
    if (key && flush - this.windowStart >= loopWindow) {
      this.windowStart = flush;
      this.seen.clear();
    }
    const queue = this.pending;
    const depths = this.pendingDepth;
    this.pending = [];
    this.pendingDepth = [];
    let count = 0;
    let index = 0;
    try {
      // Events emitted by listeners go to `this.pending`, appended to the queue as it drains.
      while (index < queue.length || this.pending.length) {
        if (index >= queue.length) {
          for (let at = 0; at < this.pending.length; at++) { queue.push(this.pending[at]!); depths.push(this.pendingDepth[at]!); }
          this.pending = [];
          this.pendingDepth = [];
        }
        if (count >= limit) {
          if (this.options.overflow === 'defer') {
            this.pending = [...queue.slice(index), ...this.pending];
            this.pendingDepth = [...depths.slice(index), ...this.pendingDepth];
            return;
          }
          throw new Error('Limite de propagation des événements dépassée.');
        }
        const event = queue[index]!;
        const depth = depths[index]!;
        index++;
        count++;
        if (depth > maxDepth) {
          this.dropped++;
          if (this.journaling) this.note({ flush, event, depth, delivered: 0, dropped: 'depth' });
          continue;
        }
        const name = key?.(event);
        if (name !== undefined) {
          const times = (this.seen.get(name) ?? 0) + 1;
          this.seen.set(name, times);
          if (times > loopLimit) {
            this.dropped++;
            if (this.journaling) this.note({ flush, event, depth, delivered: 0, dropped: 'loop' });
            continue;
          }
        }
        let delivered = 0;
        this.depth = depth;
        for (const subscription of [...this.listeners]) {
          if (!this.listeners.has(subscription)) continue;
          const { listener, options } = subscription;
          if (options?.filter && !options.filter(event)) continue;
          if (options?.once) this.listeners.delete(subscription);
          delivered++;
          listener(event);
        }
        this.depth = -1;
        if (this.journaling) this.note({ flush, event, depth, delivered });
      }
    } catch (error) {
      this.pending = [];
      this.pendingDepth = [];
      throw error;
    } finally {
      this.depth = -1;
    }
  }
}

/** What the Lab lists for an event type: its name, what it means, what it carries. */
export interface EventDescription {
  readonly type: string;
  readonly label: string;
  /** `transition`: something happened (an instant); `state` changes are signals and memories. */
  readonly kind: 'transition' | 'request' | 'confirmation';
  readonly scope: 'object' | 'room' | 'level' | 'game';
  readonly payload?: string;
}

export class Registry<K, V> {
  private readonly entries = new Map<K, V>();

  register(key: K, value: V) {
    if (this.entries.has(key)) throw new Error(`Identifiant déjà enregistré : ${String(key)}`);
    this.entries.set(key, value);
  }

  get(key: K): V {
    const value = this.entries.get(key);
    if (value === undefined) throw new Error(`Identifiant inconnu : ${String(key)}`);
    return value;
  }

  has(key: K) {
    return this.entries.has(key);
  }

  values(): V[] {
    return [...this.entries.values()];
  }
}

export class CommandBus<T extends { type: string }> {
  private readonly handlers = new Registry<string, (command: T) => boolean>();

  register(type: T['type'], handler: (command: T) => boolean) {
    this.handlers.register(type, handler);
  }

  dispatch(command: T): boolean {
    return this.handlers.get(command.type)(command);
  }
}
