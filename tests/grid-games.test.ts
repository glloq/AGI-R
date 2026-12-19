import { describe, expect, it } from 'vitest';
import { EAST, NORTH, WEST, gridPress, gridPuzzle, gridSolved, lightsSolved, pipeFlow, pipePuzzle, pipeSolution, pipesSolved, slidingSolved, turnTile, turned, type PipeGrid } from '../src/content/grid-games';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { insertPrefab } from '../src/content/prefabs';
import { equipmentOf } from '../src/content/equipment';
import { MINI_GAME_SIZES } from '../src/content/mini-games';

describe('mini-jeu « Tuyaux » (lot E-7a)', () => {
  it('tourner une tuile : un quart dans le sens des aiguilles d’une montre', () => {
    expect(turned(NORTH)).toBe(EAST);
    expect(turned(WEST)).toBe(NORTH);
    expect(turned(NORTH | EAST, 4)).toBe(NORTH | EAST);
  });

  it('chaque tirage est résoluble, jamais déjà résolu, et le même pour une même graine', () => {
    for (const size of MINI_GAME_SIZES) for (let seed = 0; seed < 150; seed++) {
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
    expect(equipmentOf(room, 'minigame').map(item => item.detail)).toContain('Tuyaux 4 × 4');
  });
});

/** The presses that light every switch, by elimination over GF(2); undefined when none does. */
function lightsAnswer(grid: PipeGrid): number[] | undefined {
  const n = grid.size * grid.size;
  const rows = Array.from({ length: n }, (_, light) => {
    const row = new Array<number>(n + 1).fill(0);
    for (let press = 0; press < n; press++) {
      const [px, py, lx, ly] = [press % grid.size, Math.floor(press / grid.size), light % grid.size, Math.floor(light / grid.size)];
      if (Math.abs(px - lx) + Math.abs(py - ly) <= 1) row[press] = 1;
    }
    row[n] = 1 - grid.tiles[light]!;
    return row;
  });
  let pivot = 0;
  const where: number[] = [];
  for (let column = 0; column < n && pivot < n; column++) {
    const found = rows.findIndex((row, index) => index >= pivot && row[column] === 1);
    if (found < 0) continue;
    [rows[pivot], rows[found]] = [rows[found]!, rows[pivot]!];
    rows.forEach((row, index) => { if (index !== pivot && row[column]) for (let k = column; k <= n; k++) row[k]! ^= rows[pivot]![k]!; });
    where[pivot++] = column;
  }
  if (rows.some((row, index) => index >= pivot && row[n])) return undefined;
  return where.flatMap((column, index) => rows[index]![n] ? [column] : []);
}

describe('mini-jeux « Taquin » et « Interrupteurs » (lot E-7b)', () => {
  it('taquin : chaque tirage est un mélange résoluble, jamais déjà en ordre, le même pour une graine', () => {
    for (const size of MINI_GAME_SIZES) for (let seed = 0; seed < 100; seed++) {
      const grid = gridPuzzle('sliding', size, seed);
      expect([...grid.tiles].sort((a, b) => a - b)).toEqual(Array.from({ length: size * size }, (_, i) => i));
      expect(slidingSolved(grid), `${size}/${seed}`).toBe(false);
      // Parity of a 15-puzzle: solvable when the inversions (plus, for an even width, the row of
      // the empty cell counted from the bottom, from 1) are even (odd).
      const numbers = grid.tiles.filter(tile => tile > 0);
      let inversions = 0;
      numbers.forEach((a, i) => numbers.slice(i + 1).forEach(b => { if (a > b) inversions++; }));
      const fromBottom = size - Math.floor(grid.tiles.indexOf(0) / size);
      expect(size % 2 ? inversions % 2 : (inversions + fromBottom) % 2, `${size}/${seed}`).toBe(size % 2 ? 0 : 1);
      expect(gridPuzzle('sliding', size, seed)).toEqual(grid);
    }
  });

  it('taquin : seule une tuile voisine de la case vide glisse', () => {
    const grid = gridPuzzle('sliding', 3, 5);
    const empty = grid.tiles.indexOf(0);
    const far = grid.tiles.findIndex((_, cell) => Math.abs(cell % 3 - empty % 3) + Math.abs(Math.floor(cell / 3) - Math.floor(empty / 3)) > 1);
    expect(gridPress('sliding', grid, far)).toBe(grid);
    const near = empty % 3 > 0 ? empty - 1 : empty + 1;
    const moved = gridPress('sliding', grid, near);
    expect(moved.tiles[empty]).toBe(grid.tiles[near]);
    expect(moved.tiles[near]).toBe(0);
  });

  it('interrupteurs : chaque tirage se résout, jamais déjà allumé, et les bons interrupteurs allument tout', () => {
    for (const size of MINI_GAME_SIZES) for (let seed = 0; seed < 100; seed++) {
      let grid = gridPuzzle('lights', size, seed);
      expect(lightsSolved(grid), `${size}/${seed}`).toBe(false);
      const presses = lightsAnswer(grid);
      expect(presses, `${size}/${seed}`).toBeDefined();
      for (const cell of presses!) grid = gridPress('lights', grid, cell);
      expect(gridSolved('lights', grid), `${size}/${seed}`).toBe(true);
    }
    // A switch changes itself and its neighbours only.
    const lit: PipeGrid = { size: 3, entry: 0, exit: 0, tiles: new Array(9).fill(1) };
    expect(gridPress('lights', lit, 0).tiles).toEqual([0, 0, 1, 0, 1, 1, 1, 1, 1]);
  });

  it('les cartes posent un écran Taquin 3 × 3 et un écran Interrupteurs 3 × 3', () => {
    let room = roomSchema.parse(createClosedRoom('t', 'T', { width: 6, depth: 6, height: 3 }));
    room = insertPrefab(insertPrefab(room, 'puzzle-sliding', [-1, 0, 0]), 'puzzle-lights', [1, 0, 0]);
    expect(roomSchema.safeParse(room).success).toBe(true);
    const details = equipmentOf(room, 'minigame').map(item => item.detail);
    expect(details).toContain('Taquin 3 × 3');
    expect(details).toContain('Interrupteurs 3 × 3');
  });
});
