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

interface Sight extends TargetState { x: number; y: number; aiming: boolean }

export const sightGame: ArcadeGame<Sight> = {
  ...targetGame, startsOnTap: false,
  init: (level, seed, tune) => ({ ...targetGame.init(level, seed, tune), x: W / 2, y: H / 2, aiming: false }),
  step(s, input, dt) {
    const { pressed } = input;
    // Reading order, like the four pads of Sequence. No target snapping.
    for (const key of pressed) if (/^[1-9]$/.test(key)) {
      const zone = Number(key) - 1;
      s.x = (zone % 3 + 0.5) * W / 3;
      s.y = (Math.floor(zone / 3) + 0.5) * H / 3;
      s.aiming = true;
    }
    const axis = (a: boolean, b: boolean, plus: string, minus: string) =>
      (Number(pressed.has(plus)) - Number(pressed.has(minus))) * 18 || (Number(a) - Number(b)) * dt * 510;
    const dx = axis(input.right, input.left, 'arrowright', 'arrowleft');
    const dy = axis(input.down, input.up, 'arrowdown', 'arrowup');
    const fire = pressed.has(' ') || pressed.has('enter');
    if (dx || dy || fire) {
      s.aiming = true;
      s.x = Math.max(0, Math.min(W, s.x + dx));
      s.y = Math.max(0, Math.min(H, s.y + dy));
    } else if (input.taps.length) s.aiming = false;
    targetGame.step(s, fire && !input.taps.length ? { ...input, taps: [{ x: s.x, y: s.y }] } : input, dt);
  },
  draw(g, s, p) {
    g.fillStyle = p.background; g.fillRect(0, 0, W, H);
    g.fillStyle = '#51427c';
    for (let y = 12; y < H; y += 30) for (let x = 12; x < W; x += 30) g.fillRect(x, y, 3, 3);
    if (s.aiming || !s.targets.length) {
      g.font = 'bold 18px monospace'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillStyle = '#9485cf';
      for (let i = 0; i < 9; i++) g.fillText(String(i + 1), 6 + i % 3 * 160, 6 + Math.floor(i / 3) * 120);
    }
    for (const t of s.targets) {
      const x = Math.round(t.x), y = Math.round(t.y), r = t.r;
      g.fillStyle = p.accent;
      for (let d = -r; d <= r; d += 3) {
        const span = Math.floor(Math.sqrt(r * r - d * d) / 3) * 3;
        g.fillRect(x - span, y + d, span * 2, 3);
      }
      g.fillStyle = p.background;
      g.fillRect(x - 6, y - 6, 12, 12);
      g.fillStyle = p.ink;
      g.fillRect(x - 3, y - 3, 6, 6);
      g.fillRect(x - r, y > H - r - 9 ? y - r - 6 : y + r + 3, Math.ceil(2 * r * (1 - t.age / s.life)), 4);
    }
    if (s.aiming) {
      const x = Math.round(s.x), y = Math.round(s.y);
      for (const offset of [-15, 6]) {
        g.fillStyle = p.background;
        g.fillRect(x + offset - 2, y - 4, 13, 8); g.fillRect(x - 4, y + offset - 2, 8, 13);
        g.fillStyle = '#67eaff';
        g.fillRect(x + offset, y - 2, 9, 4); g.fillRect(x - 2, y + offset, 4, 9);
      }
    }
  },
  status: s => targetGame.status(s) + (s.targets.length ? ' · Tir !' : ' · 1–9 zone, flèches, Espace ou toucher'),
};
const classic = arcade('target', targetGame), modern = arcade('target', sightGame);
export const mount: typeof classic = context => (context.palette.generation === 'g1' ? modern : classic)(context);
const oldPreview = arcadePreview(targetGame), newPreview = arcadePreview(sightGame);
export const preview: typeof oldPreview = (canvas, settings, palette) =>
  (palette.generation === 'g1' ? newPreview : oldPreview)(canvas, settings, palette);
