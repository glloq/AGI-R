type Signal = boolean | number;
export type ExpectedSignal = readonly [entity: string, value: Signal];

export class SandboxCheck {
  private readonly values = new Map<string, Signal>();
  readonly evidence: { entity: string; expected: Signal; observed: Signal }[] = [];

  constructor(readonly steps: readonly ExpectedSignal[], initial: (id: string) => Signal | undefined) {
    for (const [id] of steps) {
      const value = initial(id);
      if (value !== undefined) this.values.set(id, value);
    }
    this.advance();
  }

  observe(id: string, value: Signal) {
    this.values.set(id, value);
    this.advance();
  }

  private advance() {
    while (true) {
      const step = this.steps[this.evidence.length];
      if (!step) return;
      const [entity, expected] = step;
      const value = this.values.get(entity);
      if (typeof expected === 'number' && typeof value === 'number'
        ? Math.abs(value - expected) > 0.001
        : value !== expected) return;
      this.evidence.push({ entity, expected, observed: value! });
    }
  }
}
