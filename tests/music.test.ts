import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MusicEngine, LIGHT_MUSIC_VOICES, MUSIC_VOICES, type MusicLevel } from '../src/audio/music/engine';
import { FULL, INSTRUMENTS, DRUMS, LIGHT, makeSample, pitchHz, sampleShape, takeOf } from '../src/audio/music/instruments';
import { PcmCache } from '../src/audio/pcm-cache';
import { MUSIC_INSTRUMENTS, musicSchema, musicSeconds, type Music, type MusicInstrument } from '../src/content/music';
import { readNotes, writeNotes, type MusicNote } from '../src/content/music-notes';
import { RONDE_DE_NUIT } from '../src/content/ronde-de-nuit';
import { AUDIO_PROFILES } from '../src/content/audio-profiles';
import { busiest, musicOf, readMidi } from '../src/apps/sound-editor/midi-file';
import { musicBytes } from '../src/apps/sound-editor/music-cost';
import { MUSIC_STYLE_IDS, styled, styleOf } from '../src/apps/sound-editor/music-styles';
import { announcementSeconds, Speakers, TUNE_DELAY } from '../src/runtime/announcements';
import { soundBudget } from '../src/apps/sound-editor/sound-budget';
import { soundKindOf } from '../src/apps/sound-editor/source-kind';
import { pictureKey } from '../src/apps/picture-key';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { World } from '../src/runtime/world';
import type { Entity } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { readRoom } from '../src/content/room-migrations';
import { levelFile, packLevelContainer, unpackLevelContainer } from '../src/content/level-container';
import { directValides, settle } from './complexe-kit';
import { fakeAudioContext } from './fake-audio';

/** A MIDI file from its tracks of raw events. */
export function midi(...tracks: number[][]) {
  const word = (value: number) => [24, 16, 8, 0].map(shift => (value >> shift) & 255);
  return Uint8Array.from([0x4d, 0x54, 0x68, 0x64, ...word(6), 0, 1, 0, tracks.length, 1, 224,
    ...tracks.flatMap(track => [0x4d, 0x54, 0x72, 0x6b, ...word(track.length + 4), ...track, 0, 0xff, 0x2f, 0])]);
}
/** 480 ticks. */
const BEAT = [0x83, 0x60];

test('les notes s’écrivent et se relisent, au quarante-huitième de temps près', () => {
  const notes: MusicNote[] = [
    { at: 0, pitch: 60, velocity: 1, length: 0.5 }, { at: 0, pitch: 127, velocity: 0.5, length: 12 },
    { at: 0.25, pitch: 0, velocity: 0.1, length: 0.02 }, { at: 40, pitch: 64, velocity: 0.8, length: 63 / 48 },
  ];
  const read = readNotes(writeNotes(notes));
  expect(read.map(note => note.pitch)).toEqual([60, 127, 0, 64]);
  read.forEach((note, k) => {
    expect(Math.abs(note.at - notes[k]!.at)).toBeLessThan(1 / 96 + 1e-9);
    expect(Math.abs(note.length - notes[k]!.length)).toBeLessThan(1 / 48);
    expect(Math.abs(note.velocity - notes[k]!.velocity)).toBeLessThan(0.04);
  });
  // Cut anywhere, the text never hangs nor invents a note.
  const text = writeNotes(notes);
  for (let end = 0; end < text.length; end++) expect(readNotes(text.slice(0, end)).length).toBeLessThan(notes.length);
  expect(musicSchema.safeParse(RONDE_DE_NUIT).success).toBe(true);
  expect(musicSchema.safeParse({ ...RONDE_DE_NUIT, tracks: [{ instrument: 'piano', notes: 'a"b' }] }).success).toBe(false);
});

test('un MIDI donne ses pistes, sa batterie, la force des notes, ses changements de tempo et sa pédale', () => {
  const file = readMidi(midi(
    // 120, then 60 beats a minute after one beat.
    [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, ...BEAT, 0xff, 0x51, 3, 0x0f, 0x42, 0x40],
    [0, 0xff, 3, 5, 0x42, 0x61, 0x73, 0x73, 0x65, 0, 0xc0, 33, 0, 0x90, 36, 127, ...BEAT, 36, 0, 0, 38, 64, ...BEAT, 38, 0],
    // The pedal holds a note let go until it is raised.
    [0, 0xc1, 0, 0, 0xb1, 64, 127, 0, 0x91, 60, 100, ...BEAT, 0x81, 60, 0, ...BEAT, 0xb1, 64, 0],
    [0, 0x99, 36, 100, 10, 0x89, 36, 0],
  ));
  expect(file.tempo).toBe(120);
  expect(file.parts.map(part => [part.name, part.channel, part.notes.length])).toEqual([['Basse', 0, 2], ['', 1, 1], ['', 9, 1]]);
  const [first, second] = file.parts[0]!.notes;
  expect(first).toMatchObject({ at: 0, pitch: 36, velocity: 1, length: 1 });
  // Half the tempo: the second beat lasts two of the first.
  expect(second).toMatchObject({ at: 1, length: 2 });
  expect(file.parts[1]!.notes[0]!.length).toBeCloseTo(3);
  const music = musicSchema.parse(musicOf(file, undefined, 'console', 'essai'));
  expect(music).toMatchObject({ title: 'essai', tempo: 120, beats: 4, loop: true });
  expect(music.tracks.map(track => track.instrument)).toEqual(['triangle', 'console', 'batterie']);
  expect(() => readMidi(Uint8Array.from([1, 2, 3]))).toThrow('Ce fichier n’est pas un MIDI (.mid).');
  expect(() => readMidi(midi([0, 0xff, 0x51, 3, 7, 0xa1, 0x20]))).toThrow('Aucune note');
});

test('le programme General MIDI 43 devient un violoncelle et survit au premier import quel que soit le style', () => {
  const part = (ch: number, program: number) => [0, 0xc0 | ch, program, 0, 0x90 | ch, 48, 96, ...BEAT, 0x80 | ch, 48, 0];
  const file = readMidi(midi(part(0, 42), part(1, 41), part(9, 42)));
  for (const id of MUSIC_STYLE_IDS) {
    const score = musicSchema.parse(musicOf(file, undefined, id));
    expect(score.tracks[0]!.instrument).toBe('violoncelle');
    expect(score.tracks[1]!.instrument).not.toBe('violoncelle');
    expect(score.tracks[2]!.instrument).toBe('batterie');
    expect(readNotes(score.tracks[0]!.notes)).toMatchObject([{ pitch: 48, at: 0, length: 1 }]);
    expect(musicSchema.parse(JSON.parse(JSON.stringify(score)))).toEqual(score);
  }
  for (const grain of [FULL, LIGHT]) {
    const take = takeOf('violoncelle', 48, grain);
    const sample = made(take.instrument, take.hz, grain);
    expect(sample.loopStart).toBeCloseTo(0.16);
    const withoutAttack = made({ ...take.instrument, layers: take.instrument.layers.map(l => ({ ...l, onsetGain: 0 })) }, take.hz, grain);
    const i = Math.round(sample.loopStart * sample.rate);
    expect(sample.data.slice(0, i)).not.toEqual(withoutAttack.data.slice(0, i));
    expect(sample.data.slice(i)).toEqual(withoutAttack.data.slice(i));
  }
});

test('au-delà de quatre pistes, la batterie et les plus fournies sont gardées', () => {
  const track = (channel: number, count: number) => Array.from({ length: count }, () => [0, 0x90 | channel, 60, 90, 10, 0x80 | channel, 60, 0]).flat();
  const file = readMidi(midi(track(0, 2), track(1, 9), track(2, 5), track(9, 1), track(3, 7), track(4, 3)));
  expect(busiest(file).map(index => file.parts[index]!.channel)).toEqual([1, 2, 9, 3]);
});

test('les trois styles changent les instruments, pas les notes ; un instrument changé donne un style personnalisé', () => {
  expect(styleOf(RONDE_DE_NUIT)).toBe('atelier');
  for (const id of MUSIC_STYLE_IDS) {
    const music = styled(RONDE_DE_NUIT, id);
    expect(styleOf(music)).toBe(id);
    expect(music.tracks.map(track => track.notes)).toEqual(RONDE_DE_NUIT.tracks.map(track => track.notes));
    expect(musicSchema.safeParse(music).success).toBe(true);
  }
  // Back and forth: nothing is lost on the way.
  expect(styled(styled(RONDE_DE_NUIT, 'console'), 'atelier')).toEqual(RONDE_DE_NUIT);
  const own = { ...RONDE_DE_NUIT, tracks: RONDE_DE_NUIT.tracks.map((track, k) => k ? track : { ...track, instrument: 'flute' as const }) };
  expect(styleOf(own)).toBeUndefined();
});

/** Runs a sample's making to its end. */
function made(...args: Parameters<typeof makeSample>) {
  const work = makeSample(...args);
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}

test('les instruments : longueur annoncée, sans saturer, bouclés sans clic', () => {
  for (const grain of [FULL, LIGHT]) {
    for (const id of MUSIC_INSTRUMENTS) {
      if (id === 'batterie') continue;
      const instrument = INSTRUMENTS[id];
      const hz = pitchHz(48);
      const { data, rate, loopStart } = made(instrument, hz, grain);
      expect(data.length).toBe(sampleShape(instrument, hz, grain).length);
      let peak = 0;
      let step = 0;
      for (let i = 1; i < data.length; i++) { peak = Math.max(peak, Math.abs(data[i]!)); step = Math.max(step, Math.abs(data[i]! - data[i - 1]!)); }
      expect(Number.isFinite(peak) && peak > 0.2 && peak * instrument.gain < 1.05, `${id} ${peak}`).toBe(true);
      // From the end back to the loop's start: no greater step than the wave itself makes.
      if (instrument.loop) expect(Math.abs(data.at(-1)! - data[Math.round(loopStart * rate)]!), id).toBeLessThanOrEqual(step * 1.1);
      else expect(Math.abs(data.at(-1)!)).toBeLessThan(0.01);
    }
    for (const drum of Object.values(DRUMS)) expect(made(drum, 0, grain).data.some(value => Math.abs(value) > 0.1)).toBe(true);
  }
});

test('mémoire : tous les styles tiennent dans la moitié du cache audio de leur profil, les plus vieux PC compris', () => {
  for (const id of MUSIC_STYLE_IDS) {
    const music = styled(RONDE_DE_NUIT, id);
    expect(musicBytes(music, true)).toBeLessThan(AUDIO_PROFILES['ultra-low'].pcmBytes / 2);
    expect(musicBytes(music, false)).toBeLessThan(AUDIO_PROFILES['low-spec'].pcmBytes / 2);
  }
});

const level = (music: Music, more: Partial<MusicLevel> = {}): MusicLevel => ({ id: 'radio', music, gain: 1, muffled: false, at: 0, ...more });
/** Four chords of six notes held, in a loop of two beats: more voices than the light engine has. */
const CHORDS: Music = { tempo: 120, beats: 2, loop: true, tracks: [{ instrument: 'orgue', notes: writeNotes(Array.from({ length: 12 }, (_, k) => ({ at: 0, pitch: 48 + k, velocity: k === 5 ? 0.1 : 0.9, length: 1.9 }))) }] };

function engine() {
  const fake = fakeAudioContext(22050);
  const context = new fake.FakeContext();
  const cache = new PcmCache(AUDIO_PROFILES['low-spec'].pcmBytes);
  const outs: boolean[] = [];
  const music = new MusicEngine(context as unknown as AudioContext, muffled => { outs.push(muffled); return context.destination as unknown as AudioNode; }, cache, () => Promise.resolve());
  const ready = async () => { for (let k = 0; k < 400; k++) await Promise.resolve(); };
  /** Lets `seconds` of audio go by, the timers with it. */
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 0.25) { fake.advance(0.25); vi.advanceTimersByTime(250); } };
  return { fake, context, cache, outs, music, ready, run };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test('le moteur prépare ses instruments une fois, joue en boucle et rend ses nœuds', async () => {
  const { fake, cache, music, ready, run } = engine();
  music.update(level(CHORDS, { gain: 0 }));
  await ready();
  // Ready, but silent: R-01 is too far.
  expect(cache.stats().entries).toBe(2);
  expect(music.current).toBeUndefined();
  expect(fake.counts.bufferSources).toBe(0);
  music.update(level(CHORDS));
  expect(music.current).toBe('radio');
  run(6);
  // One turn a second: 12 notes each, the samples never made again.
  expect(music.notes).toBeGreaterThanOrEqual(72);
  expect(cache.stats().entries).toBe(2);
  expect(fake.playing()).toBeLessThanOrEqual(MUSIC_VOICES * 2);
  music.update(undefined);
  expect(music.current).toBeUndefined();
  run(3);
  expect(fake.playing()).toBe(0);
  const { alive } = fake.counts;
  // Again and away: no node is left behind.
  music.update(level(CHORDS));
  run(2);
  music.update(undefined);
  run(3);
  expect(fake.counts.alive).toBe(alive);
  music.dispose();
});

test('le point de boucle du violoncelle reste après l’attaque en rechargeant depuis le cache', async () => {
  for (const light of [false, true]) {
    const { fake, context, cache, music, ready } = engine();
    const cello: Music = { tempo: 120, beats: 4, tracks: [{ instrument: 'violoncelle', notes: writeNotes([
      { at: 0, pitch: 48, velocity: 0.8, length: 3 },
    ]) }] };
    music.update(level(cello, { light }));
    await ready();
    expect(fake.sources.at(-1)?.loopStart).toBeCloseTo(0.16);
    const { builds } = cache.stats();
    music.dispose();

    const next = new MusicEngine(context as unknown as AudioContext, () => context.destination as unknown as AudioNode, cache, () => Promise.resolve());
    next.update(level(cello, { light }));
    await ready();
    expect(fake.sources.at(-1)?.loopStart).toBeCloseTo(0.16);
    expect(cache.stats().builds).toBe(builds);
    next.dispose();
  }
});

test('en Éco, huit voix : la note la plus faible cède la première', async () => {
  const { music, ready, run } = engine();
  music.update(level(CHORDS, { light: true }));
  await ready();
  run(0.5);
  expect(LIGHT_MUSIC_VOICES).toBe(8);
  expect(music.stolen).toBeGreaterThanOrEqual(4);
});

test('reprise au bon endroit, une seule fois si demandé, derrière un mur, et réglages suivis sans rien refaire', async () => {
  const once: Music = { tempo: 60, beats: 8, tracks: [{ instrument: 'cloche', notes: writeNotes([0, 1, 2, 3, 4, 5, 6, 7].map(at => ({ at, pitch: 72, velocity: 0.8, length: 0.5 }))) }] };
  const { cache, music, outs, ready, run } = engine();
  music.update(level(once, { at: 4.5 }));
  await ready();
  run(1);
  expect(music.current).toBe('radio');
  run(6);
  // Three notes were left (5, 6 and 7), and it does not start again.
  expect(music.notes).toBe(3);
  expect(music.current).toBeUndefined();
  music.update(level(once, { at: 100 }));
  run(2);
  expect(music.notes).toBe(3);
  // Another loudness, a wall in between: the same samples and the same turn go on.
  music.update(level(CHORDS));
  await ready();
  const { builds } = cache.stats();
  music.update(level({ ...CHORDS, echo: 0, tracks: [{ ...CHORDS.tracks[0]!, muted: true }] }, { muffled: true }));
  expect(outs.at(-1)).toBe(true);
  expect(music.current).toBe('radio');
  expect(cache.stats().builds).toBe(builds);
  music.dispose();
});

test('changer de musique pendant la préparation : seule la dernière voulue joue', async () => {
  const { music, ready } = engine();
  music.update(level(RONDE_DE_NUIT, { id: 'a' }));
  await Promise.resolve();
  music.update(level(CHORDS, { id: 'b' }));
  await ready();
  expect(music.current).toBe('b');
  music.dispose();
});

const speaker = (music: Music): Entity => ({ id: 'radio', label: 'Radio', position: [0, 1, 0], size: [0.2, 0.3, 0.14], color: '#ffffff', solid: false, mechanism: { type: 'speaker', message: 'Radio', tones: '', seconds: 1, music } } as Entity);

test('un haut-parleur en boucle suit son entrée sans rien annoncer ; une fois, il joue pendant l’annonce', () => {
  const loop = new Speakers([speaker(CHORDS)]);
  expect(loop.musicOn('radio', undefined)).toBe(true);
  expect(loop.musicOn('radio', false)).toBe(false);
  expect(loop.musicOn('radio', true)).toBe(true);
  expect(loop.advance(0.1, () => true)).toEqual([]);
  expect(loop.start('radio')).toBe(false);
  expect(loop.current).toEqual([]);

  const once: Music = { ...RONDE_DE_NUIT, loop: undefined };
  const played = new Speakers([speaker(once)]);
  expect(announcementSeconds({ seconds: 1, tones: '', music: once })).toBeCloseTo(TUNE_DELAY + musicSeconds(once) + 0.4);
  expect(played.musicOn('radio', undefined)).toBe(false);
  expect(played.start('radio')).toBe(true);
  expect(played.musicOn('radio', undefined)).toBe(false);
  played.advance(1, () => undefined);
  expect(played.musicOn('radio', undefined)).toBe(true);
  played.advance(62, () => undefined);
  expect(played.musicOn('radio', undefined)).toBe(false);
});

test('Complexe : l’interrupteur de l’accueil allume et éteint la musique, comptée dans la ligne « Sons »', () => {
  const room = complexeValidesRoom();
  const radio = room.entities.find(entity => entity.id === 'musique-accueil')!;
  expect(soundKindOf(room, radio)).toBe('continuous');
  const line = soundBudget(room).lines.find(item => item.id === 'music')!;
  expect(line.value).toBeGreaterThan(500);
  expect(line.percent).toBeLessThan(100);
  // The edit view never builds anything again for a note.
  expect(pictureKey({ ...radio, mechanism: { ...radio.mechanism, music: CHORDS } } as Entity)).toBe(pictureKey(radio));
  const world = new World(directValides());
  settle(world);
  expect(world.musicOn('musique-accueil')).toBe(false);
  world.player[0] = 8.5; world.player[2] = 3.5;
  expect(world.apply({ type: 'interact', entity: 'musique-interrupteur' } as never)).toBeTruthy();
  settle(world);
  expect(world.musicOn('musique-accueil')).toBe(true);
});

test('chaque instrument a son échantillon', () => {
  for (const id of MUSIC_INSTRUMENTS as readonly MusicInstrument[]) for (const pitch of [0, 36, 45, 60, 100, 127]) {
    const take = takeOf(id, pitch, FULL);
    expect(take.speed).toBeGreaterThan(0.7);
    expect(take.speed).toBeLessThan(1.5);
  }
});

test('les deux timbres personnalisés survivent à la sauvegarde et réutilisent le cache par note racine', () => {
  const ids = ['clarinette-basse', 'piano-prepare'] as const;
  const score: Music = { tempo: 120, beats: 4, tracks: ids.map(instrument => ({
    instrument, notes: writeNotes([{ at: 0, pitch: 48, velocity: 0.8, length: 1 }]),
  })) };
  expect(musicSchema.parse(JSON.parse(JSON.stringify(score)))).toEqual(score);
  for (const grain of [FULL, LIGHT]) {
    const reed = takeOf(ids[0], 48, grain);
    const piano = takeOf(ids[1], 48, grain);
    expect(reed.key).toBe(takeOf(ids[0], 49, grain).key);
    expect(piano.key).not.toBe(takeOf('piano', 48, grain).key);
    expect(reed.instrument.loop).toBe(true);
    expect(piano.instrument.loop).toBeUndefined();
    const rms = (values: Float32Array) => Math.sqrt(values.reduce((sum, value) => sum + value ** 2, 0) / values.length);
    const clarinet = made(reed.instrument, reed.hz, grain).data;
    const prepared = made(piano.instrument, piano.hz, grain).data;
    expect(rms(clarinet.slice(-512))).toBeGreaterThan(0.3);
    expect(rms(prepared.slice(0, 512))).toBeGreaterThan(6 * rms(prepared.slice(-1024, -512)));
  }
});

test('les trois timbres restent dans le niveau exporté et le moteur lit leurs pistes en Normal et en Éco', async () => {
  const ids = ['violoncelle', 'clarinette-basse', 'piano-prepare', 'piano'] as const;
  const score: Music = { title: 'Timbres', tempo: 120, beats: 4, loop: true, tracks: ids.map(instrument => ({
    instrument, notes: writeNotes([{ at: 0, pitch: 48, velocity: 0.8, length: 1 }]),
  })) };
  const blank = createClosedRoom('midi-test', 'Salle MIDI', { width: 4, depth: 4, height: 2.6 });
  const room = readRoom({ ...blank, entities: [...blank.entities, speaker(score)] });
  const source = levelFile(room, []);
  const json = readRoom(JSON.parse(JSON.stringify(source.content)));
  const binary = unpackLevelContainer(packLevelContainer(room, []), readRoom).room;
  for (const saved of [json, binary]) {
    const mechanism = saved.entities.find(entity => entity.id === 'radio')?.mechanism;
    if (mechanism?.type !== 'speaker' || !mechanism.music) throw new Error('Partition perdue à la réouverture');
    expect(mechanism.music).toEqual(score);
    const { cache, music, ready, run } = engine();
    music.update(level(mechanism.music, { light: saved === binary }));
    await ready();
    run(0.5);
    expect(cache.stats().entries).toBe(4);
    expect(music.notes).toBe(4);
    music.dispose();
  }
});
