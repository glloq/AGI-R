/**
 * The decoded and generated samples of a session (chantier audio v2, A2): one buffer per sound,
 * shared by every source that plays it, made once, kept within the profile's budget.
 *
 * - Keys say what the samples are (`zzfx:<seed>:<params>`, `sample:<id>@<rate>`): two sources of the
 *   same sound share one buffer, and a sound is never made twice while it is kept.
 * - Scopes: `common` (the campaign's bank, the robot), `room` (the active room), `transition` (the
 *   next room, prepared ahead). Over budget, buffers nobody holds go first, transition before room
 *   before common, the least recently used first.
 * - A buffer held (`hold`) is never evicted; a sound being made is shared by every asker.
 */
export type PcmScope = 'common' | 'room' | 'transition';

const SCOPE_ORDER: Readonly<Record<PcmScope, number>> = { transition: 0, room: 1, common: 2 };

/** What the cache keeps: an `AudioBuffer`, or anything with its size (tests, workers). */
export interface PcmBuffer { readonly length: number; readonly numberOfChannels: number }

interface Entry<T extends PcmBuffer> {
  readonly buffer: T;
  readonly bytes: number;
  scope: PcmScope;
  holds: number;
  used: number;
}

export interface PcmStats {
  readonly bytes: number;
  readonly peakBytes: number;
  readonly budget: number;
  readonly entries: number;
  readonly hits: number;
  readonly builds: number;
  readonly evictions: number;
  /** Bytes held above the budget because every buffer was held (a sign the budget is too small). */
  readonly overBudget: number;
}

export const pcmBytes = (buffer: PcmBuffer) => buffer.length * buffer.numberOfChannels * 4;

export class PcmCache<T extends PcmBuffer = AudioBuffer> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly pending = new Map<string, Promise<T | undefined>>();
  private clock = 0;
  private bytes = 0;
  private peak = 0;
  private hits = 0;
  private builds = 0;
  private evictions = 0;

  constructor(private budget: number) {}

  /** The budget changes with the profile: evicts at once if it shrank. */
  setBudget(bytes: number) {
    this.budget = bytes;
    this.trim();
  }

  has(key: string) { return this.entries.has(key); }

  /** The buffer of `key` if made, marked as just used. */
  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    entry.used = ++this.clock;
    this.hits++;
    return entry.buffer;
  }

  /**
   * The buffer of `key`, made by `make` the first time only (A2: no sound made twice). A scope
   * asked again moves the buffer to the more lasting of the two.
   */
  obtain(key: string, scope: PcmScope, make: () => T | undefined): T | undefined {
    const entry = this.entries.get(key);
    if (entry) {
      if (SCOPE_ORDER[scope] > SCOPE_ORDER[entry.scope]) entry.scope = scope;
      return this.get(key);
    }
    const buffer = make();
    if (buffer) this.put(key, buffer, scope);
    return buffer;
  }

  /** The same for a buffer made asynchronously (decoding): every asker waits for one making. */
  obtainAsync(key: string, scope: PcmScope, make: () => Promise<T | undefined>): Promise<T | undefined> {
    if (this.entries.has(key)) return Promise.resolve(this.obtain(key, scope, () => undefined));
    let pending = this.pending.get(key);
    if (!pending) {
      pending = make().then(buffer => {
        this.pending.delete(key);
        if (buffer && !this.entries.has(key)) this.put(key, buffer, scope);
        return buffer;
      }, () => { this.pending.delete(key); return undefined; });
      this.pending.set(key, pending);
    }
    return pending;
  }

  put(key: string, buffer: T, scope: PcmScope) {
    const previous = this.entries.get(key);
    if (previous) this.bytes -= previous.bytes;
    const bytes = pcmBytes(buffer);
    this.entries.set(key, { buffer, bytes, scope, holds: previous?.holds ?? 0, used: ++this.clock });
    this.bytes += bytes;
    this.builds++;
    this.trim(key);
    this.peak = Math.max(this.peak, this.bytes);
  }

  /** A source keeps `key` while it plays it (never evicted then). Returns the release. */
  hold(key: string): () => void {
    const entry = this.entries.get(key);
    if (!entry) return () => undefined;
    entry.holds++;
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      entry.holds--;
      if (this.bytes > this.budget) this.trim();
    };
  }

  /** The room changes: its buffers become evictable first; the prepared transition becomes the room. */
  enterRoom() {
    for (const entry of this.entries.values()) {
      if (entry.scope === 'room') entry.scope = 'transition';
      else if (entry.scope === 'transition') entry.scope = 'room';
    }
    this.trim();
  }

  /** Lets go of everything not held (end of a session). */
  clear() {
    for (const [key, entry] of this.entries) if (!entry.holds) this.drop(key, entry);
  }

  stats(): PcmStats {
    return {
      bytes: this.bytes, peakBytes: this.peak, budget: this.budget, entries: this.entries.size,
      hits: this.hits, builds: this.builds, evictions: this.evictions, overBudget: Math.max(0, this.bytes - this.budget),
    };
  }

  private drop(key: string, entry: Entry<T>) {
    this.entries.delete(key);
    this.bytes -= entry.bytes;
    this.evictions++;
  }

  /** Evicts while over budget: free buffers only, by scope then least recently used; `keep` stays. */
  private trim(keep?: string) {
    while (this.bytes > this.budget) {
      let victim: [string, Entry<T>] | undefined;
      for (const item of this.entries) {
        const [key, entry] = item;
        if (entry.holds || key === keep) continue;
        const [, best] = victim ?? [];
        if (!best || SCOPE_ORDER[entry.scope] < SCOPE_ORDER[best.scope] || (SCOPE_ORDER[entry.scope] === SCOPE_ORDER[best.scope] && entry.used < best.used)) victim = item;
      }
      if (!victim) return;
      this.drop(victim[0], victim[1]);
    }
  }
}
