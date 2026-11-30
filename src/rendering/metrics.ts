export class Metrics {
  private samples: { time: number; cpu: number; resumed: boolean }[] = [];
  private resumed = false;

  record(time: number, cpu: number) {
    this.samples.push({ time, cpu, resumed: this.resumed });
    this.resumed = false;
    if (this.samples.length > 301) this.samples.shift();
  }

  /** Rendering stopped on purpose (idle): the next interval must not count the pause. */
  interrupt() {
    this.resumed = true;
  }

  reset() {
    this.samples = [];
    this.resumed = false;
  }

  report() {
    const intervals = this.samples.slice(1).flatMap((sample, index) =>
      sample.resumed ? [] : [sample.time - this.samples[index]!.time]);
    const duration = intervals.reduce((sum, interval) => sum + interval, 0);
    return {
      frames: this.samples.length,
      fps: duration > 0 ? intervals.length * 1000 / duration : null,
      intervalP50: percentile(intervals, 0.5),
      intervalP95: percentile(intervals, 0.95),
      intervalP99: percentile(intervals, 0.99),
      cpuP95: percentile(this.samples.map(sample => sample.cpu), 0.95),
    };
  }
}

export function percentile(samples: number[], quantile: number) {
  samples.sort((a, b) => a - b);
  return samples[Math.ceil(samples.length * quantile) - 1] ?? null;
}
