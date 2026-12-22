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

interface Sight extends ShooterState { lane: number }
export const laneGame: ArcadeGame<Sight> = {
  ...shooterGame, startsOnTap: false,
  init: (level, seed, tune) => ({ ...shooterGame.init(level, seed, tune), lane: 2 }),
  step(s, input, dt) {
    for (const key of input.pressed) {
      if (/^[1-5]$/.test(key)) s.lane = Number(key) - 1;
      if (key === 'arrowup') s.lane = Math.max(0, s.lane - 1);
      if (key === 'arrowdown') s.lane = Math.min(4, s.lane + 1);
    }
    const fire = input.pressed.has(' ') || input.pressed.has('enter');
    shooterGame.step(s, fire && !input.taps.length ? { ...input, taps: [{ x: W / 2, y: 40 + s.lane * 62 }] } : input, dt);
  },
  draw(g, s, p) {
    g.fillStyle = p.background; g.fillRect(0, 0, W, H);
    g.font = 'bold 18px monospace'; g.textAlign = 'center';
    for (let i = 0; i < 5; i++) {
      const y = 40 + i * 62;
      g.fillStyle = '#51427c';
      for (let x = 36; x < W; x += 24) g.fillRect(x, y, 9, 3);
      g.fillStyle = i === s.lane ? p.accent : p.ink;
      g.fillText(String(i + 1), 15, y + 6);
      if (i === s.lane) for (const sign of [-1, 1]) {
        g.fillRect(219, y + sign * 21 - 2, 42, 4);
        g.fillRect(238, y + sign * 21 - 6, 4, 12);
      }
    }
    for (const d of s.drones) {
      const x = Math.round(d.x);
      g.fillStyle = '#ff7ab2'; g.fillRect(x - 12, d.y - 9, 24, 18);
      g.fillRect(x - R, d.y - 3, 2 * R, 6);
      g.fillStyle = p.background; g.fillRect(x - 9, d.y - 6, 18, 9);
      g.fillStyle = p.ink; g.fillRect(x - 3 + Math.sign(d.vx) * 5, d.y - 3, 6, 6);
      g.fillStyle = p.accent; g.fillRect(x - Math.sign(d.vx) * 21 - 3, d.y - 3, 6, 6);
    }
    g.fillStyle = '#67eaff';
    for (const f of s.flash) {
      const r = Math.round(30 - f.t * 80);
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) g.fillRect(Math.round(f.x) + dx * r, f.y + dy * r, 6, 6);
    }
    g.fillText('1–5  /  ESPACE  /  TOUCHER', 240, 342);
  },
};
const classic = arcade('shooter', shooterGame), modern = arcade('shooter', laneGame);
export const mount: typeof classic = context => (context.palette.generation === 'g1' ? modern : classic)(context);

const oldPreview = arcadePreview(shooterGame), newPreview = arcadePreview(laneGame);
export const preview: typeof oldPreview = (canvas, settings, palette) =>
  (palette.generation === 'g1' ? newPreview : oldPreview)(canvas, settings, palette);
