import { expect, it } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { gameLevel, describeGameLevel } from '../src/content/game-export';
import { campaignSoundReport, mergeSameSounds, soundModules } from '../src/content/sound-compile';

const recipe = { pitch: 1, gain: 1 };
const FILE = { label: 'Vérin', mime: 'audio/ogg', data: 'T2dnUw==', seconds: 0.5, rate: 24000 } as const;

function level(id: string, extra: Record<string, unknown> = {}) {
  const room = acousticLabRoom();
  return roomSchema.parse({ ...room, id, settings: { ...room.settings,
    soundFiles: { 'snd-0123456789abcdef': FILE },
    soundLibrary: { ...room.settings?.soundLibrary,
      'son-import': { label: 'Importé', base: 'thud', recipe, sample: 'snd-0123456789abcdef' },
      'son-copie': { ...room.settings!.soundLibrary!['son-convoyeur-depart']!, label: 'Copie du départ' },
    },
    actionSounds: { jump: 'son-import', photo: 'son-copie' }, ...extra } });
}

it('A6 : l’export réunit le même son sous deux noms, partout où il est nommé', () => {
  const source = level('banc-a');
  expect(mergeSameSounds(source).merged).toBe(1);
  const played = gameLevel(source);
  expect(played.removed.soundMerged).toBe(1);
  expect(played.room.settings?.soundLibrary).not.toHaveProperty('son-copie');
  expect(played.room.settings?.actionSounds?.photo).toBe('son-convoyeur-depart');
  expect(describeGameLevel(played)).toMatch(/1 son\(s\) en double/);
  expect(() => roomSchema.parse(played.room)).not.toThrow();
  expect(soundModules(played.room)).toEqual(['zzfx', 'sample']);
});

it('A6 : rapport de campagne : poids des sons avant/après et fichiers partagés par plusieurs niveaux', () => {
  const pairs = ['banc-a', 'banc-b'].map(id => { const source = level(id); return { source, played: gameLevel(source).room }; });
  const report = campaignSoundReport(pairs);
  expect(report.levels).toHaveLength(2);
  expect(report.after).toBeLessThan(report.before);
  expect(report.shared).toEqual([{ id: 'snd-0123456789abcdef', levels: 2, saved: 4 }]);
});
