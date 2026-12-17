import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SoundPlayer } from '../src/audio/sound-player';
import { resetAudioContext } from '../src/audio/context';
import { AUDIO_PROFILES } from '../src/content/audio-profiles';
import { soundBankIssues } from '../src/content/sound-bank';
import { roomSchema } from '../src/content/room-migrations';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { soundsForPlay } from '../src/content/sound-export';
import { compactPart, partsSeconds, soundSeconds } from '../src/apps/sound-editor/timeline-composer';
import { fakeAudioContext } from './fake-audio';

let audio: ReturnType<typeof fakeAudioContext>;
beforeEach(() => {
  resetAudioContext();
  audio = fakeAudioContext();
  vi.stubGlobal('AudioContext', audio.FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

const recipe = { pitch: 1, gain: 1 };

it('Ligne de temps : une piste nomme un son du moteur ou du niveau, se répète, le tout borné', () => {
  expect(soundBankIssues({ 'son-a': { parts: [{ ref: 'click', repeat: 4, every: 0.1 }, { ref: 'thud', delay: 0.2 }] } } as never)).toEqual([]);
  expect(soundBankIssues({ 'son-a': { parts: [{ ref: 'son-absent' }] } } as never)[0]?.message).toMatch(/introuvable/);
  expect(soundBankIssues({ 'son-a': { parts: [{ ref: 'click', repeat: 16 }, { ref: 'thud', repeat: 16 }, { ref: 'lamp', repeat: 2 }] } } as never)[0]?.message).toMatch(/au plus 32/);
  const room = acousticLabRoom();
  const parsed = roomSchema.parse({ ...room, settings: { ...room.settings, soundLibrary: { ...room.settings?.soundLibrary,
    'son-cadence': { label: 'Cadence', base: 'thud', recipe, parts: [{ ref: 'click', repeat: 4, every: 0.125 }, { ref: 'son-verin-arret', delay: 0.5 }] },
  }, actionSounds: { push: 'son-cadence' } } } as never);
  expect(() => roomSchema.parse({ ...parsed, settings: { ...parsed.settings, soundLibrary: { ...parsed.settings?.soundLibrary, 'son-x': { label: 'X', base: 'click', recipe, parts: [{ ref: 'click', repeat: 17 }] } } } })).toThrow();
  // The export keeps the composite and the level's sound it plays; an engine cue needs nothing.
  const library = soundsForPlay(parsed).room.settings?.soundLibrary ?? {};
  expect(library).toHaveProperty('son-cadence');
  expect(library).toHaveProperty('son-verin-arret');
});

it('Ligne de temps : durée des pistes et forme gardée sans valeurs par défaut', () => {
  const room = acousticLabRoom();
  expect(soundSeconds(room, 'click')).toBeCloseTo(0.03, 3);
  const parts = [compactPart({ ref: 'click', delay: 0, gain: 1, pitch: 1, repeat: 4, every: 0.25 }), compactPart({ ref: 'thud', delay: 0.5, gain: 0.5, pitch: 2, repeat: 1, every: 0.25 })];
  expect(parts).toEqual([{ ref: 'click', repeat: 4, every: 0.25 }, { ref: 'thud', delay: 0.5, gain: 0.5, pitch: 2 }]);
  // The last click starts at 0.75 s and lasts 0.03 s; the thud ends at 0.5 + 0.18 / 2.
  expect(partsSeconds(room, parts)).toBeCloseTo(0.78, 3);
});

it('Ligne de temps : le joueur programme chaque répétition à son heure, sons du moteur compris', () => {
  const bank = {
    'son-cadence': { label: 'Cadence', base: 'thud', recipe, parts: [{ ref: 'click', repeat: 4, every: 0.125 }, { ref: 'thud', delay: 0.5 }] },
  };
  const sounds = new SoundPlayer(() => true, undefined, bank as never, Math.random, { profile: AUDIO_PROFILES.standard });
  const oscillators = audio.counts.oscillators;
  expect(sounds.play('son-cadence', 0)).toBe(true);
  // Four clicks (one tone layer each) and the thud (noise).
  expect(audio.counts.oscillators - oscillators).toBe(4);
  const starts = audio.sources.map(source => (source as { startedAt?: number }).startedAt).filter((at): at is number => at !== undefined).sort((a, b) => a - b);
  expect(starts.length).toBeGreaterThanOrEqual(5);
  const first = starts[0]!;
  expect(starts.map(at => Math.round((at - first) * 1000))).toEqual(expect.arrayContaining([0, 125, 250, 375, 500]));
  sounds.dispose();
});

it('Le catalogue conserve les familles du Lab et masque les dépendances circulaires', async () => {
  const { composerGroups } = await import('../src/apps/sound-editor/composer-catalogue');
  const room = acousticLabRoom();
  const next = roomSchema.parse({ ...room, settings: { ...room.settings, soundLibrary: { ...room.settings?.soundLibrary,
    'son-a': { label: 'Montage', base: 'click', recipe, parts: [{ ref: 'click' }] },
    'son-b': { label: 'Dépendant', base: 'click', recipe, parts: [{ ref: 'son-a' }] },
    'son-c': { label: 'Autre', base: 'click', recipe, parts: [{ ref: 'click' }] },
  } } });
  const groups = composerGroups(next, { click: 'Clic' } as Record<import('../src/audio/cues').Cue, string>, [{ label: 'Robot', cues: ['click'] }], 'son-a');
  expect(groups[0]).toEqual({ label: 'Robot', entries: [{ ref: 'click', label: 'Clic' }] });
  expect(groups.find(group => group.label === 'Compositions')?.entries.map(entry => entry.ref)).toContain('son-c');
  const refs = groups.flatMap(group => group.entries.map(entry => entry.ref));
  expect(refs).not.toContain('son-a');
  expect(refs).not.toContain('son-b');
});
