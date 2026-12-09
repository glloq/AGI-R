import { describe, expect, it } from 'vitest';
import { ambianceOf, ambiancePresets, ambianceRefusal, setAmbiance } from '../src/content/ambiance';
import { motionsLabRoom } from './fixtures/scenes/motions-lab';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { ticks } from './animation-helpers';

describe('Ambiance dans « Construire » (docs/46 § 6.6)', () => {
  const room = motionsLabRoom();
  const lamp = room.entities.find(item => item.id === 'gate-lamp')!;
  const blink = ambiancePresets.find(preset => !ambianceRefusal(room, lamp, preset) && preset.id.includes('clign')) ?? ambiancePresets.find(preset => !ambianceRefusal(room, lamp, preset))!;

  it('écrit un clip ordinaire en boucle, relu tel quel ; une salle sans ambiance reste identique', () => {
    expect(ambianceOf(room, 'gate-lamp')).toBeUndefined();
    const set = roomSchema.parse(setAmbiance(room, 'gate-lamp', blink, 'always'));
    const ambiance = ambianceOf(set, 'gate-lamp')!;
    expect(ambiance).toMatchObject({ mode: 'always', preset: { id: blink.id } });
    expect(ambiance.clip).toMatchObject({ id: 'ambiance-gate-lamp', loop: 'loop', autoplay: true });
    // Removing it gives the room back as it was (apart from an empty list of clips).
    const back = roomSchema.parse(setAmbiance(set, 'gate-lamp', undefined, 'always'));
    expect(back.entities).toEqual(room.entities);
    expect(back.animations?.clips ?? []).toEqual(room.animations?.clips ?? []);
  });

  it('« tant que » : un contrôleur en coulisses suit l’objet (enable et start)', () => {
    const set = roomSchema.parse(setAmbiance(room, 'gate-lamp', blink, 'while', 'gate-switch'));
    expect(ambianceOf(set, 'gate-lamp')).toMatchObject({ mode: 'while', source: 'gate-switch' });
    expect(set.links.filter(link => link.from === 'gate-switch').map(link => link.input).sort()).toEqual(['enable', 'start']);
    const world = new World(set);
    ticks(world, 5);
    const state = () => world.animation!.describe().find(clip => clip.id === 'ambiance-gate-lamp')!.status;
    expect(state()).not.toBe('playing');
    // The switch turned on (as the player would): the ambiance plays; off: it stops.
    world.force('gate-switch', true);
    ticks(world, 3);
    expect(state()).toBe('playing');
    world.force('gate-switch', false);
    ticks(world, 3);
    expect(state()).not.toBe('playing');
  });
});
