import { expect, test } from 'vitest';
import { WorldEars } from '../src/apps/world-ears';
import { trackHeard } from '../src/content/music';
import { LAYERS } from '../src/content/maps/complexe/parties/86-musique-couches';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

test('Complexe MUSIQUE-5 : la basse seule, puis une piste de plus à chaque objectif accompli', () => {
  const world = new World(direct());
  const ears = new WorldEars(world);
  settle(world);
  expect(world.musicOn(LAYERS.radio)).toBe(false);
  at(world, 8.5, 3.9);
  expect(world.apply({ type: 'interact', entity: LAYERS.button })).toBeTruthy();
  settle(world);
  const heard = () => { const level = ears.music(false)!; return level.music.tracks.filter(track => trackHeard(track, level.stage)).length; };
  expect(ears.music(false)).toMatchObject({ id: LAYERS.radio, stage: 0 });
  expect(heard()).toBe(1);
  const button = world.room.entities.find(entity => entity.id === 'bouton-rouge')!;
  at(world, button.position[0] - 0.4, button.position[2]);
  expect(world.apply({ type: 'interact', entity: 'bouton-rouge' })).toBeTruthy();
  settle(world);
  expect(ears.music(false)!.stage).toBe(1);
  expect(heard()).toBe(2);
});
