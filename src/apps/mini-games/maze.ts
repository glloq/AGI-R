/*
 * MJ-3 (docs/86) « Labyrinthe »: a maze drawn from the seed (always one way out); the probe goes
 * from the top left corner to the exit at the bottom right. No loss: the steps are counted.
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, block, orb, type ArcadeGame, type ArcadeState } from './arcade';

/** Open sides of each cell: north 1, east 2, south 4, west 8. */
export interface MazeState extends ArcadeState { cols: number; rows: number; open: number[]; at: number; steps: number; repeat: number }

const W = 480, H = 360;
/** By level, from « Découverte » (-1) to « Maître » (4) (JEUX-3). */
const SIZES = [[6, 4], [8, 6], [12, 9], [16, 12], [20, 15], [24, 18]] as const;
const MOVES = [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]] as const;

/** A perfect maze by a depth first walk (iterative: no deep recursion on 300 cells). */
export function carve(cols: number, rows: number, seed: number) {
  const next = random(seed);
  const open = new Array<number>(cols * rows).fill(0);
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const cell = stack.at(-1)!;
    const x = cell % cols, y = Math.floor(cell / cols);
    const options = MOVES.filter(([, dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < cols && y + dy < rows && !seen.has((y + dy) * cols + x + dx));
    if (!options.length) { stack.pop(); continue; }
    const [side, dx, dy, back] = options[Math.floor(next() * options.length)]!;
    const other = (y + dy) * cols + x + dx;
    open[cell]! |= side;
    open[other]! |= back;
    seen.add(other);
    stack.push(other);
  }
  return open;
}

export function move(state: MazeState, side: 1 | 2 | 4 | 8) {
  if (!(state.open[state.at]! & side)) return;
  const [, dx, dy] = MOVES.find(([value]) => value === side)!;
  state.at += dy * state.cols + dx;
  state.steps++;
  if (state.at === state.open.length - 1) state.phase = 'won';
}

const KEYS: Record<string, 1 | 2 | 4 | 8> = { arrowup: 1, z: 1, w: 1, arrowright: 2, d: 2, arrowdown: 4, s: 4, arrowleft: 8, q: 8, a: 8 };
const cellSize = (state: MazeState) => Math.floor(Math.min((W - 20) / state.cols, (H - 20) / state.rows));

export const mazeGame: ArcadeGame<MazeState> = {
  width: W, height: H, eventDriven: true, repeatDirections: true,
  init(level, seed) {
    const [cols, rows] = SIZES[level + 1]!;
    return { phase: 'ready', cols, rows, open: carve(cols, rows, seed), at: 0, steps: 0, repeat: 0 };
  },
  step(state, input, seconds) {
    const before = state.steps;
    for (const key of input.pressed) if (KEYS[key]) { move(state, KEYS[key]); state.repeat = 0.25; }
    // A key held repeats every 0.11 s after a short wait.
    const held = input.up ? 1 : input.right ? 2 : input.down ? 4 : input.left ? 8 : 0;
    if (held && !input.pressed.size) {
      state.repeat -= seconds;
      if (state.repeat <= 0) { move(state, held as 1 | 2 | 4 | 8); state.repeat = 0.11; }
    }
    const size = cellSize(state), left = (W - size * state.cols) / 2, top = (H - size * state.rows) / 2;
    for (const tap of input.taps) {
      const dx = tap.x - (left + (state.at % state.cols + 0.5) * size), dy = tap.y - (top + (Math.floor(state.at / state.cols) + 0.5) * size);
      move(state, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 8) : (dy > 0 ? 4 : 1));
    }
    return state.steps !== before;
  },
  draw(g, state, palette) {
    const logic = palette.generation === 'g0';
    if (logic) { g.fillStyle = palette.background; g.fillRect(0, 0, W, H); }
    else clear(g, W, H, palette);
    const size = cellSize(state), left = (W - size * state.cols) / 2, top = (H - size * state.rows) / 2;
    if (logic) {
      const unit = Math.floor((size - 4) / 3);
      g.fillStyle = palette.accent;
      for (let i = 0; i < 9; i += 2) g.fillRect(left + state.cols * size - size / 2 + (i % 3 - 1.5) * unit,
        top + state.rows * size - size / 2 + (Math.floor(i / 3) - 1.5) * unit, unit, unit);
    } else block(g, left + (state.cols - 1) * size + 3, top + (state.rows - 1) * size + 3, size - 6, size - 6, palette.good, 4);
    g.strokeStyle = logic ? palette.accent : palette.ink;
    g.lineWidth = logic && size >= 30 ? 4 : 2;
    g.lineCap = logic ? 'square' : 'round';
    g.beginPath();
    state.open.forEach((open, cell) => {
      const x = left + (cell % state.cols) * size, y = top + Math.floor(cell / state.cols) * size;
      if (!(open & 1)) { g.moveTo(x, y); g.lineTo(x + size, y); }
      if (!(open & 8)) { g.moveTo(x, y); g.lineTo(x, y + size); }
      if (cell % state.cols === state.cols - 1 && !(open & 2)) { g.moveTo(x + size, y); g.lineTo(x + size, y + size); }
      if (Math.floor(cell / state.cols) === state.rows - 1 && !(open & 4)) { g.moveTo(x, y + size); g.lineTo(x + size, y + size); }
    });
    g.stroke();
    if (logic) {
      const x = left + (state.at % state.cols + 0.5) * size, y = top + (Math.floor(state.at / state.cols) + 0.5) * size;
      g.fillStyle = palette.accent;
      g.beginPath(); g.arc(x, y, size * 0.36, 0, 2 * Math.PI); g.fill();
      g.fillStyle = palette.background;
      g.beginPath(); g.arc(x, y, size * 0.15, 0, 2 * Math.PI); g.fill();
    } else orb(g, left + (state.at % state.cols + 0.5) * size, top + (Math.floor(state.at / state.cols) + 0.5) * size, size * 0.32, palette.accent, true);
  },
  status: state => `Pas : ${state.steps}`,
  tally: state => ({ score: 0, hurt: 0, moves: state.steps }),
};

export const mount = arcade('maze', mazeGame);
export const preview = arcadePreview(mazeGame);
