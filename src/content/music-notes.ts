/**
 * The notes of a track of music as text (MUSIQUE-1, docs/136): 4 characters a note as a rule, the
 * time since the previous note, the pitch and strength (2 characters), the length. Base 64, so a
 * level's JSON holds it as is. 48 steps a beat.
 */
export interface MusicNote {
  /** Start and length, in beats. */
  readonly at: number;
  readonly length: number;
  /** MIDI number: 60 is middle C. */
  readonly pitch: number;
  /** 0 to 1. */
  readonly velocity: number;
}

export const MUSIC_STEPS = 48;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Reads a track; a note cut short at the end of the text is left out. */
export function readNotes(text: string): MusicNote[] {
  const notes: MusicNote[] = [];
  let k = 0;
  let at = 0;
  const digit = () => k < text.length ? ALPHABET.indexOf(text[k++]!) : -1;
  // A number: each `_` (63) adds 63 and goes on.
  const number = () => {
    let sum = 0;
    let value: number;
    do sum += value = digit(); while (value === 63);
    return value < 0 ? -1 : sum;
  };
  while (k < text.length) {
    const wait = number();
    const high = digit();
    const low = digit();
    const length = number();
    if (wait < 0 || high < 0 || low < 0 || length < 0) break;
    at += wait;
    const packed = high * 64 + low;
    notes.push({ at: at / MUSIC_STEPS, pitch: packed >> 5, velocity: (packed & 31) / 31, length: length / MUSIC_STEPS });
  }
  return notes;
}

/** Writes a track, in the order of time (the Lab only). */
export function writeNotes(notes: readonly MusicNote[]): string {
  const number = (value: number) => '_'.repeat(Math.floor(value / 63)) + ALPHABET[value % 63]!;
  let last = 0;
  return [...notes].sort((a, b) => a.at - b.at || a.pitch - b.pitch).map(note => {
    const at = Math.round(note.at * MUSIC_STEPS);
    const packed = note.pitch * 32 + Math.max(1, Math.round(note.velocity * 31));
    const text = number(at - last) + ALPHABET[packed >> 6]! + ALPHABET[packed & 63]! + number(Math.max(1, Math.round(note.length * MUSIC_STEPS)));
    last = at;
    return text;
  }).join('');
}
