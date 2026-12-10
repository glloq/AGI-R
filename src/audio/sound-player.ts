import { DIGIT_HZ, TONE_SECONDS, TUNE_DELAY } from '../runtime/announcements';
import { CUE_ASSETS, type NoiseLayer, type SynthAsset, type ToneLayer } from './cue-assets';
import { isVariant, type Cue, type SoundKey, type VariantId } from './cues';

/** Cues closer than this are merged (a door and its lamp change on the same tick). */
const SAME_CUE_GAP_MS = 120;
export const EFFECT_VOICES = 32;
export const ANNOUNCEMENT_VOICES = 12;

export type CueSettings = { readonly pitch: number; readonly gain: number; readonly speed?: number; readonly layers?: SynthAsset };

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
  private noiseSample: AudioBuffer | undefined;
  private readonly effects = new Set<Voice>();
  private readonly announcements = new Set<Voice>();
  private readonly last = new Map<SoundKey, number>();
  /** Cues played since the session started (diagnostics and tests). */
  played = 0;
  lastCue: Cue | undefined;
  /** Loudness of the last cue played, 0 to 1 (diagnostics and tests). */
  lastVolume = 1;

  constructor(private readonly enabled: () => boolean, private readonly settings?: Partial<Record<Cue, CueSettings>>, private readonly variants?: Partial<Record<VariantId, { base: Cue; recipe: CueSettings }>>) {}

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
  play(key: SoundKey | undefined, now = performance.now(), volume = 1, settings?: CueSettings) {
    if (!key || !this.enabled()) return false;
    const variant = isVariant(key) ? this.variants?.[key] : undefined;
    const cue = isVariant(key) ? variant?.base : key;
    if (!cue) return false;
    settings ??= variant?.recipe ?? this.settings?.[cue];
    const previous = this.last.get(key);
    if (previous !== undefined && now - previous < SAME_CUE_GAP_MS) return false;
    this.last.set(key, now);
    this.played++;
    this.lastCue = cue;
    const loudness = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1;
    this.lastVolume = loudness;
    // Silent: counted (diagnostics), nothing scheduled (an exponential ramp can't start at 0).
    const gain = loudness * (settings?.gain ?? 1);
    if (gain === 0) return true;
    const context = this.ensure();
    if (!context || !this.master) return true;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const start = context.currentTime + 0.005;
    const layers = settings?.layers ?? CUE_ASSETS[cue];
    this.makeRoom(this.effects, EFFECT_VOICES - layers.length);
    const pitch = settings?.pitch ?? 1;
    const speed = settings?.speed ?? 1;
    for (const layer of layers) {
      if (layer.gain === 0) continue;
      const at = start + (layer.delay ?? 0) / speed;
      if ('wave' in layer) {
        const adjusted = pitch === 1 && speed === 1 ? layer : {
          ...layer, from: layer.from * pitch, to: layer.to * pitch,
          seconds: layer.seconds / speed, attack: (layer.attack ?? 0.008) / speed,
        };
        this.tone(context, at, adjusted, gain, this.effects);
      } else {
        const adjusted = pitch === 1 && speed === 1 ? layer : { ...layer, cutoff: layer.cutoff * pitch, seconds: layer.seconds / speed };
        this.noise(context, at, adjusted, gain);
      }
    }
    return true;
  }

  /**
   * A speaker's tune (digits 0–9, one note each), after its chime. The subtitle writes the same
   * digits: silent browsers and players without sound lose nothing.
   */
  tune(tones: string, volume = 1) {
    if (!tones || volume === 0 || !this.enabled()) return false;
    const context = this.ensure();
    if (!context || !this.master) return true;
    const start = context.currentTime + TUNE_DELAY;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const notes = [...tones.slice(0, ANNOUNCEMENT_VOICES)];
    this.makeRoom(this.announcements, ANNOUNCEMENT_VOICES - notes.length);
    notes.forEach((digit, k) => {
      const hz = DIGIT_HZ[Number(digit)] ?? DIGIT_HZ[0]!;
      this.tone(context, start + k * TONE_SECONDS, { from: hz, to: hz, seconds: TONE_SECONDS * 0.85, wave: 'triangle', gain: 0.18 }, volume, this.announcements);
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
    gain.gain.linearRampToValueAtTime(tone.gain * volume, start + Math.min(tone.attack ?? 0.008, tone.seconds * 0.9));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.seconds);
    oscillator.connect(gain).connect(this.master!);
    oscillator.start(start);
    oscillator.stop(start + tone.seconds + 0.02);
    this.track(voices, oscillator, gain);
  }

  private noiseBuffer(context: AudioContext) {
    if (this.noiseSample) return this.noiseSample;
    const frames = Math.ceil(context.sampleRate / 4);
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < frames; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = seed / 0x7fffffff * 2 - 1;
    }
    this.noiseSample = buffer;
    return buffer;
  }

  private noise(context: AudioContext, start: number, layer: NoiseLayer, volume: number) {
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer(context);
    source.loop = layer.seconds > source.buffer.duration;
    const filter = context.createBiquadFilter();
    filter.type = layer.filter ?? (layer.cutoff < 1000 ? 'lowpass' : 'highpass');
    filter.frequency.value = layer.cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(layer.gain * volume, start);
    gain.gain.linearRampToValueAtTime(0, start + layer.seconds);
    source.connect(filter).connect(gain).connect(this.master!);
    source.start(start);
    source.stop(start + layer.seconds);
    this.track(this.effects, source, filter, gain);
  }

  stop() {
    this.makeRoom(this.effects, 0);
    this.makeRoom(this.announcements, 0);
    this.last.clear();
  }

  dispose() {
    this.stop();
    this.noiseSample = undefined;
    this.master?.disconnect();
    void this.context?.close().catch(() => undefined);
    this.context = undefined;
    this.master = undefined;
  }
}
