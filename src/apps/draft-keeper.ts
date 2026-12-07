/** A document kept by its stable id: an asset of Meshs, a room of the Lab. */
export interface Drafted { readonly id: string }

/** Where the drafts go: the store `mesh-drafts` or `rooms`, a fake in the tests. */
export interface DraftStore<T extends Drafted> {
  write(draft: { readonly doc: T; readonly at: string }): Promise<void>;
  clear(id: string): Promise<void>;
}

export interface DraftKeeperOptions<T extends Drafted> {
  /** Quiet time after the last change before the draft is written (ms). */
  readonly delay?: number;
  readonly now?: () => string;
  readonly setTimer?: (run: () => void, ms: number) => unknown;
  readonly clearTimer?: (timer: unknown) => void;
  /** A write refused (storage full, private browsing): said once until a write succeeds again. */
  readonly failed?: (error: unknown) => void;
  /** Worth a draft (an emptied asset is not: the draft before it stays). Default: always. */
  readonly worth?: (doc: T) => boolean;
  /**
   * Checked when the draft is due (once per pause, not per change): the document is back to its
   * source, so its draft is cleared rather than written. For documents without a cheap « dirty ».
   */
  readonly unchanged?: (doc: T) => boolean;
}

/**
 * Keeps a recovery draft of the document being edited (Meshs: docs/53 § 15 bis; rooms of the Lab:
 * docs/39 § 10.6). The editor tells it each change; a changed document is written once the changes
 * pause (one write per pause, never one per pointer move), and its draft is cleared when it is
 * saved again or its changes are abandoned. Another document's pending draft is written at once
 * before it is replaced; the document last written is not written again. Writes and clears run one
 * after the other, in the order they were asked.
 */
export class DraftKeeper<T extends Drafted> {
  private readonly delay: number;
  private readonly now: () => string;
  private readonly setTimer: (run: () => void, ms: number) => unknown;
  private readonly clearTimer: (timer: unknown) => void;
  private timer: unknown;
  private pending: T | undefined;
  private written: T | undefined;
  /** Ids that may have a draft in the store (written here, or found when the atelier opened). */
  private readonly known = new Set<string>();
  private queue: Promise<void> = Promise.resolve();
  private failing = false;
  writes = 0;

  constructor(private readonly store: DraftStore<T>, private readonly options: DraftKeeperOptions<T> = {}) {
    this.delay = options.delay ?? 1500;
    this.now = options.now ?? (() => new Date().toISOString());
    this.setTimer = options.setTimer ?? ((run, ms) => setTimeout(run, ms));
    this.clearTimer = options.clearTimer ?? (timer => clearTimeout(timer as ReturnType<typeof setTimeout>));
  }

  /** Drafts already in the store (listed when the atelier opened): cleared like the ones written here. */
  adopt(ids: Iterable<string>) {
    for (const id of ids) this.known.add(id);
  }

  /** The document after a change, an open, a save. `dirty`: it differs from its saved revision. */
  note(doc: T, dirty: boolean) {
    if (!dirty) {
      if (this.pending?.id === doc.id) this.cancel();
      this.forget(doc.id);
      return;
    }
    if (this.options.worth && !this.options.worth(doc)) return;
    if (this.pending && this.pending.id !== doc.id) void this.flush();
    // Already written as it is (a selection changed, nothing else).
    if (doc === this.written && !this.pending) return;
    this.pending = doc;
    this.timer ??= this.setTimer(() => void this.flush(), this.delay);
  }

  /** Writes the pending draft now (the page is being hidden or closed). */
  flush() {
    if (this.timer !== undefined) this.clearTimer(this.timer);
    this.timer = undefined;
    const doc = this.pending;
    this.pending = undefined;
    if (!doc || doc === this.written) return this.queue;
    if (this.options.unchanged?.(doc)) {
      this.forget(doc.id);
      return this.queue;
    }
    this.known.add(doc.id);
    this.written = doc;
    return this.run(async () => {
      await this.store.write({ doc, at: this.now() });
      this.writes++;
      this.failing = false;
    });
  }

  /** The changes of `id` are abandoned or saved elsewhere (the author said so): its draft goes. */
  discard(id: string) {
    if (this.pending?.id === id) this.cancel();
    this.known.delete(id);
    if (this.written?.id === id) this.written = undefined;
    return this.run(() => this.store.clear(id));
  }

  /** Waits for the writes and clears asked so far. */
  settled() { return this.queue; }

  dispose() { this.cancel(); }

  private forget(id: string) {
    if (this.written?.id === id) this.written = undefined;
    if (this.known.delete(id)) this.run(() => this.store.clear(id));
  }

  private cancel() {
    if (this.timer !== undefined) this.clearTimer(this.timer);
    this.timer = undefined;
    this.pending = undefined;
  }

  private run(action: () => Promise<void>) {
    this.queue = this.queue.then(action).catch(error => {
      if (!this.failing) this.options.failed?.(error);
      this.failing = true;
    });
    return this.queue;
  }
}
