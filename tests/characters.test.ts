import { describe, expect, it } from 'vitest';
import type { AnimationClip } from '../src/content/animation/schema';
import { aroundCharacter, characterOf, charactersByRoom, moveRole, movesCharacter } from '../src/content/characters';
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

  it('ses mouvements : ceux qui le font bouger, et un mouvement encore vide', () => {
    const clip = (tracks: unknown[]) => ({ id: 'c', label: 'C', duration: 1, tracks }) as unknown as AnimationClip;
    const arm = clip([{ type: 'keys', targets: ['a'] }]);
    expect(movesCharacter(arm, 'a')).toBe(true);
    expect(movesCharacter(arm, 'b')).toBe(false);
    expect(movesCharacter(arm, undefined)).toBe(false);
    expect(movesCharacter(clip([{ type: 'robot' }]), undefined)).toBe(true);
    expect(movesCharacter(clip([]), 'b')).toBe(true);
    // An empty one made for a character is only its own.
    const waiting = { ...clip([]), owner: 'a' };
    expect([movesCharacter(waiting, 'a'), movesCharacter(waiting, 'b'), movesCharacter(waiting, undefined)]).toEqual([true, false, false]);
  });

  it('le type d’une animation : le choix de l’auteur, sinon ce qui la lance', () => {
    const clip = (more: object) => ({ id: 'c', label: 'C', duration: 1, tracks: [], ...more }) as unknown as AnimationClip;
    const by = (kind: 'route' | 'reaction') => [{ kind, id: 'x', label: 'X' }];
    expect(moveRole(clip({ role: 'behaviour' }), by('route'))).toBe('behaviour');
    expect([moveRole(clip({}), by('route')), moveRole(clip({}), by('reaction')), moveRole(clip({ autoplay: true })), moveRole(clip({}))]).toEqual(['move', 'reaction', 'behaviour', 'action']);
  });

  it('montré seul : le reste du niveau et R-01 sortent de la vue, pas ce qu’il porte', () => {
    const room = { entities: [thing({ id: 'dog' }), thing({ id: 'hat', parent: 'dog' }), thing({ id: 'wall' })] };
    expect([...aroundCharacter(room, 'dog')]).toEqual(['wall', '@robot']);
    expect([...aroundCharacter(room, undefined)]).toEqual(['dog', 'hat', 'wall']);
  });
});
