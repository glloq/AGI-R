/*
 * MJ-3 (docs/86) « Tir »: drones cross the screen on lanes, faster with the level; touch them
 * before they get out. Enough shot down wins; too many through loses.
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, disc, orb, type ArcadeGame, type ArcadeState } from './arcade';

interface Drone { x: number; y: number; vx: number }
export interface ShooterState extends ArcadeState { level: number; drones: Drone[]; hits: number; escaped: number; lives: number; goal: number; wait: number; flash: { x: number; y: number; t: number }[]; next: () => number }

const W = 480, H = 360, R = 16;

export const shooterGame: ArcadeGame<ShooterState> = {
  width: W, height: H, startsOnTap: true,
  init: (level, seed, tune) => ({ phase: 'ready', level, drones: [], hits: 0, escaped: 0, lives: tune?.lives ?? 4, goal: tune?.goal ?? 10 + 3 * level, wait: 0.3, flash: [], next: random(seed) }),
  step(state, input, seconds) {
    for (const tap of input.taps) {
      const index = state.drones.findIndex(drone => Math.hypot(tap.x - drone.x, tap.y - drone.y) <= R + 6);
      if (index < 0) continue;
      const [drone] = state.drones.splice(index, 1);
      state.flash.push({ x: drone!.x, y: drone!.y, t: 0.25 });
      state.hits++;
    }
    for (const item of state.flash) item.t -= seconds;
    state.flash = state.flash.filter(item => item.t > 0);
    state.wait -= seconds;
    if (state.wait <= 0) {
      const fromLeft = state.next() < 0.5;
      const speed = 80 + 28 * state.level + state.next() * 50;
      state.drones.push({ x: fromLeft ? -R : W + R, y: 40 + Math.floor(state.next() * 5) * 62, vx: fromLeft ? speed : -speed });
      state.wait = Math.max(0.35, 1.2 - 0.18 * state.level - state.hits * 0.01);
    }
    for (const drone of state.drones) drone.x += drone.vx * seconds;
    const before = state.drones.length;
    state.drones = state.drones.filter(drone => drone.x > -R * 2 && drone.x < W + R * 2);
    state.escaped += before - state.drones.length;
    if (state.escaped >= state.lives) state.phase = 'lost';
    else if (state.hits >= state.goal) state.phase = 'won';
  },
  draw(g, state, palette) {
    clear(g, W, H, palette);
    g.strokeStyle = palette.dim;
    g.lineWidth = 1;
    for (let lane = 0; lane < 5; lane++) { g.beginPath(); g.moveTo(0, 40 + lane * 62); g.lineTo(W, 40 + lane * 62); g.stroke(); }
    for (const drone of state.drones) {
      orb(g, drone.x, drone.y, R * 0.6, palette.bad, true);
      g.strokeStyle = palette.ink;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(drone.x - R, drone.y - R * 0.6); g.lineTo(drone.x + R, drone.y - R * 0.6);
      g.stroke();
    }
    for (const item of state.flash) { g.globalAlpha = Math.max(0, 1 - item.t * 2); disc(g, item.x, item.y, R * (1.6 - item.t * 2), palette.accent); g.globalAlpha = 1; }
  },
  status: state => `Abattus : ${state.hits} / ${state.goal} · Passés : ${state.escaped} / ${state.lives}`,
  tally: state => ({ score: state.hits, hurt: state.escaped }),
};

export const mount = arcade('shooter', shooterGame);
export const preview = arcadePreview(shooterGame);
