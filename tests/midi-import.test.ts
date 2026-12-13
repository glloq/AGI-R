import { describe, expect, it } from 'vitest';
import { midiTune, parseMidi } from '../src/apps/sound-editor/midi-import';
import { tuneSchema } from '../src/content/tune';

/** A small standard MIDI file: one track of [delta, ...bytes] events, 480 ticks a beat. */
function midi(events: number[][], tracks = 1) {
  const vlq = (value: number) => {
    const out = [value & 0x7f];
    while ((value >>= 7)) out.unshift((value & 0x7f) | 0x80);
    return out;
  };
  const body = [...events.flatMap(([delta, ...bytes]) => [...vlq(delta!), ...bytes]), 0, 0xff, 0x2f, 0];
  const track = [0x4d, 0x54, 0x72, 0x6b, ...[24, 16, 8, 0].map(shift => (body.length >> shift) & 0xff), ...body];
  const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, tracks > 1 ? 1 : 0, 0, tracks, 0x01, 0xe0];
  return new Uint8Array([...header, ...Array.from({ length: tracks }, () => track).flat()]);
}
const note = (pitch: number, beats = 1, gap = 0) => [[gap * 480, 0x90, pitch, 90], [beats * 480, 0x80, pitch, 0]];

describe('import MIDI (SO-U8a)', () => {
  it('turns a C major scale into digits, with tempo, lengths and silences', () => {
    const tempo = [0, 0xff, 0x51, 3, 0x09, 0x27, 0xc0]; // 600 000 µs a beat: 100 / min
    const bytes = midi([tempo, ...note(60), ...note(62, 0.5), ...note(64, 2, 1), ...note(65), ...note(67)]);
    const result = midiTune(parseMidi(bytes), { instrument: 'flute' });
    expect(result.tones).toBe('01234');
    expect(result.moved).toBe(0);
    expect(result.tune).toMatchObject({ instrument: 'flute', scale: 'majeur', key: 0, tempo: 100, beats: [1, 0.5, 2, 1, 1], rests: [0, 1, 0, 0, 0] });
    expect(tuneSchema.safeParse(result.tune).success).toBe(true);
  });

  it('keeps the top note of a chord, leaves drums out and reads running status', () => {
    const bytes = midi([
      [0, 0x99, 36, 100], [0, 0x89, 36, 0], // drum on channel 10
      [0, 0x90, 48, 80], [0, 52, 80], [0, 55, 80], [0, 72, 80], // running status: a chord, 72 on top
      [480, 72, 0], [0, 48, 0], [0, 52, 0], [0, 55, 0], // note on at velocity 0 ends a note
      [0, 0x90, 74, 80], [480, 0x80, 74, 0],
    ]);
    const result = midiTune(parseMidi(bytes));
    expect(result.found).toBe(2);
    expect(result.tones).toHaveLength(2);
    expect(Number(result.tones[1]) - Number(result.tones[0])).toBe(1);
  });

  it('keeps the first 32 notes and fits a minor tune with the fewest notes moved', () => {
    const minor = [57, 59, 60, 62, 64, 65, 67, 69];
    const bytes = midi(Array.from({ length: 40 }, (_, k) => note(minor[k % minor.length]!)).flat());
    const result = midiTune(parseMidi(bytes));
    expect(result.found).toBe(40);
    expect(result.tones).toHaveLength(32);
    expect(result.moved).toBe(0);
    expect(tuneSchema.safeParse(result.tune).success).toBe(true);
  });

  it('refuses what is not a MIDI file, or has no notes', () => {
    expect(() => parseMidi(new TextEncoder().encode('bonjour, pas un midi'))).toThrow(/pas un MIDI/);
    expect(() => parseMidi(midi([[0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20]]))).toThrow(/Aucune note/);
  });
});
