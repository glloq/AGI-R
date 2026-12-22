/*
 * MJ-8 (docs/86) « Tunnel »: the probe flies through a winding duct that scrolls to the left. It
 * falls on its own; a click, Space or ↑ pushes it up. Touching a wall costs a life (a second of
 * grace after each); holding out until the end of the countdown wins.
 */
import { plate, probe } from './industrial';
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, orb, type ArcadeGame, type ArcadeState } from './arcade';

/** One slice of duct every `SLICE` pixels: its ceiling and floor. */
interface Slice { top: number; bottom: number }
export interface TunnelState extends ArcadeState { level: number; y: number; vy: number; scroll: number; time: number; duration: number; hits: number; lives: number; grace: number; slices: Slice[]; center: number; next: () => number }

const W = 480, H = 360, SLICE = 24, X = 110, RADIUS = 9, GRAVITY = 520, PUSH = -210;

function addSlice(state: TunnelState) {
  const gap = Math.max(110, 230 - 20 * Math.min(3, state.level) - 40 * (state.time / state.duration));
  state.center = Math.max(gap / 2 + 10, Math.min(H - gap / 2 - 10, state.center + (state.next() - 0.5) * (18 + 4 * Math.min(3, state.level))));
  state.slices.push({ top: state.center - gap / 2, bottom: state.center + gap / 2 });
}

/** The duct around the probe's x. */
export function sliceAt(state: TunnelState, x: number) {
  return state.slices[Math.floor((x + state.scroll) / SLICE)];
}

export const tunnelGame: ArcadeGame<TunnelState> = {
  width: W, height: H,
  init(level, seed, tune) {
    const state: TunnelState = { phase: 'ready', level, y: H / 2, vy: 0, scroll: 0, time: 0, duration: tune?.goal ?? 15 + 5 * level, hits: 0, lives: tune?.lives ?? (level > 3 ? 2 : 3), grace: 0, slices: [], center: H / 2, next: random(seed) };
    // A straight start, then the duct winds.
    for (let i = 0; i < W / SLICE + 2; i++) {
      if (i < 8) state.slices.push({ top: H / 2 - 120, bottom: H / 2 + 120 });
      else addSlice(state);
    }
    return state;
  },
  step(state, input, seconds) {
    state.time += seconds;
    state.grace -= seconds;
    const flap = input.taps.length > 0 || input.pressed.has(' ') || input.pressed.has('arrowup') || input.pressed.has('z') || input.pressed.has('w');
    state.vy = flap ? PUSH : Math.min(320, state.vy + GRAVITY * seconds);
    state.y += state.vy * seconds;
    state.scroll += (110 + 15 * Math.min(3, state.level)) * seconds;
    while (state.slices.length * SLICE < state.scroll + W + SLICE) addSlice(state);
    const slice = sliceAt(state, X);
    if (slice && state.grace <= 0 && (state.y - RADIUS < slice.top || state.y + RADIUS > slice.bottom)) {
      state.hits++;
      state.grace = 1.2;
      state.y = (slice.top + slice.bottom) / 2;
      state.vy = 0;
    }
    state.y = Math.max(RADIUS, Math.min(H - RADIUS, state.y));
    if (state.hits >= state.lives) state.phase = 'lost';
    else if (state.time >= state.duration) state.phase = 'won';
  },
  draw(g, state, palette) {
    if (palette.generation === 'g2') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      const first = Math.floor(state.scroll / SLICE);
      for (let i = first; i < first + W / SLICE + 2; i++) {
        const slice = state.slices[i];
        if (!slice) continue;
        const x = Math.round(i * SLICE - state.scroll);
        const a = Math.round(slice.top), b = Math.round(slice.bottom);
        plate(g, x, 0, SLICE - 1, a); plate(g, x, b, SLICE - 1, H - b);
        g.fillStyle = i % 2 ? '#ffba5a' : '#ffe3a0';
        g.fillRect(x, a - 5, SLICE, 5); g.fillRect(x, b, SLICE, 5);
        if (!(i % 4)) {
          g.fillStyle = '#7c9aaa';
          g.fillRect(x + 8, a - 14, 8, 4); g.fillRect(x + 8, b + 10, 8, 4);
        }
      }
      probe(g, X, state.y, RADIUS, state.grace > 0);
      g.fillStyle = palette.background; g.fillRect(W - 84, 3, 80, 27);
      g.fillStyle = palette.ink; g.font = 'bold 18px monospace'; g.textAlign = 'right';
      g.fillText(Math.max(0, Math.ceil(state.duration - state.time)) + ' s', W - 12, 23);
      return;
    }
    clear(g, W, H, palette, palette.dim);
    g.fillStyle = palette.background;
    const first = Math.floor(state.scroll / SLICE);
    for (let i = first; i < first + W / SLICE + 2; i++) {
      const slice = state.slices[i];
      if (slice) g.fillRect(i * SLICE - state.scroll, slice.top, SLICE + 1, slice.bottom - slice.top);
    }
    if (state.grace <= 0 || Math.floor(state.grace * 10) % 2) orb(g, X, state.y, RADIUS, palette.accent, true);
    g.fillStyle = palette.ink;
    g.font = 'bold 16px sans-serif';
    g.textAlign = 'right';
    g.fillText(`${Math.max(0, Math.ceil(state.duration - state.time))} s`, W - 10, 22);
  },
  status: state => `Tenir : ${Math.max(0, Math.ceil(state.duration - state.time))} s · Chocs : ${state.hits} / ${state.lives}`,
  tally: state => ({ score: 0, hurt: state.hits }),
};

export const mount = arcade('tunnel', tunnelGame);
const historical = arcadePreview(tunnelGame);
// Keep the preview probe in the duct instead of falling through the floor during grace.
const flight = arcadePreview<TunnelState>({ ...tunnelGame, step(state, input, seconds) {
  tunnelGame.step(state, state.y > H / 2 + 22 ? { ...input, taps: [{ x: X, y: state.y }] } : input, seconds);
} });
export const preview: typeof historical = (canvas, settings, palette) =>
  (palette.generation === 'g2' ? flight : historical)(canvas, settings, palette);
