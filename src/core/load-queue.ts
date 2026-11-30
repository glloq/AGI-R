interface Pending {
  priority: number;
  bytes: number;
  start(): void;
  cancel(): void;
}

export class LoadQueue {
  private readonly pending: Pending[] = [];
  private active = 0;
  private reserved = 0;
  private peakActive = 0;
  private peakBytes = 0;
  private cancelled = 0;
  private failed = 0;
  private completed = 0;

  constructor(private readonly slots: number, private readonly byteLimit: number) {
    if (!Number.isSafeInteger(slots) || slots < 1 || !Number.isSafeInteger(byteLimit) || byteLimit < 0) {
      throw new RangeError('Budget de file invalide.');
    }
  }

  snapshot() {
    return { pending: this.pending.length, active: this.active, reservedBytes: this.reserved,
      peakActive: this.peakActive, peakReservedBytes: this.peakBytes, cancelled: this.cancelled,
      failed: this.failed, completed: this.completed };
  }

  enqueue<T>(priority: number, bytes: number, signal: AbortSignal, work: () => Promise<T>): Promise<T> {
    if (signal.aborted) return Promise.reject(signal.reason);
    if (!Number.isSafeInteger(bytes) || bytes < 0 || bytes > this.byteLimit) {
      return Promise.reject(new Error('Budget de chargement dépassé.'));
    }
    return new Promise((resolve, reject) => {
      const job: Pending = {
        priority, bytes,
        start: () => {
          signal.removeEventListener('abort', job.cancel);
          void Promise.resolve().then(() => {
            signal.throwIfAborted();
            return work();
          }).then(value => {
            this.completed++;
            resolve(value);
          }, error => {
            if (signal.aborted) this.cancelled++;
            else this.failed++;
            reject(error);
          }).finally(() => {
            this.active--;
            this.reserved -= bytes;
            this.pump();
          });
        },
        cancel: () => {
          const index = this.pending.indexOf(job);
          if (index < 0) return;
          this.pending.splice(index, 1);
          this.cancelled++;
          reject(signal.reason);
          this.pump();
        },
      };
      signal.addEventListener('abort', job.cancel, { once: true });
      this.pending.push(job);
      this.pending.sort((a, b) => a.priority - b.priority);
      this.pump();
    });
  }

  private pump() {
    while (this.active < this.slots) {
      const job = this.pending[0];
      if (!job || this.reserved + job.bytes > this.byteLimit) return;
      this.pending.shift();
      this.active++;
      this.reserved += job.bytes;
      this.peakActive = Math.max(this.peakActive, this.active);
      this.peakBytes = Math.max(this.peakBytes, this.reserved);
      job.start();
    }
  }
}
