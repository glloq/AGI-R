type Signal = boolean | number;
/** A signal to observe and the value expected of it; numbers within `tolerance` (0.001 by default). */
export type ExpectedSignal = readonly [entity: string, value: Signal, tolerance?: number];

/**
 * Proves a list of expected signals from what is observed, never by polling. `sequence`: each
 * step only counts once the previous ones are proven. `any`: each step counts as soon as it is
 * seen. A proven step stays proven after its signal changes again (pulses are kept).
 */
export class SandboxCheck {
  private readonly values = new Map<string, Signal>();
  readonly evidence: { entity: string; expected: Signal; observed: Signal }[] = [];
  /** Indexes of the proven steps, in the order they were proven (the whole state of a check). */
  readonly proven: number[] = [];

  constructor(
    readonly steps: readonly ExpectedSignal[],
    initial: (id: string) => Signal | undefined,
    readonly order: 'sequence' | 'any' = 'sequence',
    proven: readonly number[] = [],
  ) {
    for (const [id] of steps) {
      const value = initial(id);
      if (value !== undefined) this.values.set(id, value);
    }
    // A saved state: those steps were proven before, whatever their signals are now.
    for (const index of proven) this.prove(index, steps[index]![1]);
    this.advance();
  }

  /** True when `proven` can be the state of a check of these steps (restoring a saved one). */
  static valid(steps: readonly ExpectedSignal[], order: 'sequence' | 'any', proven: readonly number[]) {
    return new Set(proven).size === proven.length &&
      proven.every((index, at) => Number.isInteger(index) && index >= 0 && index < steps.length && (order === 'any' || index === at));
  }

  get complete() {
    return this.proven.length === this.steps.length;
  }

  /** Returns true when the observation proved at least one more step. */
  observe(id: string, value: Signal) {
    this.values.set(id, value);
    return this.advance();
  }

  private matches(index: number) {
    const [entity, expected, tolerance = 0.001] = this.steps[index]!;
    const value = this.values.get(entity);
    return typeof expected === 'number' && typeof value === 'number' ? Math.abs(value - expected) <= tolerance : value === expected;
  }

  private prove(index: number, observed: Signal) {
    const [entity, expected] = this.steps[index]!;
    this.proven.push(index);
    this.evidence.push({ entity, expected, observed });
  }

  private advance() {
    const before = this.proven.length;
    if (this.order === 'any') {
      for (let index = 0; index < this.steps.length; index++) {
        if (!this.proven.includes(index) && this.matches(index)) this.prove(index, this.values.get(this.steps[index]![0])!);
      }
    } else {
      while (this.proven.length < this.steps.length && this.matches(this.proven.length)) {
        this.prove(this.proven.length, this.values.get(this.steps[this.proven.length]![0])!);
      }
    }
    return this.proven.length > before;
  }
}
