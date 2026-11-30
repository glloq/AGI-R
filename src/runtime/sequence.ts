import { sequencePorts } from '../content/room';

type Port = typeof sequencePorts[number];
type Read = (port: Port | 'reset') => boolean;

export class Sequence {
  private previous = new Set<Port>();
  private progress = 0;
  private readonly prefixes: number[];

  constructor(private readonly steps: readonly Port[], read: Read) {
    this.previous = new Set(sequencePorts.filter(read));
    this.prefixes = new Array<number>(steps.length).fill(0);
    for (let i = 1; i < steps.length; i++) {
      let prefix = this.prefixes[i - 1]!;
      while (prefix && steps[i] !== steps[prefix]) prefix = this.prefixes[prefix - 1]!;
      if (steps[i] === steps[prefix]) prefix++;
      this.prefixes[i] = prefix;
    }
  }

  get state() {
    return { previous: [...this.previous], progress: this.progress };
  }

  restore(state: { previous: readonly string[]; progress: number }) {
    if (!Number.isInteger(state.progress) || state.progress < 0 || state.progress > this.steps.length ||
        !state.previous.every(port => (sequencePorts as readonly string[]).includes(port))) return false;
    this.previous = new Set(state.previous as Port[]);
    this.progress = state.progress;
    return true;
  }

  sample(read: Read, publish: (active: boolean) => boolean) {
    const active = sequencePorts.filter(read);
    const rising = active.filter(port => !this.previous.has(port));
    this.previous = new Set(active);
    if (read('reset')) {
      if (publish(false)) this.progress = 0;
      return;
    }
    if (this.progress === this.steps.length) {
      publish(true);
      return;
    }
    if (rising.length > 1) this.progress = 0;
    if (rising.length !== 1) return;

    const port = rising[0];
    while (this.progress && port !== this.steps[this.progress]) {
      this.progress = this.prefixes[this.progress - 1]!;
    }
    if (port === this.steps[this.progress]) this.progress++;
    if (this.progress === this.steps.length) publish(true);
  }
}
