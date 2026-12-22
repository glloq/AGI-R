import { expect, it } from 'vitest';
import { batch, mirrors, trace } from './prototypes/circuits';

for (const level of [1, 2, 3, 4, 5, 6]) {
  it('Banc optique et inspection · niveau ' + level, () => {
    for (let seed = 1; seed <= 128; seed++) {
      const board = mirrors(level, seed);
      expect(board).toEqual(mirrors(level, seed));
      expect(trace(board.tiles, board.exit).won).toBe(false);
      expect(trace(board.solution, board.exit).won).toBe(true);
      const lot = batch(level, seed);
      expect(lot).toEqual(batch(level, seed));
      expect(lot.faults.size).toBe(level + 1);
    }
  });
}
