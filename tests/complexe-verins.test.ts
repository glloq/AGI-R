import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { JACK_SPOT, JACK_TEST } from '../src/content/maps/complexe/parties/99-plateforme-verins';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { overlapping } from '../src/runtime/placement';
import { World } from '../src/runtime/world';
import { at, direct, drive, settle } from './complexe-kit';

// Complexe, the crash test map: the platform on jacks and its three buttons (lot VERINS-1).
describe('Complexe : la plateforme à vérins de l’accueil (lot VERINS-1)', () => {
  it('posée sans chevauchement, ses commandes à côté', () => {
    const room = complexeRoom();
    for (const id of Object.values(JACK_TEST)) expect(overlapping(room, room.entities.find(entity => entity.id === id)!), id).toBeUndefined();
  });

  it('tout ce qu’elle fait est écrit dans Orchestrer', () => {
    const line = JSON.stringify(builtinBehaviours(complexeRoom().entities, id => id).filter(item => JSON.stringify(item).includes(JACK_TEST.deck)));
    expect(line).toMatch(/vérins/i);
  });

  it('jouée : angle réglé au bouton, R-01 monte dessus par l’avant, elle se lève et penche', () => {
    const world = new World(direct());
    settle(world);
    world.player[1] = 0;
    at(world, 7.75, 0.45, 0);
    for (let i = 0; i < 2; i++) expect(world.interact(JACK_TEST.angle)).toBe(true);
    at(world, 7.7, JACK_SPOT[1], Math.PI / 2);
    drive(world, [JACK_SPOT]);
    settle(world, 6);
    expect(world.player[1]).toBeGreaterThan(0.5);
    expect(Math.acos(world.deckNormal![1]) * 180 / Math.PI).toBeCloseTo(15, 0);
  });
});
