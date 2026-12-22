/*
 * MJ-2 (docs/86) « Esquive »: debris fall faster and faster; R-01's marker moves left and right.
 * Holding until the countdown ends wins; three hits lose (a second of grace after each).
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, block, type ArcadeGame, type ArcadeState } from './arcade';

interface Debris { x: number; y: number; w: number; h: number; speed: number }
export interface DodgeState extends ArcadeState { level: number; x: number; time: number; duration: number; hits: number; lives: number; grace: number; wait: number; debris: Debris[]; next: () => number }

const W = 480, H = 360, PLAYER = 34, FLOOR = H - 28;

export const dodgeGame: ArcadeGame<DodgeState> = {
  width: W, height: H,
  init: (level, seed, tune) => ({ phase: 'ready', level, x: W / 2, time: 0, duration: tune?.goal ?? 20 + 5 * level, hits: 0, lives: tune?.lives ?? 3, grace: 0, wait: 0.5, debris: [], next: random(seed) }),
  step(state, input, seconds) {
    state.time += seconds;
    state.grace -= seconds;
    const speed = 300;
    if (input.pointer && !input.left && !input.right) state.x += Math.max(-speed * seconds, Math.min(speed * seconds, input.pointer.x - state.x));
    else state.x += ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * speed * seconds;
    state.x = Math.max(PLAYER / 2, Math.min(W - PLAYER / 2, state.x));
    const ramp = state.time / state.duration;
    state.wait -= seconds;
    if (state.wait <= 0) {
      const w = 18 + state.next() * 30;
      state.debris.push({ x: state.next() * (W - w), y: -20, w, h: 14 + state.next() * 10, speed: 130 + 35 * state.level + 120 * ramp + state.next() * 40 });
      state.wait = Math.max(0.18, 0.7 - 0.1 * state.level - 0.35 * ramp);
    }
    for (const item of state.debris) item.y += item.speed * seconds;
    state.debris = state.debris.filter(item => item.y < H);
    if (state.grace <= 0) {
      const hit = state.debris.find(item => item.y + item.h > FLOOR && item.y < FLOOR + 16 && item.x < state.x + PLAYER / 2 && item.x + item.w > state.x - PLAYER / 2);
      if (hit) {
        state.hits++;
        state.grace = 1;
        state.debris.splice(state.debris.indexOf(hit), 1);
      }
    }
    if (state.hits >= state.lives) state.phase = 'lost';
    else if (state.time >= state.duration) state.phase = 'won';
  },
  draw(g, state, palette) {
    if (palette.generation === 'g1') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      g.fillStyle = '#51427c'; g.fillRect(0, FLOOR + 16, W, 4);
      for (const item of state.debris) {
        const x = Math.round(item.x), y = Math.round(item.y);
        g.fillStyle = '#ff7ab2'; g.fillRect(x, y, Math.round(item.w), Math.round(item.h));
        g.fillStyle = palette.background;
        const mid = Math.round(x + item.w / 2);
        for (let i = 0; i < 3; i++) {
          g.fillRect(mid - 8 + 3 * i, y + 2 + 3 * i, 4, 4);
          g.fillRect(mid + 4 - 3 * i, y + 2 + 3 * i, 4, 4);
        }
      }
      const x = Math.round(state.x) - PLAYER / 2;
      g.fillStyle = state.grace > 0 ? palette.ink : '#67eaff';
      g.fillRect(x, FLOOR + 6, PLAYER, 10); g.fillRect(x + 6, FLOOR, PLAYER - 12, 6);
      g.fillStyle = palette.background; g.fillRect(x + 10, FLOOR + 4, 14, 5);
      if (state.grace > 0) {
        g.strokeStyle = palette.ink; g.lineWidth = 2; g.strokeRect(x - 4, FLOOR - 5, PLAYER + 8, 25);
      }
      g.fillStyle = palette.accent;
      for (let i = 0; i < state.lives - state.hits; i++) g.fillRect(12 + 15 * i, 12, 9, 12);
      g.font = 'bold 21px monospace'; g.textAlign = 'right';
      g.fillText(Math.max(0, Math.ceil(state.duration - state.time)) + ' s', W - 12, 24);
      return;
    }
    clear(g, W, H, palette);
    g.fillStyle = palette.dim;
    g.fillRect(0, FLOOR + 16, W, H - FLOOR - 16);
    g.fillStyle = palette.bad;
    for (const item of state.debris) block(g, item.x, item.y, item.w, item.h, palette.bad, 4);
    if (state.grace <= 0 || Math.floor(state.grace * 10) % 2) {
      block(g, state.x - PLAYER / 2, FLOOR, PLAYER, 16, palette.accent, 6);
    }
    g.fillStyle = palette.ink;
    g.font = 'bold 16px sans-serif';
    g.textAlign = 'right';
    g.fillText(`${Math.max(0, Math.ceil(state.duration - state.time))} s`, W - 10, 22);
  },
  status: state => `Tenir : ${Math.max(0, Math.ceil(state.duration - state.time))} s · Chocs : ${state.hits} / ${state.lives}`,
  tally: state => ({ score: 0, hurt: state.hits }),
};

export const mount = arcade('dodge', dodgeGame);
export const preview = arcadePreview(dodgeGame);
