import { interlockStart, solveInterlock } from '../src/apps/mini-games/interlock-core';

/** The keys of a shortest game of INTERLOCK: arrows to the axis, R to turn the other way, space to turn. */
export function interlockPath(level: number, seed: number): string[] {
  const { board, state } = interlockStart(level, seed), solution = solveInterlock(board), keys: string[] = [];
  let at: number = state, x = 0, y = 0, way = 1;
  for (let next = solution.hint(at); next; next = solution.hint(at)) {
    const [axis, direction] = next, toX = axis % 4, toY = Math.floor(axis / 4);
    for (; x !== toX; x += Math.sign(toX - x)) keys.push(toX > x ? 'ArrowRight' : 'ArrowLeft');
    for (; y !== toY; y += Math.sign(toY - y)) keys.push(toY > y ? 'ArrowDown' : 'ArrowUp');
    if (direction !== way) { keys.push('r'); way = direction; }
    keys.push('Space');
    at = board.move(at, axis, direction);
  }
  return keys;
}
