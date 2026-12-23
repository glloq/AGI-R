import type { Cue } from './cues';

/**
 * How a layer fades after its attack (SO-V5): `exp` falls fast (the tones' default), `linear`
 * falls evenly (the noises' default), `hold` keeps its level then lets go in a short release.
 */
export type Decay = 'exp' | 'linear' | 'hold';

export interface ToneLayer {
  /** Start and end frequency (Hz) of the sweep. */
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
  readonly wave: Exclude<OscillatorType, 'custom'>;
  readonly attack?: number;
  readonly gain: number;
  /** Delay before this tone (s), for two-note chimes. */
  readonly delay?: number;
  readonly decay?: Decay;
}

export interface NoiseLayer {
  readonly seconds: number;
  /** Cutoff (low- and high-pass) or centre (band-pass) of the filter, Hz. */
  readonly cutoff: number;
  readonly filter?: 'lowpass' | 'highpass' | 'bandpass';
  /** Sharpness of the filter (resonance); absent: the browser's default. */
  readonly q?: number;
  readonly attack?: number;
  readonly gain: number;
  readonly delay?: number;
  readonly decay?: Decay;
}

export type SynthAsset = readonly (ToneLayer | NoiseLayer)[];

/** Decibels to an amplitude factor and back: the editor shows gains in dB, the data keeps factors. */
export const dbToGain = (db: number) => 10 ** (db / 20);
export const gainToDb = (gain: number) => gain > 0 ? 20 * Math.log10(gain) : -Infinity;

/** Built-in recipes, keyed by the cue identifiers used in existing levels. */
export const CUE_ASSETS: Readonly<Record<Cue, SynthAsset>> = {
  thud: [{ seconds: 0.18, cutoff: 220, gain: 0.35 }],
  shutter: [{ seconds: 0.07, cutoff: 4000, gain: 0.15 }],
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
  laser: [{ from: 2300, to: 210, seconds: 0.2, wave: 'sawtooth', gain: 0.09 }, { from: 3400, to: 480, seconds: 0.13, wave: 'square', gain: 0.035 }, { seconds: 0.05, cutoff: 5200, filter: 'highpass', gain: 0.05 }],
  hop: [{ from: 300, to: 620, seconds: 0.12, wave: 'triangle', gain: 0.12 }],
  // Announcement: ding-dong, before the message and its tune (docs/engine/30).
  chime: [{ from: 784, to: 784, seconds: 0.35, wave: 'sine', gain: 0.16 }, { from: 622, to: 622, seconds: 0.45, wave: 'sine', gain: 0.16, delay: 0.32 }],
};
