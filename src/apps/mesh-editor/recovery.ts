import type { MeshAsset } from '../../content/mesh-asset';

/** Where the drafts go: the store `mesh-drafts` in the atelier, a fake in the tests. */
export interface DraftStore {
  write(draft: { readonly asset: MeshAsset; readonly at: string }): Promise<void>;
  clear(id: string): Promise<void>;
}

export interface DraftKeeperOptions {
  /** Quiet time after the last change before the draft is written (ms). */
  readonly delay?: number;
  readonly now?: () => string;
  readonly setTimer?: (run: () => void, ms: number) => unknown;
  readonly clearTimer?: (timer: unknown) => void;
  /** A write refused (storage full, private browsing): said once until a write succeeds again. */
  readonly failed?: (error: unknown) => void;
}

/**
 * Keeps a recovery draft of the asset being edited (docs/49 § 15 bis). The atelier tells it each
 * change; a changed document with something in it is written once the changes pause (one write
 * per pause, never one per pointer move), and its draft is cleared when it is saved again or its
 * changes are abandoned. Another asset's pending draft is written at once before it is replaced.
 * Writes and clears run one after the other, in the order they were asked.
 */
export class DraftKeeper {
  private readonly delay: number;
  private readonly now: () => string;
  private readonly setTimer: (run: () => void, ms: number) => unknown;
  private readonly clearTimer: (timer: unknown) => void;
  private timer: unknown;
  private pending: MeshAsset | undefined;
  /** Ids that may have a draft in the store (written here, or found when the atelier opened). */
  private readonly known = new Set<string>();
  private queue: Promise<void> = Promise.resolve();
  private failing = false;
  writes = 0;

  constructor(private readonly store: DraftStore, private readonly options: DraftKeeperOptions = {}) {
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
  note(asset: MeshAsset, dirty: boolean) {
    if (!dirty) {
      if (this.pending?.id === asset.id) this.cancel();
      if (this.known.delete(asset.id)) this.run(() => this.store.clear(asset.id));
      return;
    }
    // An emptied document is nothing to recover: the draft before it (if any) stays.
    if (!asset.nodes.length) return;
    if (this.pending && this.pending.id !== asset.id) void this.flush();
    this.pending = asset;
    this.timer ??= this.setTimer(() => void this.flush(), this.delay);
  }

  /** Writes the pending draft now (the page is being hidden or closed). */
  flush() {
    if (this.timer !== undefined) this.clearTimer(this.timer);
    this.timer = undefined;
    const asset = this.pending;
    this.pending = undefined;
    if (!asset) return this.queue;
    this.known.add(asset.id);
    return this.run(async () => {
      await this.store.write({ asset, at: this.now() });
      this.writes++;
      this.failing = false;
    });
  }

  /** The changes of `id` are abandoned (the author said so): its draft goes. */
  discard(id: string) {
    if (this.pending?.id === id) this.cancel();
    this.known.delete(id);
    return this.run(() => this.store.clear(id));
  }

  /** Waits for the writes and clears asked so far. */
  settled() { return this.queue; }

  dispose() { this.cancel(); }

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
