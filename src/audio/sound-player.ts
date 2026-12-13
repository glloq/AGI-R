import { DIGIT_HZ, TONE_SECONDS, TUNE_DELAY } from '../runtime/announcements';
import { CUE_ASSETS, type Decay, type NoiseLayer, type SynthAsset, type ToneLayer } from './cue-assets';
import { isVariant, type Cue, type SoundKey, type VariantId } from './cues';
import { ROLL_RECIPES, rollLevel } from './rolling';
import type { RollSound } from '../content/surface-presets';

/** Cues closer than this are merged (a door and its lamp change on the same tick). */
const SAME_CUE_GAP_MS = 120;
export const EFFECT_VOICES = 32;
export const ANNOUNCEMENT_VOICES = 12;

/** `vary`: the most each play may stray, in semitones of pitch and decibels of loudness (SO-V5). */
export type CueSettings = {
  readonly pitch: number; readonly gain: number; readonly speed?: number; readonly layers?: SynthAsset;
  readonly vary?: { readonly pitch?: number; readonly gain?: number };
};

/** Shapes a layer's loudness: a linear attack to `peak`, then its decay until `seconds` (SO-V5). */
function envelope(param: AudioParam, start: number, seconds: number, peak: number, attack: number, decay: Decay) {
  const top = start + Math.min(attack, seconds * 0.9);
  const end = start + seconds;
  if (attack > 0) {
    param.setValueAtTime(0, start);
    param.linearRampToValueAtTime(peak, top);
  } else param.setValueAtTime(peak, start);
  if (decay === 'exp') param.exponentialRampToValueAtTime(0.0001, end);
  else {
    // Hold: the level stays, then a short release (a third of the layer at most) avoids a click.
    if (decay === 'hold') param.setValueAtTime(peak, Math.max(top, end - Math.min(0.06, seconds / 3)));
    param.linearRampToValueAtTime(0, end);
  }
}

interface Voice {
  stop(): void;
}

/**
 * A sound heard through a wall (SO-U9): its highs stay behind. One low-pass shared by every
 * muffled voice, built on the first one: no node more per voice, nothing when no wall is crossed.
 */
export const MUFFLE_HZ = 700;

/** The one rolling voice (MS-4): looping noise → floor filter → joint pulses → loudness. */
interface RollingVoice {
  readonly source: AudioBufferSourceNode;
  readonly filter: BiquadFilterNode;
  readonly pulse: GainNode;
  readonly pulser: OscillatorNode;
  readonly depth: GainNode;
  readonly out: GainNode;
  kind: RollSound | undefined;
}

/**
 * Plays cues with the Web Audio API. The context is created on the first cue after a user
 * gesture (browsers refuse audio before one) and closed with the session; a browser without
 * audio, or a refused context, simply stays silent.
 */
export class SoundPlayer {
  private context: AudioContext | undefined;
  private master: GainNode | undefined;
  private muffle: BiquadFilterNode | undefined;
  private noiseSample: AudioBuffer | undefined;
  private readonly effects = new Set<Voice>();
  private readonly announcements = new Set<Voice>();
  private readonly last = new Map<SoundKey, number>();
  /** Cues played since the session started (diagnostics and tests). */
  played = 0;
  lastCue: Cue | undefined;
  /** Loudness of the last cue played, 0 to 1 (diagnostics and tests). */
  lastVolume = 1;
  /** The last cue played came through a wall (diagnostics and tests). */
  lastMuffled = false;
  private rolling: RollingVoice | undefined;
  /** Floor and loudness of the rolling noise (diagnostics and tests; MS-4). */
  rollingKind: RollSound | undefined;
  rollingGain = 0;

  constructor(
    private readonly enabled: () => boolean,
    private readonly settings?: Partial<Record<Cue, CueSettings>>,
    private readonly variants?: Partial<Record<VariantId, { base: Cue; recipe: CueSettings }>>,
    /** Draws of the per-play swing (`vary`): presentation only, the world and replays never see it. */
    private readonly random: () => number = Math.random,
  ) {}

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

  /** Where a voice goes: the master, or the low-pass of the sounds heard through a wall. */
  private out(context: AudioContext, muffled: boolean): AudioNode {
    if (!muffled) return this.master!;
    if (!this.muffle) {
      this.muffle = context.createBiquadFilter();
      this.muffle.type = 'lowpass';
      this.muffle.frequency.value = MUFFLE_HZ;
      this.muffle.connect(this.master!);
    }
    return this.muffle;
  }

  /**
   * Plays a cue at `volume` (0 to 1, full by default: a gesture key's volume, v53); `muffled`
   * when it is heard through a wall.
   */
  play(key: SoundKey | undefined, now = performance.now(), volume = 1, settings?: CueSettings, muffled = false) {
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
    this.lastMuffled = muffled;
    // Silent: counted (diagnostics), nothing scheduled (an exponential ramp can't start at 0).
    const vary = settings?.vary;
    // One draw each in −1…1: the swing is symmetric round the recipe.
    const swing = (range: number | undefined) => range ? range * (this.random() * 2 - 1) : 0;
    const gain = loudness * (settings?.gain ?? 1) * 10 ** (swing(vary?.gain) / 20);
    if (gain === 0) return true;
    const context = this.ensure();
    if (!context || !this.master) return true;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const start = context.currentTime + 0.005;
    const out = this.out(context, muffled);
    const layers = settings?.layers ?? CUE_ASSETS[cue];
    this.makeRoom(this.effects, EFFECT_VOICES - layers.length);
    const pitch = (settings?.pitch ?? 1) * 2 ** (swing(vary?.pitch) / 12);
    const speed = settings?.speed ?? 1;
    for (const layer of layers) {
      if (layer.gain === 0) continue;
      const at = start + (layer.delay ?? 0) / speed;
      if ('wave' in layer) {
        const adjusted = pitch === 1 && speed === 1 ? layer : {
          ...layer, from: layer.from * pitch, to: layer.to * pitch,
          seconds: layer.seconds / speed, attack: (layer.attack ?? 0.008) / speed,
        };
        this.tone(context, at, adjusted, gain, this.effects, out);
      } else {
        const adjusted = pitch === 1 && speed === 1 ? layer : {
          ...layer, cutoff: layer.cutoff * pitch, seconds: layer.seconds / speed, attack: layer.attack && layer.attack / speed,
        };
        this.noise(context, at, adjusted, gain, out);
      }
    }
    return true;
  }

  /**
   * A speaker's tune (digits 0–9, one note each), after its chime. The subtitle writes the same
   * digits: silent browsers and players without sound lose nothing.
   */
  tune(tones: string, volume = 1, muffled = false) {
    if (!tones || volume === 0 || !this.enabled()) return false;
    const context = this.ensure();
    if (!context || !this.master) return true;
    const start = context.currentTime + TUNE_DELAY;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const out = this.out(context, muffled);
    const notes = [...tones.slice(0, ANNOUNCEMENT_VOICES)];
    this.makeRoom(this.announcements, ANNOUNCEMENT_VOICES - notes.length);
    notes.forEach((digit, k) => {
      const hz = DIGIT_HZ[Number(digit)] ?? DIGIT_HZ[0]!;
      this.tone(context, start + k * TONE_SECONDS, { from: hz, to: hz, seconds: TONE_SECONDS * 0.85, wave: 'triangle', gain: 0.18 }, volume, this.announcements, out);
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

  private tone(context: AudioContext, start: number, tone: ToneLayer, volume: number, voices: Set<Voice>, out: AudioNode) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.wave;
    oscillator.frequency.setValueAtTime(tone.from, start);
    oscillator.frequency.linearRampToValueAtTime(tone.to, start + tone.seconds);
    envelope(gain.gain, start, tone.seconds, tone.gain * volume, tone.attack ?? 0.008, tone.decay ?? 'exp');
    oscillator.connect(gain).connect(out);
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

  private noise(context: AudioContext, start: number, layer: NoiseLayer, volume: number, out: AudioNode) {
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer(context);
    source.loop = layer.seconds > source.buffer.duration;
    const filter = context.createBiquadFilter();
    filter.type = layer.filter ?? (layer.cutoff < 1000 ? 'lowpass' : 'highpass');
    filter.frequency.value = layer.cutoff;
    if (layer.q !== undefined) filter.Q.value = layer.q;
    const gain = context.createGain();
    envelope(gain.gain, start, layer.seconds, layer.gain * volume, layer.attack ?? 0, layer.decay ?? 'linear');
    source.connect(filter).connect(gain).connect(out);
    source.start(start);
    source.stop(start + layer.seconds);
    this.track(this.effects, source, filter, gain);
  }

  /**
   * The noise of the tracks on the floor (MS-4): `kind` the floor's rolling sound (undefined: in the
   * air, or not rolling), `speed` the robot's speed (m/s). Called each frame; the voice is built once,
   * on the first move, and only its loudness, filter and pulses follow the robot.
   */
  roll(kind: RollSound | undefined, speed: number) {
    const { gain, cutoff, pulses } = kind && this.enabled() ? rollLevel(kind, speed) : { gain: 0, cutoff: 0, pulses: 0 };
    this.rollingKind = gain > 0 ? kind : undefined;
    this.rollingGain = gain;
    if (gain === 0 && !this.rolling) return;
    const context = gain > 0 ? this.ensure() : this.context;
    if (!context || !this.master) return;
    const voice = this.rolling ??= this.rollingVoice(context);
    const now = context.currentTime;
    voice.out.gain.setTargetAtTime(gain, now, 0.06);
    if (!kind || gain === 0) return;
    const recipe = ROLL_RECIPES[kind];
    if (voice.kind !== kind) {
      voice.kind = kind;
      voice.filter.type = recipe.filter;
      voice.filter.Q.setValueAtTime(recipe.q, now);
    }
    voice.filter.frequency.setTargetAtTime(cutoff, now, 0.05);
    // The pulses swing the noise between 1 − depth and 1 (joints crossed); none on a smooth floor.
    const depth = pulses > 0 ? recipe.depth / 2 : 0;
    voice.pulse.gain.setTargetAtTime(1 - depth, now, 0.05);
    voice.depth.gain.setTargetAtTime(depth, now, 0.05);
    voice.pulser.frequency.setTargetAtTime(Math.max(0.1, pulses), now, 0.05);
  }

  private rollingVoice(context: AudioContext): RollingVoice {
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer(context);
    source.loop = true;
    const filter = context.createBiquadFilter();
    const pulse = context.createGain();
    const pulser = context.createOscillator();
    pulser.type = 'square';
    const depth = context.createGain();
    depth.gain.value = 0;
    const out = context.createGain();
    out.gain.value = 0;
    pulser.connect(depth).connect(pulse.gain);
    source.connect(filter).connect(pulse).connect(out).connect(this.master!);
    source.start();
    pulser.start();
    return { source, filter, pulse, pulser, depth, out, kind: undefined };
  }

  private stopRolling() {
    const voice = this.rolling;
    if (!voice) return;
    this.rolling = undefined;
    this.rollingKind = undefined;
    this.rollingGain = 0;
    try { voice.source.stop(); voice.pulser.stop(); } catch { /* already stopped */ }
    for (const node of [voice.source, voice.filter, voice.pulse, voice.pulser, voice.depth, voice.out]) node.disconnect();
  }

  stop() {
    this.stopRolling();
    this.makeRoom(this.effects, 0);
    this.makeRoom(this.announcements, 0);
    this.last.clear();
  }

  dispose() {
    this.stop();
    this.noiseSample = undefined;
    this.muffle?.disconnect();
    this.muffle = undefined;
    this.master?.disconnect();
    void this.context?.close().catch(() => undefined);
    this.context = undefined;
    this.master = undefined;
  }
}
