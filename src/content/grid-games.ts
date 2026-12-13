/*
 * Lot E-7a (docs/73, greg answers 420–422): mini-games seen from above, played on a grid. First
 * game, « Tuyaux »: tiles to turn until the water goes from the entry (left) to the exit (right).
 * Pure functions: the game panel, the Studio sheet and the tests share them.
 */

/** Openings of a tile: north 1, east 2, south 4, west 8. */
export type Openings = number;
export const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;

export interface PipeGrid {
  readonly size: number;
  /** Row of the entry on the west side, of the exit on the east side. */
  readonly entry: number;
  readonly exit: number;
  /** Openings of each tile, row by row (`row * size + column`). */
  readonly tiles: readonly Openings[];
}

/** A small seeded random (mulberry32): the same seed always draws the same grid. */
export function random(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The tile turned a quarter clockwise. */
export const turned = (tile: Openings, quarters = 1): Openings => {
  let value = tile;
  for (let i = 0; i < ((quarters % 4) + 4) % 4; i++) value = ((value << 1) | (value >> 3)) & 15;
  return value;
};

const STEPS: readonly [Openings, number, number, Openings][] = [[NORTH, 0, -1, SOUTH], [EAST, 1, 0, WEST], [SOUTH, 0, 1, NORTH], [WEST, -1, 0, EAST]];

/**
 * The solved grid of a seed: a random path from the entry to the exit, other tiles straight or
 * bent (decoys). Each tile is then turned at random: `scrambled`.
 */
export function pipeSolution(size: number, seed: number): PipeGrid {
  const next = random(seed);
  const entry = Math.floor(next() * size), exit = Math.floor(next() * size);
  // A random walk without crossing itself, by depth first search (shuffled neighbours).
  const seen = new Set<number>();
  const path: number[] = [];
  const walk = (cell: number): boolean => {
    seen.add(cell);
    path.push(cell);
    const x = cell % size, y = Math.floor(cell / size);
    if (x === size - 1 && y === exit) return true;
    // Fisher–Yates with the seeded random: the same order in every engine (a random comparator
    // given to sort() is not, and the Studio preview and the game must draw the same grid).
    const options = [...STEPS];
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [options[i], options[j]] = [options[j]!, options[i]!];
    }
    for (const [, dx, dy] of options) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const other = ny * size + nx;
      if (!seen.has(other) && walk(other)) return true;
    }
    path.pop();
    return false;
  };
  walk(entry * size);
  const tiles = new Array<Openings>(size * size).fill(0);
  path.forEach((cell, index) => {
    const x = cell % size, y = Math.floor(cell / size);
    const link = (other: number | undefined, fallback: Openings) => {
      if (other === undefined) return fallback;
      const ox = other % size, oy = Math.floor(other / size);
      return STEPS.find(([, dx, dy]) => x + dx === ox && y + dy === oy)![0];
    };
    tiles[cell] = link(path[index - 1], WEST) | link(path[index + 1], EAST);
  });
  // Decoys: straight or bent tiles off the path.
  for (let cell = 0; cell < tiles.length; cell++) if (!tiles[cell]) tiles[cell] = turned(next() < 0.5 ? NORTH | SOUTH : NORTH | EAST, Math.floor(next() * 4));
  return { size, entry, exit, tiles };
}

/** The grid as the player first sees it: each tile turned at random, never already solved. */
export function pipePuzzle(size: number, seed: number): PipeGrid {
  const solution = pipeSolution(size, seed);
  const next = random(seed ^ 0x5bd1e995);
  for (let attempt = 0; ; attempt++) {
    const tiles = solution.tiles.map(tile => turned(tile, Math.floor(next() * 4)));
    const grid = { ...solution, tiles };
    if (!pipesSolved(grid) || attempt > 8) return pipesSolved(grid) ? { ...grid, tiles: tiles.map((tile, index) => index === 0 ? turned(tile) : tile) } : grid;
  }
}

/** The tiles the water reaches from the entry (for the drawing), and whether it gets out. */
export function pipeFlow(grid: PipeGrid): { readonly wet: ReadonlySet<number>; readonly out: boolean } {
  const { size, tiles } = grid;
  const wet = new Set<number>();
  const start = grid.entry * size;
  if (!(tiles[start]! & WEST)) return { wet, out: false };
  const queue = [start];
  wet.add(start);
  let out = false;
  while (queue.length) {
    const cell = queue.shift()!;
    const x = cell % size, y = Math.floor(cell / size);
    if (x === size - 1 && y === grid.exit && tiles[cell]! & EAST) out = true;
    for (const [side, dx, dy, back] of STEPS) {
      if (!(tiles[cell]! & side)) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const other = ny * size + nx;
      if (wet.has(other) || !(tiles[other]! & back)) continue;
      wet.add(other);
      queue.push(other);
    }
  }
  return { wet, out };
}

export const pipesSolved = (grid: PipeGrid) => pipeFlow(grid).out;

/** The grid with one tile turned a quarter clockwise. */
export const turnTile = (grid: PipeGrid, cell: number): PipeGrid => ({ ...grid, tiles: grid.tiles.map((tile, index) => index === cell ? turned(tile) : tile) });

/*
 * Lot E-7b: two more games on the same grid (answer 420).
 * « Taquin »: numbered tiles slide into the empty cell, to put them back in order (empty last).
 * « Interrupteurs »: a switch toggles its light and its four neighbours; light them all.
 * Both are scrambled from the solved board by legal moves only: always solvable.
 */
export type GridGameId = 'pipes' | 'sliding' | 'lights';

/** What the panel, the sheet and the list say of each game. */
export const GRID_GAMES: Record<GridGameId, { readonly label: string; readonly hint: string; readonly done: string; readonly rule: string }> = {
  pipes: { label: 'Tuyaux', hint: 'Tourner : clic, ou flèches puis Espace. Relier l’entrée bleue à la sortie.', done: 'Réussi : l’eau passe.', rule: 'Tourner les tuiles pour relier l’entrée à la sortie' },
  sliding: { label: 'Taquin', hint: 'Glisser : clic sur une tuile voisine de la case vide, ou flèches puis Espace. Remettre les nombres dans l’ordre.', done: 'Réussi : tout est en ordre.', rule: 'Faire glisser les tuiles pour remettre les nombres dans l’ordre' },
  lights: { label: 'Interrupteurs', hint: 'Basculer : clic, ou flèches puis Espace. Chaque interrupteur change aussi ses voisins. Tout allumer.', done: 'Réussi : tout est allumé.', rule: 'Basculer les interrupteurs (chacun change aussi ses voisins) pour tout allumer' },
};

const neighbours = (size: number, cell: number) => {
  const x = cell % size, y = Math.floor(cell / size);
  return STEPS.map(([, dx, dy]) => [x + dx, y + dy] as const)
    .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < size && ny < size)
    .map(([nx, ny]) => ny * size + nx);
};

/** Taquin: 1 … n² − 1 in reading order, the empty cell (0) last. */
export const slidingSolved = (grid: PipeGrid) => grid.tiles.every((tile, index) => tile === (index === grid.tiles.length - 1 ? 0 : index + 1));

/** The tile at `cell` slid into the empty cell next to it; the same grid when it is not next to it. */
export function slideTile(grid: PipeGrid, cell: number): PipeGrid {
  const empty = grid.tiles.indexOf(0);
  if (!neighbours(grid.size, empty).includes(cell)) return grid;
  const tiles = [...grid.tiles];
  [tiles[empty], tiles[cell]] = [tiles[cell]!, 0];
  return { ...grid, tiles };
}

export function slidingPuzzle(size: number, seed: number): PipeGrid {
  const next = random(seed);
  let grid: PipeGrid = { size, entry: 0, exit: 0, tiles: Array.from({ length: size * size }, (_, index) => index === size * size - 1 ? 0 : index + 1) };
  let previous = -1;
  // Random slides, never straight back: far enough from the order, always solvable.
  for (let moves = 0; moves < size * size * 12 || slidingSolved(grid); moves++) {
    const empty = grid.tiles.indexOf(0);
    const options = neighbours(size, empty).filter(cell => cell !== previous);
    const cell = options[Math.floor(next() * options.length)]!;
    previous = empty;
    grid = slideTile(grid, cell);
  }
  return grid;
}

/** Interrupteurs: 1 = lit. */
export const lightsSolved = (grid: PipeGrid) => grid.tiles.every(tile => tile === 1);

/** The switch at `cell` toggles its light and its neighbours'. */
export function pressSwitch(grid: PipeGrid, cell: number): PipeGrid {
  const changed = new Set([cell, ...neighbours(grid.size, cell)]);
  return { ...grid, tiles: grid.tiles.map((tile, index) => changed.has(index) ? 1 - tile : tile) };
}

export function lightsPuzzle(size: number, seed: number): PipeGrid {
  const next = random(seed);
  let grid: PipeGrid = { size, entry: 0, exit: 0, tiles: new Array<number>(size * size).fill(1) };
  // A few presses from « all lit » (as many to undo): the fewer, the friendlier for a small robot.
  const presses = new Set<number>();
  while (presses.size < Math.min(size + 1, size * size)) presses.add(Math.floor(next() * size * size));
  for (const cell of presses) grid = pressSwitch(grid, cell);
  return lightsSolved(grid) ? pressSwitch(grid, 0) : grid;
}

/** The board of a game as the player first sees it. */
export const gridPuzzle = (game: GridGameId, size: number, seed: number): PipeGrid =>
  game === 'sliding' ? slidingPuzzle(size, seed) : game === 'lights' ? lightsPuzzle(size, seed) : pipePuzzle(size, seed);

/** The board after the player acts on `cell`. */
export const gridPress = (game: GridGameId, grid: PipeGrid, cell: number): PipeGrid =>
  game === 'sliding' ? slideTile(grid, cell) : game === 'lights' ? pressSwitch(grid, cell) : turnTile(grid, cell);

export const gridSolved = (game: GridGameId, grid: PipeGrid): boolean =>
  game === 'sliding' ? slidingSolved(grid) : game === 'lights' ? lightsSolved(grid) : pipesSolved(grid);
