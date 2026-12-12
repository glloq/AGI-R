import { describe, expect, it } from 'vitest';
import { EAST, NORTH, WEST, pipeFlow, pipePuzzle, pipeSolution, pipesSolved, turnTile, turned } from '../src/content/grid-games';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { insertPrefab } from '../src/content/prefabs';
import { equipmentOf } from '../src/content/equipment';

describe('mini-jeu « Tuyaux » (lot E-7a)', () => {
  it('tourner une tuile : un quart dans le sens des aiguilles d’une montre', () => {
    expect(turned(NORTH)).toBe(EAST);
    expect(turned(WEST)).toBe(NORTH);
    expect(turned(NORTH | EAST, 4)).toBe(NORTH | EAST);
  });

  it('chaque tirage est résoluble, jamais déjà résolu, et le même pour une même graine', () => {
    for (const size of [3, 4, 5, 6]) for (let seed = 0; seed < 150; seed++) {
      const solution = pipeSolution(size, seed);
      const puzzle = pipePuzzle(size, seed);
      expect(pipesSolved(solution), `${size}/${seed}`).toBe(true);
      expect(pipesSolved(puzzle), `${size}/${seed}`).toBe(false);
      // Each tile of the puzzle is a turn of the solution's.
      puzzle.tiles.forEach((tile, cell) => expect([0, 1, 2, 3].some(q => turned(tile, q) === solution.tiles[cell])).toBe(true));
      expect(pipePuzzle(size, seed)).toEqual(puzzle);
    }
  });

  it('l’eau coule de l’entrée ; la tourner jusqu’à la solution la fait sortir', () => {
    const solution = pipeSolution(4, 7);
    let grid = pipePuzzle(4, 7);
    grid.tiles.forEach((tile, cell) => {
      let q = 0;
      while (turned(tile, q) !== solution.tiles[cell] && q < 4) q++;
      for (let i = 0; i < q; i++) grid = turnTile(grid, cell);
    });
    expect(pipeFlow(grid).out).toBe(true);
    expect(pipeFlow(grid).wet.has(grid.entry * 4)).toBe(true);
  });

  it('la carte pose un écran à grille et son voyant, listés « Tuyaux 4 × 4 »', () => {
    const room = insertPrefab(roomSchema.parse(createClosedRoom('t', 'T', { width: 6, depth: 6, height: 3 })), 'puzzle-pipes', [0, 0, 0]);
    const screen = room.entities.find(entity => entity.id.endsWith('-screen'))!;
    expect(screen.mechanism?.type === 'terminal' && screen.mechanism.grid).toEqual({ game: 'pipes', size: 4, seed: 4127 });
    expect(room.links.some(link => link.from === screen.id && link.to.endsWith('-lamp'))).toBe(true);
    expect(equipmentOf(room, 'puzzle').map(item => item.detail)).toContain('Tuyaux 4 × 4');
  });
});
