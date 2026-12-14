import { describe, expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { successMemory } from '../src/content/puzzle-rewards';
import { at, direct } from './complexe-kit';

// Complexe, the crash test map (docs/90 CF-3): one test file per part of the map, as the map itself.
describe('Complexe, les mini-jeux', () => {
  it('joué : la borne d’arcade du mur sud propose tous les mini-jeux, ZIA félicite (MJ-1 à MJ-3)', () => {
    const world = new World(direct());
    const screen = world.room.entities.find(entity => entity.id === 'arcade-cabinet-1-cabinet')!;
    expect(screen.label).toBe('Borne d’arcade');
    const grid = screen.mechanism?.type === 'terminal' ? screen.mechanism.grid : undefined;
    expect(grid).toMatchObject({ game: 'paddle', window: { frame: 'arcade', size: 'large' } });
    expect(grid?.choice).toHaveLength(18);
    expect(world.room.reactions?.find(reaction => reaction.id === 'zia-borne')?.when).toEqual([{ on: 'turns-on', entity: screen.id }]);
    at(world, screen.position[0], 5.9);
    expect(world.submitAnswer(screen.id, 'raquettes')).toBe('accepted');
  });

  it('joué : les écrans Taquin, Interrupteurs et Tuyaux de l’accueil allument leur voyant (E-7a, E-7b, E-8)', () => {
    const world = new World(direct());
    const screen = world.room.entities.find(entity => entity.id === 'puzzle-pipes-1-screen')!;
    expect(screen.mechanism?.type === 'terminal' && screen.mechanism.grid).toEqual({ game: 'pipes', size: 4, seed: 4127 });
    for (const [game, x, answer] of [['pipes', 7.4, 'tuyaux'], ['lights', 6.5, 'interrupteurs'], ['sliding', 5.6, 'taquin']] as const) {
      expect(world.active(`puzzle-${game}-1-lamp`)).toBe(false);
      at(world, x, 0.75);
      expect(world.submitAnswer(`puzzle-${game}-1-screen`, answer)).toBe('accepted');
      for (let i = 0; i < 10; i++) world.step(0, 0, 1 / 30);
      expect(world.active(`puzzle-${game}-1-lamp`)).toBe(true);
    }
    const reactions = (world as unknown as { reactions?: { memory(id: string): unknown } }).reactions;
    expect(reactions?.memory(successMemory('puzzle-sliding-1-screen'))).toBe(true);
    expect(world.room.memories?.find(memory => memory.id === successMemory('puzzle-sliding-1-screen'))?.label).toBe('Réussi : Écran Taquin');
  });
});
