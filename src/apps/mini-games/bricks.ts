/*
 * MJ-2 (docs/86) « Briques », the hardest: a paddle at the bottom sends a ball into rows of bricks.
 * All broken wins; three balls lost lose. The ball waits on the paddle until Space or a tap.
 */
import { arcade, arcadePreview, clear, block, orb, type ArcadeGame, type ArcadeState } from './arcade';

export interface BricksState extends ArcadeState { level: number; x: number; bx: number; by: number; vx: number; vy: number; held: boolean; lives: number; bricks: boolean[]; rows: number }

const W = 480, H = 360, COLS = 8, BW = 56, BH = 16, TOP = 40, PY = H - 22, BALL = 6;
const paddleWidth = (state: BricksState) => 80 - 8 * state.level;
const brick = (index: number) => ({ x: 4 + (index % COLS) * (BW + 3), y: TOP + Math.floor(index / COLS) * (BH + 4) });
const ROW_COLORS = ['#e5604f', '#f2994a', '#f2c94c', '#6fdc8c', '#4fb3e8', '#bb6bd9'];

export const bricksGame: ArcadeGame<BricksState> = {
  width: W, height: H,
  init: (level, _seed, tune) => ({ phase: 'ready', level, x: W / 2, bx: W / 2, by: PY - BALL, vx: 0, vy: 0, held: true, lives: tune?.lives ?? 3, rows: 3 + level, bricks: new Array<boolean>(COLS * (3 + level)).fill(true) }),
  step(state, input, seconds) {
    const half = paddleWidth(state) / 2;
    if (input.pointer && !input.left && !input.right) state.x += Math.max(-420 * seconds, Math.min(420 * seconds, input.pointer.x - state.x));
    else state.x += ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 380 * seconds;
    state.x = Math.max(half, Math.min(W - half, state.x));
    if (state.held) {
      state.bx = state.x; state.by = PY - BALL;
      if (input.pressed.has(' ') || input.pressed.has('arrowup') || input.taps.length) {
        const speed = 250 + 30 * state.level;
        state.held = false; state.vx = speed * 0.45; state.vy = -speed * 0.9;
      }
      return;
    }
    state.bx += state.vx * seconds;
    state.by += state.vy * seconds;
    if (state.bx < BALL) { state.bx = BALL; state.vx = Math.abs(state.vx); }
    if (state.bx > W - BALL) { state.bx = W - BALL; state.vx = -Math.abs(state.vx); }
    if (state.by < BALL) { state.by = BALL; state.vy = Math.abs(state.vy); }
    // The paddle: the angle depends on where the ball lands on it.
    if (state.vy > 0 && state.by + BALL >= PY && state.by < PY + 8 && Math.abs(state.bx - state.x) <= half + BALL) {
      const offset = Math.max(-1, Math.min(1, (state.bx - state.x) / half));
      const speed = Math.hypot(state.vx, state.vy);
      state.vx = Math.sin(offset * 1.05) * speed; state.vy = -Math.cos(offset * 1.05) * speed;
      state.by = PY - BALL;
    }
    // One brick at most per step: the side it came from decides the bounce.
    const index = state.bricks.findIndex((up, i) => {
      if (!up) return false;
      const { x, y } = brick(i);
      return state.bx + BALL > x && state.bx - BALL < x + BW && state.by + BALL > y && state.by - BALL < y + BH;
    });
    if (index >= 0) {
      state.bricks[index] = false;
      const { x, y } = brick(index);
      const fromSide = Math.min(Math.abs(state.bx - x), Math.abs(state.bx - x - BW)) < Math.min(Math.abs(state.by - y), Math.abs(state.by - y - BH));
      if (fromSide) state.vx = -state.vx; else state.vy = -state.vy;
      if (!state.bricks.some(Boolean)) { state.phase = 'won'; return; }
    }
    if (state.by > H + BALL) {
      state.lives--;
      state.held = true;
      if (state.lives <= 0) state.phase = 'lost';
    }
  },
  draw(g, state, palette) {
    if (palette.generation === 'g1') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      const colors = ['#ff7ab2', '#ffad38', '#68f79a', '#67eaff'];
      state.bricks.forEach((up, i) => {
        if (!up) return;
        const { x, y } = brick(i);
        g.fillStyle = colors[Math.floor(i / COLS) % 4]!;
        g.fillRect(x, y, BW, BH);
        g.fillStyle = palette.ink; g.fillRect(x + 3, y + 2, BW - 6, 3);
        g.fillStyle = '#51427c'; g.fillRect(x + 3, y + BH - 4, BW - 6, 4);
      });
      const w = paddleWidth(state), x = Math.round(state.x - w / 2);
      g.fillStyle = '#67eaff'; g.fillRect(x, PY, w, 8);
      g.fillStyle = palette.accent;
      for (const edge of [x, x + w - 9]) g.fillRect(edge, PY, 9, 8);
      for (let i = 0; i < state.lives; i++) g.fillRect(12 + 16 * i, 12, 10, 10);
      g.fillStyle = palette.ink;
      const bx = Math.round(state.bx), by = Math.round(state.by);
      g.fillRect(bx - BALL, by - 3, BALL * 2, 6); g.fillRect(bx - 3, by - BALL, 6, BALL * 2);
      if (state.held) {
        g.font = 'bold 18px monospace'; g.textAlign = 'center';
        g.fillText('ESPACE / TOUCHER', W / 2, 265);
      }
      return;
    }
    clear(g, W, H, palette);
    state.bricks.forEach((up, index) => {
      if (!up) return;
      const { x, y } = brick(index);
      block(g, x, y, BW, BH, ROW_COLORS[Math.floor(index / COLS) % ROW_COLORS.length]!, 3);
    });
    block(g, state.x - paddleWidth(state) / 2, PY, paddleWidth(state), 8, palette.accent, 4);
    orb(g, state.bx, state.by, BALL, palette.ink, true);
    for (let life = 0; life < state.lives; life++) orb(g, 14 + life * 16, 16, 5, palette.accent);
  },
  status: state => `Briques : ${state.bricks.filter(Boolean).length} · Balles : ${state.lives}`,
  tally: state => ({ score: state.bricks.filter(b => !b).length, hurt: -state.lives, moves: (state.vx > 0 ? 1 : 0) + (state.vy > 0 ? 2 : 0) }),
};

export const mount = arcade('bricks', bricksGame);
export const preview = arcadePreview(bricksGame);
