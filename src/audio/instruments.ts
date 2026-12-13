import type { TuneInstrument } from '../content/tune';
import type { Decay } from './cue-assets';

/**
 * The partials of one note of each tune instrument (SO-M1): a few oscillators, no sample. `ratio`
 * multiplies the note's pitch; `ring` is how long it sounds (s), or absent to last the note's slot
 * (`hold`: a held instrument). Two or three oscillators a note: cheap on old PCs.
 */
export interface Partial {
  readonly wave: Exclude<OscillatorType, 'custom'>;
  readonly ratio: number;
  readonly gain: number;
  readonly attack: number;
  readonly decay: Decay;
  readonly ring?: number;
  /** Sways in pitch (SO-M6), through the player's one shared vibrato. */
  readonly vibrato?: boolean;
}

export const INSTRUMENTS: Record<TuneInstrument, readonly Partial[]> = {
  // The beeps of before (one triangle, 85 % of the slot).
  bip: [{ wave: 'triangle', ratio: 1, gain: 0.18, attack: 0.008, decay: 'exp' }],
  doux: [
    { wave: 'sine', ratio: 1, gain: 0.22, attack: 0.03, decay: 'exp', ring: 0.7, vibrato: true },
    { wave: 'sine', ratio: 2, gain: 0.03, attack: 0.03, decay: 'exp', ring: 0.4 },
  ],
  // A bell's partials are not harmonic: 2.76 and 5.4 give the struck metal.
  carillon: [
    { wave: 'sine', ratio: 1, gain: 0.2, attack: 0.004, decay: 'exp', ring: 1.6 },
    { wave: 'sine', ratio: 2.76, gain: 0.05, attack: 0.002, decay: 'exp', ring: 0.6 },
    { wave: 'sine', ratio: 5.4, gain: 0.025, attack: 0.002, decay: 'exp', ring: 0.25 },
  ],
  marimba: [
    { wave: 'sine', ratio: 1, gain: 0.26, attack: 0.004, decay: 'exp', ring: 0.5 },
    { wave: 'sine', ratio: 4, gain: 0.05, attack: 0.002, decay: 'exp', ring: 0.1 },
  ],
  flute: [
    { wave: 'sine', ratio: 1, gain: 0.16, attack: 0.07, decay: 'hold', vibrato: true },
    { wave: 'triangle', ratio: 2, gain: 0.02, attack: 0.07, decay: 'hold', vibrato: true },
  ],
  orgue: [
    { wave: 'sine', ratio: 1, gain: 0.11, attack: 0.02, decay: 'hold' },
    { wave: 'sine', ratio: 2, gain: 0.06, attack: 0.02, decay: 'hold' },
    { wave: 'sine', ratio: 3, gain: 0.035, attack: 0.02, decay: 'hold' },
  ],
};

/** How long a partial sounds for a note whose slot lasts `slot` seconds. */
export function partialSeconds(partial: Partial, slot: number, instrument: TuneInstrument) {
  if (instrument === 'bip') return slot * 0.85;
  return partial.ring ?? slot * 0.92;
}
