import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { zzfxLength, zzfxSamples, ZZFX_RATE, seededRandom } from '../src/audio/zzfx';
import { PcmCache } from '../src/audio/pcm-cache';
import { SoundPlayer, type PlayedVariant } from '../src/audio/sound-player';
import { resetAudioContext } from '../src/audio/context';
import { AUDIO_PROFILES } from '../src/content/audio-profiles';
import { componentKind, soundBankIssues, soundDependencies } from '../src/content/sound-bank';
import { roomSchema } from '../src/content/room-migrations';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { fakeAudioContext, FakeBuffer } from './fake-audio';

let audio: ReturnType<typeof fakeAudioContext>;
beforeEach(() => {
  resetAudioContext();
  audio = fakeAudioContext();
  vi.stubGlobal('AudioContext', audio.FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

/** The bench without its machine sounds (A5): these tests write a bank of their own. */
function bareLab() {
  const room = acousticLabRoom();
  return { ...room, settings: { ...room.settings, soundLibrary: undefined }, entities: room.entities.map(entity => {
    const { soundEvents: _events, ...rest } = entity;
    void _events;
    return rest;
  }) };
}

const BLIP = [1, 0.3, 880, 0, 0.05, 0.1, 1, 1, null, null, 200, 0.04];

it('A3 : ZzFX déterministe par graine, longueur prévue, tampon réutilisé', () => {
  const one = zzfxSamples(BLIP, 7);
  expect(zzfxSamples(BLIP, 7)).toEqual(one);
  expect(zzfxSamples(BLIP, 8)).not.toEqual(one);
  expect(one.length).toBe(zzfxLength(BLIP));
  expect(one.length).toBeCloseTo(0.15 * ZZFX_RATE, -2);
  expect(Math.max(...one.map(Math.abs))).toBeLessThanOrEqual(1.0001);
  const into = new Float32Array(10000);
  expect(zzfxSamples(BLIP, 7, ZZFX_RATE, into).buffer).toBe(into.buffer);
  // Never longer than the cap, whatever the parameters.
  expect(zzfxLength([1, 0, 220, 3, 3, 3])).toBe(4 * ZZFX_RATE);
  const draw = seededRandom(3);
  expect([draw(), draw()]).toEqual([seededRandom(3)(), (() => { const again = seededRandom(3); again(); return again(); })()]);
});

it('A2 : cache PCM dédupliqué, borné, éviction par portée puis ancienneté, jamais un tampon tenu', () => {
  const buffer = (frames: number) => ({ length: frames, numberOfChannels: 1 });
  const cache = new PcmCache<{ length: number; numberOfChannels: number }>(1000);
  let made = 0;
  const make = (frames: number) => () => { made++; return buffer(frames); };
  cache.obtain('a', 'common', make(100));
  cache.obtain('a', 'room', make(100));
  expect(made).toBe(1);
  cache.obtain('b', 'room', make(50));
  cache.obtain('t', 'transition', make(50));
  const release = cache.hold('b');
  // 400 + 200 + 200 bytes; one more of 400 goes over 1000: the transition goes first.
  cache.obtain('c', 'room', make(100));
  expect(cache.has('t')).toBe(false);
  expect(cache.stats().bytes).toBeLessThanOrEqual(1000);
  // Held: never evicted, even over budget; let go, it may go.
  cache.obtain('d', 'room', make(200));
  expect(cache.has('b')).toBe(true);
  release();
  cache.setBudget(400);
  expect(cache.has('b')).toBe(false);
  expect(cache.stats().evictions).toBeGreaterThanOrEqual(3);
  // The room changes: the former room's buffers go before the new one's.
  const rooms = new PcmCache<{ length: number; numberOfChannels: number }>(800);
  rooms.obtain('old', 'room', () => buffer(100));
  rooms.obtain('next', 'transition', () => buffer(100));
  rooms.enterRoom();
  rooms.obtain('more', 'room', () => buffer(100));
  expect(rooms.has('old')).toBe(false);
  expect(rooms.has('next')).toBe(true);
});

it('A2 : le même son asynchrone n’est décodé qu’une fois pour tous ceux qui le demandent', async () => {
  const cache = new PcmCache<{ length: number; numberOfChannels: number }>(10_000);
  let decodes = 0;
  const decode = async () => { decodes++; return { length: 10, numberOfChannels: 1 }; };
  const [one, two] = await Promise.all([cache.obtainAsync('s', 'room', decode), cache.obtainAsync('s', 'room', decode)]);
  expect(one).toBe(two);
  expect(decodes).toBe(1);
});

const variants: Record<string, PlayedVariant> = {
  'son-blip': { base: 'click', recipe: { pitch: 1, gain: 0.8 }, zzfx: BLIP, seed: 4 },
  'son-relais': { base: 'click', recipe: { pitch: 1, gain: 1 } },
  'son-machine': { base: 'thud', recipe: { pitch: 1, gain: 1 }, parts: [{ ref: 'son-blip' }, { ref: 'son-relais', delay: 0.2, gain: 0.5 }] },
};

it('A3 : un son ZzFX est fabriqué une fois, préparé au départ, puis rejoué depuis le cache', async () => {
  const sounds = new SoundPlayer(() => true, undefined, variants as never, Math.random, { profile: AUDIO_PROFILES['low-spec'] });
  sounds.play('click', 0);
  expect(await sounds.prepare()).toBe(1);
  expect(await sounds.prepare()).toBe(0);
  const buffers = audio.counts.buffers;
  for (let index = 0; index < 20; index++) sounds.play('son-blip', 1000 + index * 200);
  expect(audio.counts.buffers).toBe(buffers);
  expect(sounds.pcmStats().builds).toBe(1);
  expect(sounds.pcmStats().hits).toBeGreaterThanOrEqual(20);
  sounds.dispose();
});

it('A2 : un son composé joue ses composants, chacun à son délai', async () => {
  const sounds = new SoundPlayer(() => true, undefined, variants as never, Math.random, { profile: AUDIO_PROFILES.standard });
  await sounds.prepare();
  const before = { sources: audio.counts.bufferSources, oscillators: audio.counts.oscillators };
  expect(sounds.play('son-machine', 0)).toBe(true);
  // One buffer source for the ZzFX part, the click's layers as oscillators.
  expect(audio.counts.bufferSources - before.sources).toBe(1);
  expect(audio.counts.oscillators - before.oscillators).toBeGreaterThan(0);
  expect(sounds.effectsPlaying).toBe(1);
  sounds.dispose();
});

it('A2 : le registre refuse une référence absente, un cycle, et suit les dépendances', () => {
  expect(componentKind(variants['son-machine']!)).toBe('composite');
  expect(componentKind(variants['son-blip']!)).toBe('zzfx');
  expect(componentKind(variants['son-relais']!)).toBe('synth');
  expect([...soundDependencies(variants as never, ['son-machine'])].sort()).toEqual(['son-blip', 'son-machine', 'son-relais']);
  expect(soundBankIssues(variants as never)).toEqual([]);
  const looped = { ...variants, 'son-relais': { ...variants['son-relais']!, parts: [{ ref: 'son-machine' as const }] } };
  expect(soundBankIssues(looped as never).some(issue => issue.message.includes('lui-même'))).toBe(true);
  const room = bareLab();
  const library = (extra: Record<string, unknown>) => ({ ...room, settings: { ...room.settings, soundLibrary: {
    'son-a': { label: 'A', base: 'click', recipe: { pitch: 1, gain: 1 }, zzfx: [1, null, 440], seed: 3 }, ...extra } } });
  expect(() => roomSchema.parse(library({}))).not.toThrow();
  expect(() => roomSchema.parse(library({ 'son-b': { label: 'B', base: 'click', recipe: { pitch: 1, gain: 1 }, parts: [{ ref: 'son-x' }] } }))).toThrow(/introuvable/);
});

it('A2 : l’export pour le jeu garde les composants d’un son composé affecté', async () => {
  const { soundsForPlay } = await import('../src/content/sound-export');
  const room = bareLab();
  const recipe = { pitch: 1, gain: 1 };
  const parsed = roomSchema.parse({ ...room, settings: { ...room.settings,
    soundLibrary: {
      'son-blip': { label: 'Blip', base: 'click', recipe, zzfx: [1, null, 880] },
      'son-relais': { label: 'Relais', base: 'click', recipe },
      'son-machine': { label: 'Machine', base: 'thud', recipe, parts: [{ ref: 'son-blip' }, { ref: 'son-relais', delay: 0.2 }] },
      'son-inutile': { label: 'Inutile', base: 'click', recipe },
    },
    actionSounds: { push: 'son-machine' } } });
  const played = soundsForPlay(parsed);
  expect(Object.keys(played.room.settings?.soundLibrary ?? {}).sort()).toEqual(['son-blip', 'son-machine', 'son-relais']);
  expect(played.removed.variants).toBe(1);
  expect(() => roomSchema.parse(played.room)).not.toThrow();
});

it('A4 : fichiers importés : référence vérifiée, l’export garde ceux qui sonnent, sans nom ni étiquettes, crédit si la licence l’exige', async () => {
  const { soundsForPlay } = await import('../src/content/sound-export');
  const room = bareLab();
  const recipe = { pitch: 1, gain: 1 };
  const file = (license: string) => ({ label: 'Vérin', mime: 'audio/ogg', data: 'T2dnUw==', seconds: 0.4, rate: 16000, tags: ['pneumatique'], original: 'a'.repeat(64), credit: { license, author: 'Kenney', url: 'https://kenney.nl' } });
  const parsed = roomSchema.parse({ ...room, settings: { ...room.settings,
    soundFiles: { 'snd-0123456789abcdef': file('cc-by-4.0'), 'snd-00000000000000aa': file('cc0'), 'snd-00000000000000bb': file('unknown') },
    soundLibrary: {
      'son-verin': { label: 'Vérin', base: 'thud', recipe, sample: 'snd-0123456789abcdef' },
      'son-cc0': { label: 'Libre', base: 'click', recipe, sample: 'snd-00000000000000aa' },
    },
    actionSounds: { push: 'son-verin', 'grip-ok': 'son-cc0' } } });
  const played = soundsForPlay(parsed);
  const files = played.room.settings?.soundFiles ?? {};
  expect(Object.keys(files).sort()).toEqual(['snd-00000000000000aa', 'snd-0123456789abcdef']);
  expect(played.removed.files).toBe(1);
  expect(files['snd-0123456789abcdef']).toEqual({ label: '-', mime: 'audio/ogg', data: 'T2dnUw==', seconds: 0.4, rate: 16000, credit: { license: 'cc-by-4.0', author: 'Kenney', url: 'https://kenney.nl' } });
  expect(files['snd-00000000000000aa']?.credit).toBeUndefined();
  expect(() => roomSchema.parse(played.room)).not.toThrow();
  expect(() => roomSchema.parse({ ...parsed, settings: { ...parsed.settings, soundLibrary: { 'son-x': { label: 'X', base: 'click', recipe, sample: 'snd-ffffffffffffffff' } } } })).toThrow(/introuvable/);
});

it('A4 : un son importé est décodé une fois au départ (rééchantillonné à sa fréquence), puis joué depuis le cache', async () => {
  let decodes = 0;
  let renders = 0;
  vi.stubGlobal('OfflineAudioContext', class {
    constructor(readonly channels: number, readonly length: number, readonly sampleRate: number) {}
    decodeAudioData = async () => { decodes++; return new FakeBuffer(2, 48000, 48000); };
    createBufferSource = () => ({ connect() {}, start() {}, buffer: undefined });
    destination = {};
    startRendering = async () => { renders++; return new FakeBuffer(1, this.length, this.sampleRate); };
  });
  const files = { 'snd-0123456789abcdef': { data: 'T2dnUw==', rate: 16000 } };
  const bank = { 'son-verin': { base: 'thud', recipe: { pitch: 1, gain: 1 }, sample: 'snd-0123456789abcdef' } };
  const sounds = new SoundPlayer(() => true, undefined, bank as never, Math.random, { profile: AUDIO_PROFILES['low-spec'], files });
  expect(await sounds.prepare()).toBe(1);
  expect(await sounds.prepare()).toBe(0);
  expect(decodes).toBe(1);
  expect(renders).toBe(1);
  // 1 s at 16 kHz mono: a third of 48 kHz, half again for the second channel gone.
  expect(sounds.pcmStats().bytes).toBe(16000 * 4);
  const sources = audio.counts.bufferSources;
  for (let index = 0; index < 5; index++) sounds.play('son-verin', index * 500);
  expect(audio.counts.bufferSources - sources).toBe(5);
  expect(decodes).toBe(1);
  sounds.dispose();
});
