import type { SoundEdges } from '../content/sound-bank';
import { DIGIT_HZ, TUNE_DELAY } from '../runtime/announcements';
import { digitHz, tuneNotes, TUNE_SCALES, type Tune } from '../content/tune';
import { INSTRUMENTS, partialSeconds } from './instruments';
import { LOOP_RECIPES, loopVariation } from './loops';
import type { SoundLoopKind } from '../content/sound-loops';
import { CUE_ASSETS, type Decay, type NoiseLayer, type SynthAsset, type ToneLayer } from './cue-assets';
import { isVariant, type Cue, type SoundKey, type VariantId } from './cues';
import { climbPitch, ROLL_RECIPES, rollLevel } from './rolling';
import type { RobotMechanicalSound } from './robot-mechanics';
import { GearWatch, MOTOR, RC, clatterRate, clatterSamples, crackleSamples, motorLevel, motorStrain, recordedRate, whineLevel } from './track-motors';
import { SERVO, STRIDE, servoLevel } from './robot-servos';
import type { RollSound } from '../content/surface-presets';
import { onMasterVolume, playedVolume } from './volume';
import { AUDIO_PROFILES, type AudioProfile, type SoundPriority } from '../content/audio-profiles';
import { audioContext, holdAudioContext, wake } from './context';
import { CUE_GAP_MS, CUE_PRIORITY, SAME_CUE_BURST } from './priorities';
import { PcmCache, type PcmScope } from './pcm-cache';
/**
 * Gain of the master at 100 % volume. It was 0.6, which left the recipes (0.06 to 0.2) around
 * −30 dBFS: too quiet on laptop speakers. The limiter after it keeps several sounds from clipping.
 */
export const MASTER_GAIN = 2;
/** Loudness of a family's own rolling sound at full speed (A9). */
const ROLL_SOUND_GAIN = 0.5;
/** The rub of the tracks under the motors (SONS-1, note 59): the motors are heard first. */
export const ROLL_UNDER_MOTORS = 0.6;
/** The ZzFX generator (A3), loaded with the first level that has a ZzFX sound (A6: optional module). */
type Zzfx = typeof import('./zzfx');
let zzfx: Zzfx | undefined;
let zzfxLoading: Promise<Zzfx> | undefined;
const loadZzfx = () => zzfxLoading ??= import('./zzfx').then(module => (zzfx = module));
/** The decoder of imported files (A4), loaded with the first level that has one. */
type RobotRecording = { readonly buffer: AudioBuffer; readonly segments: typeof import('./r01-recordings').ROBOT_SEGMENTS };
let robotRecording: Promise<RobotRecording | undefined> | undefined;
const loadRobotRecording = () => robotRecording ??= Promise.all([import('./r01-recordings'), loadDecoder()])
  .then(async ([recording, decoder]) => {
    const buffer = await decoder.decodeSoundFile(recording.ROBOT_RECORDING);
    return buffer ? { buffer, segments: recording.ROBOT_SEGMENTS } : undefined;
  }).catch(() => undefined);
let decoding: Promise<typeof import('./sample-decode')> | undefined;
const loadDecoder = () => decoding ??= import('./sample-decode');
import type { BankVariant } from '../content/sound-bank';
import type { DecodableFile } from './sample-decode';

/** Layers of triggered sounds sounding at once, whatever the profile (each layer is a voice). */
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

/**
 * A variant of the level's bank as the player reads it (A2): its base cue and recipe, and its kind
 * of component when it is not plain layers (`content/sound-bank.ts`).
 */
export interface PlayedVariant extends BankVariant {
  readonly base: Cue;
  readonly recipe: CueSettings;
  readonly seed?: number;
  readonly priority?: number;
}

/** Where a triggered sound comes from (A1-A2): its source (the gap is per source) and its priority. */
export interface CueOrigin {
  readonly source?: string;
  readonly priority?: SoundPriority;
}

/** The player's caps (A1): those of the level's profile, the same the Lab's budget line shows. */
export interface PlayerOptions {
  readonly profile?: AudioProfile;
  /** Gap of each priority instead of `CUE_GAP_MS` (ms; 0 never merges). */
  readonly gapMs?: Partial<Record<SoundPriority, number>>;
  /** The level's imported files (A4), played by its `sample` variants. */
  readonly files?: Readonly<Partial<Record<string, DecodableFile>>>;
  /** Optional Lab transport context, owned and closed by the caller. Gameplay stays shared. */
  readonly transportContext?: AudioContext;
}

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

/** Continue the original envelope from the crop, without scheduling negative audio times. */
function layerEnvelope(param: AudioParam, start: number, seconds: number, peak: number, attack: number, decay: Decay, skip: number) {
  if (!skip) { envelope(param, start, seconds, peak, attack, decay); return; }
  const top = Math.min(attack, seconds * 0.9);
  if (skip < top) {
    param.setValueAtTime(peak * skip / top, start);
    param.linearRampToValueAtTime(peak, start + top - skip);
  } else if (decay === 'exp') {
    param.setValueAtTime(peak * (0.0001 / peak) ** ((skip - top) / (seconds - top)), start);
  }
  const end = start + seconds - skip;
  if (decay === 'exp') param.exponentialRampToValueAtTime(0.0001, end);
  else {
    const fall = decay === 'hold' ? Math.max(top, seconds - Math.min(0.06, seconds / 3)) : top;
    if (skip <= fall && fall > top) param.setValueAtTime(peak, start + fall - skip);
    else if (skip >= top) param.setValueAtTime(peak * (seconds - skip) / (seconds - fall), start);
    param.linearRampToValueAtTime(0, end);
  }
}

function edgeVolume(param: AudioParam, gain: number, start: number, duration: number, edges?: SoundEdges, soften = false) {
  const fadeIn = edges?.fadeIn ?? 0;
  const fadeOut = edges?.fadeOut ?? 0;
  const softness = soften ? Math.min(0.002, duration / 4) : 0;
  const attack = Math.max(softness, fadeIn * duration);
  const release = Math.max(softness, fadeOut * duration);
  if (!attack && !release) { param.value = gain; return; }
  param.setValueAtTime(attack ? 0 : gain, start);
  if (attack) param.linearRampToValueAtTime(gain, start + attack);
  if (release) {
    param.setValueAtTime(gain, start + duration - release);
    param.linearRampToValueAtTime(0, start + duration);
  }
}

type LayerWindow = { skip: number; duration: number; release: () => void };

interface Voice {
  stop(): void;
}

/** One triggered sound playing (A2): its layers, and how much it matters. */
interface Instance {
  readonly priority: SoundPriority;
  readonly voices: Set<Voice>;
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
  /** The bank sound it loops (A5: a machine's « run » phase), when it plays one. */
  readonly sound?: VariantId;
  /** That sound's source, whose rate follows the machine (a conveyor's speed). */
  readonly sample?: AudioBufferSourceNode;
  /** Lets the cached samples go once it stops. */
  readonly letGo?: () => void;
  /** Its sound's own loudness (the variant's recipe). */
  readonly level: number;
  /** Fading out (no longer heard): when its sources stop. */
  fadingUntil?: number;
}

/**
 * What a loop sounds like where R-01 stands this frame: its loudness, through a wall or not, and
 * its priority (a clue's loop first; absent, a machine).
 */
export interface LoopLevel {
  readonly id: string; readonly kind: SoundLoopKind; readonly gain: number; readonly muffled: boolean;
  readonly priority?: SoundPriority;
  /**
   * A sound of the bank looped instead of the kind's noise (A5: a machine's « run » phase, ZzFX or
   * imported); the kind's noise stands in while its samples are not made yet.
   */
  readonly sound?: VariantId;
  /** Playback rate of that sound (a conveyor's pitch follows its speed), 1 by default. */
  readonly rate?: number;
}

/** A loop no longer heard fades out over this long before its sources stop (s). */
const LOOP_FADE = 0.5;
/** Below this loudness a loop is not heard; a new one starts only above twice that (A7). */
const LOOP_SILENT = 0.005;
/** The edge a loop sounding now has over a new one of the same loudness (A7). */
const LOOP_HOLD = 1.25;
/** The cache key of a ZzFX component: its parameters and seed say all of its samples. */
const zzfxKeys = new WeakMap<PlayedVariant, string>();
const zzfxKey = (variant: PlayedVariant) => {
  let key = zzfxKeys.get(variant);
  if (key === undefined) zzfxKeys.set(variant, key = `zzfx:${variant.seed ?? 1}:${variant.zzfx!.join(',')}`);
  return key;
};

/** A mono buffer: from the context, or from the browser alone before any context. */
function makeBuffer(context: AudioContext | undefined, length: number, rate: number): AudioBuffer | undefined {
  if (context) return context.createBuffer(1, length, rate);
  const Buffer = (globalThis as { AudioBuffer?: typeof AudioBuffer }).AudioBuffer;
  return Buffer ? new Buffer({ length, sampleRate: rate, numberOfChannels: 1 }) : undefined;
}

const priorityOf = (level: LoopLevel) => level.priority ?? 3;
/**
 * Whether `a` goes before `b` among the loops heard: a clue's (0) always first, then the louder,
 * then the more important at equal loudness (a decorative ambience nearby still beats a faint
 * machine: what is heard most is kept).
 */
const outranks = (a: LoopLevel, b: LoopLevel, held: ReadonlyMap<string, unknown>) => {
  const clue = (priorityOf(a) === 0 ? 1 : 0) - (priorityOf(b) === 0 ? 1 : 0);
  if (clue) return clue > 0;
  // A loop sounding now keeps its place against one a little louder (A7: no swap back and forth
  // at each step of R-01 between two machines heard alike).
  const ga = a.gain * (held.has(a.id) ? LOOP_HOLD : 1);
  const gb = b.gain * (held.has(b.id) ? LOOP_HOLD : 1);
  return ga > gb || (ga === gb && priorityOf(a) < priorityOf(b));
};

/**
 * Plays cues with the Web Audio API. The context is created on the first cue after a user
 * gesture (browsers refuse audio before one) and closed with the session; a browser without
 * audio, or a refused context, simply stays silent.
 */
export class SoundPlayer {
  private context: AudioContext | undefined;
  private readonly transportContext?: AudioContext;
  /** Lets the shared context go (A1: one context per page). */
  private release: (() => void) | undefined;
  private master: GainNode | undefined;
  private limiter: DynamicsCompressorNode | undefined;
  private stopVolume: (() => void) | undefined;
  private readonly profile: AudioProfile;
  /** Generated and decoded samples, shared, within the profile's budget (A2). */
  private readonly cache: PcmCache;
  private files: Readonly<Partial<Record<string, DecodableFile>>>;
  private readonly gaps: Readonly<Record<SoundPriority, number>>;
  /** Triggered sounds playing, oldest first (A2). */
  private readonly instances: Instance[] = [];
  /** Loops fading out, oldest first: they still sound and count in the cap (A1). */
  private readonly fading: LoopVoice[] = [];
  /** Work arrays of `loops`, kept between calls (A1: no allocation per update). */
  private readonly heard: LoopLevel[] = [];
  private readonly keep = new Set<string>();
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
  /** Last play of a sound by source (`key@source`), and of a sound from any source with its burst. */
  private readonly last = new Map<string, number>();
  private readonly bursts = new Map<SoundKey, { at: number; count: number }>();
  /** Triggered sounds refused because higher priorities held every place (diagnostics, A2). */
  dropped = 0;
  /** Cues played since the session started (diagnostics and tests). */
  played = 0;
  lastCue: Cue | undefined;
  /** Loudness of the last cue played, 0 to 1 (diagnostics and tests). */
  lastVolume = 1;
  /** The last cue played came through a wall (diagnostics and tests). */
  lastMuffled = false;
  private rolling: RollingVoice | undefined;
  /** The two track motors (SONS-1): a tone through a low-pass each, built on the first move. */
  private motorVoices: { readonly tone: OscillatorNode; readonly filter: BiquadFilterNode; readonly out: GainNode; readonly crackle: AudioBufferSourceNode; readonly gritFilter: BiquadFilterNode; readonly grit: GainNode }[] | undefined;
  /** The shared crackle of the motors (SONS-2b), made on the first move. */
  private robotRecording: RobotRecording | undefined;
  private robotPreparing = false;
  private recordedMotors: { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode }[] | undefined;
  private crackleSample: AudioBuffer | undefined;
  /** SONS-6: the whine of the motors' windings (one per track), on top of the loop or the synth. */
  private whineVoices: { readonly tone: AudioBufferSourceNode; readonly filter: BiquadFilterNode; readonly out: GainNode; readonly clatter: AudioBufferSourceNode; readonly clatterFilter: BiquadFilterNode; readonly clatterOut: GainNode }[] | undefined;
  private clatterSample: AudioBuffer | undefined;
  /** SONS-6: the levels of the two motors at the last frame (a start pulls), their gears, the time. */
  private readonly motorBefore: [number, number] = [0, 0];
  private readonly gears = [new GearWatch(), new GearWatch()] as const;
  private motorTime: number | undefined;
  /** SONS-6: the head's servo, two tones a few hertz apart through a band-pass, built on its first move. */
  private servoVoice: { readonly tones: readonly OscillatorNode[]; readonly filter: BiquadFilterNode; readonly out: GainNode } | undefined;
  /** Loudness of the head servo, gear clacks and servo ticks played (diagnostics and tests; SONS-6). */
  servoGain = 0;
  clacks = 0;
  servoTicks = 0;
  /** Loudness of the left and right motors (diagnostics and tests; SONS-1). */
  readonly motorGains: [number, number] = [0, 0];
  /** The family's own rolling sound being looped (A9). */
  private rollLoop: LoopVoice | undefined;
  /** The bank sound rolling now, when a family has one (diagnostics and tests). */
  rollingSound: VariantId | undefined;
  /** Floor and loudness of the rolling noise (diagnostics and tests; MS-4). */
  rollingKind: RollSound | undefined;
  rollingGain = 0;

  constructor(
    private readonly enabled: () => boolean,
    private readonly settings?: Partial<Record<Cue, CueSettings>>,
    private variants?: Partial<Record<VariantId, PlayedVariant>>,
    /** Draws of the per-play swing (`vary`): presentation only, the world and replays never see it. */
    private readonly random: () => number = Math.random,
    options: PlayerOptions = {},
  ) {
    this.transportContext = options.transportContext;
    this.profile = options.profile ?? AUDIO_PROFILES['low-spec'];
    this.cache = new PcmCache(this.profile.pcmBytes);
    this.files = options.files ?? {};
    this.gaps = { ...CUE_GAP_MS, ...options.gapMs };
  }

  /**
   * The bank the player reads (the Lab's tries, A3-A4): the document's variants and files, so a
   * try sounds as the game will. Cached samples of a changed component are made again (new key).
   */
  useBank(variants: Partial<Record<VariantId, PlayedVariant>> | undefined, files?: Readonly<Partial<Record<string, DecodableFile>>>) {
    this.variants = variants;
    this.files = files ?? {};
  }

  /** Loops sounding at once at most, fades included (the profile's). */
  get loopCap() { return this.profile.loops; }
  /** Triggered sounds sounding at once at most (the profile's). */
  get effectCap() { return this.profile.effects; }
  /** Triggered sounds playing now (diagnostics). */
  get effectsPlaying() { return this.instances.length; }
  /** Loop voices sounding now, fading ones included (diagnostics and tests). */
  get loopsSounding() { return this.loopVoices.size + this.fading.length; }

  private ensure() {
    if (this.context && this.context.state !== 'closed') return this.context;
    const context = this.transportContext ?? audioContext();
    if (!context) return undefined;
    try {
      if (!this.transportContext) this.release ??= holdAudioContext();
      this.master = context.createGain();
      this.master.gain.value = MASTER_GAIN * playedVolume();
      // A limiter after the master: louder sounds without clipping when several play at once.
      if (typeof context.createDynamicsCompressor === 'function') {
        this.limiter = context.createDynamicsCompressor();
        this.limiter.threshold.value = -6;
        this.limiter.knee.value = 6;
        this.limiter.ratio.value = 12;
        this.limiter.attack.value = 0.003;
        this.limiter.release.value = 0.15;
        this.master.connect(this.limiter).connect(context.destination);
      } else {
        this.master.connect(context.destination);
      }
      this.stopVolume ??= onMasterVolume((volume) => {
        if (this.master && this.context) this.master.gain.setTargetAtTime(MASTER_GAIN * volume, this.context.currentTime, 0.03);
      });
      this.context = context;
    } catch {
      this.context = undefined;
    }
    return this.context;
  }

  /**
   * Whether `key` from `origin` may play at `now`: not the same sound of the same source within
   * its gap, nor more than `SAME_CUE_BURST` of it from all sources (A1). Records the play.
   */
  private admit(key: SoundKey, now: number, priority: SoundPriority, source: string | undefined) {
    const gap = this.gaps[priority];
    if (gap <= 0) return true;
    const own = source === undefined ? key : `${key}@${source}`;
    const previous = this.last.get(own);
    if (previous !== undefined && now - previous < gap) return false;
    const burst = this.bursts.get(key);
    if (burst && now - burst.at < gap) {
      if (burst.count >= SAME_CUE_BURST && priority > 1) return false;
      burst.count++;
    } else if (burst) {
      burst.at = now;
      burst.count = 1;
    } else this.bursts.set(key, { at: now, count: 1 });
    this.last.set(own, now);
    return true;
  }

  /**
   * Room for a triggered sound of `layers` voices at `priority` (A2): the oldest sound of the
   * lowest priority (no higher than this one) stops while the profile's cap or the 32 voices are
   * reached. False when only more important sounds hold the places; a clue (0) always plays.
   */
  private roomForEffect(layers: number, priority: SoundPriority) {
    while (this.instances.length >= this.profile.effects || this.effects.size + layers > EFFECT_VOICES) {
      let victim: Instance | undefined;
      for (const instance of this.instances) {
        if (instance.priority === 0 || instance.priority < priority) continue;
        if (!victim || instance.priority > victim.priority) victim = instance;
      }
      if (!victim) return priority === 0;
      for (const voice of [...victim.voices]) voice.stop();
      // A voice stopped before its start leaves its instance empty: forget it all the same.
      const index = this.instances.indexOf(victim);
      if (index >= 0) this.instances.splice(index, 1);
    }
    return true;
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
  play(key: SoundKey | undefined, now = performance.now(), volume = 1, settings?: CueSettings, muffled = false, origin?: CueOrigin) {
    if (!key || !this.enabled()) return false;
    const variant = isVariant(key) ? this.variants?.[key] : undefined;
    const cue = isVariant(key) ? variant?.base : key;
    if (!cue) return false;
    settings ??= variant?.recipe ?? this.settings?.[cue];
    const priority = origin?.priority ?? (variant?.priority as SoundPriority | undefined) ?? CUE_PRIORITY[cue];
    if (!this.admit(key, now, priority, origin?.source)) return false;
    this.played++;
    this.lastCue = cue;
    const loudness = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1;
    this.lastVolume = loudness;
    this.lastMuffled = muffled;
    // Silent: counted (diagnostics), nothing scheduled (an exponential ramp can't start at 0).
    const vary = settings?.vary;
    // One draw each in −1…1: the swing is symmetric round the recipe.
    const swing = (range: number | undefined) => range ? range * (this.random() * 2 - 1) : 0;
    const swung = loudness * 10 ** (swing(vary?.gain) / 20);
    const gain = swung * (settings?.gain ?? 1);
    if (gain === 0) return true;
    const context = this.ensure();
    if (!context || !this.master) return true;
    wake(context);
    const start = context.currentTime + 0.005;
    const out = this.out(context, muffled);
    const voices = variant ? this.voicesOf(variant, 0) : (settings?.layers ?? CUE_ASSETS[cue]).length;
    if (!this.roomForEffect(voices, priority)) {
      this.dropped++;
      return true;
    }
    const instance: Instance = { priority, voices: new Set() };
    this.instances.push(instance);
    const bend = 2 ** (swing(vary?.pitch) / 12);
    // A variant plays as a component of the bank, its recipe (or the one tried) applied once.
    if (variant) this.component(context, variant, start, swung, bend, 1, out, instance, 0, settings);
    else this.layers(context, settings?.layers ?? CUE_ASSETS[cue], start, gain, (settings?.pitch ?? 1) * bend, settings?.speed ?? 1, out, instance);
    if (!instance.voices.size) this.forget(instance);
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
    wake(context);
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

  /** Voices a variant plays at once (A2): its layers, one buffer, or its parts'. */
  private voicesOf(variant: PlayedVariant, depth: number): number {
    if (variant.parts) {
      if (depth > 3) return 0;
      let sum = 0;
      for (const part of variant.parts) {
        const inner = isVariant(part.ref) ? this.variants?.[part.ref] : undefined;
        const one = inner ? this.voicesOf(inner, depth + 1) : isVariant(part.ref) ? 0 : (this.settings?.[part.ref]?.layers ?? CUE_ASSETS[part.ref]).length;
        sum += one * (part.repeat ?? 1);
      }
      return sum;
    }
    if (variant.zzfx || variant.sample) return 1;
    return (variant.recipe.layers ?? CUE_ASSETS[variant.base]).length;
  }

  /**
   * Plays a component of the bank at `start` (A2): its parts each at their delay, a ZzFX sound from
   * its buffer (made once, A3), or its layers. `gain` and `pitch` come from the outer sound; the
   * component's own recipe multiplies them.
   */
  private component(context: AudioContext, variant: PlayedVariant, start: number, gain: number, pitch: number, speed: number, out: AudioNode, instance: Instance, depth: number, recipe: CueSettings = variant.recipe, edges?: SoundEdges) {
    const own = recipe;
    const level = gain * (own.gain ?? 1);
    const tone = pitch * (own.pitch ?? 1);
    const pace = speed * (own.speed ?? 1);
    if (level === 0) return;
    if (variant.parts) {
      if (depth > 3) return;
      for (const part of variant.parts) {
        const inner = isVariant(part.ref) ? this.variants?.[part.ref] : undefined;
        const cue = isVariant(part.ref) ? undefined : part.ref;
        const settings = cue ? this.settings?.[cue] : undefined;
        // A track of the timeline: played `repeat` times, `every` seconds apart.
        for (let hit = 0; hit < (part.repeat ?? 1); hit++) {
          const at = start + ((part.delay ?? 0) + hit * (part.every ?? 0.25)) / pace;
          if (inner) this.component(context, inner, at, level * (part.gain ?? 1), tone * (part.pitch ?? 1), pace, out, instance, depth + 1, inner.recipe, part);
          else if (cue) this.layers(context, settings?.layers ?? CUE_ASSETS[cue], at, level * (part.gain ?? 1) * (settings?.gain ?? 1), tone * (part.pitch ?? 1) * (settings?.pitch ?? 1), pace * (settings?.speed ?? 1), out, instance, part);
        }
      }
      return;
    }
    if (variant.zzfx) {
      const key = zzfxKey(variant);
      const buffer = this.zzfxBuffer(context, key, variant, 'room');
      if (buffer) this.buffered(context, buffer, key, start, level, tone * pace, out, instance, edges);
      return;
    }
    if (variant.sample) {
      // Decoded at the level's start (`prepare`); a file not decoded yet is decoded now, heard next time.
      const key = `sample:${variant.sample}`;
      const buffer = this.cache.get(key);
      if (buffer) this.buffered(context, buffer, key, start, level, tone * pace, out, instance, edges);
      else void this.decode(variant.sample, 'room');
      return;
    }
    this.layers(context, own.layers ?? CUE_ASSETS[variant.base], start, level, tone, pace, out, instance, edges);
  }

  private layers(context: AudioContext, layers: SynthAsset, start: number, gain: number, pitch: number, speed: number, out: AudioNode, instance: Instance, edges?: SoundEdges) {
    if (gain <= 0) return;
    const trim = edges?.trim ?? 0;
    const editing = !!(trim || edges?.fadeIn || edges?.fadeOut);
    const full = editing ? layers.reduce((max, layer) => Math.max(max, (layer.delay ?? 0) + layer.seconds), 0) / speed : 0;
    const left = full * Math.max(0, trim);
    const right = full * (1 + Math.min(0, trim));
    const bus = editing && right > left ? context.createGain() : undefined;
    let active = 0;
    const release = () => { if (--active === 0) bus?.disconnect(); };
    if (bus) {
      edgeVolume(bus.gain, 1, start, right - left, edges, !!trim);
      bus.connect(out);
    }
    for (const layer of layers) {
      if (layer.gain === 0) continue;
      const delay = (layer.delay ?? 0) / speed;
      const skip = bus ? Math.max(0, left - delay) : 0;
      const from = bus ? Math.max(delay, left) : delay;
      const until = bus ? Math.min(right, delay + layer.seconds / speed) : 0;
      if (bus && until <= from) continue;
      const window = bus ? { skip, duration: until - from, release } : undefined;
      if (window) active++;
      const at = start + from - left;
      if ('wave' in layer) {
        const adjusted = pitch === 1 && speed === 1 ? layer : {
          ...layer, from: layer.from * pitch, to: layer.to * pitch,
          seconds: layer.seconds / speed, attack: (layer.attack ?? 0.008) / speed,
        };
        this.tone(context, at, adjusted, gain, this.effects, bus ?? out, undefined, undefined, instance, window);
      } else {
        const adjusted = pitch === 1 && speed === 1 ? layer : {
          ...layer, cutoff: layer.cutoff * pitch, seconds: layer.seconds / speed, attack: layer.attack && layer.attack / speed,
        };
        this.noise(context, at, adjusted, gain, bus ?? out, instance, window);
      }
    }
    if (!active) bus?.disconnect();
  }

  /** The samples of a ZzFX component, made once and kept in the cache (A3; none in a silent browser). */
  private zzfxBuffer(context: AudioContext | undefined, key: string, variant: PlayedVariant, scope: PcmScope) {
    const generator = zzfx;
    if (!generator) {
      // Not loaded yet (a sound played before `prepare` ended): loaded now, heard next time.
      void loadZzfx();
      return this.cache.get(key);
    }
    return this.cache.obtain(key, scope, () => {
      const params = variant.zzfx!;
      const length = generator.zzfxLength(params);
      const buffer = makeBuffer(context, Math.max(1, length), generator.ZZFX_RATE);
      if (!buffer) return undefined;
      generator.zzfxSamples(params, variant.seed ?? 1, generator.ZZFX_RATE, buffer.getChannelData(0));
      return buffer;
    });
  }

  /** A buffer played once: source → loudness → output; the buffer is held while it plays. */
  private buffered(context: AudioContext, buffer: AudioBuffer, key: string, start: number, gain: number, rate: number, out: AudioNode, instance: Instance, edges?: SoundEdges) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    if (rate !== 1) source.playbackRate.value = rate;
    const level = context.createGain();
    const trim = edges?.trim ?? 0;
    const length = buffer.duration * (1 - Math.abs(trim));
    edgeVolume(level.gain, gain, start, length / rate, edges, !!trim);
    source.connect(level).connect(out);
    if (trim) source.start(start, buffer.duration * Math.max(0, trim), length);
    else source.start(start);
    this.track(this.effects, source, [level], instance, this.cache.hold(key));
  }

  /**
   * Makes the samples of the level's generated sounds ahead (A2-A3: at the level's start, not at
   * the first play), as far as the cache's budget allows. Without an audio context yet, only when
   * the browser can make a buffer alone.
   */
  async prepare(scope: PcmScope = 'room') {
    let made = 0;
    const samples = [...new Set(Object.values(this.variants ?? {}).flatMap(variant => variant?.sample ? [variant.sample] : []))];
    for (const id of samples) if (await this.decode(id, scope)) made++;
    if (!Object.values(this.variants ?? {}).some(variant => variant?.zzfx)) return made;
    await loadZzfx();
    for (const variant of Object.values(this.variants ?? {})) {
      if (!variant?.zzfx) continue;
      const key = zzfxKey(variant);
      if (this.cache.has(key)) continue;
      if (this.zzfxBuffer(this.context, key, variant, scope)) made++;
    }
    return made;
  }

  /** Decodes an imported file once into the cache (A4): every asker waits for the same decoding. */
  private async decode(id: string, scope: PcmScope) {
    const file = this.files[id];
    if (!file) return undefined;
    const key = `sample:${id}`;
    if (this.cache.has(key)) return undefined;
    const { decodeSoundFile } = await loadDecoder();
    return this.cache.obtainAsync(key, scope, () => decodeSoundFile(file, this.context));
  }

  /** What the shared samples cost (diagnostics, A8). */
  pcmStats() { return this.cache.stats(); }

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

  private forget(instance: Instance) {
    const index = this.instances.indexOf(instance);
    if (index >= 0) this.instances.splice(index, 1);
  }

  private track(voices: Set<Voice>, source: AudioScheduledSourceNode, nodes: readonly AudioNode[], instance?: Instance, after?: () => void) {
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      after?.();
      voices.delete(voice);
      if (instance) {
        instance.voices.delete(voice);
        if (!instance.voices.size) this.forget(instance);
      }
      source.onended = null;
      source.disconnect();
      for (const node of nodes) node.disconnect();
    };
    const voice = { stop: () => { try { source.stop(); } catch { /* already stopped */ } release(); } };
    voices.add(voice);
    instance?.voices.add(voice);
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

  private tone(context: AudioContext, start: number, tone: ToneLayer, volume: number, voices: Set<Voice>, out: AudioNode, echo?: AudioNode, sway?: AudioNode, instance?: Instance, window?: LayerWindow) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.wave;
    const skip = window?.skip ?? 0;
    oscillator.frequency.setValueAtTime(skip ? tone.from + (tone.to - tone.from) * (skip / tone.seconds) : tone.from, start);
    oscillator.frequency.linearRampToValueAtTime(tone.to, start + tone.seconds - skip);
    layerEnvelope(gain.gain, start, tone.seconds, tone.gain * volume, tone.attack ?? 0.008, tone.decay ?? 'exp', skip);
    oscillator.connect(gain).connect(out);
    if (echo) gain.connect(echo);
    if (sway) {
      sway.connect(oscillator.detune);
      // Unhooked when the note ends, so the shared vibrato keeps no dead note.
      const release = () => sway.disconnect(oscillator.detune);
      oscillator.addEventListener('ended', release, { once: true });
    }
    oscillator.start(start);
    oscillator.stop(start + (window?.duration ?? tone.seconds + 0.02));
    this.track(voices, oscillator, [gain], instance, window?.release);
  }

  private crackleBuffer(context: AudioContext) {
    if (this.crackleSample) return this.crackleSample;
    const samples = crackleSamples(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    return this.crackleSample = buffer;
  }

  private clatterBuffer(context: AudioContext) {
    if (this.clatterSample) return this.clatterSample;
    const samples = clatterSamples(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    return this.clatterSample = buffer;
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

  private noise(context: AudioContext, start: number, layer: NoiseLayer, volume: number, out: AudioNode, instance?: Instance, window?: LayerWindow) {
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer(context);
    source.loop = layer.seconds > source.buffer.duration;
    const filter = context.createBiquadFilter();
    filter.type = layer.filter ?? (layer.cutoff < 1000 ? 'lowpass' : 'highpass');
    filter.frequency.value = layer.cutoff;
    if (layer.q !== undefined) filter.Q.value = layer.q;
    const gain = context.createGain();
    const skip = window?.skip ?? 0;
    layerEnvelope(gain.gain, start, layer.seconds, layer.gain * volume, layer.attack ?? 0, layer.decay ?? 'linear', skip);
    source.connect(filter).connect(gain).connect(out);
    if (skip) source.start(start, skip % source.buffer.duration);
    else source.start(start);
    source.stop(start + (window?.duration ?? layer.seconds));
    this.track(this.effects, source, [filter, gain], instance, window?.release);
  }

  /**
   * The noise of the tracks on the floor (MS-4): `kind` the floor's rolling sound (undefined: in the
   * air, or not rolling), `speed` the robot's speed (m/s). Called each frame; the voice is built once,
   * on the first move, and only its loudness, filter and pulses follow the robot.
   */
  roll(kind: RollSound | undefined, speed: number, climb = 0, sound?: VariantId) {
    const rolling = kind && this.enabled() ? rollLevel(kind, speed, climb) : { gain: 0, cutoff: 0, pulses: 0, level: 0 };
    // A family's own rolling sound (A9): a bank sound looped, as loud and as high as the robot is fast.
    const own = sound && rolling.gain > 0 ? this.rollSound(sound, rolling.level, climb) : false;
    if (!own) this.dropRollSound();
    const gain = own ? 0 : rolling.gain;
    const { cutoff, pulses } = rolling;
    this.rollingKind = rolling.gain > 0 ? kind : undefined;
    this.rollingGain = rolling.gain;
    this.rollingSound = own ? sound : undefined;
    if (gain === 0 && !this.rolling) return;
    const context = gain > 0 ? this.ensure() : this.context;
    if (!context || !this.master) return;
    const voice = this.rolling ??= this.rollingVoice(context);
    const now = context.currentTime;
    voice.out.gain.setTargetAtTime(gain * ROLL_UNDER_MOTORS, now, 0.06);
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

  get robotMechanicsReady() { return Boolean(this.robotRecording); }
  get recordedTrackMotorActive() { return this.recordedMotors !== undefined && this.motorGains.some(gain => gain > 0); }

  /** Load after play starts, never in the editor or while sound is disabled. */
  prepareRobotMechanics() {
    if (this.robotPreparing || !this.enabled()) return;
    this.robotPreparing = true;
    void loadRobotRecording().then(recording => { this.robotRecording = recording; });
  }

  /** One source per gesture, even for the premixed tibias + body, on the usual effects budget. */
  robotMechanic(sound: RobotMechanicalSound, rate = 1) {
    const recording = this.robotRecording;
    if (!recording || !this.enabled()) return false;
    const context = this.ensure();
    if (!context || !this.master) return false;
    wake(context);
    const priority = sound === 'turn' ? 5 : 3;
    if (!this.roomForEffect(1, priority)) return false;
    const instance: Instance = { priority, voices: new Set() };
    this.instances.push(instance);
    const source = context.createBufferSource();
    source.buffer = recording.buffer;
    source.playbackRate.value = rate;
    const gain = context.createGain();
    gain.gain.value = sound === 'turn' ? 0.28 : sound === 'jump' ? 0.50 : 0.43;
    source.connect(gain).connect(this.master);
    const [offset, duration] = recording.segments[sound];
    source.start(context.currentTime + 0.005, offset, duration);
    this.track(this.effects, source, [gain], instance);
    return true;
  }

  private recordedTrackMotors(recording: RobotRecording, levels: ReturnType<typeof motorLevel>[], loud: boolean, boost: boolean) {
    if (!loud && !this.recordedMotors) return;
    const context = loud ? this.ensure() : this.context;
    if (!context || !this.master) return;
    if (loud && !this.recordedMotors) {
      this.stopMotors();
      const [offset, duration] = recording.segments.motor;
      this.recordedMotors = [0, 1].map(side => {
        const source = context.createBufferSource();
        const gain = context.createGain();
        gain.gain.value = 0;
        source.buffer = recording.buffer;
        source.loop = true;
        source.loopStart = offset;
        source.loopEnd = offset + duration;
        // SONS-6b (greg: « trop agressif ») : the recording's hiss rounded off by a gentle low-pass.
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 0.5;
        filter.frequency.value = RC.softLow;
        source.connect(filter).connect(gain).connect(this.master!);
        source.start(0, offset + side * duration * 0.37);
        return { source, filter, gain };
      });
    }
    const now = context.currentTime;
    this.recordedMotors?.forEach(({ source, filter, gain }, side) => {
      const level = levels[side]!;
      filter.frequency.setTargetAtTime(RC.softLow + RC.softSpan * level.level, now, 0.08);
      // SONS-6: spins up quickly, a start pulls harder, winds down (lower and fading) when it stops.
      const rising = level.level >= this.motorBefore[side]!;
      gain.gain.setTargetAtTime(level.gain * 3 * motorStrain(this.motorBefore[side]!, level.level), now, level.gain ? 0.045 : RC.fadeOut);
      source.playbackRate.setTargetAtTime(recordedRate(level.level, level.reverse, boost), now, rising && level.gain ? RC.spinUp : RC.spinDown);
    });
  }

  /**
   * The electric motors of the tracks (SONS-1, note 59): `left` and `right` the speeds of the two
   * tracks (m/s, signed). Called each frame; the voices are built on the first move, then only
   * their pitch, filter and loudness follow each track.
   */
  motors(left: number, right: number, boost = false) {
    const levels = this.enabled() ? [motorLevel(left, boost), motorLevel(right, boost)] : [motorLevel(0), motorLevel(0)];
    const loud = levels[0]!.gain > 0 || levels[1]!.gain > 0;
    if (this.robotRecording) this.recordedTrackMotors(this.robotRecording, levels, loud, boost);
    this.motorGains[0] = levels[0]!.gain;
    this.motorGains[1] = levels[1]!.gain;
    this.windings(levels, loud, boost, [left, right]);
    const before = [this.motorBefore[0], this.motorBefore[1]] as const;
    this.motorBefore[0] = levels[0]!.level;
    this.motorBefore[1] = levels[1]!.level;
    if (this.robotRecording) return;
    if (!loud && !this.motorVoices) return;
    const context = loud ? this.ensure() : this.context;
    if (!context || !this.master) return;
    const voices = this.motorVoices ??= [0, 1].map(side => {
      const tone = context.createOscillator();
      tone.type = MOTOR.wave;
      // The two motors are not quite the same: a hair apart, alive without beating (SONS-2).
      if (tone.detune) tone.detune.value = side ? MOTOR.detune : -MOTOR.detune;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = MOTOR.q;
      const out = context.createGain();
      out.gain.value = 0;
      tone.connect(filter).connect(out).connect(this.master!);
      tone.start();
      // SONS-2b: the brushes' crackle, each motor from its own place in the shared sample.
      const crackle = context.createBufferSource();
      crackle.buffer = this.crackleBuffer(context);
      crackle.loop = true;
      const gritFilter = context.createBiquadFilter();
      gritFilter.type = 'bandpass';
      gritFilter.Q.value = 0.8;
      const grit = context.createGain();
      grit.gain.value = 0;
      crackle.connect(gritFilter).connect(grit).connect(this.master!);
      crackle.start(0, side * 0.23);
      return { tone, filter, out, crackle, gritFilter, grit };
    });
    const now = context.currentTime;
    voices.forEach((voice, side) => {
      const level = levels[side]!;
      const fade = level.gain ? 0.05 : RC.fadeOut;
      voice.out.gain.setTargetAtTime(level.gain * motorStrain(before[side]!, level.level), now, fade);
      voice.grit.gain.setTargetAtTime(level.grit, now, fade);
      // SONS-6: the pitch rises quickly and glides down while the motor winds down.
      const pace = level.gain && level.level >= before[side]! ? RC.spinUp : RC.spinDown;
      voice.tone.frequency.setTargetAtTime(level.pitch, now, pace);
      voice.filter.frequency.setTargetAtTime(level.cutoff, now, pace);
      if (level.gain === 0) return;
      voice.gritFilter.frequency.setTargetAtTime(level.gritCentre, now, 0.06);
    });
  }

  /**
   * SONS-6: the thin whine of the motors' windings, the RC car's voice, over the recorded loop or
   * the synth; and the clack of the gears when a track drives again the other way.
   */
  private windings(levels: readonly ReturnType<typeof motorLevel>[], loud: boolean, boost: boolean, speeds: readonly [number, number]) {
    const context = loud ? this.ensure() : this.context;
    const now = context?.currentTime ?? 0;
    const seconds = this.motorTime === undefined ? 0 : Math.max(0, Math.min(0.25, now - this.motorTime));
    this.motorTime = now;
    if (!context || !this.master) return;
    for (const side of [0, 1] as const) {
      if (this.gears[side].step(this.enabled() ? speeds[side] : 0, seconds)) this.clack();
    }
    if (!loud && !this.whineVoices) return;
    const voices = this.whineVoices ??= [0, 1].map(side => {
      // SONS-6c: the gears' whine is noise through a narrow band (as recorded gears sound), not a tone.
      const tone = context.createBufferSource();
      tone.buffer = this.noiseBuffer(context);
      tone.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = RC.whineQ;
      const out = context.createGain();
      out.gain.value = 0;
      tone.connect(filter).connect(out).connect(this.master!);
      tone.start(0, side * 0.11);
      // SONS-6c: the links of the track clattering, as fast as the track runs.
      const clatter = context.createBufferSource();
      clatter.buffer = this.clatterBuffer(context);
      clatter.loop = true;
      const clatterFilter = context.createBiquadFilter();
      clatterFilter.type = 'bandpass';
      clatterFilter.Q.value = RC.clatterQ;
      const clatterOut = context.createGain();
      clatterOut.gain.value = 0;
      clatter.connect(clatterFilter).connect(clatterOut).connect(this.master!);
      clatter.start(0, side * 0.37);
      return { tone, filter, out, clatter, clatterFilter, clatterOut };
    });
    voices.forEach((voice, side) => {
      const level = levels[side]!;
      const whine = whineLevel(level.level, level.reverse, boost);
      const rising = level.gain && level.level >= this.motorBefore[side]!;
      voice.out.gain.setTargetAtTime(whine.gain, now, level.gain ? 0.05 : RC.fadeOut);
      voice.clatterOut.gain.setTargetAtTime(level.gain ? RC.clatterGain * (0.35 + 0.65 * level.level) : 0, now, level.gain ? 0.04 : 0.08);
      if (level.gain) {
        voice.clatter.playbackRate.setTargetAtTime(clatterRate(speeds[side]!), now, 0.05);
        voice.clatterFilter.frequency.setTargetAtTime(RC.clatterLow + RC.clatterSpan * level.level, now, 0.05);
      }
      // The narrow band sits on the gears' pitch: it rises with the motor and glides down after.
      voice.filter.frequency.setTargetAtTime(whine.pitch, now, rising ? RC.spinUp : RC.spinDown);
    });
  }

  /** A short burst of filtered noise (gear clack, servo tick, SONS-6) on the effects budget. */
  private burst(centre: number, gain: number, seconds: number, q = 1.4) {
    const context = this.context;
    if (!context || !this.master || !this.enabled() || !this.roomForEffect(1, 5)) return false;
    const instance: Instance = { priority: 5, voices: new Set() };
    this.instances.push(instance);
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer(context);
    source.playbackRate.value = 0.9 + this.random() * 0.2;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centre;
    filter.Q.value = q;
    const out = context.createGain();
    const start = context.currentTime + 0.003;
    out.gain.setValueAtTime(gain, start);
    out.gain.exponentialRampToValueAtTime(0.0005, start + seconds);
    source.connect(filter).connect(out).connect(this.master);
    source.start(start, this.random() * 0.2);
    source.stop(start + seconds + 0.01);
    this.track(this.effects, source, [filter, out], instance);
    return true;
  }

  private clack() {
    if (this.burst(RC.clackCentre, RC.clackGain, RC.clackSeconds, 2)) this.clacks++;
  }

  /**
   * SONS-6: the head's servo, `rate` its angular speed (rad/s). Called each frame; whines while the
   * head turns, looks up or down, leans or slides its neck, louder and higher the faster.
   */
  servo(rate: number) {
    const level = this.enabled() ? servoLevel(rate) : servoLevel(0);
    this.servoGain = level.gain;
    if (level.gain === 0 && !this.servoVoice) return;
    const context = level.gain > 0 ? this.ensure() : this.context;
    if (!context || !this.master) return;
    const voice = this.servoVoice ??= (() => {
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = SERVO.q;
      const out = context.createGain();
      out.gain.value = 0;
      filter.connect(out).connect(this.master!);
      // Two tones a few hertz apart: the buzz of the servo's gears.
      const tones = (['sawtooth', 'square'] as const).map(type => {
        const tone = context.createOscillator();
        tone.type = type;
        tone.connect(filter);
        tone.start();
        return tone;
      });
      return { tones, filter, out };
    })();
    const now = context.currentTime;
    voice.out.gain.setTargetAtTime(level.gain, now, level.gain ? SERVO.attack : SERVO.release);
    if (level.gain === 0) return;
    voice.tones[0]!.frequency.setTargetAtTime(level.pitch, now, SERVO.attack);
    voice.tones[1]!.frequency.setTargetAtTime(level.pitch + SERVO.buzz, now, SERVO.attack);
    voice.filter.frequency.setTargetAtTime(level.centre, now, SERVO.attack);
  }

  /** SONS-6: the servo stops on its position, a small tick. */
  servoTick() {
    if (this.burst(SERVO.tickCentre, SERVO.tickGain, SERVO.tickSeconds, 1.8)) this.servoTicks++;
  }

  /** SONS-6: one step of the humanoid, a short servo chirp rising; `leg` 0 left, 1 right. */
  stride(leg: 0 | 1, speed: number) {
    if (!this.enabled()) return false;
    const context = this.ensure();
    if (!context || !this.master || !this.roomForEffect(1, 5)) return false;
    wake(context);
    const instance: Instance = { priority: 5, voices: new Set() };
    this.instances.push(instance);
    const level = Math.min(1, Math.abs(speed) / STRIDE.full);
    const pitch = leg ? STRIDE.right : 1;
    const start = context.currentTime + 0.003;
    const end = start + STRIDE.seconds;
    const tone = context.createOscillator();
    tone.type = 'sawtooth';
    tone.frequency.setValueAtTime(STRIDE.from * pitch, start);
    tone.frequency.exponentialRampToValueAtTime(STRIDE.to * pitch * (1 + 0.15 * level), end);
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = STRIDE.to * 2;
    filter.Q.value = SERVO.q;
    const out = context.createGain();
    const gain = STRIDE.gain * (0.6 + 0.4 * level);
    out.gain.setValueAtTime(0.0001, start);
    out.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    out.gain.setTargetAtTime(0.0001, end - 0.03, 0.015);
    tone.connect(filter).connect(out).connect(this.master);
    tone.start(start);
    tone.stop(end + 0.05);
    this.track(this.effects, tone, [filter, out], instance);
    // The foot set down: the servo's tick at the end of the step.
    this.burst(SERVO.tickCentre * 0.8, SERVO.tickGain * 0.6 * (0.6 + 0.4 * level), SERVO.tickSeconds);
    return true;
  }

  private stopMotors() {
    for (const { source, filter, gain } of this.recordedMotors ?? []) {
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect(); filter.disconnect(); gain.disconnect();
    }
    this.recordedMotors = undefined;
    for (const voice of this.whineVoices ?? []) {
      try { voice.tone.stop(); voice.clatter.stop(); } catch { /* already stopped */ }
      for (const node of [voice.tone, voice.filter, voice.out, voice.clatter, voice.clatterFilter, voice.clatterOut]) node.disconnect();
    }
    this.whineVoices = undefined;
    if (this.servoVoice) {
      for (const tone of this.servoVoice.tones) { try { tone.stop(); } catch { /* already stopped */ } tone.disconnect(); }
      this.servoVoice.filter.disconnect();
      this.servoVoice.out.disconnect();
      this.servoVoice = undefined;
    }
    this.servoGain = 0;
    this.motorBefore[0] = this.motorBefore[1] = 0;
    this.motorTime = undefined;
    const voices = this.motorVoices;
    this.motorVoices = undefined;
    this.motorGains[0] = this.motorGains[1] = 0;
    for (const voice of voices ?? []) {
      try { voice.tone.stop(); voice.crackle.stop(); } catch { /* already stopped */ }
      for (const node of [voice.tone, voice.filter, voice.out, voice.crackle, voice.gritFilter, voice.grit]) node.disconnect();
    }
  }

  /** Plays the family's own rolling sound at `level` (0 to 1); false while its samples are not made yet. */
  private rollSound(sound: VariantId, level: number, climb: number) {
    const context = this.ensure();
    if (!context || !this.master || !this.variants?.[sound]) return false;
    if (this.rollLoop?.sound !== sound) {
      this.dropRollSound();
      const buffer = this.loopSample(context, sound);
      if (!buffer) return false;
      this.rollLoop = this.sampleLoop(context, 'machine', sound, buffer, false);
    }
    const voice = this.rollLoop;
    const now = context.currentTime;
    voice.out.gain.setTargetAtTime(ROLL_SOUND_GAIN * ROLL_UNDER_MOTORS * level * voice.level, now, 0.06);
    voice.sample?.playbackRate.setTargetAtTime((0.8 + 0.4 * level) * climbPitch(climb), now, 0.05);
    return true;
  }

  private dropRollSound() {
    if (!this.rollLoop) return;
    this.cutLoop(this.rollLoop);
    this.rollLoop = undefined;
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
   * profile's `loops` first by priority then loudness play, each voice built once and only its
   * loudness following R-01. A loop no longer heard fades out; fading voices count in the cap
   * (A1), and one of the same kind is brought back instead of building another.
   */
  loops(levels: readonly LoopLevel[]) {
    const cap = this.profile.loops;
    const heard = this.heard;
    heard.length = 0;
    if (this.enabled()) {
      // The `cap` first by rank, without sorting them all (A1): an insertion in a short list.
      const held = this.loopVoices;
      for (const level of levels) {
        if (level.gain <= (held.has(level.id) ? LOOP_SILENT : 2 * LOOP_SILENT)) continue;
        if (heard.length === cap && !outranks(level, heard[cap - 1]!, held)) continue;
        let index = heard.length < cap ? heard.length : cap - 1;
        while (index > 0 && outranks(level, heard[index - 1]!, held)) { heard[index] = heard[index - 1]!; index--; }
        heard[index] = level;
      }
    }
    for (const id in this.loopGains) if (!heard.some(level => level.id === id)) delete this.loopGains[id];
    for (const level of heard) this.loopGains[level.id] = level.gain;
    if (!heard.length && !this.loopVoices.size && !this.fading.length) return;
    const context = heard.length ? this.ensure() : this.context;
    if (!context || !this.master) return;
    const now = context.currentTime;
    this.settleFades(now);
    const keep = this.keep;
    keep.clear();
    for (const level of heard) keep.add(level.id);
    for (const [id, voice] of this.loopVoices) {
      if (keep.has(id)) continue;
      this.loopVoices.delete(id);
      voice.out.gain.setTargetAtTime(0, now, LOOP_FADE / 4);
      voice.fadingUntil = now + LOOP_FADE;
      for (const source of voice.sources) source.stop(now + LOOP_FADE);
      voice.sources[0]!.onended = () => this.endLoop(voice);
      this.fading.push(voice);
    }
    for (const level of heard) {
      let voice = this.loopVoices.get(level.id);
      // The samples of its bank sound, looked up only while the voice does not play them yet.
      const settled = voice && voice.kind === level.kind && voice.sound === level.sound;
      const sample = !settled && level.sound ? this.loopSample(context, level.sound) : undefined;
      if (voice && !settled && (voice.kind !== level.kind || voice.sound !== (sample && level.sound))) {
        this.loopVoices.delete(level.id);
        this.cutLoop(voice);
        voice = undefined;
      }
      if (!voice) {
        this.loopRoom(now);
        voice = sample ? this.sampleLoop(context, level.kind, level.sound!, sample, level.muffled) : this.loopVoice(context, level.kind, level.muffled);
        this.loopVoices.set(level.id, voice);
      }
      if (voice.sample) voice.sample.playbackRate.setTargetAtTime(level.rate ?? 1, now, 0.12);
      if (voice.muffled !== level.muffled) {
        voice.out.disconnect();
        voice.out.connect(this.out(context, level.muffled));
        voice.muffled = level.muffled;
      }
      voice.out.gain.setTargetAtTime(voice.level * level.gain, now, 0.12);
    }
  }

  /** Forgets the fades whose sources have stopped (the browser may not have said so yet). */
  private settleFades(now: number) {
    for (let index = this.fading.length - 1; index >= 0; index--) {
      const voice = this.fading[index]!;
      if ((voice.fadingUntil ?? 0) <= now) this.endLoop(voice);
    }
  }

  /**
   * Room for one more loop voice: while the voices heard and those fading reach the cap, the
   * oldest fade stops now (A1: fades no longer sound past the cap).
   */
  private loopRoom(now: number) {
    while (this.fading.length && this.loopVoices.size + this.fading.length >= this.profile.loops) {
      const oldest = this.fading[0]!;
      oldest.out.gain.cancelScheduledValues(now);
      oldest.out.gain.setValueAtTime(0, now);
      for (const source of oldest.sources) { try { source.stop(now); } catch { /* already stopped */ } }
      this.endLoop(oldest);
    }
  }

  /** A loop that leaves at once (its kind changed): stopped and unhooked. */
  private cutLoop(voice: LoopVoice) {
    for (const source of voice.sources) { try { source.stop(); } catch { /* already stopped */ } }
    for (const node of voice.nodes) node.disconnect();
    voice.letGo?.();
  }

  /** A fade that ended: its nodes unhooked, out of the fading list. */
  private endLoop(voice: LoopVoice) {
    const index = this.fading.indexOf(voice);
    if (index < 0) return;
    this.fading.splice(index, 1);
    voice.sources[0]!.onended = null;
    for (const node of voice.nodes) node.disconnect();
    voice.letGo?.();
  }

  /**
   * The samples of a bank sound to loop (A5): a ZzFX sound or an imported file, made or decoded
   * once in the cache; none for a composite or a synthesised cue (they don't loop), nor while its
   * samples are not ready (the kind's noise stands in, the sound comes in at a later update).
   */
  private loopSample(context: AudioContext, id: VariantId): AudioBuffer | undefined {
    const variant = this.variants?.[id];
    if (variant?.zzfx) return this.zzfxBuffer(context, zzfxKey(variant), variant, 'room');
    if (!variant?.sample) return undefined;
    const buffer = this.cache.get(`sample:${variant.sample}`);
    if (!buffer) void this.decode(variant.sample, 'room');
    return buffer;
  }

  /** A loop of a bank sound: looped samples → loudness → output; its samples held while it sounds. */
  private sampleLoop(context: AudioContext, kind: SoundLoopKind, sound: VariantId, buffer: AudioBuffer, muffled: boolean): LoopVoice {
    const variant = this.variants![sound]!;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    // ZzFX opens every sound on a 9-sample ramp: the loop goes back past it, not through it.
    if (variant.zzfx && buffer.length > 20) { source.loopStart = 10 / buffer.sampleRate; source.loopEnd = buffer.duration; }
    // SONS-1 (note 63): a bank sound looped a little higher or lower per voice.
    if (source.detune) source.detune.value = loopVariation().detune;
    const out = context.createGain();
    out.gain.value = 0;
    source.connect(out).connect(this.out(context, muffled));
    source.start();
    const key = variant.zzfx ? zzfxKey(variant) : `sample:${variant.sample}`;
    return { kind, nodes: [source, out], sources: [source], out, muffled, sound, sample: source, letGo: this.cache.hold(key), level: variant.recipe.gain ?? 1 };
  }

  private loopVoice(context: AudioContext, kind: SoundLoopKind, muffled: boolean): LoopVoice {
    const recipe = LOOP_RECIPES[kind];
    // SONS-1 (note 63): each voice its own pace, centre and drift, never twice the same loop.
    const vary = loopVariation();
    const noise = context.createBufferSource();
    noise.buffer = this.noiseBuffer(context);
    noise.loop = true;
    // Starting at a random place of the shared noise: two voices of one kind do not play in step.
    const offset = Math.random() * (noise.buffer?.duration || 1);
    const filter = context.createBiquadFilter();
    filter.type = recipe.filter;
    const cutoff = recipe.cutoff * vary.cutoff;
    filter.frequency.value = cutoff;
    filter.Q.value = recipe.q;
    const drift = context.createOscillator();
    drift.frequency.value = vary.drift;
    const driftDepth = context.createGain();
    driftDepth.gain.value = cutoff * vary.driftDepth;
    drift.connect(driftDepth).connect(filter.frequency);
    // The swell: a slow oscillator moves the loudness between 1 − depth and 1.
    const swell = context.createGain();
    swell.gain.value = 1 - recipe.depth / 2;
    const swing = context.createOscillator();
    swing.frequency.value = recipe.swell * vary.swell;
    const depth = context.createGain();
    depth.gain.value = recipe.depth / 2;
    swing.connect(depth).connect(swell.gain);
    const out = context.createGain();
    out.gain.value = 0;
    noise.connect(filter).connect(swell).connect(out).connect(this.out(context, muffled));
    const sources: AudioScheduledSourceNode[] = [noise, swing, drift];
    const nodes: AudioNode[] = [noise, filter, swell, swing, depth, drift, driftDepth, out];
    if (recipe.hum) {
      const hum = context.createOscillator();
      hum.frequency.value = recipe.hum;
      if (hum.detune) hum.detune.value = vary.detune / 2;
      const level = context.createGain();
      level.gain.value = 0.5;
      hum.connect(level).connect(swell);
      sources.push(hum);
      nodes.push(hum, level);
    }
    for (const source of sources) if (source === noise) noise.start(0, offset); else source.start();
    return { kind, nodes, sources, out, muffled, level: recipe.gain };
  }

  private stopLoops() {
    for (const voice of this.loopVoices.values()) this.cutLoop(voice);
    for (const voice of this.fading) this.cutLoop(voice);
    this.loopVoices.clear();
    this.fading.length = 0;
    this.loopGains = {};
  }

  private stopRolling() {
    this.dropRollSound();
    this.rollingSound = undefined;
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
    this.stopMotors();
    this.stopLoops();
    this.makeRoom(this.effects, 0);
    this.makeRoom(this.announcements, 0);
    this.instances.length = 0;
    this.last.clear();
    this.bursts.clear();
  }

  dispose() {
    this.stop();
    this.noiseSample = undefined;
    this.crackleSample = undefined;
    this.clatterSample = undefined;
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
    // The context is shared (A1): let it go; the last user closes it.
    this.release?.();
    this.release = undefined;
    this.context = undefined;
    this.master = undefined;
  }
}
