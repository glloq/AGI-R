import { describe, expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { successMemory } from '../src/content/puzzle-rewards';
import { catalogFamilies } from '../src/content/catalog-sections';
import { at, direct, directValides } from './complexe-kit';

// The arcade cabinets, validated: out of Complexe (docs/178), played on tests/fixtures/maps/complexe-valides.ts.
describe('Complexe, les mini-jeux', () => {
  it('BORNES-3 : les jeux sont seulement sur les bornes, une par génération, un jeu chacune', () => {
    const room = directValides();
    const games = room.entities.flatMap(entity => entity.mechanism?.type === 'terminal' && entity.mechanism.grid ? [{ model: entity.model, ...entity.mechanism.grid }] : []);
    expect(games.map(game => game.generation).sort()).toEqual(['g0', 'g1', 'g2', 'g3']);
    for (const game of games) {
      expect(game.model).toBe('arcade-cabinet');
      expect(game.choice).toBeUndefined();
    }
    // Validated: none left on the map greg tests on.
    expect(direct().entities.filter(entity => entity.model === 'arcade-cabinet')).toEqual([]);
    // The dark room's code is typed on a plain terminal, not a game: it stays.
    expect(room.entities.find(entity => entity.id === 'terminal')?.mechanism?.type).toBe('terminal');
  });

  it('BORNES-3 : le Catalogue ne propose plus de terminal de jeu', () => {
    expect(JSON.stringify(catalogFamilies)).not.toMatch(/prefab:puzzle-/);
  });

  it('joué : la borne G1 du mur sud, ZIA félicite', () => {
    const world = new World(directValides());
    const screen = world.room.entities.find(entity => entity.id === 'arcade-cabinet-1-cabinet')!;
    expect(world.room.reactions?.find(reaction => reaction.id === 'zia-borne')?.when).toEqual([{ on: 'turns-on', entity: screen.id }]);
    at(world, screen.position[0], 5.9);
    expect(world.submitAnswer(screen.id, 'raquettes')).toBe('accepted');
  });

  it('joué : les bornes G0, G2 et G3 du mur nord allument leur voyant, la première note sa réussite', () => {
    const world = new World(directValides());
    for (const [id, answer] of [['g0', 'interrupteurs'], ['g2', 'tuyaux'], ['g3', 'classifier']] as const) {
      const cabinet = world.room.entities.find(entity => entity.id === `arcade-cabinet-${id}-1-cabinet`)!;
      expect(world.active(`arcade-cabinet-${id}-1-lamp`)).toBe(false);
      at(world, cabinet.position[0], cabinet.position[2] + 0.6);
      expect(world.submitAnswer(cabinet.id, answer)).toBe('accepted');
      for (let i = 0; i < 10; i++) world.step(0, 0, 1 / 30);
      expect(world.active(`arcade-cabinet-${id}-1-lamp`)).toBe(true);
    }
    const reactions = (world as unknown as { reactions?: { memory(id: string): unknown } }).reactions;
    expect(reactions?.memory(successMemory('arcade-cabinet-g0-1-cabinet'))).toBe(true);
  });
});
