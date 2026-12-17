/**
 * A Web Audio context without sound, for the tests and the audio bench (lot A1): it builds plain
 * objects and counts what the player asks for (nodes created, alive, buffers and their PCM bytes),
 * so the work of the sound code can be measured in Node.
 */
export class FakeParam {
  value = 0;
  target: number | undefined;
  events = 0;
  setValueAtTime(value: number) { this.value = value; this.events++; return this; }
  linearRampToValueAtTime(value: number) { this.target = value; this.events++; return this; }
  exponentialRampToValueAtTime(value: number) { this.target = value; this.events++; return this; }
  setTargetAtTime(value: number) { this.target = value; this.events++; return this; }
  cancelScheduledValues() { return this; }
  cancelAndHoldAtTime() { return this; }
}

export interface AudioCounts {
  nodes: number;
  alive: number;
  oscillators: number;
  bufferSources: number;
  filters: number;
  buffers: number;
  pcmBytes: number;
  contexts: number;
  closed: number;
}

export function audioCounts(): AudioCounts {
  return { nodes: 0, alive: 0, oscillators: 0, bufferSources: 0, filters: 0, buffers: 0, pcmBytes: 0, contexts: 0, closed: 0 };
}

export class FakeNode {
  onended: (() => void) | null = null;
  type = '';
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  buffer: unknown;
  frequency = new FakeParam();
  detune = new FakeParam();
  playbackRate = new FakeParam();
  Q = new FakeParam();
  gain = new FakeParam();
  delayTime = new FakeParam();
  pan = new FakeParam();
  started = 0;
  stopped = 0;
  /** When the source was asked to stop (context time), or undefined while it plays. */
  stopAt: number | undefined;
  ended = false;
  disconnected = 0;
  private listeners: (() => void)[] = [];
  constructor(private readonly counts: AudioCounts) { counts.nodes++; counts.alive++; }
  connect<T>(node: T) { return node; }
  disconnect() { if (!this.disconnected) this.counts.alive--; this.disconnected++; }
  /** When the source was asked to start (context time). */
  startedAt: number | undefined;
  offset: number | undefined;
  playFor: number | undefined;
  start(when = 0, offset?: number, duration?: number) { this.started++; this.startedAt = when; this.offset = offset; this.playFor = duration; }
  stop(when = 0) { this.stopped++; this.stopAt = Math.min(this.stopAt ?? Infinity, when); }
  addEventListener(_type: string, listener: () => void) { this.listeners.push(listener); }
  /** Ends the source as the browser would once its stop time is reached. */
  end() { if (this.ended) return; this.ended = true; this.onended?.(); for (const listener of this.listeners.splice(0)) listener(); }
}

export class FakeBuffer {
  readonly duration: number;
  private readonly channels: Float32Array[];
  constructor(readonly numberOfChannels: number, readonly length: number, readonly sampleRate: number) {
    this.duration = length / sampleRate;
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  getChannelData(channel: number) { return this.channels[channel]!; }
  copyToChannel(source: Float32Array, channel: number) { this.channels[channel]!.set(source.subarray(0, this.length)); }
}

/** A class to stub as `AudioContext`, and the counters it fills. */
export function fakeAudioContext(sampleRate = 8000) {
  const counts = audioCounts();
  const sources: FakeNode[] = [];
  const made: { currentTime: number }[] = [];
  class FakeContext {
    currentTime = 0;
    readonly sampleRate = sampleRate;
    state = 'running';
    readonly destination = new FakeNode(counts);
    constructor() { counts.contexts++; made.push(this); }
    createGain = () => new FakeNode(counts);
    createDelay = () => new FakeNode(counts);
    createStereoPanner = () => new FakeNode(counts);
    createBiquadFilter = () => { counts.filters++; return new FakeNode(counts); };
    createBufferSource = () => { counts.bufferSources++; const node = new FakeNode(counts); sources.push(node); return node; };
    createOscillator = () => { counts.oscillators++; const node = new FakeNode(counts); sources.push(node); return node; };
    createBuffer = (channels: number, frames: number, rate: number) => {
      counts.buffers++;
      counts.pcmBytes += channels * frames * 4;
      return new FakeBuffer(channels, frames, rate);
    };
    resume = async () => { this.state = 'running'; };
    close = async () => { counts.closed++; this.state = 'closed'; };
  }
  /** Ends every source started so far (the browser reaching their stop times). */
  const endAll = () => { for (const source of sources.splice(0)) if (source.stopped) source.end(); };
  /** Moves the clock of the last context made, ending the sources whose stop time is passed. */
  const advance = (seconds: number) => {
    const current = made.at(-1);
    if (!current) return;
    current.currentTime += seconds;
    for (let index = sources.length - 1; index >= 0; index--) {
      const source = sources[index]!;
      if (source.stopAt !== undefined && source.stopAt <= current.currentTime) {
        sources.splice(index, 1);
        source.end();
      }
    }
  };
  /** Sources started and not yet ended. */
  const playing = () => sources.filter(source => source.started && !source.ended).length;
  return { FakeContext, counts, sources, endAll, advance, playing };
}
