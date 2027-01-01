import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { musicOf, readMidi } from '../src/apps/sound-editor/midi-file';
import { following, layerWarning, progressOf, sameSteps, steady, stepsOf, withTrackSwitch } from '../src/apps/sound-editor/music-layers';
import { MusicEngine } from '../src/audio/music/engine';
import { PcmCache } from '../src/audio/pcm-cache';
import { evolves, musicSchema, trackHeard, type Music } from '../src/content/music';
import { writeNotes } from '../src/content/music-notes';
import { memoryDisplays } from '../src/content/reactions';
import { AUDIO_PROFILES } from '../src/content/audio-profiles';
import { createClosedRoom } from '../src/content/room-builder';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { campaignRooms } from '../src/content/campaign';
import manifest from '../src/content/connection-campaign.json';
import { Journey } from '../src/runtime/journey';
import { World } from '../src/runtime/world';
import { fakeAudioContext } from './fake-audio';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const beat = (pitch: number) => writeNotes([0, 1, 2, 3].map(at => ({ at, pitch, velocity: 0.8, length: 0.5 })));
const FOUR: Music = { tempo: 60, beats: 4, loop: true, tracks: ([['basse', 40], ['piano', 60], ['flute', 72], ['cloche', 84]] as const).map(([instrument, pitch]) => ({ instrument, notes: beat(pitch) })) };
const none = { objectives: 0, counters: [] };

test('une piste entre à son avancement et sort au suivant ; sans avancement connu, toutes jouent', () => {
  expect([0, 1, 2, 3].map(stage => trackHeard({ from: 1, until: 3 }, stage))).toEqual([false, true, true, false]);
  expect(trackHeard({ from: 5 })).toBe(true);
  expect(trackHeard({ muted: true, from: 0 }, 2)).toBe(false);
  expect(evolves(FOUR)).toBe(false);
});

test('le Lab répartit les pistes sur les objectifs, garde les pas choisis et sait tout remettre au début', () => {
  const three = following(FOUR, undefined, { objectives: 3, counters: [] });
  expect(three.tracks.map(track => track.from)).toEqual([1, undefined, 2, 3]);
  expect(following(FOUR, undefined, { objectives: 7, counters: [] }).tracks.map(track => track.from)).toEqual([2, undefined, 4, 6]);
  const counter = { objectives: 0, counters: [{ id: 'etape', label: 'Étape', min: 0, max: 2 }] };
  const counted = following(three, 'etape', counter);
  expect(counted).toMatchObject({ follow: 'etape', tracks: three.tracks });
  expect(musicSchema.safeParse(counted).success).toBe(true);
  expect(stepsOf(counted, counter)).toEqual([0, 1, 2, 3]);
  expect(layerWarning(counted, counted.tracks[3]!, counter)).toContain('s’arrête à 2');
  expect(layerWarning(three, three.tracks[2]!, none)).toContain('0 objectif');
  expect(layerWarning(three, { ...three.tracks[2]!, until: 1 }, { objectives: 3, counters: [] })).toContain('ne joue jamais');
  // Another tune in the same speaker keeps the steps.
  expect(sameSteps({ ...FOUR, title: 'Autre' }, counted)).toEqual({ ...counted, title: 'Autre' });
  expect(steady(counted)).toEqual(FOUR);
});

test('le moteur ne joue pas les notes d’une piste qui attend, puis la fait entrer sans reprendre le morceau', async () => {
  const fake = fakeAudioContext(22050);
  const context = new fake.FakeContext();
  const cache = new PcmCache(AUDIO_PROFILES.balanced.pcmBytes);
  const music = new MusicEngine(context as unknown as AudioContext, () => context.destination as unknown as AudioNode, cache, () => Promise.resolve());
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 0.25) { fake.advance(0.25); vi.advanceTimersByTime(250); } };
  const layered = following(FOUR, undefined, { objectives: 3, counters: [] });
  const level = (stage: number | undefined) => ({ id: 'radio', music: layered, gain: 1, muffled: false, at: 0, stage });
  music.update(level(0));
  for (let k = 0; k < 400; k++) await Promise.resolve();
  run(4);
  const alone = music.notes;
  expect(alone).toBeGreaterThanOrEqual(4);
  expect(alone).toBeLessThanOrEqual(6);
  const { builds } = cache.stats();
  music.update(level(3));
  // They wait for the next measure, then play it whole.
  run(8);
  expect(music.notes - alone).toBeGreaterThanOrEqual(12);
  // Its instruments were ready: nothing is made when a track enters.
  expect(cache.stats().builds).toBe(builds);
  expect(music.current).toBe('radio');
  music.dispose();
});

test('une piste entre et sort au début d’une mesure, à la longueur que dit le morceau', async () => {
  const fake = fakeAudioContext(22050);
  const context = new fake.FakeContext();
  const cache = new PcmCache(AUDIO_PROFILES.balanced.pcmBytes);
  const music = new MusicEngine(context as unknown as AudioContext, () => context.destination as unknown as AudioNode, cache, () => Promise.resolve());
  const starts: number[] = [];
  const make = context.createBufferSource;
  context.createBufferSource = () => {
    const node = make();
    const start = node.start.bind(node);
    node.start = (when = 0, offset?: number, duration?: number) => { starts.push(when); start(when, offset, duration); };
    return node;
  };
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 0.25) { fake.advance(0.25); vi.advanceTimersByTime(250); } };
  // Twelve beats in measures of three: a bass on each beat, a flute that waits.
  const notes = (pitch: number) => writeNotes(Array.from({ length: 12 }, (_, at) => ({ at, pitch, velocity: 0.8, length: 0.5 })));
  const piece: Music = { tempo: 60, beats: 12, bar: 3, loop: true, tracks: [{ instrument: 'basse', notes: notes(40) }, { instrument: 'flute', from: 1, notes: notes(72) }] };
  expect(musicSchema.safeParse(piece).success).toBe(true);
  const level = (stage: number) => ({ id: 'radio', music: piece, gain: 1, muffled: false, at: 0, stage });
  music.update(level(0));
  for (let k = 0; k < 400; k++) await Promise.resolve();
  const zero = starts[0]!;
  /** Beats of the piece on which two notes sound. */
  const both = () => [...new Set(starts.map(at => Math.round(at - zero)))].filter(at => starts.filter(other => Math.round(other - zero) === at).length === 2);
  run(3.75);
  music.update(level(1));
  run(4);
  // Asked during the second measure: the flute starts with the third, on its first beat.
  expect(both()[0]).toBe(6);
  music.update(level(0));
  run(8);
  expect(both()).toEqual([6, 7, 8]);
  // Back before the measure came: nothing changes.
  music.update(level(1));
  music.update(level(0));
  run(6);
  expect(both()).toEqual([6, 7, 8]);
  music.dispose();
});

test('un bouton choisi pour une piste : sa mémoire et sa réaction, écrites une fois, et la piste coupée à la mesure', async () => {
  const radio = { id: 'radio', label: 'Radio', position: [0, 1, 0], size: [0.2, 0.3, 0.14], color: '#ffffff', solid: false, mechanism: { type: 'speaker', message: 'Radio', tones: '', seconds: 1, music: FOUR } };
  const button = { id: 'bouton', label: 'Bouton', position: [1, 0.3, 0], size: [0.1, 0.14, 0.035], color: '#ffffff', solid: false, mechanism: { type: 'switch', initial: false } };
  const base = createClosedRoom('essai', 'Essai', { width: 6, depth: 6, height: 3 });
  const room: Room = roomSchema.parse({ ...base, entities: [...base.entities, radio, button] });
  const made = roomSchema.parse(withTrackSwitch(room, 'radio', 1, 'bouton'));
  const musicIn = (from: Room) => (from.entities.find(entity => entity.id === 'radio')!.mechanism as { music: Music }).music;
  expect(musicIn(made).tracks.map(track => track.flag)).toEqual([undefined, 'piste-1', undefined, undefined]);
  expect(memoryDisplays(made.entities, 'piste-1').map(entity => entity.id)).toEqual(['radio']);
  // The same button for another track: nothing is written twice.
  const both = withTrackSwitch(made, 'radio', 2, 'bouton');
  expect(both.memories).toHaveLength(1);
  expect(both.reactions).toHaveLength(1);
  expect(musicIn(both).tracks[2]!.flag).toBe('piste-1');
  expect(sameSteps(FOUR, musicIn(both)).tracks.map(track => track.flag)).toEqual([undefined, 'piste-1', 'piste-1', undefined]);

  const world = new World(made);
  const music = musicIn(made);
  expect(world.musicTracks(music)).toEqual([true, false, true, true]);
  world.player.splice(0, 3, 1, 0, 0.4);
  expect(world.apply({ type: 'interact', entity: 'bouton' })).toBeTruthy();
  for (let k = 0; k < 10; k++) world.step(0, 0, 1 / 30);
  expect(world.musicTracks(music)).toEqual([true, true, true, true]);
  expect(world.musicTracks(FOUR)).toBeUndefined();

  const fake = fakeAudioContext(22050);
  const context = new fake.FakeContext();
  const cache = new PcmCache(AUDIO_PROFILES.balanced.pcmBytes);
  const engine = new MusicEngine(context as unknown as AudioContext, () => context.destination as unknown as AudioNode, cache, () => Promise.resolve());
  const run = (seconds: number) => { const before = engine.notes; for (let t = 0; t < seconds; t += 0.25) { fake.advance(0.25); vi.advanceTimersByTime(250); } return engine.notes - before; };
  const level = (on: readonly boolean[]) => ({ id: 'radio', music, gain: 1, muffled: false, at: 0, on });
  engine.update(level([true, false, false, false]));
  for (let k = 0; k < 400; k++) await Promise.resolve();
  run(4);
  expect(run(4)).toBe(4);
  engine.update(level([true, true, true, false]));
  run(8);
  expect(run(4)).toBe(12);
  engine.update(level([true, false, false, false]));
  run(8);
  expect(run(4)).toBe(4);
  engine.dispose();
});

test('avec toute la partie, les objectifs des autres niveaux comptent, aussi après une reprise', () => {
  const rooms = campaignRooms.map(room => ({ ...(room as object), ...((room as Room).id === 'reference' ? { objectives: { order: 'any', steps: [{ id: 'lit', signal: 'control', expected: true }] } } : {}) }));
  const journey = new Journey(rooms, manifest);
  journey.active.player.splice(0, 3, 1.075, 0, 0.85);
  expect(journey.active.interact('control')).toBe(true);
  expect(journey.active.musicStage({ whole: true })).toBe(1);
  journey.active.player.splice(0, 3, 0, 0, -1.4);
  expect(journey.enter('annex-exit')?.room.id).toBe('annex');
  expect(journey.active.musicStage({})).toBe(0);
  expect(journey.active.musicStage({ whole: true })).toBe(1);
  const again = new Journey(rooms, manifest);
  expect(again.restore(journey.checkpoint())).toBe(true);
  expect(again.active.musicStage({ whole: true })).toBe(1);
  // A new attempt in this level keeps what the others brought.
  expect(again.restartActive().musicStage({ whole: true })).toBe(1);

  const whole = following(FOUR, undefined, none, true);
  expect(whole).toMatchObject({ whole: true });
  expect(musicSchema.safeParse(whole).success).toBe(true);
  expect(layerWarning(whole, whole.tracks[3]!, none)).toBeUndefined();
  expect(sameSteps(FOUR, whole)).toEqual(whole);
  expect(steady(whole)).toEqual(FOUR);
});

test('un MIDI dit la longueur de sa mesure, et la boucle finit sur une mesure entière', () => {
  const read = (name: string) => musicOf(readMidi(readFileSync(`tools/music-midi/catalogue/16-couches/${name}.mid`)));
  expect(read('quart-de-nuit-z4').bar).toBeUndefined();
  for (const name of ['bascule-entrainante', 'contretemps', 'bureau-des-anomalies']) {
    const piece = read(name);
    expect(piece.bar).toBe(3);
    expect(piece.beats % 3).toBe(0);
  }
});

test('un compteur du niveau fait avancer la musique, et Orchestrer sait qu’elle le lit', () => {
  const radio = { id: 'radio', label: 'Radio', position: [0, 1, 0], size: [0.2, 0.3, 0.14], color: '#ffffff', solid: false,
    mechanism: { type: 'speaker', message: 'Radio', tones: '', seconds: 1, music: { ...FOUR, follow: 'etape', tracks: FOUR.tracks.map((track, index) => (index ? { ...track, from: index } : track)) } } };
  const base = createClosedRoom('essai', 'Essai', { width: 6, depth: 6, height: 3 });
  const room: Room = roomSchema.parse({ ...base, entities: [...base.entities, radio],
    memories: [{ id: 'etape', label: 'Étape', kind: 'counter', min: 0, max: 9, initial: 0 }],
    reactions: [{ id: 'avance', label: 'Avance', when: [{ on: 'level-starts' }], do: [{ do: 'add-memory', memory: 'etape', value: 2 }] }] });
  expect(progressOf(room)).toMatchObject({ objectives: 0, counters: [{ id: 'etape', label: 'Étape', min: 0, max: 9 }] });
  expect(memoryDisplays(room.entities, 'etape').map(entity => entity.id)).toEqual(['radio']);
  const world = new World(room);
  expect(world.musicStage({ follow: 'etape' })).toBe(0);
  for (let k = 0; k < 10; k++) world.step(0, 0, 1 / 30);
  expect(world.musicStage({ follow: 'etape' })).toBe(2);
  expect(world.musicStage({})).toBe(0);
});
