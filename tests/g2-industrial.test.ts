import { expect, it } from 'vitest';
import { NO_INPUT, run, type ArcadeGame, type ArcadeState } from '../src/apps/mini-games/arcade';
import { cratesGame } from '../src/apps/mini-games/crates';
import { detectorGame } from '../src/apps/mini-games/detector';
import { tunnelGame } from '../src/apps/mini-games/tunnel';
import { crossingGame } from '../src/apps/mini-games/crossing';
import { rhythmGame } from '../src/apps/mini-games/rhythm';
import { paletteOf } from '../src/apps/mini-games/stage';
import { PROFILES } from '../src/content/mini-game-generations';

for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('G2 · tracé natif et historique sans mutation, niveau ' + level, () => {
    function verify<S extends ArcadeState>(game: ArcadeGame<S>, legacyDraw: ArcadeGame<S>['draw'] = game.draw) {
      const state = game.init(level, 31);
      state.phase = 'play';
      const snapshot = JSON.stringify(state);
      const render = (modern: boolean) => {
        const trace: string[] = [];
        const g = new Proxy({} as CanvasRenderingContext2D, { get: (_, name) => (...args: number[]) => trace.push(String(name) + args.join(',')) });
        (modern ? game.draw : legacyDraw)(g, state, modern ? paletteOf(PROFILES.g2, 'g2') : paletteOf(undefined));
        return trace;
      };
      expect(render(true)).not.toEqual(render(false));
      expect(JSON.stringify(state)).toBe(snapshot);
    }
    verify(cratesGame);
    verify(detectorGame);
    verify(tunnelGame);
    verify(crossingGame);
    verify(rhythmGame);
  });
  it('G2 · traversée au clavier et rythme tactile, niveau ' + level, () => {
    const road = crossingGame.init(level, 19);
    road.phase = 'play';
    run(crossingGame, road, () => ({ ...NO_INPUT, pressed: new Set(['arrowup']) }), 10);
    expect(road.phase).toBe('won');
    const beat = rhythmGame.init(level, 19);
    beat.phase = 'play';
    run(rhythmGame, beat, s => ({ ...NO_INPUT, taps: s.notes.filter(n => Math.abs(n.y - 300) < 10).map(n => ({ x: 130 + n.lane * 110, y: 300 })) }), 120);
    expect(beat.phase).toBe('won');
  });
}
