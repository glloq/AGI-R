import { expect, it } from 'vitest';
import { NO_INPUT, type ArcadeGame, type ArcadeState } from '../src/apps/mini-games/arcade';
import { blackBoxGame } from '../src/apps/mini-games/black-box';
import { faultFinderGame } from '../src/apps/mini-games/fault-finder';
import { blackPath, faultPath } from './diagnostic-paths';

function play<S extends ArcadeState>(game: ArcadeGame<S>, state: S, keys: string[]) {
  state.phase = 'play';
  for (const key of keys) game.step(state, { ...NO_INPUT, pressed: new Set([key === 'Space' ? ' ' : key.toLowerCase()]) }, 0);
  return state.phase as string;
}

for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('Black Box · toutes les règles au niveau ' + level, () => {
    for (let seed = 1; seed <= 32; seed++) {
      const state = blackBoxGame.init(level, seed);
      expect(state).toEqual(blackBoxGame.init(level, seed));
      const { rules } = state.round;
      expect(new Set(rules.map(r => r.table)).size).toBe(rules.length);
      for (const target of rules.keys()) {
        const s = structuredClone(state);
        s.round.target = target;
        expect(play(blackBoxGame, s, blackPath(s.round))).toBe('won');
        expect(s.log.length - 1).toBeLessThanOrEqual(s.round.budget);
        const wrong = structuredClone(state);
        wrong.round.target = target;
        expect(play(blackBoxGame, wrong, target ? ['Space'] : ['ArrowDown', 'Space'])).toBe('lost');
      }
    }
  });
  it('Fault Finder · chaque panne au niveau ' + level, () => {
    for (let seed = 1; seed <= 32; seed++) {
      const state = faultFinderGame.init(level, seed);
      expect(state).toEqual(faultFinderGame.init(level, seed));
      for (let fault = 0; fault < state.round.count; fault++) {
        const s = structuredClone(state);
        s.round.fault = fault;
        expect(play(faultFinderGame, s, faultPath(s.round))).toBe('won');
        expect(s.probes.length).toBeLessThanOrEqual(s.round.budget);
        const wrong = structuredClone(state);
        wrong.round.fault = fault;
        expect(play(faultFinderGame, wrong, fault ? ['Space'] : ['ArrowRight', 'Space'])).toBe('lost');
      }
    }
  });
}

it('Sondes et mesures au pointeur · succès, doublons gratuits, budgets bornés', () => {
  for (const level of [-1, 0, 1, 2, 3, 4]) {
    const b = blackBoxGame.init(level, 4);
    b.phase = 'play';
    const touch = (x: number, y: number) => ({ ...NO_INPUT, taps: [{ x, y }] });
    const box = (x: number, y: number) => blackBoxGame.step(b, touch(x, y), 0);
    box(369, 60);
    const probes = b.log.length;
    box(369, 60);
    expect(b.log).toHaveLength(probes);
    box(33, 60);
    expect(b.input).toBe(1 << (b.round.count - 1));
    box(100, 148 + b.round.target * 32);
    box(360, 300);
    expect(b.phase).toBe('won');
    const f = faultFinderGame.init(level, 4);
    f.phase = 'play';
    const panel = (x: number, y: number) => faultFinderGame.step(f, touch(x, y), 0);
    for (let i = 0; i < 4; i++) {
      panel(60 + i * 115, 75);
      panel(100, 320);
      panel(100, 320);
    }
    expect(f.probes).toHaveLength(Math.min(4, f.round.budget));
    const row = Math.floor(f.round.fault / 4), col = f.round.fault % 4;
    panel(60 + (row % 2 ? 3 - col : col) * 115, 75 + row * 53);
    panel(350, 320);
    expect(f.phase).toBe('won');
  }
});
