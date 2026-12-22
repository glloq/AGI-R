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

/**
 * The gags of R-01's own shocks (greg, 2026-12-15: « limite gag »): over the knock of what it
 * met, its tin body answers with a cartoon effect, a different one each shock so it never wears
 * thin. A few synthesised layers each, nothing stored: same cost as a knock.
 */
const TIN: SynthAsset = [
  { seconds: 0.04, cutoff: 3200, filter: 'bandpass', q: 4, gain: 0.22 },
  { from: 760, to: 720, seconds: 0.28, wave: 'triangle', gain: 0.12 },
];
export const GAGS: readonly { readonly name: string; readonly layers: SynthAsset }[] = [
  // Boing: the spring of a jack-in-the-box, wobbling to rest.
  { name: 'boing', layers: [
    { from: 140, to: 520, seconds: 0.08, wave: 'sine', gain: 0.32 },
    { from: 520, to: 210, seconds: 0.2, wave: 'sine', gain: 0.26, delay: 0.07 },
    { from: 260, to: 380, seconds: 0.1, wave: 'sine', gain: 0.16, delay: 0.26 },
    { from: 380, to: 250, seconds: 0.14, wave: 'sine', gain: 0.1, delay: 0.35 },
  ] },
  // Bolts rattling loose, then one screw tinkling on the floor.
  { name: 'boulons', layers: [
    { seconds: 0.03, cutoff: 4600, filter: 'bandpass', q: 6, gain: 0.3, delay: 0.06 },
    { seconds: 0.03, cutoff: 3900, filter: 'bandpass', q: 6, gain: 0.24, delay: 0.12 },
    { seconds: 0.03, cutoff: 5200, filter: 'bandpass', q: 6, gain: 0.18, delay: 0.19 },
    { from: 2640, to: 2600, seconds: 0.09, wave: 'triangle', gain: 0.08, delay: 0.3 },
    { from: 2640, to: 2600, seconds: 0.07, wave: 'triangle', gain: 0.05, delay: 0.4 },
  ] },
  // Bonk and dizzy birds round the head.
  { name: 'bonk', layers: [
    { from: 560, to: 120, seconds: 0.12, wave: 'square', gain: 0.12 },
    { from: 1900, to: 1650, seconds: 0.08, wave: 'sine', gain: 0.09, delay: 0.2 },
    { from: 2200, to: 1950, seconds: 0.08, wave: 'sine', gain: 0.08, delay: 0.32 },
    { from: 1750, to: 1550, seconds: 0.08, wave: 'sine', gain: 0.07, delay: 0.44 },
  ] },
  // Slide whistle falling: the robot sliding down after the hit.
  { name: 'sifflet', layers: [
    { from: 1500, to: 330, seconds: 0.38, wave: 'sine', gain: 0.16, delay: 0.05, decay: 'hold' },
    { from: 90, to: 55, seconds: 0.12, wave: 'sine', gain: 0.3, delay: 0.42 },
  ] },
];

/** R-01 knocking into something of `family` (or landing hard on it): the knock louder, its tin body, and gag number `turn`. */
export function bumpSettings(family: SoundFamily, turn: number, strength = 1): CueSettings {
  const gag = GAGS[((turn % GAGS.length) + GAGS.length) % GAGS.length]!;
  const knock = KNOCKS[family].map(layer => ({ ...layer, gain: layer.gain * 1.5 }));
  return { pitch: 1, gain: Math.max(0, Math.min(1, strength)), layers: [...knock, ...TIN, ...gag.layers], vary: { pitch: 2, gain: 1.5 } };
}

/** R-01 staggering, dizzy from turning round (RIG-16): the birds of the bonk alone, twice round the head. */
export function dizzySettings(): CueSettings {
  const birds = GAGS[2]!.layers.slice(1);
  return { pitch: 1, gain: 0.8, layers: [...birds, ...birds.map(layer => ({ ...layer, delay: (layer.delay ?? 0) + 0.5 }))], vary: { pitch: 2, gain: 1.5 } };
}

/** The gag alone, over a level's own impact sound. */
export function gagSettings(turn: number, strength = 1): CueSettings {
  const gag = GAGS[((turn % GAGS.length) + GAGS.length) % GAGS.length]!;
  return { pitch: 1, gain: Math.max(0, Math.min(1, strength)), layers: [...TIN, ...gag.layers], vary: { pitch: 2, gain: 1.5 } };
}

/** Speed (m/s) of a landing at its loudest. */
export const LANDING_FULL_SPEED = 5;
