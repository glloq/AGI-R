/**
 * Undo and redo of the plan dialog (pure): one step per finished gesture, never per preview.
 * `limit` steps are kept (the oldest are dropped).
 */
export class History<T> {
  private readonly past: T[] = [];
  private readonly future: T[] = [];

  constructor(private readonly limit = 100) {}

  /** Records `before`, the state a finished gesture replaced. */
  record(before: T) {
    this.past.push(before);
    if (this.past.length > this.limit) this.past.shift();
    this.future.length = 0;
  }

  /** The state to go back to (`current` is kept for redo), or undefined. */
  undo(current: T): T | undefined {
    const previous = this.past.pop();
    if (previous !== undefined) this.future.push(current);
    return previous;
  }

  redo(current: T): T | undefined {
    const next = this.future.pop();
    if (next !== undefined) this.past.push(current);
    return next;
  }

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }

  clear() {
    this.past.length = 0;
    this.future.length = 0;
  }
}
