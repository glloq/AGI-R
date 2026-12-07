import { DIGIT_HZ, TONE_SECONDS, TUNE_DELAY } from '../runtime/announcements';
import type { Cue } from './cues';

interface Tone {
  /** Start and end frequency (Hz) of the sweep. */
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
  readonly wave: OscillatorType;
  readonly gain: number;
  /** Delay before this tone (s), for two-note chimes. */
  readonly delay?: number;
}

/** Each cue as one or two short tones (a few milliseconds of CPU, no file to download). */
const TONES: Record<Exclude<Cue, 'shutter' | 'thud'>, readonly Tone[]> = {
  click: [{ from: 1800, to: 1200, seconds: 0.03, wave: 'square', gain: 0.12 }],
  'door-open': [{ from: 180, to: 420, seconds: 0.45, wave: 'sawtooth', gain: 0.06 }],
  'door-close': [{ from: 420, to: 160, seconds: 0.4, wave: 'sawtooth', gain: 0.06 }],
  unlock: [{ from: 660, to: 660, seconds: 0.12, wave: 'sine', gain: 0.18 }, { from: 990, to: 990, seconds: 0.2, wave: 'sine', gain: 0.18, delay: 0.11 }],
  success: [{ from: 523, to: 523, seconds: 0.12, wave: 'triangle', gain: 0.2 }, { from: 784, to: 784, seconds: 0.25, wave: 'triangle', gain: 0.2, delay: 0.12 }],
  error: [{ from: 160, to: 140, seconds: 0.25, wave: 'square', gain: 0.08 }],
  insert: [{ from: 520, to: 880, seconds: 0.09, wave: 'triangle', gain: 0.16 }],
  lift: [{ from: 90, to: 110, seconds: 0.6, wave: 'triangle', gain: 0.12 }],
  detect: [{ from: 1320, to: 1320, seconds: 0.15, wave: 'sine', gain: 0.12 }],
  lamp: [{ from: 2400, to: 2000, seconds: 0.05, wave: 'sine', gain: 0.06 }],
  hop: [{ from: 300, to: 620, seconds: 0.12, wave: 'triangle', gain: 0.12 }],
  // Announcement: ding-dong, before the message and its tune (docs/engine/30).
  chime: [{ from: 784, to: 784, seconds: 0.35, wave: 'sine', gain: 0.16 }, { from: 622, to: 622, seconds: 0.45, wave: 'sine', gain: 0.16, delay: 0.32 }],
};

/** Cues closer than this are merged (a door and its lamp change on the same tick). */
const SAME_CUE_GAP_MS = 120;

/**
 * Plays cues with the Web Audio API. The context is created on the first cue after a user
 * gesture (browsers refuse audio before one) and closed with the session; a browser without
 * audio, or a refused context, simply stays silent.
 */
export class SoundPlayer {
  private context: AudioContext | undefined;
  private master: GainNode | undefined;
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

  /** Plays a cue at `volume` (0 to 1, full by default: a gesture key's volume, v49). */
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
    if (cue === 'thud' || cue === 'shutter') this.noise(context, start, cue === 'thud' ? 0.18 : 0.07, cue === 'thud' ? 220 : 4000, (cue === 'thud' ? 0.35 : 0.15) * loudness);
    else for (const tone of TONES[cue]) this.tone(context, start + (tone.delay ?? 0), { ...tone, gain: tone.gain * loudness });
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
    [...tones].forEach((digit, k) => {
      const hz = DIGIT_HZ[Number(digit)] ?? DIGIT_HZ[0]!;
      this.tone(context, start + k * TONE_SECONDS, { from: hz, to: hz, seconds: TONE_SECONDS * 0.85, wave: 'triangle', gain: 0.18 });
    });
    return true;
  }

  private tone(context: AudioContext, start: number, tone: Tone) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.wave;
    oscillator.frequency.setValueAtTime(tone.from, start);
    oscillator.frequency.linearRampToValueAtTime(tone.to, start + tone.seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(tone.gain, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.seconds);
    oscillator.connect(gain).connect(this.master!);
    oscillator.start(start);
    oscillator.stop(start + tone.seconds + 0.02);
  }

  /** Filtered noise burst: a thud (low-pass) or a shutter (high-pass). */
  private noise(context: AudioContext, start: number, seconds: number, cutoff: number, level: number) {
    const frames = Math.ceil(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const data = buffer.getChannelData(0);
    // Fixed pseudo-random noise: the same sound every time, no Math.random in the engine.
    let seed = 1234567;
    for (let i = 0; i < frames; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x7fffffff * 2 - 1) * (1 - i / frames);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = cutoff < 1000 ? 'lowpass' : 'highpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(this.master!);
    source.start(start);
  }

  dispose() {
    void this.context?.close().catch(() => undefined);
    this.context = undefined;
    this.master = undefined;
  }
}
