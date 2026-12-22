/*
 * MJ-3 (docs/86) « Molettes »: a code of 3 to 6 digits; after each try every wheel says whether its
 * digit must go up or down. Found within the tries wins.
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, block, roundRect, type ArcadeGame, type ArcadeState } from './arcade';

export interface WheelsState extends ArcadeState { secret: number[]; digits: number[]; hints: (-1 | 0 | 1 | undefined)[]; tries: number; lives: number; cursor: number }

const W = 480, H = 360, BAR = 296;
const column = (state: WheelsState, index: number) => {
  const width = Math.min(72, 440 / state.secret.length);
  return { x: W / 2 - (width * state.secret.length) / 2 + index * width, w: width };
};

/** The try: each wheel gets ↑ (go up), ↓ (go down) or ✓. */
export function check(state: WheelsState) {
  state.tries++;
  state.hints = state.digits.map((digit, index) => Math.sign(state.secret[index]! - digit) as -1 | 0 | 1);
  if (state.hints.every(hint => hint === 0)) state.phase = 'won';
  else if (state.tries >= state.lives) state.phase = 'lost';
}

export const wheelsGame: ArcadeGame<WheelsState> = {
  width: W, height: H, eventDriven: true,
  init(level, seed, tune) {
    const next = random(seed);
    const secret = Array.from({ length: 3 + level }, () => Math.floor(next() * 10));
    return { phase: 'ready', secret, digits: secret.map(() => 0), hints: secret.map(() => undefined), tries: 0, lives: tune?.lives ?? [8, 7, 6, 5, 5, 5][level + 1]!, cursor: 0 };
  },
  step(state, input) {
    const before = state.digits.join(), cursor = state.cursor, tries = state.tries;
    const turn = (index: number, by: number) => { state.digits[index] = (state.digits[index]! + by + 10) % 10; };
    for (const key of input.pressed) {
      if (key === 'arrowleft' || key === 'q' || key === 'a') state.cursor = Math.max(0, state.cursor - 1);
      else if (key === 'arrowright' || key === 'd') state.cursor = Math.min(state.secret.length - 1, state.cursor + 1);
      else if (key === 'arrowup' || key === 'z' || key === 'w') turn(state.cursor, 1);
      else if (key === 'arrowdown' || key === 's') turn(state.cursor, -1);
      else if (/^[0-9]$/.test(key)) { state.digits[state.cursor] = Number(key); state.cursor = Math.min(state.secret.length - 1, state.cursor + 1); }
      else if (key === 'enter' || key === ' ') check(state);
    }
    for (const tap of input.taps) {
      if (tap.y >= BAR) { check(state); continue; }
      const index = state.secret.findIndex((_, i) => { const c = column(state, i); return tap.x >= c.x && tap.x < c.x + c.w; });
      if (index < 0) continue;
      state.cursor = index;
      if (tap.y < 150) turn(index, 1); else if (tap.y > 170) turn(index, -1);
    }
    return cursor !== state.cursor || tries !== state.tries || before !== state.digits.join();
  },
  draw(g, state, palette) {
    if (palette.generation === 'g0') {
      const { background, accent } = palette;
      g.fillStyle = background; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      state.digits.forEach((digit, i) => {
        const { x, w } = column(state, i), cx = x + w / 2;
        const selected = state.cursor === i;
        g.strokeStyle = accent; g.lineWidth = selected ? 4 : 1;
        g.strokeRect(x + 5, 26, w - 10, 218);
        g.fillStyle = accent;
        for (const y of [39, 46, 224, 231]) g.fillRect(cx - 18, y, 36, 2);
        g.font = 'bold 24px monospace';
        g.fillText('▲', cx, 77); g.fillText('▼', cx, 201);
        if (selected) g.fillRect(x + 9, 103, w - 18, 72);
        g.fillStyle = selected ? background : accent;
        g.font = 'bold 52px monospace'; g.fillText(String(digit), cx, 141);
        const hint = state.hints[i];
        g.fillStyle = accent; g.font = 'bold 28px monospace';
        g.fillText(hint === undefined ? '·' : hint === 0 ? '=' : hint > 0 ? '↑' : '↓', cx, 271);
      });
      g.fillStyle = accent; g.fillRect(24, BAR + 6, W - 48, 46);
      g.fillStyle = background; g.font = 'bold 20px monospace';
      g.fillText('VALIDER   ' + state.tries + '/' + state.lives, W / 2, BAR + 30);
      return;
    }
    clear(g, W, H, palette);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    state.secret.forEach((_, index) => {
      const { x, w } = column(state, index);
      const cx = x + w / 2;
      block(g, x + 4, 30, w - 8, 230, palette.dim, 10);
      if (index === state.cursor && state.phase === 'play') { g.strokeStyle = palette.accent; g.lineWidth = 3; roundRect(g, x + 4, 30, w - 8, 230, 10); g.stroke(); }
      g.fillStyle = palette.ink;
      g.font = '22px sans-serif';
      g.fillText('▲', cx, 70);
      g.fillText('▼', cx, 230);
      g.font = 'bold 44px monospace';
      g.fillText(String(state.digits[index]), cx, 152);
      const hint = state.hints[index];
      if (hint !== undefined) {
        g.font = 'bold 24px sans-serif';
        g.fillStyle = hint === 0 ? palette.good : palette.accent;
        g.fillText(hint === 0 ? '✓' : hint > 0 ? '↑' : '↓', cx, 278);
      }
    });
    block(g, 140, BAR + 6, 200, 44, palette.accent, 10);
    g.fillStyle = palette.background;
    g.font = 'bold 18px sans-serif';
    g.fillText('Valider', W / 2, BAR + 28);
  },
  status: state => `Essais : ${state.tries} / ${state.lives}`,
  tally: state => ({ score: 0, hurt: state.tries, moves: state.digits.reduce((sum, digit, index) => sum + digit * 10 ** index, 0) + state.cursor * 1e6 }),
};

export const mount = arcade('wheels', wheelsGame);
export const preview = arcadePreview(wheelsGame);
