import { STEPS, writeNotes, type Note, type Score, type Track } from './score';

/** The Lab's half of the prototype: reads a whole MIDI file, and writes one (the demo tune). */
export interface MidiPart { readonly name: string; readonly channel: number; readonly program: number; readonly notes: Note[] }
export interface MidiFile { readonly tempo: number; readonly beats: number; readonly parts: readonly MidiPart[] }

export const MAX_TRACKS = 4;

/** Instrument of the prototype for a General MIDI program (families of 8). */
const FAMILIES = ['piano', 'cloche', 'orgue', 'piano', 'basse', 'cordes', 'cordes', 'meneur', 'meneur', 'flute', 'meneur', 'nappe', 'nappe', 'marimba', 'marimba', 'piano'];
export const instrumentOf = (part: MidiPart) => part.channel === 9 ? 'batterie' : part.program === 38 || part.program === 39 ? 'basseSynthe' : FAMILIES[part.program >> 3]!;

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
        if (type === 3) name.value ||= text(pos, pos + Math.min(size, 40)).replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim();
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
  const parts = new Map<string, { name: string; channel: number; program: number; notes: Note[] }>();
  const open = new Map<string, { at: number; velocity: number; held: boolean }>();
  const programs = new Array<number>(16).fill(0);
  const pedals = new Array<boolean>(16).fill(false);
  const close = (key: string, end: number) => {
    const note = open.get(key);
    if (!note) return;
    open.delete(key);
    const [track, channel, pitch] = key.split(':');
    parts.get(`${track}:${channel}`)!.notes.push({ at: note.at, pitch: Number(pitch), velocity: note.velocity, length: Math.max(1 / STEPS, end - note.at) });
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
  return { tempo: Math.round(60e6 / base * 100) / 100, beats: Math.max(1, Math.ceil(beats / 4 - 0.02) * 4), parts: [...parts].sort(([a], [b]) => parseInt(a) - parseInt(b)).map(([, part]) => part) };
}

/** The parts to keep first: the drums, then the ones with the most notes, in the file's order. */
export function busiest(file: MidiFile): number[] {
  return file.parts.map((part, index) => ({ index, weight: part.channel === 9 ? Infinity : part.notes.length }))
    .sort((a, b) => b.weight - a.weight).slice(0, MAX_TRACKS).map(entry => entry.index).sort((a, b) => a - b);
}

/** Place and echo of an instrument in the mix, for a file that says nothing of them. */
export const mixOf = (instrument: string, index: number) => /^basse|triangle|batterie/.test(instrument)
  ? { pan: 0, echo: instrument === 'batterie' ? 0.06 : 0 }
  : { pan: [-0.3, 0.3, -0.15, 0.15][index % 4]!, echo: 0.28 };

export function scoreOf(file: MidiFile, kept: readonly number[] = busiest(file)): Score {
  const tracks = kept.map((index, lane): Track => {
    const part = file.parts[index]!;
    const instrument = instrumentOf(part);
    return { instrument, gain: 1, ...mixOf(instrument, lane), notes: writeNotes(part.notes) };
  });
  return { tempo: file.tempo, beats: file.beats, tracks };
}

/** A format 1 file, 480 ticks a beat: the demo tune goes through the same door as any other file. */
export function writeMidi(tempo: number, parts: readonly MidiPart[]): Uint8Array {
  const vlq = (value: number): number[] => value < 128 ? [value] : [...vlq(value >> 7).map(byte => byte | 128), value & 127];
  const chunk = (id: string, data: number[]) => [...[...id].map(char => char.charCodeAt(0)), ...[24, 16, 8, 0].map(shift => data.length >> shift & 255), ...data];
  const micros = Math.round(60e6 / tempo);
  const tracks = [[0, 0xff, 0x51, 3, micros >> 16 & 255, micros >> 8 & 255, micros & 255, 0, 0xff, 0x2f, 0]];
  for (const part of parts) {
    const name = [...part.name].map(char => char.charCodeAt(0) & 255);
    const data = [0, 0xff, 3, name.length, ...name, 0, 0xc0 | part.channel, part.program];
    const events = part.notes.flatMap(note => [
      { tick: Math.round(note.at * 480), on: 1, pitch: note.pitch, velocity: Math.max(1, Math.round(note.velocity * 127)) },
      { tick: Math.round((note.at + note.length) * 480), on: 0, pitch: note.pitch, velocity: 0 },
    ]).sort((a, b) => a.tick - b.tick || a.on - b.on);
    let last = 0;
    for (const event of events) {
      data.push(...vlq(event.tick - last), 0x90 | part.channel, event.pitch, event.velocity);
      last = event.tick;
    }
    tracks.push([...data, 0, 0xff, 0x2f, 0]);
  }
  return Uint8Array.from([...chunk('MThd', [0, 1, 0, tracks.length, 1, 224]), ...tracks.flatMap(data => chunk('MTrk', data))]);
}
