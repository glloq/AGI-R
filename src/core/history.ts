/**
 * Transactional undo history of immutable documents (docs/53 § 16). Each entry is a whole
 * document; documents share what did not change (operations return new objects only for what
 * they touch), so an entry costs the size of the changed parts, not of the document.
 *
 * - `merge`: two commits with the same key within `window` ms are one step (a drag, a slider,
 *   typing in a field: one undo, not hundreds).
 * - `limit` and `budget`: the oldest steps are dropped beyond a count or an estimated size.
 */
export interface HistoryOptions<T> {
  readonly limit?: number;
  /** Estimated bytes of one entry (default: none, only `limit` applies). */
  readonly sizeOf?: (document: T) => number;
  readonly budget?: number;
  readonly window?: number;
  readonly now?: () => number;
  /** Keys that name one gesture (a drag has its own): one step however long the pointer rests in it. */
  readonly gesture?: (key: string) => boolean;
}

interface Entry<T> {
  readonly document: T;
  readonly label: string;
  readonly key?: string;
  readonly at: number;
}

export class History<T> {
  private past: Entry<T>[] = [];
  private future: Entry<T>[] = [];
  private current: Entry<T>;
  private readonly options: Required<Omit<HistoryOptions<T>, 'sizeOf'>> & Pick<HistoryOptions<T>, 'sizeOf'>;

  constructor(initial: T, options: HistoryOptions<T> = {}) {
    this.options = { limit: options.limit ?? 100, budget: options.budget ?? Infinity, window: options.window ?? 800, now: options.now ?? (() => Date.now()), gesture: options.gesture ?? (() => false), sizeOf: options.sizeOf };
    this.current = { document: initial, label: 'Ouverture', at: this.options.now() };
  }

  get document() { return this.current.document; }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  get undoLabel() { return this.canUndo ? this.current.label : undefined; }
  get redoLabel() { return this.future[this.future.length - 1]?.label; }
  get steps() { return this.past.length; }

  /** Records a new state; returns false when it is the same object (nothing changed). */
  commit(document: T, label: string, key?: string) {
    if (document === this.current.document) return false;
    const at = this.options.now();
    this.future = [];
    if (key !== undefined && key === this.current.key && (at - this.current.at <= this.options.window || this.options.gesture(key)) && this.past.length) {
      // Same gesture: the step keeps its start, only its end changes.
      this.current = { document, label, key, at };
      return true;
    }
    this.past.push(this.current);
    this.current = { document, label, ...(key === undefined ? {} : { key }), at };
    this.trim();
    return true;
  }

  /** Ends a gesture: the next commit with the same key starts a new step. */
  seal() {
    if (this.current.key !== undefined) this.current = { document: this.current.document, label: this.current.label, at: this.current.at };
  }

  undo() {
    const previous = this.past.pop();
    if (!previous) return undefined;
    this.future.push(this.current);
    this.current = { document: previous.document, label: previous.label, at: this.options.now() };
    return this.current.document;
  }

  redo() {
    const next = this.future.pop();
    if (!next) return undefined;
    this.past.push({ ...this.current });
    this.current = { document: next.document, label: next.label, at: this.options.now() };
    return this.current.document;
  }

  /**
   * Replaces the current state without a new step (bookkeeping the author did not do: a revision
   * number written by a save). Undo still goes back to the previous step.
   */
  amend(document: T) {
    this.current = { ...this.current, document };
  }

  /** Forgets every step (a document opened or saved as new). */
  reset(document: T) {
    this.past = [];
    this.future = [];
    this.current = { document, label: 'Ouverture', at: this.options.now() };
  }

  /**
   * Keeps at most `steps` undo steps and the redo steps, within `budget` estimated bytes
   * (an asset set aside in an inactive tab of the Meshs atelier: docs/59 § 3).
   */
  compact(steps: number, budget = Infinity) {
    while (this.past.length > steps) this.past.shift();
    if (budget !== Infinity && this.options.sizeOf) {
      while (this.future.length && this.bytes > budget) this.future.shift();
      while (this.past.length && this.bytes > budget) this.past.shift();
    }
  }

  /** Estimated bytes held (entries counted once even if they share parts: an upper bound). */
  get bytes() {
    const sizeOf = this.options.sizeOf;
    if (!sizeOf) return 0;
    return [...this.past, this.current, ...this.future].reduce((sum, entry) => sum + sizeOf(entry.document), 0);
  }

  private trim() {
    while (this.past.length > this.options.limit) this.past.shift();
    if (this.options.budget !== Infinity) while (this.past.length > 1 && this.bytes > this.options.budget) this.past.shift();
  }
}
