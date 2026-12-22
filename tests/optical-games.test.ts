import { expect, it } from 'vitest';
import { NO_INPUT, type ArcadeGame, type ArcadeState } from '../src/apps/mini-games/arcade';
import { beamsGame } from '../src/apps/mini-games/beams';
import { inspectionGame } from '../src/apps/mini-games/inspection-cms';
import { batch, mirrors, trace } from '../src/content/optical-board';
import { targets, opticalPath } from './optical-paths';

for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('Optique · solutions, commandes et attente au niveau ' + level, () => {
    for (let seed = 1; seed <= 128; seed++) {
      const board = mirrors(level + 2, seed);
      expect(board).toEqual(mirrors(level + 2, seed));
      expect(trace(board.tiles, board.exit).won).toBe(false);
      expect(trace(board.solution, board.exit).won).toBe(true);
      const lot = batch(level + 2, seed);
      expect(lot).toEqual(batch(level + 2, seed));
      expect(lot.faults.size).toBe(level + 3);
      function verify<S extends ArcadeState>(game: ArcadeGame<S>, name: string) {
        const touch = game.init(level, seed), keyboard = game.init(level, seed);
        touch.phase = keyboard.phase = 'play';
        expect(game.eventDriven).toBe(true);
        expect(game.step(touch, NO_INPUT, 0)).toBe(false);
        for (const cell of targets(name, level, seed)) {
          if (String(touch.phase) === 'won') break;
          game.step(touch, { ...NO_INPUT, taps: [{ x: 80 + cell % 6 * 64, y: 52 + Math.floor(cell / 6) * 64 }] }, 0);
        }
        for (const key of opticalPath(name, level, seed)) {
          if (String(keyboard.phase) === 'won') break;
          game.step(keyboard, { ...NO_INPUT, pressed: new Set([key.toLowerCase()]) }, 0);
        }
        expect(touch.phase).toBe('won');
        expect(keyboard).toEqual(touch);
      }
      verify(beamsGame, 'beams');
      verify(inspectionGame, 'inspection-cms');
    }
  });
}

it('CMS · une erreur sur puce conforme en partie stricte', () => {
  const s = inspectionGame.init(1, 19, { lives: 1 });
  s.phase = 'play';
  s.cursor = s.lot.right.findIndex((_, i) => !s.lot.faults.has(i));
  inspectionGame.step(s, { ...NO_INPUT, pressed: new Set(['enter']) }, 0);
  expect(s.phase).toBe('lost');
});
