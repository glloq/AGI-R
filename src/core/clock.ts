export type RenderRate = 20 | 30;

const STEP = 1000 / 30;
/** Fixed simulation step in seconds (30 Hz). */
export const TICK_SECONDS = STEP / 1000;
const EPSILON = 0.00001;

/** Time arguments are monotonic milliseconds. Simulation ticks use seconds. */
export class EngineClock {
  private previous: number | undefined;
  private deadline: number | undefined;
  private lastRender: number | undefined;
  private accumulator = 0;
  lostTicks = 0;
  ticks = 0;
  /** Simulated seconds per real second (test tools: slow motion, fast forward). Steps keep their fixed length. */
  scale = 1;

  pause() {
    this.resetSimulation();
    this.deadline = undefined;
  }

  resetSimulation() {
    this.previous = undefined;
    this.accumulator = 0;
  }

  step(tick: (seconds: number) => void) {
    tick(STEP / 1000);
    this.ticks++;
  }

  /** Milliseconds until the next render pass is due (0 when it is, or when none is planned yet). */
  untilRender(now: number) {
    return this.deadline === undefined ? 0 : Math.max(0, this.deadline - now);
  }

  advance(now: number, rate: RenderRate, tick: (seconds: number) => void, simulate = true): boolean {
    const elapsed = this.previous === undefined ? 0 : Math.max(0, now - this.previous);
    this.previous = now;
    this.accumulator = simulate ? this.accumulator + elapsed * this.scale : 0;
    const due = Math.floor((this.accumulator + EPSILON) / STEP);
    this.accumulator = Math.max(0, this.accumulator - due * STEP);
    const executed = Math.min(3, due);
    this.lostTicks += due - executed;
    for (let i = 0; i < executed; i++) {
      this.step(tick);
    }

    const period = 1000 / rate;
    this.deadline ??= Math.max(now, (this.lastRender ?? -Infinity) + STEP);
    if (now + EPSILON < this.deadline) return false;
    this.deadline += (Math.floor(Math.max(0, now - this.deadline + EPSILON) / period) + 1) * period;
    this.lastRender = now;
    return true;
  }
}
