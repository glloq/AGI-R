import { expect, test } from 'vitest';
import { ambienceStarters } from '../src/apps/sound-editor/ambience-trigger';
import { scriptedOpen, scriptedSounds } from '../src/apps/sound-editor/scripted-sounds';
import { complexeRoom } from '../src/content/maps/complexe';

test('LIENS-10 : chaque son d’une réaction ou d’une animation mène à la séquence qui le joue', () => {
  const room = complexeRoom();
  const sounds = scriptedSounds(room);
  for (const sound of sounds.filter(item => item.atelier === 'Orchestrer')) {
    const open = scriptedOpen(room, sound);
    expect(open?.at).toBe('reaction');
    expect(room.reactions!.find(item => open?.at === 'reaction' && item.id === open.id)?.label).toBe(sound.owner);
  }
  for (const sound of sounds.filter(item => item.atelier === 'Animer')) expect(scriptedOpen(room, sound)?.at).toBe('animation');
  expect(sounds.length).toBeGreaterThan(0);
});

test('LIENS-10 : une ambiance démarre aussi sur un bouton ou un capteur, les zones gardent leur propre ligne', () => {
  const room = complexeRoom();
  const starters = ambienceStarters(room);
  expect(starters.length).toBeGreaterThan(0);
  expect(starters.some(item => item.mechanism?.type === 'zone')).toBe(false);
});
