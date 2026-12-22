import { expect, it } from 'vitest';
import { relayBench } from '../src/content/relay-bench';
import { NO_INPUT } from '../src/apps/mini-games/arcade';
import { relayGame } from '../src/apps/mini-games/relay-bench';
import { relayPath, solutions } from './relay-solver';

for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('Relais · unicité, attente, défaite et victoire au niveau ' + level, () => {
    for (let seed = 1; seed <= 128; seed++) {
      const board = relayBench(level, seed);
      expect(board).toEqual(relayBench(level, seed));
      expect(board.n).toBe(level + 3);
      const valid = solutions(board);
      expect(valid).toHaveLength(1);
      expect(valid[0]).toBeGreaterThan(0);
      const s = relayGame.init(level, seed, { lives: 1 });
      s.phase = 'play';
      expect(relayGame.eventDriven).toBe(true);
      expect(relayGame.step(s, NO_INPUT, 0)).toBe(false);
      relayGame.step(s, { ...NO_INPUT, taps: [{ x: 380, y: 325 }] }, 0);
      expect(s.phase).toBe('lost');
      const game = relayGame.init(level, seed);
      game.phase = 'play';
      for (const k of relayPath(level, seed)) {
        relayGame.step(game, { ...NO_INPUT, pressed: new Set([k === 'Space' ? ' ' : k.toLowerCase()]) }, 0);
      }
      expect(game.phase).toBe('won');
      expect(game.errors).toBe(0);
      expect(relayGame.step(game, { ...NO_INPUT, pressed: new Set(['enter']) }, 0)).toBe(false);
    }
  });
}
