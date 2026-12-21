import type { MidiPart } from './midi';
import type { Note } from './score';

/**
 * « La ronde de nuit » : the demo tune, written for this prototype (no rights to clear). 24 bars in
 * D minor at 96 beats a minute, one minute: a thin start, the melody with bass and drums, a quiet
 * middle, then the melody again with more under it.
 */
export const TEMPO = 96;

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (name: string) => NAMES[name[0]!]! + (name.includes('b') ? -1 : 0) + (name.includes('#') ? 1 : 0) + 12 * (Number(name.at(-1)) + 1);

/** `F5:1.5` a note and its beats, `-:1` a silence. Notes on the beat are a little stronger. */
function line(bar: number, text: string, strength: number, hold = 0.94): Note[] {
  let at = bar * 4;
  const notes: Note[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const [name, beats] = word.split(':');
    const length = Number(beats);
    if (name !== '-') notes.push({ at, pitch: pitch(name!), velocity: strength + (at % 2 === 0 ? 0.1 : at % 1 === 0 ? 0.04 : -0.06), length: length * hold });
    at += length;
  }
  return notes;
}

const MELODY = 'A4:1 D5:.5 E5:.5 F5:1.5 E5:.5  D5:1.5 C5:.5 A4:1 F4:1  Bb4:1 D5:.5 F5:.5 A5:1 G5:1  E5:2 C#5:1 E5:1 '
  + 'F5:.75 E5:.25 D5:1 A4:1 D5:1  F5:1 G5:.5 A5:.5 D5:2  Bb5:1 A5:.5 G5:.5 F5:1 D5:1  E5:1 F5:.5 E5:.5 C#5:2';
const VARIED = 'A4:.5 D5:.5 E5:.5 F5:1 A5:.5 G5:.5 E5:.5  F5:1.5 D5:.5 C5:.5 D5:.5 F5:1  G5:.75 A5:.25 Bb5:.5 A5:.5 G5:1 F5:1  E5:1.5 F5:.5 E5:.5 C#5:.5 A4:1 '
  + 'F5:.5 E5:.5 D5:.5 A4:.5 D5:1 F5:1  A5:1.5 G5:.5 F5:1 D5:1  Bb5:.5 A5:.5 G5:.5 F5:.5 G5:1 E5:1  D5:3.5 -:.5';

const CHORDS = [['F3', 'A3', 'C4', 'E4'], ['F3', 'A3', 'Bb3', 'D4'], ['F3', 'Bb3', 'D4', 'G4'], ['E3', 'G3', 'A3', 'D4']];
const ROOTS = ['D2', 'Bb1', 'G1', 'A1'];
const FIFTHS = ['A2', 'F2', 'D2', 'E2'];

function chords(): Note[] {
  const notes: Note[] = [];
  for (let bar = 0; bar < 24; bar++) {
    const chord = CHORDS[bar % 4]!;
    const strength = bar < 4 ? 0.5 : bar >= 12 && bar < 16 ? 0.72 : bar >= 16 ? 0.68 : 0.58;
    // The last chord of the four settles halfway: suspended, then the third.
    if (bar % 4 === 3) {
      for (const name of chord) if (name !== 'D4') notes.push({ at: bar * 4, pitch: pitch(name), velocity: strength, length: 3.9 });
      notes.push({ at: bar * 4, pitch: pitch('D4'), velocity: strength, length: 1.95 }, { at: bar * 4 + 2, pitch: pitch('C#4'), velocity: strength, length: 1.9 });
    } else for (const name of chord) notes.push({ at: bar * 4, pitch: pitch(name), velocity: strength, length: 3.9 });
  }
  return notes;
}

function bass(): Note[] {
  const notes: Note[] = [];
  const add = (at: number, name: string, velocity: number, length: number, up = 0) => notes.push({ at, pitch: pitch(name) + up, velocity, length });
  for (let bar = 2; bar < 24; bar++) {
    const root = ROOTS[bar % 4]!;
    const at = bar * 4;
    if (bar < 4 || (bar >= 12 && bar < 16)) { add(at, root, 0.7, 3.6); continue; }
    add(at, root, 0.9, 0.65);
    add(at + 0.75, root, 0.55, 0.2);
    add(at + 1.5, root, 0.75, 0.45);
    add(at + 2, FIFTHS[bar % 4]!, 0.72, 0.45);
    add(at + 2.75, root, 0.6, 0.2);
    add(at + 3, root, 0.7, 0.4, bar >= 16 ? 12 : 0);
    add(at + 3.5, FIFTHS[bar % 4]!, 0.66, 0.4);
  }
  return notes;
}

function drums(): Note[] {
  const notes: Note[] = [];
  const hit = (at: number, key: number, velocity: number) => notes.push({ at, pitch: key, velocity, length: 0.1 });
  for (let bar = 0; bar < 24; bar++) {
    const at = bar * 4;
    const quiet = bar < 4 || (bar >= 12 && bar < 16);
    // The workshop: a metal tick on the third beat, all along.
    if (bar % 2 === 1) hit(at + 2.5, 56, quiet ? 0.5 : 0.4);
    if (quiet) {
      if (bar >= 2) for (let k = 0; k < 4; k++) hit(at + k + 0.5, 42, 0.4);
      if (bar >= 12) hit(at, 36, 0.6);
      if (bar === 3 || bar === 15) [[2, 0.55], [2.5, 0.6], [3, 0.7], [3.25, 0.6], [3.5, 0.85], [3.75, 0.7]].forEach(([k, strength], n) => hit(at + k!, n < 2 ? 38 : n < 4 ? 48 : 43, strength!));
      continue;
    }
    if (bar === 4 || bar === 16) hit(at, 49, 0.8);
    hit(at, 36, 0.95);
    hit(at + 1.5, 36, 0.7);
    hit(at + 2.5, 36, 0.8);
    hit(at + 1, 38, 0.82);
    hit(at + 3, 38, 0.88);
    for (let k = 0; k < 8; k++) if (k !== 7) hit(at + k / 2, 42, k % 2 ? 0.45 : 0.68);
    hit(at + 3.5, 46, 0.55);
    if (bar >= 16) for (const k of [0.75, 1.75, 2.75]) hit(at + k, 42, 0.32);
    if (bar === 23) for (const [k, key] of [[2.75, 48], [3.25, 45], [3.75, 41]]) hit(at + k!, key!, 0.7);
  }
  return notes;
}

export const PARTS: readonly MidiPart[] = [
  { name: 'Mélodie', channel: 0, program: 9, notes: [
    ...line(0, 'D5:2 A5:2  -:1 F5:1 D5:2  -:2 G5:2  E5:4', 0.42),
    ...line(4, MELODY, 0.74),
    ...line(12, 'A5:3 F5:1  D5:3 F5:1  G5:2 Bb5:2  A5:3 E5:1', 0.6),
    ...line(16, VARIED, 0.8),
  ] },
  { name: 'Accords', channel: 1, program: 89, notes: chords() },
  { name: 'Basse', channel: 2, program: 33, notes: bass() },
  { name: 'Batterie', channel: 9, program: 0, notes: drums() },
];
