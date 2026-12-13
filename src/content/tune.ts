import * as z from 'zod/mini';

/**
 * How a speaker plays its tune (SO-M1, docs/87 § Mélodies). The tune itself stays a string of
 * digits 0–9 (`tones`): the keypad puzzles compare those digits and the subtitle writes them. This
 * optional setting only says how they sound: instrument, scale, key, tempo, length of each note, a
 * soft accompaniment and an echo. Absent, a tune sounds as before (triangle beeps, major scale,
 * 0.4 s per note).
 */
export const TUNE_INSTRUMENTS = ['bip', 'doux', 'carillon', 'marimba', 'flute', 'orgue'] as const;
export type TuneInstrument = (typeof TUNE_INSTRUMENTS)[number];

/** Semitones of each degree above the tonic; digit d is degree d, the octave going up past the last. */
export const TUNE_SCALES = {
  majeur: [0, 2, 4, 5, 7, 9, 11],
  pentatonique: [0, 2, 4, 7, 9],
  mineur: [0, 2, 3, 5, 7, 8, 10],
  blues: [0, 3, 5, 6, 7, 10],
} as const satisfies Record<string, readonly number[]>;
export type TuneScale = keyof typeof TUNE_SCALES;
export const TUNE_SCALE_IDS = Object.keys(TUNE_SCALES) as TuneScale[];

/** `basse`: the tonic an octave below, held under the tune; `tierces`: each note doubled a third below. */
export const TUNE_HARMONIES = ['aucune', 'basse', 'tierces'] as const;
export type TuneHarmony = (typeof TUNE_HARMONIES)[number];

/** Notes of a tune at most: 12 until SO-M5, 32 for the background music of an ambience. */
export const MAX_TUNE_NOTES = 32;
/** 150 beats a minute: one beat lasts the 0.4 s of a note before SO-M1. */
export const DEFAULT_TEMPO = 150;

export const tuneSchema = z.strictObject({
  instrument: z.optional(z.enum(TUNE_INSTRUMENTS)),
  scale: z.optional(z.enum(TUNE_SCALE_IDS as [TuneScale, ...TuneScale[]])),
  /** Semitones up or down from middle C. */
  key: z.optional(z.int().check(z.gte(-12), z.lte(12))),
  /** Beats a minute. */
  tempo: z.optional(z.number().check(z.gte(40), z.lte(240))),
  /** Length of each note in beats, in order; a missing one lasts one beat. */
  beats: z.optional(z.array(z.number().check(z.gte(0.25), z.lte(4))).check(z.maxLength(MAX_TUNE_NOTES))),
  /** Beats of silence after each note, in order; a missing one is none (SO-M4). */
  rests: z.optional(z.array(z.number().check(z.gte(0), z.lte(4))).check(z.maxLength(MAX_TUNE_NOTES))),
  harmony: z.optional(z.enum(TUNE_HARMONIES)),
  /** How much of each note comes back, 0 (none) to 0.8. */
  echo: z.optional(z.number().check(z.gte(0), z.lte(0.8))),
});
export type Tune = z.infer<typeof tuneSchema>;

/** Middle C (Hz). */
const C4 = 261.63;

/** Pitch of a digit (Hz) in a scale and key. */
export function digitHz(digit: number, scale: TuneScale = 'majeur', key = 0) {
  return C4 * 2 ** (digitSemitones(digit, scale, key) / 12);
}

/** Semitones of a digit above middle C; a negative digit goes down the scale (accompaniment). */
export function digitSemitones(digit: number, scale: TuneScale = 'majeur', key = 0) {
  const steps = TUNE_SCALES[scale];
  const octave = Math.floor(digit / steps.length);
  return steps[digit - octave * steps.length]! + 12 * octave + key;
}

/** One note of a tune, `at` seconds after the tune starts, `seconds` until the next note. */
export interface TuneNote { readonly digit: number; readonly hz: number; readonly at: number; readonly seconds: number }

/** The notes of a tune with their pitch and timing; `tune` absent gives the pitches of before. */
export function tuneNotes(tones: string, tune?: Tune, legacyHz?: readonly number[]): TuneNote[] {
  const beat = 60 / (tune?.tempo ?? DEFAULT_TEMPO);
  let at = 0;
  return [...tones.slice(0, MAX_TUNE_NOTES)].map((char, k) => {
    const digit = Number(char);
    const hz = !tune && legacyHz ? legacyHz[digit] ?? legacyHz[0]! : digitHz(digit, tune?.scale, tune?.key);
    const seconds = (tune?.beats?.[k] ?? 1) * beat;
    const note = { digit, hz, at, seconds };
    at += seconds + (tune?.rests?.[k] ?? 0) * beat;
    return note;
  });
}

/** How long the notes of a tune last (s), the ring of the last one excluded. */
export function tuneSeconds(tones: string, tune?: Tune) {
  const notes = tuneNotes(tones, tune);
  const last = notes.at(-1);
  return last ? last.at + last.seconds : 0;
}

