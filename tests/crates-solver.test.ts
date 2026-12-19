// MJ-8 (docs/86): every « Caisses » board can be solved, mirrored or not (breadth first search).
import { expect, it } from 'vitest';
import { CRATE_BOARDS, board, push, type CratesState } from '../src/apps/mini-games/crates';

/** Fewest moves to solve a board (breadth first over probe and crates), or -1. */
function solve(start: CratesState) {
  const key = (s: CratesState) => `${s.at}|${[...s.crates].sort((a, b) => a - b).join(',')}`;
  let frontier = [start];
  const seen = new Set([key(start)]);
  for (let depth = 1; depth < 200 && frontier.length; depth++) {
    const next: CratesState[] = [];
    for (const s of frontier) for (const d of [1, -1, s.cols, -s.cols]) {
      const t = { ...s, crates: [...s.crates], undo: [] };
      push(t, d);
      if (t.at === s.at) continue;
      if (t.phase === 'won') return depth;
      const k = key(t);
      if (!seen.has(k)) { seen.add(k); next.push(t); }
    }
    frontier = next;
  }
  return -1;
}

it('Caisses : chaque plateau a une solution, en miroir aussi', () => {
  const out = CRATE_BOARDS.map(level => level.map(rows => [solve(board(rows)), solve(board(rows, true))]));

  for (const level of out) for (const [a, b] of level) { expect(a).toBeGreaterThan(0); expect(b).toBe(a); }
// Six levels per game since JEUX-1 (docs/115): the search over every board, mirrored too, takes
// about 5 s on a CI runner, the default limit. The search is the check itself: it gets room.
}, 30_000);
