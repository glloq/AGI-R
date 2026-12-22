import { factoryRound, simulate } from '../src/content/factory-flow';
import { factoryGame } from '../src/apps/mini-games/factory-flow';
import { factoryPath, syncPath } from './production-paths';
import { pulse, syncRound } from '../src/content/synchronizer';
import { synchronizerGame } from '../src/apps/mini-games/synchronizer';
import { expect, it } from 'vitest';
import { NO_INPUT, type ArcadeGame, type ArcadeState } from '../src/apps/mini-games/arcade';
import { microcodeGame } from '../src/apps/mini-games/microcode';
import { execute, microRound, type Op } from '../src/content/microcode';

function press<S extends ArcadeState>(game: ArcadeGame<S>, state: S, key: string) {
  game.step(state, { ...NO_INPUT, pressed: new Set([key.toLowerCase()]) }, 0);
}
function tap<S extends ArcadeState>(game: ArcadeGame<S>, state: S, x: number, y: number) {
  game.step(state, { ...NO_INPUT, taps: [{ x, y }] }, 0);
}

const keys = { F: 'ArrowUp', L: 'ArrowLeft', R: 'ArrowRight', B: 'b' };
for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('Microcode · témoin, collisions, limites et exécution au niveau ' + level, () => {
    const fallback = microRound(level, 7, true);
    expect(execute(fallback.round, fallback.witness).won).toBe(true);
    for (let seed = 1; seed <= 128; seed++) {
      const { round, witness } = microRound(level, seed);
      expect(microRound(level, seed)).toEqual({ round, witness });
      expect(witness).toHaveLength(round.limit);
      expect(witness.includes('B')).toBe(round.burst);
      expect(execute(round, witness).won).toBe(true);
      expect(execute(round, [...witness, 'F']).error).toBe('Mémoire pleine');
      expect(execute({ ...round, start: { cell: 0, direction: 2 } }, ['F']).error).toContain('Obstacle');
      const s = microcodeGame.init(level, seed);
      s.phase = 'play';
      for (const op of witness) press(microcodeGame, s, keys[op]);
      for (let i = 0; i < (seed % 2 ? witness.length : 1); i++) press(microcodeGame, s, seed % 2 ? 's' : 'Enter');
      expect(s.phase).toBe('won');
    }
    const s = microcodeGame.init(level, 4);
    s.phase = 'play';
    tap(microcodeGame, s, 394, 110);
    for (let i = 0; i < 3; i++) tap(microcodeGame, s, 310, 266);
    expect(s.phase).toBe('lost');
    const touch = microcodeGame.init(level, 4);
    touch.phase = 'play';
    for (const op of microRound(level, 4).witness) {
      const index = (['F', 'L', 'R', 'B'] as Op[]).indexOf(op);
      tap(microcodeGame, touch, 305 + index % 2 * 104, 111 + Math.floor(index / 2) * 52);
    }
    tap(microcodeGame, touch, 310, 266);
    expect(touch.phase).toBe('won');
  });
}

for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('Synchronizer · phases, cycle et témoin au niveau ' + level, () => {
    for (let seed = 1; seed <= 128; seed++) {
      const s = synchronizerGame.init(level, seed);
      s.phase = 'play';
      const r = s.train;
      expect(r).toEqual(syncRound(level, seed));
      expect(r.cycle).toBeLessThanOrEqual(60);
      expect(r.periods.every((p, i) => r.cycle % p === 0 && !pulse(r, i, r.target))).toBe(true);
      let row = 0;
      for (const k of syncPath(level, seed)) {
        if (seed % 2) press(synchronizerGame, s, k);
        else if (k === 'ArrowDown') row++;
        else if (k === 'Enter') tap(synchronizerGame, s, 390, 320);
        else tap(synchronizerGame, s, k === 'ArrowRight' ? 450 : 390, 80 + 55 * row);
      }
      expect(s.phase).toBe('won');
      expect(r.periods.every((p, i) => r.phases[i] === r.target % p && pulse(r, i, r.target + r.cycle))).toBe(true);
    }
    const s = synchronizerGame.init(level, 11);
    s.phase = 'play';
    for (let i = 0; i < 3; i++) press(synchronizerGame, s, 'Enter');
    expect(s.phase).toBe('lost');
  });
}

for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('Factory Flow · quotas, coût, blocages et témoins au niveau ' + level, () => {
    for (let seed = 1; seed <= 128; seed++) {
      const { round, witness } = factoryRound(level, seed);
      expect(factoryRound(level, seed)).toEqual({ round, witness });
      const s = factoryGame.init(level, seed);
      s.phase = 'play';
      const target = { error: '', delivered: round.lots * round.docks.length };
      expect(simulate(round, round.docks, s.waits).error).toContain('Bouchon');
      expect(simulate(round, s.routes, witness).error).toContain('Quai');
      expect(simulate({ ...round, budget: 0 }, round.docks, witness).error).toContain('Coût');
      expect(simulate(round, round.docks, witness)).toEqual(target);
      expect(simulate(round, round.docks, [witness[1]!, witness[0]!, ...witness.slice(2)])).toEqual(target);
      let row = 0;
      for (const k of factoryPath(level, seed)) {
        if (seed % 2) press(factoryGame, s, k);
        else if (k === 'ArrowDown') row++;
        else if (k === 'Enter') tap(factoryGame, s, 390, 320);
        else tap(factoryGame, s, k === 'q' ? 101 : 182, 100 + 47 * row);
      }
      expect(s.phase).toBe('won');
    }
    const s = factoryGame.init(level, 7);
    s.phase = 'play';
    for (let i = 0; i < 3; i++) press(factoryGame, s, 'Enter');
    expect(s.phase).toBe('lost');
  });
}
