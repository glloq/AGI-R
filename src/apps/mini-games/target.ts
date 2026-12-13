/*
 * MJ-2 (docs/86) « Cibles », the easiest: lit targets appear one after the other; touch each one
 * before it goes out. Enough hits wins, three missed loses.
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, disc, orb, type ArcadeGame, type ArcadeState } from './arcade';

interface Target { x: number; y: number; r: number; age: number }
export interface TargetState extends ArcadeState { level: number; hits: number; misses: number; lives: number; need: number; life: number; wait: number; targets: Target[]; next: () => number }

const W = 480, H = 360;

export const targetGame: ArcadeGame<TargetState> = {
  width: W, height: H, startsOnTap: true,
  init: (level, seed, tune) => ({ phase: 'ready', level, hits: 0, misses: 0, lives: tune?.lives ?? 3, need: tune?.goal ?? 8 + 2 * level, life: 1.9 - 0.3 * level, wait: 0.4, targets: [], next: random(seed) }),
  step(state, input, seconds) {
    const radius = 32 - 5 * state.level;
    for (const tap of input.taps) {
      const index = state.targets.findIndex(target => Math.hypot(tap.x - target.x, tap.y - target.y) <= target.r + 4);
      if (index >= 0) { state.targets.splice(index, 1); state.hits++; }
    }
    for (const target of state.targets) target.age += seconds;
    const before = state.targets.length;
    state.targets = state.targets.filter(target => target.age < state.life);
    state.misses += before - state.targets.length;
    state.wait -= seconds;
    // One target at a time when easy, two from « Difficile ».
    if (state.wait <= 0 && state.targets.length < (state.level >= 2 ? 2 : 1)) {
      state.targets.push({ x: radius + state.next() * (W - 2 * radius), y: radius + state.next() * (H - 2 * radius), r: radius, age: 0 });
      state.wait = 0.55 - 0.08 * state.level;
    }
    if (state.misses >= state.lives) state.phase = 'lost';
    else if (state.hits >= state.need) state.phase = 'won';
  },
  draw(g, state, palette) {
    clear(g, W, H, palette);
    for (const target of state.targets) {
      const left = 1 - target.age / state.life;
      disc(g, target.x, target.y, target.r, palette.dim);
      orb(g, target.x, target.y, target.r * (0.35 + 0.65 * left), palette.accent, true);
      disc(g, target.x, target.y, target.r * 0.2, palette.background);
      g.strokeStyle = palette.ink;
      g.globalAlpha = 0.5;
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(target.x, target.y, target.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); g.stroke();
      g.globalAlpha = 1;
    }
  },
  status: state => `Cibles : ${state.hits} / ${state.need} · Manquées : ${state.misses} / ${state.lives}`,
  tally: state => ({ score: state.hits, hurt: state.misses }),
};

export const mount = arcade('target', targetGame);
export const preview = arcadePreview(targetGame);
