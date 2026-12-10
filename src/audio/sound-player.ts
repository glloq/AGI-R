import { DIGIT_HZ, TONE_SECONDS, TUNE_DELAY } from '../runtime/announcements';
import { CUE_ASSETS, type NoiseLayer, type ToneLayer } from './cue-assets';
import type { Cue } from './cues';

/** Cues closer than this are merged (a door and its lamp change on the same tick). */
const SAME_CUE_GAP_MS = 120;
const EFFECT_VOICES = 32;
const ANNOUNCEMENT_VOICES = 12;

interface Voice {
  stop(): void;
}

/**
 * Plays cues with the Web Audio API. The context is created on the first cue after a user
 * gesture (browsers refuse audio before one) and closed with the session; a browser without
 * audio, or a refused context, simply stays silent.
 */
export class SoundPlayer {
  private context: AudioContext | undefined;
  private master: GainNode | undefined;
  private readonly buffers = new Map<number, AudioBuffer>();
  private readonly effects = new Set<Voice>();
  private readonly announcements = new Set<Voice>();
  private readonly last = new Map<Cue, number>();
  /** Cues played since the session started (diagnostics and tests). */
  played = 0;
  lastCue: Cue | undefined;
  /** Loudness of the last cue played, 0 to 1 (diagnostics and tests). */
  lastVolume = 1;

  constructor(private readonly enabled: () => boolean) {}

  private ensure() {
    if (this.context) return this.context;
    const Context = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!Context) return undefined;
    try {
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = 0.6;
      this.master.connect(this.context.destination);
    } catch {
      this.context = undefined;
    }
    return this.context;
  }

  /** Plays a cue at `volume` (0 to 1, full by default: a gesture key's volume, v53). */
  play(cue: Cue | undefined, now = performance.now(), volume = 1) {
    if (!cue || !this.enabled()) return false;
    const previous = this.last.get(cue);
    if (previous !== undefined && now - previous < SAME_CUE_GAP_MS) return false;
    this.last.set(cue, now);
    this.played++;
    this.lastCue = cue;
    const loudness = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1;
    this.lastVolume = loudness;
    // Silent: counted (diagnostics), nothing scheduled (an exponential ramp can't start at 0).
    if (loudness === 0) return true;
    const context = this.ensure();
    if (!context || !this.master) return true;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const start = context.currentTime + 0.005;
    const layers = CUE_ASSETS[cue];
    this.makeRoom(this.effects, EFFECT_VOICES - layers.length);
    for (const layer of layers) {
      const at = start + (layer.delay ?? 0);
      if ('wave' in layer) this.tone(context, at, layer, loudness, this.effects);
      else this.noise(context, at, layer, loudness);
    }
    return true;
  }

  /**
   * A speaker's tune (digits 0–9, one note each), after its chime. The subtitle writes the same
   * digits: silent browsers and players without sound lose nothing.
   */
  tune(tones: string) {
    if (!tones || !this.enabled()) return false;
    const context = this.ensure();
    if (!context || !this.master) return true;
    const start = context.currentTime + TUNE_DELAY;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const notes = [...tones.slice(0, ANNOUNCEMENT_VOICES)];
    this.makeRoom(this.announcements, ANNOUNCEMENT_VOICES - notes.length);
    notes.forEach((digit, k) => {
      const hz = DIGIT_HZ[Number(digit)] ?? DIGIT_HZ[0]!;
      this.tone(context, start + k * TONE_SECONDS, { from: hz, to: hz, seconds: TONE_SECONDS * 0.85, wave: 'triangle', gain: 0.18 }, 1, this.announcements);
    });
    return true;
  }

  private makeRoom(voices: Set<Voice>, available: number) {
    for (const voice of voices) {
      if (voices.size <= available) break;
      voice.stop();
    }
  }

  private track(voices: Set<Voice>, source: AudioScheduledSourceNode, ...nodes: AudioNode[]) {
    const release = () => {
      voices.delete(voice);
      source.onended = null;
      source.disconnect();
      for (const node of nodes) node.disconnect();
    };
    const voice = { stop: () => { source.stop(); release(); } };
    voices.add(voice);
    source.onended = release;
  }

  private tone(context: AudioContext, start: number, tone: ToneLayer, volume: number, voices: Set<Voice>) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.wave;
    oscillator.frequency.setValueAtTime(tone.from, start);
    oscillator.frequency.linearRampToValueAtTime(tone.to, start + tone.seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(tone.gain * volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.seconds);
    oscillator.connect(gain).connect(this.master!);
    oscillator.start(start);
    oscillator.stop(start + tone.seconds + 0.02);
    this.track(voices, oscillator, gain);
  }

  private noiseBuffer(context: AudioContext, seconds: number) {
    const cached = this.buffers.get(seconds);
    if (cached) return cached;
    const frames = Math.ceil(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const data = buffer.getChannelData(0);
    // Fixed pseudo-random noise: the same sound every time, no Math.random in the engine.
    let seed = 1234567;
    for (let i = 0; i < frames; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x7fffffff * 2 - 1) * (1 - i / frames);
    }
    this.buffers.set(seconds, buffer);
    return buffer;
  }

  private noise(context: AudioContext, start: number, layer: NoiseLayer, volume: number) {
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer(context, layer.seconds);
    const filter = context.createBiquadFilter();
    filter.type = layer.cutoff < 1000 ? 'lowpass' : 'highpass';
    filter.frequency.value = layer.cutoff;
    const gain = context.createGain();
    gain.gain.value = layer.gain * volume;
    source.connect(filter).connect(gain).connect(this.master!);
    source.start(start);
    this.track(this.effects, source, filter, gain);
  }

  dispose() {
    this.makeRoom(this.effects, 0);
    this.makeRoom(this.announcements, 0);
    this.buffers.clear();
    this.last.clear();
    this.master?.disconnect();
    void this.context?.close().catch(() => undefined);
    this.context = undefined;
    this.master = undefined;
  }
}
