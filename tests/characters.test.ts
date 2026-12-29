import { describe, expect, it } from 'vitest';
import { characterOf, charactersByRoom } from '../src/content/characters';
import { complexeRoom } from '../src/content/maps/complexe';
import { MOBILE_ROBOTS } from '../src/content/mobile-robots';
import type { Entity } from '../src/content/room';

const thing = (extra: Partial<Entity>) => ({ id: 'a', label: 'A', position: [0, 0, 0], size: [1, 1, 1], color: '#ffffff', solid: true, ...extra }) as Entity;

describe('personnages du niveau (docs/238)', () => {
  it('reconnaît chaque robot mobile, les personnages du kit et les slimes, jamais un nom', () => {
    for (const model of Object.keys(MOBILE_ROBOTS)) expect(characterOf(thing({ model } as Partial<Entity>))).toMatchObject({ family: 'robot', name: expect.not.stringMatching('Robot mobile') });
    expect(characterOf(thing({ mechanism: { type: 'clerk' } } as Partial<Entity>))).toEqual({ family: 'puppet', name: 'CLERK' });
    expect(characterOf(thing({ mechanism: { type: 'z-pet' } } as Partial<Entity>))).toEqual({ family: 'puppet', name: 'Z-PET' });
    expect(characterOf(thing({ slime: { temper: 'curious' } } as Partial<Entity>))?.family).toBe('slime');
    expect(characterOf(thing({ label: 'AGV' }))).toBeUndefined();
  });

  it('range ceux de Complexe par pièce, chacun une seule fois', () => {
    const complexe = complexeRoom();
    const groups = charactersByRoom(complexe);
    const listed = groups.flatMap(group => group.characters.map(({ entity }) => entity.id));
    expect(listed.length).toBeGreaterThan(0);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual(complexe.entities.filter(characterOf).map(entity => entity.id).sort());
  });

  it('une salle sans plan garde ses personnages', () => {
    expect(charactersByRoom({ entities: [thing({ model: 'agv' } as Partial<Entity>)] })).toMatchObject([{ label: 'Dans le niveau' }]);
    expect(charactersByRoom({ entities: [] })).toEqual([]);
  });
});
