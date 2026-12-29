import type { SoundFamily } from '../content/material-sounds';
import type { SynthAsset } from './cue-assets';
import { MATTERS, METALS, metalShape, type MetalShape } from './matter';
import type { CueSettings } from './sound-player';

/** What a knock depends on beside its matter: the object's size (m), and the matter it meets. */
export interface Blow {
  readonly size?: readonly number[] | undefined;
  readonly on?: SoundFamily | undefined;
  /** Where it is struck (0 to 1): its rings answer more or less, so two knocks are never the same. */
  readonly strike?: number | undefined;
  /** The metal it is, instead of the one its size tells. */
  readonly metal?: MetalShape | undefined;
}

/** How much higher a small object rings than one of 40 cm, and lower a big one. */
export function sizePitch(size: readonly number[] | undefined) {
  if (!size) return 1;
  const across = Math.cbrt(size[0]! * size[1]! * size[2]!);
  return across > 0 ? Math.max(0.7, Math.min(1.4, Math.sqrt(0.4 / across))) : 1;
}

/**
 * The knock of a matter (A9, redone in MATIERES-1, docs/237): the noise of the contact, then the
 * body ringing on its own frequencies (`matter.ts`), made at play time. A weak blow, or one on
 * something soft, is duller and not only quieter: its highs hardly start.
 */
function knock(family: SoundFamily, strength: number, { size, on, strike, metal = metalShape(size) }: Blow, loud = 0.75): SynthAsset {
  const { ring, contact, rattle = [] } = family === 'metal' ? METALS[metal] : MATTERS[family];
  const pitch = sizePitch(size);
  const bright = (0.45 + 0.55 * Math.max(0, Math.min(1, strength))) * (on ? 0.45 + 0.55 * MATTERS[on].hard : 1);
  const touch = { seconds: contact.seconds / (0.5 + 0.5 * bright), cutoff: Math.round(contact.top * bright), filter: 'lowpass' as const, gain: contact.gain * loud };
  const answer = (index: number) => strike === undefined ? 1 : 0.55 + 0.45 * Math.abs(Math.cos(Math.PI * (index + 1) * strike));
  return [
    touch,
    ...ring.map(([hz, seconds, gain], index) => ({
      // A body struck gives a little: the lowest ring falls as it dies.
      from: hz * pitch * (index ? 1 : 1.12), to: hz * pitch * (index ? 0.995 : 0.94), seconds: seconds / Math.sqrt(pitch), wave: 'sine' as const,
      attack: 0.002, gain: gain * loud * bright ** (index * 1.2) * answer(index),
    })),
    ...rattle.map(([delay, share]) => ({ ...touch, gain: touch.gain * share, delay })),
  ];
}

/** Speed (m/s) at which a block's knock is at its loudest (A9). */
export const KNOCK_FULL_SPEED = 3;
/** How far a block's knock carries when the object sets no reach (m). */
export const KNOCK_REACH = 10;
/** Below this strength (0 to 1) a knock is not worth a voice. */
export const KNOCK_QUIET = 0.15;

/** The recipe of a family's knock, as loud as `strength` (0 to 1). */
export function knockSettings(family: SoundFamily, strength = 1, blow: Blow = {}): CueSettings {
  return { pitch: 1, gain: Math.max(0, Math.min(1, strength)), layers: knock(family, strength, blow), vary: { pitch: 1, gain: 1.5 } };
}

/**
 * The gags of R-01's own shocks (greg, 2026-12-15), kept for real falls and fierce shocks only
 * (greg, 2026-12-28): over the knock of what it met, its tin body answers with a cartoon effect,
 * a different one each time. A few synthesised layers each, nothing stored: same cost as a knock.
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

/**
 * R-01 knocking into something of `family` (or landing on it): the knock of that material, louder
 * than a crate's; with a `turn` (a fierce shock), its tin body and gag number `turn` over it.
 */
export function bumpSettings(family: SoundFamily, turn?: number, strength = 1, blow: Blow = {}): CueSettings {
  const body = knock(family, strength, blow, 1);
  // A gag takes voices too: the last details of the knock would be lost under it.
  const layers = turn === undefined ? body : [...body.slice(0, 5), ...gagSettings(turn).layers!];
  return { pitch: 1, gain: Math.max(0, Math.min(1, strength)), layers, vary: { pitch: 2, gain: 1.5 } };
}

/** The gag alone, over a level's own impact sound. */
export function gagSettings(turn: number, strength = 1): CueSettings {
  const gag = GAGS[((turn % GAGS.length) + GAGS.length) % GAGS.length]!;
  return { pitch: 1, gain: Math.max(0, Math.min(1, strength)), layers: [...TIN, ...gag.layers], vary: { pitch: 2, gain: 1.5 } };
}

/** Speed (m/s) of a landing at its loudest. */
export const LANDING_FULL_SPEED = 5;
/** Speed (m/s) from which a landing is a real fall, with a gag: about 52 cm, above the highest jump (45 cm). */
export const FALL_GAG_SPEED = 3.2;
