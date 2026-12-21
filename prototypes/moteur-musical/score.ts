/**
 * The compact score of the prototype: what a level would store instead of a MIDI file. A track is
 * one string, 4 characters a note as a rule: time since the previous note, pitch and strength
 * (2 characters), length. Base 64, so it goes into JSON as is. 48 steps a beat.
 */
export interface Note { readonly at: number; readonly pitch: number; /** 0–1. */ readonly velocity: number; readonly length: number }
export interface Track { readonly instrument: string; readonly gain: number; readonly pan: number; readonly echo: number; readonly notes: string }
export interface Score { readonly tempo: number; /** Length of the loop, in beats. */ readonly beats: number; readonly tracks: readonly Track[] }

export const STEPS = 48;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Reads a track's string: times and lengths in beats. */
export function readNotes(text: string): Note[] {
  const notes: Note[] = [];
  let k = 0;
  let at = 0;
  const digit = () => ALPHABET.indexOf(text[k++]!);
  // A number: each `_` (63) adds 63 and goes on.
  const number = () => {
    let sum = 0;
    let value: number;
    do sum += value = digit(); while (value === 63);
    return sum;
  };
  while (k < text.length) {
    at += number();
    const packed = digit() * 64 + digit();
    notes.push({ at: at / STEPS, pitch: packed >> 5, velocity: (packed & 31) / 31, length: number() / STEPS });
  }
  return notes;
}

/** Writes a track's string (Lab only: the game never writes one). */
export function writeNotes(notes: readonly Note[]): string {
  const number = (value: number) => '_'.repeat(Math.floor(value / 63)) + ALPHABET[value % 63]!;
  let last = 0;
  return [...notes].sort((a, b) => a.at - b.at || a.pitch - b.pitch).map(note => {
    const at = Math.round(note.at * STEPS);
    const packed = note.pitch * 32 + Math.max(1, Math.round(note.velocity * 31));
    const text = number(at - last) + ALPHABET[packed >> 6]! + ALPHABET[packed & 63]! + number(Math.max(1, Math.round(note.length * STEPS)));
    last = at;
    return text;
  }).join('');
}
