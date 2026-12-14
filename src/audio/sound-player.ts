import { DIGIT_HZ, TUNE_DELAY } from '../runtime/announcements';
import { digitHz, tuneNotes, TUNE_SCALES, type Tune } from '../content/tune';
import { INSTRUMENTS, partialSeconds } from './instruments';
import { LOOP_RECIPES } from './loops';
import { MAX_LOOP_VOICES, type SoundLoopKind } from '../content/sound-loops';
import { CUE_ASSETS, type Decay, type NoiseLayer, type SynthAsset, type ToneLayer } from './cue-assets';
import { isVariant, type Cue, type SoundKey, type VariantId } from './cues';
import { ROLL_RECIPES, rollLevel } from './rolling';
import type { RollSound } from '../content/surface-presets';
import { masterVolume, onMasterVolume } from './volume';

/** Cues closer than this are merged (a door and its lamp change on the same tick). */
const SAME_CUE_GAP_MS = 120;
/**
 * Gain of the master at 100 % volume. It was 0.6, which left the recipes (0.06 to 0.2) around
 * −30 dBFS: too quiet on laptop speakers. The limiter after it keeps several sounds from clipping.
 */
export const MASTER_GAIN = 2;
export const EFFECT_VOICES = 32;
export const ANNOUNCEMENT_VOICES = 12;
/** Oscillators of one tune at most (SO-M1): 12 notes, their partials and accompaniment. */
export const TUNE_VOICES = 48;
/** Vibrato of the flute and the soft voice (SO-M6): 5,5 swings a second, ±12 cents. */
export const VIBRATO_HZ = 5.5;
export const VIBRATO_CENTS = 12;
/** How far ahead the notes of a tune are scheduled (s, SO-M5). */
export const TUNE_LOOKAHEAD = 2.5;
/** A tune of 12 notes at most (the length before SO-M5) is scheduled at once, as before. */
const SHORT_TUNE = 12;

/** The echo of the tunes (SO-M1): a delay looped through a feedback gain, one per output. */
interface Echo { readonly delay: DelayNode; readonly feedback: GainNode; readonly send: GainNode }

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

/** One continuous sound of an object (SO-U6): looped noise → filter → swell → loudness → output. */
interface LoopVoice {
  readonly kind: SoundLoopKind;
  readonly nodes: readonly AudioNode[];
  readonly sources: readonly AudioScheduledSourceNode[];
  readonly out: GainNode;
  muffled: boolean;
}

/** What a loop sounds like where R-01 stands this frame: its loudness, through a wall or not. */
export interface LoopLevel { readonly id: string; readonly kind: SoundLoopKind; readonly gain: number; readonly muffled: boolean }

/**
 * Plays cues with the Web Audio API. The context is created on the first cue after a user
 * gesture (browsers refuse audio before one) and closed with the session; a browser without
 * audio, or a refused context, simply stays silent.
 */
export class SoundPlayer {
  private context: AudioContext | undefined;
  private master: GainNode | undefined;
  private limiter: DynamicsCompressorNode | undefined;
  private stopVolume: (() => void) | undefined;
  private muffle: BiquadFilterNode | undefined;
  private readonly echoes = new Map<AudioNode, Echo>();
  private sway: GainNode | undefined;
  private readonly loopVoices = new Map<string, LoopVoice>();
  /** Loops heard now, by object (diagnostics and tests; SO-U6). */
  loopGains: Record<string, number> = {};
  private swayLfo: OscillatorNode | undefined;
  /** The pending steps of the long tunes being played (SO-M5). */
  private readonly tuneTimers = new Set<ReturnType<typeof setTimeout>>();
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
      this.master.gain.value = MASTER_GAIN * masterVolume();
      // A limiter after the master: louder sounds without clipping when several play at once.
      if (typeof this.context.createDynamicsCompressor === 'function') {
        this.limiter = this.context.createDynamicsCompressor();
        this.limiter.threshold.value = -6;
        this.limiter.knee.value = 6;
        this.limiter.ratio.value = 12;
        this.limiter.attack.value = 0.003;
        this.limiter.release.value = 0.15;
        this.master.connect(this.limiter).connect(this.context.destination);
      } else {
        this.master.connect(this.context.destination);
      }
      this.stopVolume = onMasterVolume((volume) => {
        if (this.master && this.context) this.master.gain.setTargetAtTime(MASTER_GAIN * volume, this.context.currentTime, 0.03);
      });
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
   * digits: silent browsers and players without sound lose nothing. `tune` says how it sounds
   * (SO-M1): absent, triangle beeps on the major scale as before. `delay`: the chime's time before
   * the notes (none for a note tried in the Lab).
   */
  tune(tones: string, volume = 1, muffled = false, tune?: Tune, delay = TUNE_DELAY) {
    if (!tones || volume === 0 || !this.enabled()) return false;
    const context = this.ensure();
    if (!context || !this.master) return true;
    const start = context.currentTime + delay;
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const out = this.out(context, muffled);
    const notes = tuneNotes(tones, tune, DIGIT_HZ);
    const instrument = tune?.instrument ?? 'bip';
    const partials = INSTRUMENTS[instrument];
    const thirds = tune?.harmony === 'tierces';
    const echo = tune?.echo ? this.echo(context, out, start, tune.echo, 60 / (tune.tempo ?? 150)) : undefined;
    const play = (hz: number, at: number, slot: number, level: number) => {
      for (const partial of partials) {
        const seconds = partialSeconds(partial, slot, instrument);
        this.tone(context, start + at, {
          from: hz * partial.ratio, to: hz * partial.ratio, seconds, wave: partial.wave,
          gain: partial.gain * level, attack: Math.min(partial.attack, seconds / 3), decay: partial.decay,
        }, volume, this.announcements, out, echo, partial.vibrato ? this.vibrato(context) : undefined);
      }
    };
    // A long tune (SO-M5) is scheduled a little ahead at a time: only the notes of the next
    // seconds hold oscillators, whatever its length. A short one is scheduled at once, as before.
    let next = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      const horizon = notes.length <= SHORT_TUNE ? Infinity : context.currentTime - start + TUNE_LOOKAHEAD;
      const due: typeof notes = [];
      while (next < notes.length && notes[next]!.at < horizon) due.push(notes[next++]!);
      this.makeRoom(this.announcements, TUNE_VOICES - due.length * partials.length * (thirds ? 2 : 1) - 1);
      for (const note of due) {
        play(note.hz, note.at, note.seconds, 1);
        // A third below in the scale: two degrees down, softer.
        if (thirds) play(digitHz(note.digit - 2, tune?.scale, tune?.key), note.at, note.seconds, 0.5);
      }
      if (timer !== undefined) this.tuneTimers.delete(timer);
      timer = next < notes.length ? setTimeout(schedule, TUNE_LOOKAHEAD * 500) : undefined;
      if (timer !== undefined) this.tuneTimers.add(timer);
    };
    schedule();
    const last = notes.at(-1);
    if (tune?.harmony === 'basse' && last) {
      // The tonic an octave below, held under the whole tune.
      const steps = TUNE_SCALES[tune.scale ?? 'majeur'].length;
      const seconds = last.at + Math.max(last.seconds, 0.6);
      this.tone(context, start, { from: digitHz(-steps, tune.scale, tune.key), to: digitHz(-steps, tune.scale, tune.key), seconds, wave: 'sine', gain: 0.09, attack: 0.2, decay: 'hold' }, volume, this.announcements, out, echo);
    }
    return true;
  }

  /** The echo bus of an output, set for one tune: `amount` comes back each `beat` × ¾ (≤ 0.6 s). */
  private echo(context: AudioContext, out: AudioNode, start: number, amount: number, beat: number) {
    let echo = this.echoes.get(out);
    if (!echo) {
      const delay = context.createDelay(1);
      const feedback = context.createGain();
      const send = context.createGain();
      send.connect(delay).connect(feedback).connect(delay);
      delay.connect(out);
      echo = { delay, feedback, send };
      this.echoes.set(out, echo);
    }
    echo.delay.delayTime.setValueAtTime(Math.min(0.6, beat * 0.75), start);
    echo.feedback.gain.setValueAtTime(amount * 0.6, start);
    echo.send.gain.setValueAtTime(amount, start);
    return echo.send;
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

  /**
   * The vibrato of the tunes (SO-M6): one slow oscillator for the whole player, its swing in cents
   * fed to the detune of every note that sways: two nodes once, none per note.
   */
  private vibrato(context: AudioContext) {
    if (this.sway) return this.sway;
    const lfo = context.createOscillator();
    lfo.frequency.value = VIBRATO_HZ;
    const depth = context.createGain();
    depth.gain.value = VIBRATO_CENTS;
    lfo.connect(depth);
    lfo.start();
    this.sway = depth;
    this.swayLfo = lfo;
    return depth;
  }

  private tone(context: AudioContext, start: number, tone: ToneLayer, volume: number, voices: Set<Voice>, out: AudioNode, echo?: AudioNode, sway?: AudioNode) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.wave;
    oscillator.frequency.setValueAtTime(tone.from, start);
    oscillator.frequency.linearRampToValueAtTime(tone.to, start + tone.seconds);
    envelope(gain.gain, start, tone.seconds, tone.gain * volume, tone.attack ?? 0.008, tone.decay ?? 'exp');
    oscillator.connect(gain).connect(out);
    if (echo) gain.connect(echo);
    if (sway) {
      sway.connect(oscillator.detune);
      // Unhooked when the note ends, so the shared vibrato keeps no dead note.
      const release = () => sway.disconnect(oscillator.detune);
      oscillator.addEventListener('ended', release, { once: true });
    }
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

  /**
   * The continuous sounds heard where R-01 stands (SO-U6), called a few times a second: the
   * loudest `MAX_LOOP_VOICES` play, each voice built once and only its loudness following R-01; a
   * loop no longer heard fades out and is released.
   */
  loops(levels: readonly LoopLevel[]) {
    const heard = this.enabled() ? [...levels].filter(level => level.gain > 0.005).sort((a, b) => b.gain - a.gain).slice(0, MAX_LOOP_VOICES) : [];
    this.loopGains = Object.fromEntries(heard.map(level => [level.id, level.gain]));
    if (!heard.length && !this.loopVoices.size) return;
    const context = heard.length ? this.ensure() : this.context;
    if (!context || !this.master) return;
    const now = context.currentTime;
    const keep = new Set(heard.map(level => level.id));
    for (const [id, voice] of this.loopVoices) {
      if (keep.has(id)) continue;
      voice.out.gain.setTargetAtTime(0, now, 0.15);
      this.loopVoices.delete(id);
      for (const source of voice.sources) source.stop(now + 0.8);
      const sources = voice.sources;
      sources[0]!.onended = () => { for (const node of voice.nodes) node.disconnect(); };
    }
    for (const level of heard) {
      let voice = this.loopVoices.get(level.id);
      if (!voice || voice.kind !== level.kind) {
        if (voice) { for (const source of voice.sources) source.stop(); for (const node of voice.nodes) node.disconnect(); }
        voice = this.loopVoice(context, level.kind, level.muffled);
        this.loopVoices.set(level.id, voice);
      }
      if (voice.muffled !== level.muffled) {
        voice.out.disconnect();
        voice.out.connect(this.out(context, level.muffled));
        voice.muffled = level.muffled;
      }
      voice.out.gain.setTargetAtTime(LOOP_RECIPES[level.kind].gain * level.gain, now, 0.12);
    }
  }

  private loopVoice(context: AudioContext, kind: SoundLoopKind, muffled: boolean): LoopVoice {
    const recipe = LOOP_RECIPES[kind];
    const noise = context.createBufferSource();
    noise.buffer = this.noiseBuffer(context);
    noise.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = recipe.filter;
    filter.frequency.value = recipe.cutoff;
    filter.Q.value = recipe.q;
    // The swell: a slow oscillator moves the loudness between 1 − depth and 1.
    const swell = context.createGain();
    swell.gain.value = 1 - recipe.depth / 2;
    const swing = context.createOscillator();
    swing.frequency.value = recipe.swell;
    const depth = context.createGain();
    depth.gain.value = recipe.depth / 2;
    swing.connect(depth).connect(swell.gain);
    const out = context.createGain();
    out.gain.value = 0;
    noise.connect(filter).connect(swell).connect(out).connect(this.out(context, muffled));
    const sources: AudioScheduledSourceNode[] = [noise, swing];
    const nodes: AudioNode[] = [noise, filter, swell, swing, depth, out];
    if (recipe.hum) {
      const hum = context.createOscillator();
      hum.frequency.value = recipe.hum;
      const level = context.createGain();
      level.gain.value = 0.5;
      hum.connect(level).connect(swell);
      sources.push(hum);
      nodes.push(hum, level);
    }
    for (const source of sources) source.start();
    return { kind, nodes, sources, out, muffled };
  }

  private stopLoops() {
    for (const voice of this.loopVoices.values()) {
      for (const source of voice.sources) { try { source.stop(); } catch { /* already stopped */ } }
      for (const node of voice.nodes) node.disconnect();
    }
    this.loopVoices.clear();
    this.loopGains = {};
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

  /** Stops scheduling the rest of the long tunes (their notes already scheduled ring out). */
  private cancelTunes() {
    for (const timer of this.tuneTimers) clearTimeout(timer);
    this.tuneTimers.clear();
  }

  stop() {
    this.cancelTunes();
    this.stopRolling();
    this.stopLoops();
    this.makeRoom(this.effects, 0);
    this.makeRoom(this.announcements, 0);
    this.last.clear();
  }

  dispose() {
    this.stop();
    this.noiseSample = undefined;
    this.muffle?.disconnect();
    this.muffle = undefined;
    for (const echo of this.echoes.values()) for (const node of [echo.delay, echo.feedback, echo.send]) node.disconnect();
    this.echoes.clear();
    try { this.swayLfo?.stop(); } catch { /* already stopped */ }
    this.swayLfo?.disconnect();
    this.sway?.disconnect();
    this.swayLfo = undefined;
    this.sway = undefined;
    this.master?.disconnect();
    this.limiter?.disconnect();
    this.limiter = undefined;
    this.stopVolume?.();
    this.stopVolume = undefined;
    void this.context?.close().catch(() => undefined);
    this.context = undefined;
    this.master = undefined;
  }
}
