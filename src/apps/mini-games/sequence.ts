/*
 * MJ-2 (docs/86) « Séquence »: four lights flash a code, one more each round; the player plays it
 * back. Three mistakes lose (the round is shown again after a mistake).
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, type ArcadeGame, type ArcadeState } from './arcade';

export interface SequenceState extends ArcadeState { code: number[]; length: number; showing: boolean; clock: number; index: number; errors: number; lives: number; lit: number; litFor: number; flash: number; wrong: number }

const W = 480, H = 360;
const PADS = ['#4fb3e8', '#6fdc8c', '#f2c94c', '#e5604f'];
const pad = (index: number) => ({ x: 70 + (index % 2) * 175, y: 20 + Math.floor(index / 2) * 165, w: 165, h: 155 });

export const sequenceGame: ArcadeGame<SequenceState> = {
  width: W, height: H,
  init(level, seed, tune) {
    const next = random(seed);
    const code = Array.from({ length: Math.min(20, tune?.goal ?? 4 + 2 * level) }, () => Math.floor(next() * 4));
    return { phase: 'ready', code, length: 1, showing: true, clock: -0.6, index: 0, errors: 0, lives: tune?.lives ?? 3, lit: -1, litFor: 0, flash: 0.6 - 0.08 * level, wrong: 0 };
  },
  step(state, input, seconds) {
    state.litFor -= seconds;
    state.wrong -= seconds;
    if (state.litFor <= 0) state.lit = -1;
    if (state.showing) {
      // Each light: lit `flash` seconds, then a short gap.
      state.clock += seconds;
      const period = state.flash + 0.2;
      const at = Math.floor(state.clock / period);
      if (state.clock >= 0 && at < state.length) {
        if (state.clock - at * period < state.flash) { state.lit = state.code[at]!; state.litFor = 0.05; }
      } else if (at >= state.length) { state.showing = false; state.index = 0; }
      return;
    }
    const played = [...[...input.pressed].map(key => ['1', '2', '3', '4'].indexOf(key)).filter(index => index >= 0),
      ...input.taps.map(tap => [0, 1, 2, 3].find(index => { const p = pad(index); return tap.x >= p.x && tap.x < p.x + p.w && tap.y >= p.y && tap.y < p.y + p.h; }) ?? -1).filter(index => index >= 0)];
    for (const choice of played) {
      if (state.showing || state.phase !== 'play') break;
      state.lit = choice;
      state.litFor = 0.25;
      if (choice !== state.code[state.index]) {
        state.errors++;
        state.wrong = 0.5;
        if (state.errors >= state.lives) { state.phase = 'lost'; return; }
        state.showing = true;
        state.clock = -0.8;
        continue;
      }
      state.index++;
      if (state.index < state.length) continue;
      if (state.length >= state.code.length) { state.phase = 'won'; return; }
      state.length++;
      state.showing = true;
      state.clock = -0.7;
    }
  },
  draw(g, state, palette) {
    clear(g, W, H, palette, state.wrong > 0 ? '#3a1612' : palette.background);
    for (let index = 0; index < 4; index++) {
      const { x, y, w, h } = pad(index);
      g.globalAlpha = state.lit === index ? 1 : 0.28;
      g.fillStyle = PADS[index]!;
      g.fillRect(x, y, w, h);
      g.globalAlpha = 1;
      g.fillStyle = palette.ink;
      g.font = 'bold 18px sans-serif';
      g.textAlign = 'center';
      g.fillText(String(index + 1), x + w / 2, y + h / 2 + 6);
    }
  },
  status: state => `${state.showing ? 'Regarder' : 'À vous'} · Code : ${state.length} / ${state.code.length} · Erreurs : ${state.errors} / ${state.lives}`,
  tally: state => ({ score: state.length * 100 + state.index, hurt: state.errors }),
};

export const mount = arcade('sequence', sequenceGame);
export const preview = arcadePreview(sequenceGame);
