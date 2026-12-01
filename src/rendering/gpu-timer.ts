/**
 * GPU time of a frame with EXT_disjoint_timer_query_webgl2, when the browser exposes it (often
 * not: privacy settings, software rendering). Queries are read a few frames later, never waited
 * for; a disjoint event (GPU clock reset) discards the pending results.
 */
interface TimerExtension {
  readonly TIME_ELAPSED_EXT: number;
  readonly GPU_DISJOINT_EXT: number;
}

export class GpuTimer {
  private readonly ext: TimerExtension | null;
  private readonly pending: { query: WebGLQuery; frame: number }[] = [];
  private active: WebGLQuery | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExtension | null;
  }

  get available() {
    return this.ext !== null;
  }

  begin() {
    if (!this.ext || this.active || this.pending.length > 8) return;
    const query = this.gl.createQuery();
    if (!query) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, query);
    this.active = query;
  }

  end(frame: number) {
    if (!this.ext || !this.active) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending.push({ query: this.active, frame });
    this.active = null;
  }

  /** Results ready since the last call: frame number and milliseconds. */
  poll(): { frame: number; ms: number }[] {
    if (!this.ext) return [];
    const ready: { frame: number; ms: number }[] = [];
    const disjoint = Boolean(this.gl.getParameter(this.ext.GPU_DISJOINT_EXT));
    while (this.pending.length) {
      const { query, frame } = this.pending[0]!;
      if (!disjoint && !this.gl.getQueryParameter(query, this.gl.QUERY_RESULT_AVAILABLE)) break;
      this.pending.shift();
      if (!disjoint) ready.push({ frame, ms: Number(this.gl.getQueryParameter(query, this.gl.QUERY_RESULT)) / 1e6 });
      this.gl.deleteQuery(query);
    }
    return ready;
  }

  dispose() {
    for (const { query } of this.pending) this.gl.deleteQuery(query);
    this.pending.length = 0;
    if (this.active) this.gl.deleteQuery(this.active);
    this.active = null;
  }
}
