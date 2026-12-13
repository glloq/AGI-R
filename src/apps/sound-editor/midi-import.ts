import { DEFAULT_TEMPO, MAX_TUNE_NOTES, TUNE_SCALE_IDS, digitSemitones, type Tune, type TuneScale } from '../../content/tune';

/**
 * A MIDI score turned into the tune of a speaker (SO-U8a, docs/87). Lab only: the game never reads
 * MIDI, it plays the digits and their setting with its own synthesizer. Only the melody is kept: the
 * highest note at each moment, drums left out, the first 32 notes; lengths and silences are rounded
 * to a quarter beat; the scale, key and octave are the ones that fit the most notes exactly.
 */
export interface MidiNote { readonly pitch: number; readonly start: number; readonly end: number }
export interface MidiScore { readonly ticksPerBeat: number; readonly tempo?: number | undefined; readonly notes: readonly MidiNote[] }
export interface MidiImport {
  readonly tones: string;
  readonly tune: Tune;
  /** Notes of the melody in the file, before the 32 kept. */
  readonly found: number;
  /** Notes kept whose pitch is not in the chosen scale: played on the nearest digit. */
  readonly moved: number;
}

/** Reads a standard MIDI file (formats 0 and 1, beats in ticks); throws a French message otherwise. */
export function parseMidi(bytes: Uint8Array): MidiScore {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (bytes.length < 14 || text(0) !== 'MThd') throw new Error('Ce fichier n’est pas un MIDI (.mid).');
  const tracks = view.getUint16(10);
  const division = view.getUint16(12);
  if (division & 0x8000) throw new Error('MIDI en temps SMPTE : non pris en charge.');
  const notes: MidiNote[] = [];
  let tempo: number | undefined;
  let at = 8 + view.getUint32(4);
  for (let track = 0; track < tracks && at + 8 <= bytes.length; track++) {
    const length = view.getUint32(at + 4);
    const end = Math.min(bytes.length, at + 8 + length);
    let pos = at + 8;
    at = end;
    if (text(pos - 8) !== 'MTrk') continue;
    const vlq = () => {
      let value = 0;
      for (let k = 0; k < 4 && pos < end; k++) {
        const byte = bytes[pos++]!;
        value = (value << 7) | (byte & 0x7f);
        if (!(byte & 0x80)) break;
      }
      return value;
    };
    const open = new Map<number, number>();
    let tick = 0;
    let status = 0;
    while (pos < end) {
      tick += vlq();
      let byte = bytes[pos]!;
      if (byte & 0x80) {
        pos++;
        if (byte < 0xf0) status = byte;
      } else {
        byte = status;
      }
      if (byte === 0xff) {
        const type = bytes[pos++]!;
        const size = vlq();
        if (type === 0x51 && size === 3 && tempo === undefined) tempo = 60_000_000 / ((bytes[pos]! << 16) | (bytes[pos + 1]! << 8) | bytes[pos + 2]!);
        pos += size;
        continue;
      }
      if (byte === 0xf0 || byte === 0xf7) {
        pos += vlq();
        continue;
      }
      const kind = byte & 0xf0;
      const channel = byte & 0x0f;
      if (kind === 0xc0 || kind === 0xd0) {
        pos += 1;
        continue;
      }
      if (kind < 0x80) break;
      const pitch = bytes[pos]!;
      const velocity = bytes[pos + 1]!;
      pos += 2;
      if (channel === 9 || (kind !== 0x80 && kind !== 0x90)) continue;
      const slot = channel * 128 + pitch;
      const started = open.get(slot);
      if (started !== undefined) {
        if (tick > started) notes.push({ pitch, start: started, end: tick });
        open.delete(slot);
      }
      if (kind === 0x90 && velocity > 0) open.set(slot, tick);
    }
  }
  if (!notes.length) throw new Error('Aucune note jouable dans ce MIDI.');
  return { ticksPerBeat: division || 480, tempo, notes: notes.sort((a, b) => a.start - b.start || b.pitch - a.pitch) };
}

/** The highest note at each moment, cut where the next one starts. */
function melody(notes: readonly MidiNote[]) {
  const top: MidiNote[] = [];
  for (const note of notes) {
    const last = top.at(-1);
    if (last && note.start === last.start) continue;
    if (last && note.start < last.end) {
      // A lower note under a held one belongs to the accompaniment; a higher one takes over.
      if (note.pitch <= last.pitch) continue;
      top[top.length - 1] = { ...last, end: note.start };
    }
    top.push(note);
  }
  return top;
}

const quarter = (value: number) => Math.round(value * 4) / 4;

/** The melody of a score as digits and their setting; `base` keeps the instrument, accompaniment and echo. */
export function midiTune(score: MidiScore, base: Tune = {}): MidiImport {
  const line = melody(score.notes);
  const kept = line.slice(0, MAX_TUNE_NOTES);
  const semis = kept.map(note => note.pitch - 60);
  let best = { scale: 'majeur' as TuneScale, key: 0, shift: 0, digits: [] as number[], moved: Infinity, cost: Infinity };
  for (const scale of TUNE_SCALE_IDS) {
    for (let key = -12; key <= 12; key++) {
      const pitches = Array.from({ length: 10 }, (_, digit) => digitSemitones(digit, scale, key));
      for (let shift = -48; shift <= 48; shift += 12) {
        let moved = 0;
        let cost = 0;
        const digits = semis.map(semi => {
          const target = semi + shift;
          let digit = 0;
          for (let d = 1; d < 10; d++) if (Math.abs(pitches[d]! - target) < Math.abs(pitches[digit]! - target)) digit = d;
          const miss = Math.abs(pitches[digit]! - target);
          if (miss) moved++;
          cost += miss;
          return digit;
        });
        // Fewest notes moved, then the smallest moves, then no octave change, the plainest key and scale.
        const better = moved - best.moved || cost - best.cost || Math.abs(shift) - Math.abs(best.shift) || Math.abs(key) - Math.abs(best.key);
        if (better < 0) best = { scale, key, shift, digits, moved, cost };
      }
    }
  }
  const beat = score.ticksPerBeat;
  const beats = kept.map(note => Math.min(4, Math.max(0.25, quarter((note.end - note.start) / beat))));
  const rests = kept.map((note, k) => {
    const next = kept[k + 1];
    return next ? Math.min(4, Math.max(0, quarter((next.start - note.end) / beat))) : 0;
  });
  const tempo = Math.min(240, Math.max(40, Math.round(score.tempo ?? DEFAULT_TEMPO)));
  return {
    tones: best.digits.join(''),
    tune: { ...base, scale: best.scale, key: best.key, tempo, beats, rests },
    found: line.length,
    moved: best.moved,
  };
}
