import { MAX_MUSIC_BEATS, MAX_MUSIC_TRACKS, MAX_TRACK_TEXT, type Music, type MusicInstrument } from '../../content/music';
import { MUSIC_STEPS, writeNotes, type MusicNote } from '../../content/music-notes';
import { styled, type MusicStyle } from './music-styles';

/** A whole MIDI file read in the Lab (MUSIQUE-1, docs/136): its parts, of which a music keeps four. */
export interface MidiPart { readonly name: string; readonly channel: number; readonly program: number; readonly notes: MusicNote[] }
export interface MidiFile { readonly tempo: number; readonly beats: number; /** Beats of a measure, when the file says one for the whole piece. */ readonly bar?: number; readonly parts: readonly MidiPart[] }

/** Instrument for a General MIDI program (families of 8). */
const FAMILIES: readonly MusicInstrument[] = ['piano', 'cloche', 'orgue', 'piano', 'basse', 'cordes', 'cordes', 'meneur', 'meneur', 'flute', 'meneur', 'nappe', 'nappe', 'marimba', 'marimba', 'piano'];
export const instrumentOf = (part: MidiPart): MusicInstrument => part.channel === 9 ? 'batterie' : part.program === 38 || part.program === 39 ? 'basse-synthe'
  : part.program === 42 ? 'violoncelle' : FAMILIES[part.program >> 3]!;

/** A name as its program wrote it: UTF-8, or the Latin-1 of older ones. */
const words = (bytes: Uint8Array) => {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return String.fromCharCode(...bytes); }
};

/** Reads a MIDI file (formats 0 and 1): one part per track and channel, tempo changes and pedal kept. */
export function readMidi(bytes: Uint8Array): MidiFile {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length < 14 || text(0, 4) !== 'MThd') throw new Error('Ce fichier n’est pas un MIDI (.mid).');
  const division = view.getUint16(12);
  if (!division || division & 0x8000) throw new Error('Ce MIDI compte le temps en images (SMPTE) : non pris en charge.');
  interface Raw { track: number; name: string; tick: number; order: number; status: number; a: number; b: number }
  const events: Raw[] = [];
  const tempos: { tick: number; micros: number }[] = [];
  const bars = new Set<number>();
  let at = 8 + view.getUint32(4);
  for (let track = 0; at + 8 <= bytes.length; track++) {
    const end = Math.min(bytes.length, at + 8 + view.getUint32(at + 4));
    let pos = at + 8;
    const known = text(at, at + 4) === 'MTrk';
    at = end;
    if (!known) continue;
    const vlq = () => {
      let value = 0;
      let byte: number;
      do value = value << 7 | (byte = bytes[pos++] ?? 0) & 127; while (byte & 128);
      return value;
    };
    const name = { value: '' };
    const first = events.length;
    let tick = 0;
    let status = 0;
    while (pos < end) {
      tick += vlq();
      let byte = bytes[pos]!;
      if (byte & 128) pos++; else byte = status;
      if (byte === 0xff) {
        const type = bytes[pos++]!;
        const size = vlq();
        if (type === 0x51 && size === 3) tempos.push({ tick, micros: bytes[pos]! << 16 | bytes[pos + 1]! << 8 | bytes[pos + 2]! });
        if (type === 0x58 && size === 4 && bytes[pos]) bars.add(bytes[pos]! * 4 / 2 ** bytes[pos + 1]!);
        if (type === 3) name.value ||= words(bytes.subarray(pos, pos + size)).slice(0, 40).replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim();
        pos += size;
      } else if (byte >= 0xf0) {
        pos += vlq();
      } else if (byte < 128) {
        break;
      } else {
        status = byte;
        const one = byte >> 4 === 12 || byte >> 4 === 13;
        events.push({ track, name: '', tick, order: events.length, status, a: bytes[pos]!, b: one ? 0 : bytes[pos + 1]! });
        pos += one ? 1 : 2;
      }
    }
    for (let k = first; k < events.length; k++) events[k]!.name = name.value;
  }
  tempos.sort((a, b) => a.tick - b.tick);
  // Every time in beats of the first tempo: a change of tempo becomes longer or shorter notes.
  const base = tempos[0]?.micros ?? 500000;
  const beatAt = (tick: number) => {
    let beats = 0;
    let from = 0;
    let micros = base;
    for (const change of tempos) {
      if (change.tick >= tick) break;
      beats += (change.tick - from) * micros;
      from = change.tick;
      micros = change.micros;
    }
    return (beats + (tick - from) * micros) / base / division;
  };
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const parts = new Map<string, { name: string; channel: number; program: number; notes: MusicNote[] }>();
  const open = new Map<string, { at: number; velocity: number; held: boolean }>();
  const programs = new Array<number>(16).fill(0);
  const pedals = new Array<boolean>(16).fill(false);
  const close = (key: string, end: number) => {
    const note = open.get(key);
    if (!note) return;
    open.delete(key);
    const [track, channel, pitch] = key.split(':');
    parts.get(`${track}:${channel}`)!.notes.push({ at: note.at, pitch: Number(pitch), velocity: note.velocity, length: Math.max(1 / MUSIC_STEPS, end - note.at) });
  };
  for (const event of events) {
    const kind = event.status >> 4;
    const channel = event.status & 15;
    const now = beatAt(event.tick);
    const id = `${event.track}:${channel}`;
    const key = `${id}:${event.a}`;
    if (kind === 12) programs[channel] = event.a;
    else if (kind === 9 && event.b) {
      if (!parts.has(id)) parts.set(id, { name: event.name, channel, program: programs[channel]!, notes: [] });
      close(key, now);
      open.set(key, { at: now, velocity: event.b / 127, held: false });
    } else if (kind === 8 || kind === 9) {
      const note = open.get(key);
      if (note && pedals[channel]) note.held = true; else close(key, now);
    } else if (kind === 11 && event.a === 64) {
      pedals[channel] = event.b >= 64;
      if (!pedals[channel]) for (const [other, note] of [...open]) if (note.held && other.split(':')[1] === String(channel)) close(other, now);
    }
  }
  const last = events.length ? beatAt(events.at(-1)!.tick) : 0;
  for (const key of [...open.keys()]) close(key, last);
  if (!parts.size) throw new Error('Aucune note dans ce MIDI.');
  const beats = Math.max(...[...parts.values()].flatMap(part => part.notes.map(note => note.at + note.length)));
  const [only] = bars;
  const bar = bars.size === 1 && only! >= 0.5 && only! <= 16 ? only! : undefined;
  const whole = bar ?? 4;
  return { tempo: Math.round(60e6 / base * 100) / 100, beats: Math.max(1, Math.ceil(beats / whole - 0.02) * whole), ...(bar ? { bar } : {}), parts: [...parts].sort(([a], [b]) => parseInt(a) - parseInt(b)).map(([, part]) => part) };
}

/** The parts to keep first: the drums, then the ones with the most notes, in the file's order. */
export function busiest(file: MidiFile): number[] {
  return file.parts.map((part, index) => ({ index, weight: part.channel === 9 ? Infinity : part.notes.length }))
    .sort((a, b) => b.weight - a.weight).slice(0, MAX_MUSIC_TRACKS).map(entry => entry.index).sort((a, b) => a - b);
}

/** A music from the parts kept, dressed in a style. Throws a French message when it is too long. */
export function musicOf(file: MidiFile, kept: readonly number[] = busiest(file), style: MusicStyle = 'atelier', title?: string): Music {
  const tempo = Math.min(300, Math.max(20, file.tempo));
  if (file.beats > MAX_MUSIC_BEATS) throw new Error(`Ce morceau est trop long : ${Math.round(file.beats * 60 / tempo / 60)} min, pour ${MAX_MUSIC_BEATS} temps au plus.`);
  const tracks = kept.map(index => {
    const part = file.parts[index]!;
    const notes = writeNotes(part.notes);
    if (notes.length > MAX_TRACK_TEXT) throw new Error(`La piste « ${part.name || index + 1} » a trop de notes (${part.notes.length}).`);
    return { name: (part.name || `Piste ${index + 1}`).slice(0, 40), instrument: instrumentOf(part), notes };
  });
  const music = styled({ ...(title ? { title: title.slice(0, 80) } : {}), tempo, beats: file.beats, ...(file.bar && file.bar !== 4 ? { bar: file.bar } : {}), loop: true, tracks }, style);
  // A dedicated General MIDI instrument is more specific than the generic style.
  return { ...music, tracks: music.tracks.map((track, i) => tracks[i]!.instrument === 'violoncelle'
    ? { ...track, instrument: 'violoncelle', gain: 0.9 } : track) };
}
