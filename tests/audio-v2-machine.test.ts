import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ZZFX_MAX_SECONDS, ZZFX_RATE, zzfxLength, zzfxSamples } from '../src/audio/zzfx';
import { SoundPlayer } from '../src/audio/sound-player';
import { resetAudioContext } from '../src/audio/context';
import { AUDIO_PROFILES } from '../src/content/audio-profiles';
import { roomSchema } from '../src/content/room-migrations';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { soundsForPlay } from '../src/content/sound-export';
import { audioCost } from '../src/content/resources/audio-cost';
import { defaultControls, INDUSTRIAL_FAMILIES, INDUSTRIAL_FAMILY_IDS, industrialPhases } from '../src/apps/sound-editor/industrial';
import { compactParams } from '../src/apps/sound-editor/zzfx-presets';
import { familyFor } from '../src/apps/sound-editor/machine-sounds';
import { fakeAudioContext, type FakeNode } from './fake-audio';

let audio: ReturnType<typeof fakeAudioContext>;
beforeEach(() => {
  resetAudioContext();
  audio = fakeAudioContext();
  vi.stubGlobal('AudioContext', audio.FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

it('A5 : chaque famille donne des phases jouables, et une marche qui boucle sans saut', () => {
  for (const family of INDUSTRIAL_FAMILY_IDS) {
    const controls = INDUSTRIAL_FAMILIES[family].controls;
    // At both ends of every control, every phase is a short, finite sound.
    for (const end of [0, 1]) {
      const values = defaultControls(family);
      for (const control of controls) values[control.key] = control.kind === 'range' ? end : control.options[end ? control.options.length - 1 : 0]![0];
      const phases = industrialPhases(family, values);
      expect(phases.start ?? phases.run, family).toBeDefined();
      for (const params of Object.values(phases)) {
        expect(params).toHaveLength(21);
        const samples = zzfxSamples(params, 1);
        expect(samples.length, family).toBeGreaterThan(0);
        expect(samples.length).toBeLessThanOrEqual(ZZFX_MAX_SECONDS * ZZFX_RATE);
        expect(samples.every(Number.isFinite), family).toBe(true);
        // The level keeps it in the compact form the schema takes.
        expect(compactParams(params).length).toBeLessThanOrEqual(21);
      }
      const run = phases.run;
      if (!run) continue;
      // A loop: no attack nor release; whole cycles of its frequency in its held length.
      expect(run[3]).toBe(0);
      expect(run[5]).toBe(0);
      const cycles = run[2]! * run[4]!;
      expect(Math.abs(cycles - Math.round(cycles)), family).toBeLessThan(0.05);
      expect(zzfxLength(run)).toBeGreaterThan(0.2 * ZZFX_RATE);
    }
  }
  // An impact rings on metal, thuds on rubber.
  const metal = industrialPhases('impact', { materiau: 'metal', masse: 0.5 }).start!;
  const rubber = industrialPhases('impact', { materiau: 'rubber', masse: 0.5 }).start!;
  expect(metal[5]!).toBeGreaterThan(rubber[5]!);
  expect(familyFor({ id: 'c', mechanism: { type: 'conveyor' } } as never)).toBe('convoyeur');
});

function machineRoom() {
  const room = acousticLabRoom();
  const recipe = { pitch: 1, gain: 1 };
  const phases = industrialPhases('moteur');
  // The first conveyor is a belt of the stairwell, without a noise of its own: its run phase is one loop more.
  const belt = room.entities.find(entity => entity.mechanism?.type === 'conveyor')!;
  const plain = room.entities.find(entity => !entity.mechanism && !entity.soundLoop)!;
  return roomSchema.parse({ ...room,
    settings: { ...room.settings, soundLibrary: { ...room.settings?.soundLibrary,
      'son-depart': { label: 'Départ', base: 'door-open', recipe, zzfx: compactParams(phases.start!) },
      'son-marche': { label: 'Marche', base: 'lift', recipe, zzfx: compactParams(phases.run!) },
      'son-arret': { label: 'Arrêt', base: 'door-close', recipe, zzfx: compactParams(phases.stop!) },
      'son-perdu': { label: 'Perdu', base: 'click', recipe, zzfx: [1, null, 440] },
    } },
    entities: room.entities.map(entity => entity.id === belt.id ? { ...entity, soundEvents: { start: 'son-depart', run: 'son-marche', stop: 'son-arret' } }
      : entity.id === plain.id ? { ...entity, soundEvents: { start: 'son-perdu' } } : entity) });
}

it('A5 : le schéma vérifie les phases, l’export garde celles d’un mécanisme et leurs sons', () => {
  const room = acousticLabRoom();
  expect(() => roomSchema.parse({ ...room, entities: room.entities.map((entity, index) => index ? entity : { ...entity, soundEvents: { run: 'son-absent' } }) })).toThrow();
  const parsed = machineRoom();
  const belt = parsed.entities.find(entity => entity.soundEvents?.run)!;
  const played = soundsForPlay(parsed);
  const kept = played.room.entities.find(entity => entity.id === belt.id)!;
  expect(kept.soundEvents).toEqual({ start: 'son-depart', run: 'son-marche', stop: 'son-arret' });
  const library = played.room.settings?.soundLibrary ?? {};
  expect(Object.keys(library)).toEqual(expect.arrayContaining(['son-depart', 'son-marche', 'son-arret']));
  // On an object without a mechanism the phases are never heard: they go, and their sound too.
  expect(library).not.toHaveProperty('son-perdu');
  expect(played.room.entities.some(entity => entity.soundEvents?.start === 'son-perdu')).toBe(false);
  expect(() => roomSchema.parse(played.room)).not.toThrow();
  // The run phase counts as one more loop of the level.
  expect(audioCost(parsed).loops).toBe(audioCost(acousticLabRoom()).loops + 1);
});

it('A5 : la marche d’une machine boucle son son de banque, sa hauteur suit le tapis', async () => {
  const parsed = machineRoom();
  const sounds = new SoundPlayer(() => true, undefined, parsed.settings?.soundLibrary as never, Math.random, { profile: AUDIO_PROFILES.standard });
  const level = { id: 'tapis', kind: 'machine' as const, gain: 1, muffled: false, sound: 'son-marche' as const, rate: 0.7 };
  // Not made yet: the machine's noise stands in (no buffer loop).
  sounds.loops([level]);
  const before = audio.sources.filter(source => (source as FakeNode & { loop?: boolean }).loop).length;
  expect(sounds.loopsSounding).toBe(1);
  await sounds.prepare();
  sounds.loops([level]);
  const looped = audio.sources.filter(source => (source as FakeNode & { loop?: boolean; loopStart?: number }).loop && (source as { loopStart?: number }).loopStart! > 0);
  expect(looped.length).toBe(1);
  expect(audio.sources.filter(source => (source as { loop?: boolean }).loop).length).toBeGreaterThan(before);
  // Only one voice for it: the stand-in fades out, counted in the cap.
  expect(sounds.loopsSounding).toBeLessThanOrEqual(2);
  // The same sound again: no new voice, its rate follows.
  const made = audio.counts.bufferSources;
  sounds.loops([{ ...level, rate: 1.2 }]);
  expect(audio.counts.bufferSources).toBe(made);
  expect(sounds.pcmStats().builds).toBeGreaterThanOrEqual(1);
  sounds.loops([]);
  sounds.dispose();
});
