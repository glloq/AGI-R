import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { following, layerWarning, progressOf, sameSteps, steady, stepsOf } from '../src/apps/sound-editor/music-layers';
import { MusicEngine } from '../src/audio/music/engine';
import { PcmCache } from '../src/audio/pcm-cache';
import { evolves, musicSchema, trackHeard, type Music } from '../src/content/music';
import { writeNotes } from '../src/content/music-notes';
import { memoryDisplays } from '../src/content/reactions';
import { AUDIO_PROFILES } from '../src/content/audio-profiles';
import { createClosedRoom } from '../src/content/room-builder';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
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
  expect(three.tracks.map(track => track.from)).toEqual([undefined, 1, 2, 3]);
  expect(following(FOUR, undefined, { objectives: 7, counters: [] }).tracks.map(track => track.from)).toEqual([undefined, 2, 4, 6]);
  const counter = { objectives: 0, counters: [{ id: 'etape', label: 'Étape', min: 0, max: 2 }] };
  const counted = following(three, 'etape', counter);
  expect(counted).toMatchObject({ follow: 'etape', tracks: three.tracks });
  expect(musicSchema.safeParse(counted).success).toBe(true);
  expect(stepsOf(counted, counter)).toEqual([0, 1, 2, 3]);
  expect(layerWarning(counted, counted.tracks[3]!, counter)).toContain('s’arrête à 2');
  expect(layerWarning(three, three.tracks[1]!, none)).toContain('0 objectif');
  expect(layerWarning(three, { ...three.tracks[1]!, until: 1 }, { objectives: 3, counters: [] })).toContain('ne joue jamais');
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
  run(4);
  expect(music.notes - alone).toBeGreaterThanOrEqual(12);
  // Its instruments were ready: nothing is made when a track enters.
  expect(cache.stats().builds).toBe(builds);
  expect(music.current).toBe('radio');
  music.dispose();
});

test('un compteur du niveau fait avancer la musique, et Orchestrer sait qu’elle le lit', () => {
  const radio = { id: 'radio', label: 'Radio', position: [0, 1, 0], size: [0.2, 0.3, 0.14], color: '#ffffff', solid: false,
    mechanism: { type: 'speaker', message: 'Radio', tones: '', seconds: 1, music: { ...FOUR, follow: 'etape', tracks: FOUR.tracks.map((track, index) => (index ? { ...track, from: index } : track)) } } };
  const base = createClosedRoom('essai', 'Essai', { width: 6, depth: 6, height: 3 });
  const room: Room = roomSchema.parse({ ...base, entities: [...base.entities, radio],
    memories: [{ id: 'etape', label: 'Étape', kind: 'counter', min: 0, max: 9, initial: 0 }],
    reactions: [{ id: 'avance', label: 'Avance', when: [{ on: 'level-starts' }], do: [{ do: 'add-memory', memory: 'etape', value: 2 }] }] });
  expect(progressOf(room)).toEqual({ objectives: 0, counters: [{ id: 'etape', label: 'Étape', min: 0, max: 9 }] });
  expect(memoryDisplays(room.entities, 'etape').map(entity => entity.id)).toEqual(['radio']);
  const world = new World(room);
  expect(world.musicStage({ follow: 'etape' })).toBe(0);
  for (let k = 0; k < 10; k++) world.step(0, 0, 1 / 30);
  expect(world.musicStage({ follow: 'etape' })).toBe(2);
  expect(world.musicStage({})).toBe(0);
});
