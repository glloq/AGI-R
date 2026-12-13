import type { SoundFamily } from '../content/material-sounds';
import type { SynthAsset } from './cue-assets';
import type { CueSettings } from './sound-player';

/**
 * The knock of each material family (audio v2, A9): a filtered noise burst and, for the hard
 * ones, a short ringing tone. A few numbers per family, made at play time: no file, no buffer
 * kept. Played on the « thud » cue's voice, so its gap and its priority stay the engine's.
 */
const KNOCKS: Readonly<Record<SoundFamily, SynthAsset>> = {
  concrete: [{ seconds: 0.14, cutoff: 260, gain: 0.55 }, { from: 95, to: 60, seconds: 0.1, wave: 'sine', gain: 0.3 }],
  metal: [{ seconds: 0.05, cutoff: 2200, filter: 'bandpass', q: 3, gain: 0.3 }, { from: 620, to: 600, seconds: 0.35, wave: 'triangle', gain: 0.16 }, { from: 1490, to: 1480, seconds: 0.2, wave: 'triangle', gain: 0.07 }],
  grate: [{ seconds: 0.1, cutoff: 1800, filter: 'bandpass', q: 1.5, gain: 0.4 }, { from: 900, to: 860, seconds: 0.07, wave: 'square', gain: 0.05 }],
  tile: [{ seconds: 0.05, cutoff: 1500, gain: 0.4 }, { from: 1250, to: 1200, seconds: 0.08, wave: 'sine', gain: 0.1 }],
  wood: [{ seconds: 0.08, cutoff: 700, filter: 'lowpass', q: 2, gain: 0.45 }, { from: 230, to: 180, seconds: 0.12, wave: 'triangle', gain: 0.25 }],
  carpet: [{ seconds: 0.1, cutoff: 180, gain: 0.3 }],
  rubber: [{ seconds: 0.08, cutoff: 300, gain: 0.4 }, { from: 140, to: 100, seconds: 0.08, wave: 'sine', gain: 0.22 }],
};

/** Speed (m/s) at which a block's knock is at its loudest (A9). */
export const KNOCK_FULL_SPEED = 3;
/** How far a block's knock carries when the object sets no reach (m). */
export const KNOCK_REACH = 10;
/** Below this strength (0 to 1) a knock is not worth a voice. */
export const KNOCK_QUIET = 0.15;

/** The recipe of a family's knock, as loud as `strength` (0 to 1). */
export function knockSettings(family: SoundFamily, strength = 1): CueSettings {
  return { pitch: 1, gain: Math.max(0, Math.min(1, strength)), layers: KNOCKS[family], vary: { pitch: 1, gain: 1.5 } };
}
