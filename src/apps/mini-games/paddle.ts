/*
 * MJ-2 (docs/86) « Raquettes »: a ball between two paddles, the player's on the left, the
 * machine's on the right (its speed is the level). The first to the score wins.
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, block, orb, roundRect, type ArcadeGame, type ArcadeState } from './arcade';
import { mix } from './stage';

export interface PaddleState extends ArcadeState { level: number; you: number; cpu: number; goal: number; py: number; cy: number; bx: number; by: number; vx: number; vy: number; serve: number; next: () => number }

const W = 480, H = 360, PH = 64, PW = 10, BALL = 7, LEFT = 18, RIGHT = W - 18 - PW;

function serve(state: PaddleState, toward: 1 | -1) {
  const speed = 230 + 25 * state.level;
  const angle = (state.next() - 0.5) * 0.9;
  state.bx = W / 2; state.by = H / 2;
  state.vx = Math.cos(angle) * speed * toward; state.vy = Math.sin(angle) * speed;
  state.serve = 0.8;
}

export const paddleGame: ArcadeGame<PaddleState> = {
  width: W, height: H,
  init(level, seed, tune) {
    const state: PaddleState = { phase: 'ready', level, you: 0, cpu: 0, goal: tune?.goal ?? (level < 2 ? 3 : 5), py: H / 2, cy: H / 2, bx: 0, by: 0, vx: 0, vy: 0, serve: 0, next: random(seed) };
    serve(state, -1);
    return state;
  },
  step(state, input, seconds) {
    const speed = 340;
    if (input.pointer && !input.up && !input.down) state.py += Math.max(-speed * seconds, Math.min(speed * seconds, input.pointer.y - state.py));
    else state.py += ((input.down ? 1 : 0) - (input.up ? 1 : 0)) * speed * seconds;
    state.py = Math.max(PH / 2, Math.min(H - PH / 2, state.py));
    // The machine follows the ball when it comes, else goes back to the middle.
    const wanted = state.vx > 0 ? state.by : H / 2;
    const reach = (150 + 45 * state.level) * seconds;
    state.cy += Math.max(-reach, Math.min(reach, wanted - state.cy));
    if (state.serve > 0) { state.serve -= seconds; return; }
    state.bx += state.vx * seconds;
    state.by += state.vy * seconds;
    if (state.by < BALL) { state.by = BALL; state.vy = Math.abs(state.vy); }
    if (state.by > H - BALL) { state.by = H - BALL; state.vy = -Math.abs(state.vy); }
    // A hit sends the ball back faster, at an angle from where it touched the paddle.
    const bounce = (y: number, direction: 1 | -1) => {
      const offset = Math.max(-1, Math.min(1, (state.by - y) / (PH / 2)));
      const speed = Math.min(560, Math.hypot(state.vx, state.vy) * 1.06);
      state.vx = Math.cos(offset * 1.0) * speed * direction;
      // A little spin, so that no rally lasts for ever.
      state.vy = Math.sin(offset * 1.0) * speed + (state.next() - 0.5) * 60;
    };
    if (state.vx < 0 && state.bx - BALL <= LEFT + PW && state.bx > LEFT - BALL && Math.abs(state.by - state.py) <= PH / 2 + BALL) { state.bx = LEFT + PW + BALL; bounce(state.py, 1); }
    if (state.vx > 0 && state.bx + BALL >= RIGHT && state.bx < RIGHT + PW + BALL && Math.abs(state.by - state.cy) <= PH / 2 + BALL) { state.bx = RIGHT - BALL; bounce(state.cy, -1); }
    if (state.bx < -BALL) { state.cpu++; serve(state, -1); }
    else if (state.bx > W + BALL) { state.you++; serve(state, 1); }
    if (state.you >= state.goal) state.phase = 'won';
    else if (state.cpu >= state.goal) state.phase = 'lost';
  },
  draw(g, state, palette) {
    if (palette.generation === 'g1') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      g.fillStyle = '#51427c';
      for (let y = 6; y < H; y += 18) g.fillRect(237, y, 6, 9);
      for (const y of [0, H - 6]) g.fillRect(0, y, W, 6);
      const pixel = (v: number) => Math.round(v / 3) * 3;
      for (const [x, y, color] of [[LEFT, state.py, palette.accent], [RIGHT, state.cy, '#67eaff']] as const) {
        g.fillStyle = color; g.fillRect(pixel(x), pixel(y - PH / 2), 9, 63);
        g.fillStyle = '#ffffff'; g.fillRect(pixel(x), pixel(y - PH / 2), 9, 6);
      }
      g.fillStyle = palette.ink;
      g.fillRect(pixel(state.bx) - 6, pixel(state.by) - 6, 12, 12);
      g.font = 'bold 36px monospace'; g.textAlign = 'center';
      g.fillText(String(state.you), 180, 48); g.fillText(String(state.cpu), 300, 48);
      return;
    }
    clear(g, W, H, palette);
    g.fillStyle = palette.dim;
    for (let y = 8; y < H; y += 24) { roundRect(g, W / 2 - 2, y, 4, 12, 2); g.fill(); }
    g.fillStyle = mix(palette.ink, palette.background, 0.55);
    g.font = 'bold 36px monospace';
    g.textAlign = 'center';
    g.fillText(String(state.you), W / 2 - 60, 46);
    g.fillText(String(state.cpu), W / 2 + 60, 46);
    block(g, LEFT, state.py - PH / 2, PW, PH, palette.accent);
    block(g, RIGHT, state.cy - PH / 2, PW, PH, palette.ink);
    orb(g, state.bx, state.by, BALL, palette.ink, true);
  },
  status: state => `Vous ${state.you} · Machine ${state.cpu} · En ${state.goal}`,
  tally: state => ({ score: state.you, hurt: state.cpu, moves: state.vx > 0 ? 1 : 0 }),
};

export const mount = arcade('paddle', paddleGame);
export const preview = arcadePreview(paddleGame);
