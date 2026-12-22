import { random } from './grid-games';

export function mirrors(level: number, seed: number) {
  const next = random(seed);
  const solution = new Map<number, boolean>();
  let row = 2;
  for (let x = 0; x < level; x++) {
    const dest = (row + 1 + Math.floor(next() * 4)) % 5;
    solution.set(row * 6 + x, dest > row);
    solution.set(dest * 6 + x, dest > row);
    row = dest;
  }
  // At higher levels add mirrors off the witness path. Keep the first
  // column free of decoys so the inverted first mirror always misses.
  const used = new Set(trace(solution, row).points.map(p => p[1]! * 6 + p[0]!));
  const free = Array.from({ length: 30 }, (_, i) => i).filter(i => i % 6 && !used.has(i));
  for (let n = 2; n < level && free.length; n++) {
    const [cell] = free.splice(Math.floor(next() * free.length), 1);
    solution.set(cell!, next() > 0.5);
  }
  const tiles = new Map(solution);
  for (const [i, down] of solution) if (i === 12 || (used.has(i) && next() < 0.6)) tiles.set(i, !down);
  return { tiles, solution, exit: row };
}

export function trace(tiles: Map<number, boolean>, exit: number) {
  let x = 0, y = 2, dx = 1, dy = 0;
  const points = [[-0.65, y]];
  const seen = new Set<number>();
  while (x >= 0 && x < 6 && y >= 0 && y < 5) {
    const cell = y * 6 + x;
    const key = 4 * cell + [1, -1, 2, -2].indexOf(dx + 2 * dy);
    if (seen.has(key)) return { points, won: false };
    seen.add(key);
    points.push([x, y]);
    const tile = tiles.get(cell);
    if (tile !== undefined) [dx, dy] = tile ? [dy, dx] : [-dy, -dx];
    x += dx;
    y += dy;
  }
  points.push([x - dx * 0.35, y - dy * 0.35]);
  return { points, won: x === 6 && y === exit };
}

export function batch(level: number, seed: number) {
  const next = random(seed);
  const cells = Array.from({ length: 30 }, (_, i) => i);
  const faults = new Map<number, number>();
  for (let i = 0; i < level + 1; i++) {
    const [cell] = cells.splice(Math.floor(next() * cells.length), 1);
    faults.set(cell!, 1 + i % Math.min(level, 3));
  }
  return { faults, right: Array.from({ length: 30 }, () => next() > 0.5) };
}
