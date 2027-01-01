import { expect, test } from 'vitest';
import { WorldEars } from '../src/apps/world-ears';
import { trackHeard } from '../src/content/music';
import { LAYERS, TRACKS } from '../src/content/maps/complexe/parties/86-musique-couches';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

test('Complexe MUSIQUE-7 : un bouton par piste l’active et la coupe, son voyant le dit', () => {
  const world = new World(direct());
  const ears = new WorldEars(world);
  settle(world);
  const press = (id: string) => {
    const { position } = world.room.entities.find(entity => entity.id === id)!;
    at(world, position[0] - 0.4, position[2], Math.PI / 2);
    // The player's own way: what R-01 stands in front of is what [E] presses.
    expect(world.nearestInteractable()?.id).toBe(id);
    expect(world.apply({ type: 'interact', entity: id })).toBeTruthy();
    settle(world);
  };
  const heard = () => { const level = ears.music(false)!; return level.music.tracks.filter((track, index) => trackHeard(track, level.stage) && level.on?.[index] !== false).map(track => track.name).sort(); };
  const lit = () => TRACKS.filter(({ memory }) => world.active(`${memory}-voyant`)).map(({ memory }) => memory);
  expect(world.musicOn(LAYERS.radio)).toBe(false);
  press(LAYERS.button);
  expect(world.musicOn(LAYERS.radio)).toBe(true);
  expect(heard()).toEqual(['Clavinet']);
  expect(lit()).toEqual(['musique-clavinet']);
  press('musique-basse-bouton');
  press('musique-percussions-bouton');
  press('musique-cuivre-bouton');
  expect(heard()).toEqual(['Basse', 'Clavinet', 'Cuivre feutré', 'Percussions']);
  expect(lit()).toHaveLength(4);
  press('musique-clavinet-bouton');
  press('musique-basse-bouton');
  expect(heard()).toEqual(['Cuivre feutré', 'Percussions']);
  expect(lit()).toEqual(['musique-percussions', 'musique-cuivre']);
  // Near the speaker, it is heard at almost its whole loudness.
  at(world, 8.5, 3.9);
  expect(ears.music(false)!.gain).toBeGreaterThan(0.85);
});
