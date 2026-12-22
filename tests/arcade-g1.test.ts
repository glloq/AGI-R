import { expect, it } from 'vitest';
import { NO_INPUT, run } from '../src/apps/mini-games/arcade';
import { pairsGame } from '../src/apps/mini-games/pairs';
import { sequenceGame, SEQUENCE_NOTES } from '../src/apps/mini-games/sequence';
import { sightGame, targetGame } from '../src/apps/mini-games/target';
import { paletteOf } from '../src/apps/mini-games/stage';
import { PROFILES } from '../src/content/mini-game-generations';

it('Paires G1 · 15 silhouettes et motifs distincts sans la couleur', () => {
  const state = pairsGame.init(4, 19);
  state.phase = 'play';
  state.cursor = -1;
  state.open = [0];
  const shapes = new Set<string>();
  for (let kind = 0; kind < 15; kind++) {
    const calls: number[][] = [];
    state.kinds[0] = kind;
    const g = { fillRect: (...rect: number[]) => { calls.push(rect); } } satisfies Pick<CanvasRenderingContext2D, 'fillRect'>;
    pairsGame.draw(g as CanvasRenderingContext2D, state, paletteOf(PROFILES.g1, 'g1'));
    shapes.add(JSON.stringify(calls));
  }
  expect(shapes.size).toBe(15);
});

for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('G1 · témoins, notes et commandes au niveau ' + level, () => {
    const cards = pairsGame.init(level, 19);
    cards.phase = 'play';
    for (let k = 0; k < cards.kinds.length / 2; k++) {
      for (const i of [cards.kinds.indexOf(k), cards.kinds.lastIndexOf(k)]) {
        const x = 10 + (i % cards.cols + 0.5) * 460 / cards.cols;
        const y = 10 + (Math.floor(i / cards.cols) + 0.5) * 340 / cards.rows;
        pairsGame.step(cards, { ...NO_INPUT, taps: [{ x, y }] }, 0);
      }
    }
    expect(cards.phase).toBe('won');
    const s = sequenceGame.init(level, 19);
    s.phase = 'play';
    for (let length = 1; length <= s.code.length; length++) {
      const notes: number[] = [];
      let last = sequenceGame.voice!(s); // The last player press can still be sounding.
      for (let i = 0; i < 500 && s.showing; i++) {
        sequenceGame.step(s, NO_INPUT, 1 / 30);
        const note = sequenceGame.voice!(s);
        if (note && !last) notes.push(note);
        last = note;
      }
      expect(notes).toEqual(s.code.slice(0, length).map(pad => SEQUENCE_NOTES[pad]));
      for (const pad of s.code.slice(0, length)) {
        const tap = { x: pad % 2 ? 320 : 160, y: pad < 2 ? 100 : 260 };
        sequenceGame.step(s, { ...NO_INPUT, taps: [tap] }, 0);
      }
    }
    expect(s.phase).toBe('won');
    const original = targetGame.init(level, 19), sight = sightGame.init(level, 19);
    original.phase = sight.phase = 'play';
    for (let i = 0; i < 900 && original.phase === 'play'; i++) {
      const input = { ...NO_INPUT, taps: original.targets.map(({ x, y }) => ({ x, y })) };
      targetGame.step(original, input, 1 / 30);
      sightGame.step(sight, input, 1 / 30);
      expect(sight.targets).toEqual(original.targets);
    }
    expect([original.phase, sight.phase, sight.hits]).toEqual(['won', 'won', original.hits]);
    const keyboard = sightGame.init(level, 19);
    keyboard.phase = 'play';
    for (let tick = 0; tick < 1800 && keyboard.phase === 'play'; tick++) run(sightGame, keyboard, state => {
      const t = state.targets[0];
      if (!t) return NO_INPUT;
      const keys = new Set<string>();
      if (Math.abs(state.x - t.x) > 80 || Math.abs(state.y - t.y) > 60) {
        const zone = 1 + Math.floor(t.x / 160) + 3 * Math.floor(t.y / 120);
        return { ...NO_INPUT, pressed: new Set([String(zone)]) };
      }
      if (Math.abs(state.x - t.x) > 9) keys.add(state.x < t.x ? 'arrowright' : 'arrowleft');
      if (Math.abs(state.y - t.y) > 9) keys.add(state.y < t.y ? 'arrowdown' : 'arrowup');
      if (!keys.size) keys.add(' ');
      return { ...NO_INPUT, pressed: keys };
    }, 1 / 30);
    expect(keyboard.phase).toBe('won');
  });
}
