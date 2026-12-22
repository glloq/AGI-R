/*
 * MJ-2 (docs/86) « Serpent »: the probe moves cell by cell and grows at each cell taken; the
 * edges and its own tail stop it. Taking enough cells wins.
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, block, orb, type ArcadeGame, type ArcadeState } from './arcade';
import { mix } from './stage';

type Cell = readonly [number, number];
export interface SnakeState extends ArcadeState { body: Cell[]; dir: Cell; turn: Cell[]; food: Cell; eaten: number; goal: number; clock: number; period: number; next: () => number }

const COLS = 24, ROWS = 18, SIZE = 20, W = COLS * SIZE, H = ROWS * SIZE;
const DIRS: Record<string, Cell> = { arrowup: [0, -1], z: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], q: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };

function place(state: SnakeState) {
  for (;;) {
    const cell: Cell = [Math.floor(state.next() * COLS), Math.floor(state.next() * ROWS)];
    if (!state.body.some(([x, y]) => x === cell[0] && y === cell[1])) { state.food = cell; return; }
  }
}

/** Queues a turn (two at most between moves); never straight back. */
export function steer(state: SnakeState, dir: Cell) {
  const last = state.turn.at(-1) ?? state.dir;
  if (state.turn.length >= 2 || (last[0] === -dir[0] && last[1] === -dir[1]) || (last[0] === dir[0] && last[1] === dir[1])) return;
  state.turn.push(dir);
}

export const snakeGame: ArcadeGame<SnakeState> = {
  width: W, height: H,
  init(level, seed, tune) {
    const state: SnakeState = { phase: 'ready', body: [[6, 9], [5, 9], [4, 9]], dir: [1, 0], turn: [], food: [0, 0], eaten: 0, goal: Math.min(60, tune?.goal ?? 8 + 3 * level), clock: 0, period: 1 / (6 + 1.5 * level), next: random(seed) };
    place(state);
    return state;
  },
  step(state, input, seconds) {
    for (const key of input.pressed) if (DIRS[key]) steer(state, DIRS[key]);
    // A tap turns toward its side of the head.
    for (const tap of input.taps) {
      const [hx, hy] = state.body[0]!;
      const dx = tap.x - (hx + 0.5) * SIZE, dy = tap.y - (hy + 0.5) * SIZE;
      steer(state, state.dir[0] !== 0 ? [0, dy < 0 ? -1 : 1] : [dx < 0 ? -1 : 1, 0]);
    }
    state.clock += seconds;
    while (state.clock >= state.period && state.phase === 'play') {
      state.clock -= state.period;
      state.dir = state.turn.shift() ?? state.dir;
      const [hx, hy] = state.body[0]!;
      const head: Cell = [hx + state.dir[0], hy + state.dir[1]];
      const eats = head[0] === state.food[0] && head[1] === state.food[1];
      const body = eats ? state.body : state.body.slice(0, -1);
      if (head[0] < 0 || head[1] < 0 || head[0] >= COLS || head[1] >= ROWS || body.some(([x, y]) => x === head[0] && y === head[1])) { state.phase = 'lost'; return; }
      state.body = [head, ...body];
      if (eats) {
        state.eaten++;
        if (state.eaten >= state.goal) { state.phase = 'won'; return; }
        place(state);
      }
    }
  },
  draw(g, state, palette) {
    if (palette.generation === 'g1') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      g.fillStyle = '#51427c';
      g.strokeStyle = '#51427c'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, W - 3, H - 3);
      for (let y = SIZE; y < H; y += SIZE) for (let x = SIZE; x < W; x += SIZE) g.fillRect(x - 1, y - 1, 2, 2);
      const fx = state.food[0] * SIZE, fy = state.food[1] * SIZE;
      g.fillStyle = '#68f79a';
      for (let j = -2; j <= 2; j++) {
        const w = 8 - Math.abs(j) * 3;
        g.fillRect(fx + 10 - w, fy + 8 + j * 3, w * 2, 3);
      }
      g.fillStyle = palette.background; g.fillRect(fx + 8, fy + 8, 4, 4);
      state.body.forEach(([col, row], i) => {
        const x = col * SIZE, y = row * SIZE;
        g.fillStyle = i ? palette.accent : '#67eaff';
        g.fillRect(x + 1, y + 1, 18, 18);
        g.fillStyle = palette.background;
        if (i) g.fillRect(x + 6, y + 6, 8, 8);
        else {
          const [dx, dy] = state.dir;
          for (const side of [-4, 4]) g.fillRect(x + 8 + dx * 4 + dy * side, y + 8 + dy * 4 + dx * side, 4, 4);
        }
      });
      return;
    }
    clear(g, W, H, palette);
    g.strokeStyle = palette.dim;
    g.lineWidth = 2;
    g.strokeRect(1, 1, W - 2, H - 2);
    orb(g, (state.food[0] + 0.5) * SIZE, (state.food[1] + 0.5) * SIZE, SIZE * 0.32, palette.good, true);
    state.body.forEach(([x, y], index) => block(g, x * SIZE + 1, y * SIZE + 1, SIZE - 2, SIZE - 2, index === 0 ? palette.ink : mix(palette.accent, palette.background, Math.min(0.45, index * 0.03)), 4));
  },
  status: state => `Cellules : ${state.eaten} / ${state.goal}`,
  tally: state => ({ score: state.eaten, hurt: 0 }),
};

export const mount = arcade('snake', snakeGame);
export const preview = arcadePreview(snakeGame);
