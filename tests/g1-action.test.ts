import { expect, it } from 'vitest';
import { NO_INPUT, run, type ArcadeGame, type ArcadeState } from '../src/apps/mini-games/arcade';
import { laneGame, shooterGame } from '../src/apps/mini-games/shooter';
import { bricksGame } from '../src/apps/mini-games/bricks';
import { snakeGame } from '../src/apps/mini-games/snake';
import { dodgeGame } from '../src/apps/mini-games/dodge';
import { paletteOf } from '../src/apps/mini-games/stage';
import { PROFILES } from '../src/content/mini-game-generations';

for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('G1 · Tir au clavier et au toucher, niveau ' + level, () => {
    const s = laneGame.init(level, 19);
    s.phase = 'play';
    run(laneGame, s, state => {
      const drone = state.drones.find(d => Math.abs(d.x - 240) <= 12);
      return drone ? { ...NO_INPUT, pressed: new Set([String(1 + (drone.y - 40) / 62), ' ']) } : NO_INPUT;
    }, 90);
    expect(s.phase).toBe('won');
    const legacy = shooterGame.init(level, 19), touch = laneGame.init(level, 19);
    legacy.phase = touch.phase = 'play';
    for (let i = 0; i < 3000 && legacy.phase === 'play'; i++) {
      const input = { ...NO_INPUT, taps: legacy.drones.filter(d => d.x > 30 && d.x < 450).map(({ x, y }) => ({ x, y })) };
      shooterGame.step(legacy, input, 1 / 30);
      laneGame.step(touch, input, 1 / 30);
      expect(touch.drones).toEqual(legacy.drones);
    }
    expect([legacy.phase, touch.phase, touch.hits]).toEqual(['won', 'won', legacy.hits]);
  });
  it('G1 · tracé natif et historique sans mutation, niveau ' + level, () => {
    function verify<S extends ArcadeState>(game: ArcadeGame<S>, legacyDraw: ArcadeGame<S>['draw'] = game.draw) {
      const state = game.init(level, 31);
      state.phase = 'play';
      const snapshot = JSON.stringify(state);
      const render = (modern: boolean) => {
        const trace: string[] = [];
        const g = new Proxy({} as CanvasRenderingContext2D, { get: (_, name) => (...args: number[]) => trace.push(String(name) + args.join(',')) });
        (modern ? game.draw : legacyDraw)(g, state, modern ? paletteOf(PROFILES.g1, 'g1') : paletteOf(undefined));
        return trace;
      };
      expect(render(true)).not.toEqual(render(false));
      expect(JSON.stringify(state)).toBe(snapshot);
    }
    verify(bricksGame); verify(snakeGame); verify(dodgeGame); verify(laneGame, shooterGame.draw);
  });
}
