import type { MusicInstrument } from '../../content/music';
import { zzfxSamples } from '../zzfx';

/**
 * The instruments, made from ZzFX when a score is loaded. ZzFX draws one wave at a time; a note is
 * a few of them added once, then only read back at the right speed while playing.
 */
export interface Layer {
  /** ZzFX's shape: 0 sine, 1 triangle, 2 saw, 4 noise, 5 square. */
  readonly shape: number;
  /** Times the note's pitch (or Hz for a drum). */
  readonly ratio: number;
  readonly gain: number;
  /** Time constant of the fade (s); absent, the wave is steady. */
  readonly fade?: number;
  /** Extra gain at the beginning only, reaching zero before the sustain loop. */
  readonly onsetGain?: number;
  readonly curve?: number;
  /** Low-pass, as a multiple of the note's pitch; for a drum, ZzFX's filter in Hz (< 0 low-pass). */
  readonly cut?: number;
  readonly slide?: number;
  readonly deltaSlide?: number;
}
export interface Instrument {
  readonly seconds: number;
  readonly layers: readonly Layer[];
  /** Steady instruments repeat the end of their sample while the key is held. */
  readonly loop?: boolean;
  /** The part played once before the sustain loop, in seconds (at the sample's root note). */
  readonly leadIn?: number;
  /** Rise and fall of a note (s, time constants). */
  readonly attack: number;
  readonly release: number;
  readonly gain: number;
}

export const INSTRUMENTS: Readonly<Record<Exclude<MusicInstrument, 'batterie'>, Instrument>> = {
  basse: { seconds: 1.1, attack: 0.003, release: 0.05, gain: 0.62, layers: [
    { shape: 0, ratio: 1, gain: 0.75, fade: 0.9 }, { shape: 2, ratio: 1, gain: 0.3, fade: 0.32, cut: 5 }, { shape: 0, ratio: 2, gain: 0.18, fade: 0.25 } ] },
  'basse-synthe': { seconds: 1, loop: true, attack: 0.004, release: 0.05, gain: 0.5, layers: [
    { shape: 2, ratio: 1, gain: 0.5, cut: 7 }, { shape: 5, ratio: 0.997, gain: 0.3, cut: 5 }, { shape: 0, ratio: 1, gain: 0.4 } ] },
  nappe: { seconds: 1.2, loop: true, attack: 0.16, release: 0.3, gain: 0.3, layers: [
    { shape: 2, ratio: 0.9965, gain: 0.34, cut: 5 }, { shape: 2, ratio: 1.0035, gain: 0.34, cut: 5 }, { shape: 0, ratio: 1, gain: 0.35 } ] },
  cordes: { seconds: 1.2, loop: true, attack: 0.09, release: 0.18, gain: 0.27, layers: [
    { shape: 2, ratio: 0.994, gain: 0.35, cut: 11 }, { shape: 2, ratio: 1, gain: 0.35, cut: 11 }, { shape: 2, ratio: 1.006, gain: 0.35, cut: 11 } ] },
  violoncelle: { seconds: 0.55, loop: true, leadIn: 0.16, attack: 0.047, release: 0.12, gain: 0.48, layers: [
    { shape: 1, ratio: 1, gain: 0.42 }, { shape: 0, ratio: 2, gain: 0.29 },
    { shape: 2, ratio: 1, gain: 0.22, onsetGain: 0.31, cut: 15 },
    { shape: 0, ratio: 3, gain: 0.15, onsetGain: 0.10 } ] },
  orgue: { seconds: 0.8, loop: true, attack: 0.012, release: 0.04, gain: 0.3, layers: [
    { shape: 0, ratio: 1, gain: 0.5 }, { shape: 0, ratio: 2, gain: 0.3 }, { shape: 0, ratio: 3.001, gain: 0.2 }, { shape: 0, ratio: 4, gain: 0.1 } ] },
  // Odd harmonics give the reed its hollow tone; a quiet even harmonic keeps it from sounding square.
  'clarinette-basse': { seconds: 0.48, loop: true, attack: 0.043, release: 0.085, gain: 0.49, layers: [
    { shape: 0, ratio: 1, gain: 0.66 }, { shape: 0, ratio: 3, gain: 0.32 },
    { shape: 0, ratio: 5, gain: 0.14 }, { shape: 0, ratio: 7, gain: 0.07 },
    { shape: 0, ratio: 2, gain: 0.06 } ] },
  // The slightly inharmonic strike decays much faster than the damped strings.
  'piano-prepare': { seconds: 1.15, attack: 0.003, release: 0.075, gain: 0.52, layers: [
    { shape: 0, ratio: 1, gain: 0.57, fade: 0.30 }, { shape: 0, ratio: 2.003, gain: 0.22, fade: 0.15 },
    { shape: 0, ratio: 3.014, gain: 0.11, fade: 0.092 }, { shape: 0, ratio: 4.77, gain: 0.18, fade: 0.033 },
    { shape: 0, ratio: 8.29, gain: 0.09, fade: 0.013 } ] },
  piano: { seconds: 2, attack: 0.002, release: 0.09, gain: 0.5, layers: [
    { shape: 0, ratio: 1, gain: 0.7, fade: 0.75 }, { shape: 0, ratio: 2.001, gain: 0.2, fade: 0.4 }, { shape: 1, ratio: 1.002, gain: 0.2, fade: 0.5 }, { shape: 0, ratio: 14, gain: 0.12, fade: 0.07 } ] },
  cloche: { seconds: 1.8, attack: 0.001, release: 0.5, gain: 0.42, layers: [
    { shape: 0, ratio: 1, gain: 0.7, fade: 0.65 }, { shape: 0, ratio: 2.76, gain: 0.32, fade: 0.28 }, { shape: 0, ratio: 5.4, gain: 0.2, fade: 0.13 } ] },
  marimba: { seconds: 0.9, attack: 0.001, release: 0.2, gain: 0.62, layers: [
    { shape: 0, ratio: 1, gain: 0.8, fade: 0.2 }, { shape: 0, ratio: 3.99, gain: 0.25, fade: 0.05 }, { shape: 1, ratio: 9.8, gain: 0.05, fade: 0.012 } ] },
  meneur: { seconds: 1.2, loop: true, attack: 0.008, release: 0.07, gain: 0.28, layers: [
    { shape: 5, ratio: 1, gain: 0.35, curve: 0.6, cut: 6 }, { shape: 2, ratio: 1.004, gain: 0.35, cut: 6 }, { shape: 0, ratio: 1, gain: 0.2 } ] },
  flute: { seconds: 0.8, loop: true, attack: 0.035, release: 0.08, gain: 0.42, layers: [
    { shape: 0, ratio: 1, gain: 0.75 }, { shape: 1, ratio: 1, gain: 0.15 }, { shape: 0, ratio: 2, gain: 0.12 } ] },
  console: { seconds: 0.5, loop: true, attack: 0.002, release: 0.02, gain: 0.2, layers: [
    { shape: 5, ratio: 1, gain: 0.7, curve: 0.5 } ] },
  triangle: { seconds: 0.5, loop: true, attack: 0.002, release: 0.02, gain: 0.5, layers: [
    { shape: 1, ratio: 1, gain: 0.9 } ] },
};

export type Drum = 'caisse' | 'claire' | 'charley' | 'ouvert' | 'cymbale' | 'tom' | 'metal';
/** The drums, by family of General MIDI notes (`drumOf`). */
export const DRUMS: Readonly<Record<Drum, Instrument>> = {
  caisse: { seconds: 0.45, attack: 0.0005, release: 0.1, gain: 1, layers: [
    { shape: 0, ratio: 165, gain: 0.95, fade: 0.13, slide: -1.92, deltaSlide: 7.7 }, { shape: 4, ratio: 900, gain: 0.12, fade: 0.006, cut: 900 } ] },
  claire: { seconds: 0.32, attack: 0.0005, release: 0.1, gain: 0.6, layers: [
    { shape: 4, ratio: 900, gain: 0.8, fade: 0.075, cut: 900 }, { shape: 0, ratio: 205, gain: 0.5, fade: 0.05, slide: -0.6 }, { shape: 0, ratio: 330, gain: 0.2, fade: 0.03 } ] },
  charley: { seconds: 0.09, attack: 0.0005, release: 0.03, gain: 0.5, layers: [
    { shape: 4, ratio: 1500, gain: 0.8, fade: 0.022, cut: 3800 } ] },
  ouvert: { seconds: 0.4, attack: 0.0005, release: 0.05, gain: 0.42, layers: [
    { shape: 4, ratio: 1500, gain: 0.8, fade: 0.12, cut: 3600 } ] },
  cymbale: { seconds: 1, attack: 0.0005, release: 0.3, gain: 0.42, layers: [
    { shape: 4, ratio: 1700, gain: 0.7, fade: 0.38, cut: 2400 }, { shape: 5, ratio: 2137, gain: 0.05, fade: 0.2, cut: 2000 } ] },
  tom: { seconds: 0.5, attack: 0.0005, release: 0.1, gain: 0.7, layers: [
    { shape: 0, ratio: 150, gain: 0.9, fade: 0.14, slide: -0.5, deltaSlide: 1 }, { shape: 4, ratio: 700, gain: 0.08, fade: 0.012 } ] },
  metal: { seconds: 0.5, attack: 0.0005, release: 0.1, gain: 0.32, layers: [
    { shape: 0, ratio: 812, gain: 0.4, fade: 0.1 }, { shape: 0, ratio: 2243, gain: 0.35, fade: 0.07 }, { shape: 0, ratio: 3391, gain: 0.2, fade: 0.04 }, { shape: 4, ratio: 900, gain: 0.2, fade: 0.008, cut: 1500 } ] },
};

export function drumOf(pitch: number): Drum {
  if (pitch <= 36) return 'caisse';
  if (pitch <= 40) return pitch === 37 ? 'metal' : 'claire';
  if (pitch === 46) return 'ouvert';
  if (pitch === 42 || pitch === 44 || pitch === 69 || pitch === 70 || pitch === 82) return 'charley';
  if (pitch === 49 || pitch === 51 || pitch === 52 || pitch === 55 || pitch === 57 || pitch === 59) return 'cymbale';
  if (pitch < 51 || (pitch >= 60 && pitch <= 66)) return 'tom';
  return 'metal';
}

/**
 * How finely the samples are made. `spread`: one every so many semitones, a note being moved by half
 * of it at most; the rates are those of the notes and of the drums, which need their highs.
 * `LIGHT` is for the levels and players of very old machines, whose audio memory is 2 MiB in all.
 */
export interface Grain { readonly id: string; readonly spread: number; readonly rate: number; readonly drumRate: number; /** Share of the length kept. */ readonly length: number }
export const FULL: Grain = { id: '', spread: 8, rate: 22050, drumRate: 44100, length: 1 };
export const LIGHT: Grain = { id: 'l', spread: 12, rate: 16000, drumRate: 22050, length: 0.7 };
export const pitchHz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** The sample a note plays: its cache key, its instrument, the pitch it is made at (0 for a drum) and the speed it is read at. */
export interface Take { readonly key: string; readonly instrument: Instrument; readonly hz: number; readonly speed: number }
export function takeOf(id: MusicInstrument, pitch: number, grain: Grain): Take {
  if (id === 'batterie') {
    const drum = drumOf(pitch);
    return { key: `music:${grain.id}:${drum}`, instrument: DRUMS[drum], hz: 0, speed: drum === 'tom' ? 2 ** ((Math.min(pitch, 50) - 45) / 12) : 1 };
  }
  const root = Math.round(pitch / grain.spread) * grain.spread;
  return { key: `music:${grain.id}:${id}:${root}`, instrument: INSTRUMENTS[id], hz: pitchHz(root), speed: 2 ** ((pitch - root) / 12) };
}

/** Drawn finer then averaged down: without it, the high notes of saws and squares squeal. */
const FINER = 2;

/** What a looped sample plays once before its loop (s): ZzFX's filters settle in it. */
const SETTLE = 0.04;

export interface Sample { readonly data: Float32Array; readonly rate: number; readonly loopStart: number }

/** A windowed-sinc low-pass, for `FINER` times fewer samples. */
const TAPS = 16;
const KERNEL = Array.from({ length: TAPS }, (_, k) => {
  const middle = k - (TAPS - 1) / 2;
  const x = middle / FINER * 0.9;
  return Math.sin(Math.PI * x) / (Math.PI * x) * (0.5 + 0.5 * Math.cos(Math.PI * middle / (TAPS / 2))) / FINER * 0.9;
});

function wave(params: number[], length: number, rate: number, finer: boolean): Float32Array {
  if (!finer) return zzfxSamples(params, 1, rate);
  const fine = zzfxSamples(params, 1, rate * FINER);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let sum = 0;
    for (let k = 0; k < TAPS; k++) sum += (fine[i * FINER + k - TAPS / 2 + 1] ?? 0) * KERNEL[k]!;
    out[i] = sum;
  }
  return out;
}

/** The length of a sample and where its loop starts, in frames: known without making it. */
export function sampleShape(instrument: Instrument, hz: number, grain: Grain) {
  const rate = hz ? grain.rate : grain.drumRate;
  const settle = Math.round((instrument.leadIn ?? SETTLE) * rate);
  const seconds = instrument.seconds * grain.length;
  // A loop holds whole cycles of every layer: it goes round without a click, and without a blend.
  const loop = instrument.loop ? Math.round(Math.max(1, Math.round(seconds * hz)) * rate / hz) : 0;
  return { rate, settle, loop, length: loop ? settle + loop : Math.round(seconds * rate) };
}

/**
 * Makes one sample. Yields after each layer, so that the page can draw between two: the whole
 * takes some tens of milliseconds on an old machine.
 */
export function* makeSample(instrument: Instrument, hz: number, grain: Grain): Generator<void, Sample> {
  const { rate, settle, loop, length } = sampleShape(instrument, hz, grain);
  const data = new Float32Array(length);
  for (const layer of instrument.layers) {
    let frequency = layer.ratio * (hz || 1);
    if (frequency > rate * 0.45) continue;
    if (loop) {
      const base = hz * loop / rate;
      let cycles = Math.round(base * layer.ratio);
      // A layer out of tune on purpose stays so, by one cycle a loop at least.
      if (layer.ratio !== 1 && cycles === Math.round(base)) cycles += Math.sign(layer.ratio - 1);
      frequency = cycles * rate / loop;
    }
    const cut = !layer.cut ? 0 : hz ? -Math.min(rate * 0.4, layer.cut * hz) / 2 : Math.min(layer.cut, rate * 0.11);
    const params = [1, 0, frequency, 0, length / rate + 0.01, 0, layer.shape, layer.curve ?? 1, layer.slide ?? 0, layer.deltaSlide ?? 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, cut];
    const samples = wave(params, length, rate, layer.shape === 2 || layer.shape === 5);
    let level = layer.gain;
    const keep = layer.fade ? Math.exp(-1 / (layer.fade * grain.length * rate)) : 1;
    for (let i = 0; i < length; i++, level *= keep) data[i]! += samples[i]! * level;
    if (loop && layer.onsetGain) {
      // Only the pre-loop attack changes colour; never repeat it while holding a note.
      for (let i = 0; i < settle; i++) data[i]! += samples[i]! * layer.onsetGain * (1 - i / settle) ** 2;
    }
    yield;
  }
  if (loop) {
    // A narrow square leans to one side: straightened, so that it neither clicks nor eats the volume.
    let mean = 0;
    for (let i = settle; i < length; i++) mean += data[i]! / loop;
    for (let i = 0; i < length; i++) data[i]! -= mean;
  } else {
    // A short fade at the very end: a sample cut before silence would click.
    const tail = Math.min(length, Math.round(rate * 0.04));
    for (let i = 0; i < tail; i++) data[length - 1 - i]! *= i / tail;
  }
  return { data, rate, loopStart: settle / rate };
}

/** Bytes of the samples these notes need, without making them (the Lab's budget line). */
export function takesBytes(takes: Iterable<Take>, grain: Grain) {
  const seen = new Set<string>();
  let bytes = 0;
  for (const take of takes) {
    if (seen.has(take.key)) continue;
    seen.add(take.key);
    bytes += sampleShape(take.instrument, take.hz, grain).length * 4;
  }
  return bytes;
}
