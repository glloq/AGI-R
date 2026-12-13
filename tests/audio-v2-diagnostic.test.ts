import { expect, it } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { soundsForPlay } from '../src/content/sound-export';
import { optimizeSounds, soundReport } from '../src/apps/sound-editor/sound-diagnostic';

const recipe = { pitch: 1, gain: 1 };

function levelWithClutter() {
  const room = acousticLabRoom();
  return roomSchema.parse({ ...room, settings: { ...room.settings,
    soundLibrary: { ...room.settings?.soundLibrary,
      // The same stop of a cylinder under another name, used by an action.
      'son-arret-bis': { ...room.settings!.soundLibrary!['son-verin-arret']!, label: 'Arrêt bis' },
      'son-cadence': { label: 'Cadence', base: 'thud', recipe, parts: [{ ref: 'son-arret-bis', repeat: 2, every: 0.2 }, { ref: 'click' }] },
      'son-oublie': { label: 'Oublié', base: 'click', recipe, zzfx: [1, null, 660] },
    },
    actionSounds: { jump: 'son-cadence', photo: 'son-arret-bis' },
  } });
}

it('Diagnostic : coûts, mémoire des échantillons, doublons et sons jamais joués', () => {
  const report = soundReport(levelWithClutter());
  expect(report.kinds.zzfx).toBe(7);
  expect(report.kinds.composite).toBe(1);
  expect(report.pcmBytes).toBeGreaterThan(100_000);
  expect(report.unused).toEqual(['son-oublie']);
  expect(report.duplicates).toEqual([['son-verin-arret', 'son-arret-bis']]);
  expect(report.loops).toBe(40);
  // 40 loops for the 4 of the default profile: said, with the duplicates and the unused sound.
  expect(report.advice.join(' ')).toMatch(/40 objets font un son continu/);
  expect(report.advice.join(' ')).toMatch(/en double/);
  expect(report.playedBytes).toBeLessThan(report.documentBytes);
});

it('Optimiser le niveau : doublons réunis partout, sons inutiles retirés, le jeu entend la même chose', () => {
  const room = levelWithClutter();
  const { room: next, merged, removed } = optimizeSounds(room, { duplicates: true, unused: true });
  expect(merged).toBe(1);
  expect(removed).toBe(1);
  expect(() => roomSchema.parse(next)).not.toThrow();
  const library = next.settings?.soundLibrary ?? {};
  expect(library).not.toHaveProperty('son-arret-bis');
  expect(library).not.toHaveProperty('son-oublie');
  expect(next.settings?.actionSounds?.photo).toBe('son-verin-arret');
  expect(library['son-cadence']?.parts?.[0]?.ref).toBe('son-verin-arret');
  expect(soundReport(next).duplicates).toEqual([]);
  // What the game plays is unchanged, under the kept names.
  const heard = (level: typeof room) => {
    const played = soundsForPlay(level).room;
    const bank = played.settings?.soundLibrary ?? {};
    const content = (id: string | undefined) => JSON.stringify({ ...bank[id as never], label: undefined, parts: undefined });
    return [content(played.settings?.actionSounds?.photo), content(played.settings?.actionSounds?.jump), played.entities.map(entity => entity.soundEvents)];
  };
  expect(heard(next)).toEqual(heard(room));
  // Nothing chosen: nothing changes.
  expect(optimizeSounds(room, { duplicates: false, unused: false }).room).toBe(room);
});
