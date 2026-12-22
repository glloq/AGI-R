/*
 * MJ-8 (docs/86) « Traversée »: carts run left and right on rails; the probe crosses the hall one
 * cell at a time, from the bottom row to the top one. A cart that touches it sends it back to the
 * start (a life lost). Crossing `goal` times wins.
 */
import { plate, probe } from './industrial';
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, block, orb, type ArcadeGame, type ArcadeState } from './arcade';

interface Lane { speed: number; carts: { x: number; w: number }[] }
export interface CrossingState extends ArcadeState { col: number; row: number; lanes: (Lane | undefined)[]; crossed: number; goal: number; hits: number; lives: number; grace: number }

const W = 480, H = 360, COLS = 12, ROWS = 9, CELL = 40;
const START = { col: 6, row: ROWS - 1 };

export const crossingGame: ArcadeGame<CrossingState> = {
  width: W, height: H,
  init(level, seed, tune) {
    const next = random(seed);
    // Rows 1 to 7 are rails, but the middle one is a rest; more carts and speed with the level.
    const lanes = Array.from({ length: ROWS }, (_, row): Lane | undefined => {
      if (row === 0 || row === ROWS - 1 || row === 4) return undefined;
      const speed = (50 + 18 * level + next() * 50) * (row % 2 ? 1 : -1);
      const carts: Lane['carts'] = [];
      const count = 2 + Math.floor(next() * (1.5 + level * 0.5));
      for (let i = 0; i < count; i++) carts.push({ x: (i / count) * W + next() * 40, w: CELL * (1 + Math.floor(next() * 2)) });
      return { speed, carts };
    });
    return { phase: 'ready', ...START, lanes, crossed: 0, goal: tune?.goal ?? 2, hits: 0, lives: tune?.lives ?? 3, grace: 0 };
  },
  step(state, input, seconds) {
    state.grace -= seconds;
    const moves: Record<string, [number, number]> = { arrowup: [0, -1], z: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], q: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    const steps = [...input.pressed].map(key => moves[key]).filter(Boolean) as [number, number][];
    for (const tap of input.taps) {
      const dx = tap.x - (state.col + 0.5) * CELL, dy = tap.y - (state.row + 0.5) * CELL;
      steps.push(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
    }
    for (const [dx, dy] of steps) {
      state.col = Math.max(0, Math.min(COLS - 1, state.col + dx));
      state.row = Math.max(0, Math.min(ROWS - 1, state.row + dy));
      if (state.row === 0) {
        state.crossed++;
        if (state.crossed >= state.goal) { state.phase = 'won'; return; }
        Object.assign(state, START);
      }
    }
    for (const lane of state.lanes) if (lane) for (const cart of lane.carts) {
      cart.x += lane.speed * seconds;
      if (lane.speed > 0 && cart.x > W) cart.x -= W + cart.w;
      if (lane.speed < 0 && cart.x + cart.w < 0) cart.x += W + cart.w;
    }
    const lane = state.lanes[state.row];
    const x = (state.col + 0.5) * CELL;
    if (state.grace <= 0 && lane?.carts.some(cart => x + 12 > cart.x && x - 12 < cart.x + cart.w)) {
      state.hits++;
      state.grace = 1;
      Object.assign(state, START);
      if (state.hits >= state.lives) state.phase = 'lost';
    }
  },
  draw(g, state, palette) {
    if (palette.generation === 'g2') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      state.lanes.forEach((lane, row) => {
        const y = row * CELL;
        if (!lane) {
          plate(g, 0, y, W, CELL, row ? '#315666' : '#216655');
          g.fillStyle = palette.ink; g.textAlign = 'center'; g.font = 'bold 15px monospace';
          for (const x of [80, 400]) g.fillText(row === 0 ? '↑ SORTIE ↑' : row === 4 ? 'ABRI' : 'DÉPART', x, y + 25);
          return;
        }
        g.fillStyle = '#557181';
        for (const dy of [7, 31]) g.fillRect(0, y + dy, W, 2);
        for (const cart of lane.carts) {
          const x = Math.round(cart.x);
          plate(g, x + 2, y + 5, cart.w - 4, 30, '#f88a52');
          g.fillStyle = '#192536'; g.font = 'bold 22px monospace'; g.textAlign = 'center';
          g.fillText(lane.speed > 0 ? '»' : '«', x + cart.w / 2, y + 26);
          for (const dx of [6, cart.w - 14]) g.fillRect(x + dx, y + 32, 8, 5);
        }
      });
      probe(g, (state.col + 0.5) * CELL, (state.row + 0.5) * CELL, 13, state.grace > 0);
      return;
    }
    clear(g, W, H, palette);
    g.fillStyle = palette.dim;
    for (let row = 0; row < ROWS; row++) if (state.lanes[row]) g.fillRect(0, row * CELL + CELL / 2 - 1, W, 2);
    g.fillStyle = palette.good;
    g.globalAlpha = 0.35;
    g.fillRect(0, 0, W, CELL);
    g.globalAlpha = 1;
    g.fillStyle = palette.bad;
    state.lanes.forEach((lane, row) => lane?.carts.forEach(cart => block(g, cart.x + 2, row * CELL + 6, cart.w - 4, CELL - 12, palette.bad, 6)));
    if (state.grace <= 0 || Math.floor(state.grace * 10) % 2) orb(g, (state.col + 0.5) * CELL, (state.row + 0.5) * CELL, 13, palette.accent, true);
  },
  status: state => `Traversées : ${state.crossed} / ${state.goal} · Chocs : ${state.hits} / ${state.lives}`,
  tally: state => ({ score: state.crossed, hurt: state.hits, moves: state.row * COLS + state.col }),
};

export const mount = arcade('crossing', crossingGame);
export const preview = arcadePreview(crossingGame);
