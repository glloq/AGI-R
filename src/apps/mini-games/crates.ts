/*
 * MJ-8 (docs/86) « Caisses »: push every crate onto a marked cell. A crate moves only when pushed,
 * one at a time, never pulled. Small boards drawn by hand (each checked solvable by a test), the
 * seed picks one of the level's boards and may mirror it. No loss: U takes a move back.
 */
import { plate, probe } from './industrial';
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, block, orb, type ArcadeGame, type ArcadeState } from './arcade';

/** `#` wall, `.` goal, `$` crate, `*` crate on a goal, `@` probe, `+` probe on a goal. */
/** By level, from « Découverte » (-1, one crate) to « Maître » (4, four crates and 41 to 56 moves) (JEUX-3). */
export const CRATE_BOARDS: readonly (readonly string[])[][] = [
  [['#######', '#     #', '#@ $ .#', '#     #', '#######'],
    ['#####', '# . #', '#   #', '# $ #', '# @ #', '#####']],
  [['#######', '#     #', '# @$. #', '#     #', '#######'],
    ['######', '#  . #', '#  $ #', '#  @ #', '######']],
  [['########', '#      #', '# $  . #', '# @$ . #', '#      #', '########'],
    ['#######', '#.  . #', '# $$  #', '#  @  #', '#######']],
  [['########', '#  #   #', '# $ .$ #', '#.  #  #', '## @  .#', '########'],
    ['#######', '#. #  #', '#  $  #', '#.$@  #', '##   ##', '#######']],
  [['########', '#.  #  #', '#  $$ .#', '# #@ $ #', '#.     #', '########'],
    ['#########', '#   #   #', '# $ # $ #', '#. $@$ .#', '#   #   #', '#.  #  .#', '#########']],
  [['########', '#. #  .#', '# $$ $ #', '#  #   #', '# $@ # #', '#.   #.#', '########'],
    ['#########', '#   #   #', '# $$#$$ #', '#   @   #', '##.# #.##', '#.     .#', '#########']],
];

export interface CratesState extends ArcadeState { cols: number; walls: boolean[]; goals: boolean[]; crates: number[]; at: number; moves: number; undo: { crates: number[]; at: number }[] }

const W = 480, H = 360;

/** The board as a state (mirrored left to right when `mirror`). */
export function board(rows: readonly string[], mirror = false): CratesState {
  const lines = rows.filter(Boolean).map(row => (mirror ? [...row].reverse().join('') : row));
  const cols = Math.max(...lines.map(line => line.length));
  const state: CratesState = { phase: 'ready', cols, walls: [], goals: [], crates: [], at: 0, moves: 0, undo: [] };
  lines.forEach((line, y) => {
    for (let x = 0; x < cols; x++) {
      const cell = y * cols + x, c = line[x] ?? '#';
      state.walls[cell] = c === '#';
      state.goals[cell] = c === '.' || c === '*' || c === '+';
      if (c === '$' || c === '*') state.crates.push(cell);
      if (c === '@' || c === '+') state.at = cell;
    }
  });
  return state;
}

/** Moves the probe by `delta` cells, pushing a crate if one is there and the cell behind is free. */
export function push(state: CratesState, delta: number) {
  const to = state.at + delta;
  if (state.walls[to] !== false) return;
  const crate = state.crates.indexOf(to);
  if (crate >= 0) {
    const behind = to + delta;
    if (state.walls[behind] !== false || state.crates.includes(behind)) return;
    state.undo.push({ crates: [...state.crates], at: state.at });
    state.crates[crate] = behind;
  } else state.undo.push({ crates: [...state.crates], at: state.at });
  state.at = to;
  state.moves++;
  if (state.crates.every(cell => state.goals[cell])) state.phase = 'won';
}

const placed = (state: CratesState) => state.crates.filter(cell => state.goals[cell]).length;
const rows = (state: CratesState) => state.walls.length / state.cols;
const cellSize = (state: CratesState) => Math.floor(Math.min((W - 20) / state.cols, (H - 20) / rows(state), 56));

export const cratesGame: ArcadeGame<CratesState> = {
  width: W, height: H, eventDriven: true,
  init(level, seed) {
    const next = random(seed);
    const boards = CRATE_BOARDS[level + 1]!;
    return board(boards[Math.floor(next() * boards.length)]!, next() < 0.5);
  },
  step(state, input) {
    const d = { arrowup: -state.cols, z: -state.cols, w: -state.cols, arrowdown: state.cols, s: state.cols, arrowleft: -1, q: -1, a: -1, arrowright: 1, d: 1 } as Record<string, number>;
    for (const key of input.pressed) {
      if (key === 'u' || key === 'backspace') {
        const back = state.undo.pop();
        if (back) { state.crates = back.crates; state.at = back.at; state.moves++; }
      } else if (d[key]) push(state, d[key]);
    }
    const size = cellSize(state), left = (W - size * state.cols) / 2, top = (H - size * rows(state)) / 2;
    for (const tap of input.taps) {
      const dx = tap.x - (left + (state.at % state.cols + 0.5) * size), dy = tap.y - (top + (Math.floor(state.at / state.cols) + 0.5) * size);
      push(state, Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * state.cols);
    }
  },
  draw(g, state, palette) {
    if (palette.generation === 'g2') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      const size = cellSize(state), left = (W - size * state.cols) / 2, top = (H - size * rows(state)) / 2;
      state.walls.forEach((wall, cell) => {
        const x = left + cell % state.cols * size, y = top + Math.floor(cell / state.cols) * size;
        if (wall) { plate(g, x + 1, y + 1, size - 2, size - 2); return; }
        const dock = state.goals[cell];
        g.fillStyle = dock ? '#175048' : '#1b303d'; g.fillRect(x + 1, y + 1, size - 2, size - 2);
        if (dock) {
          g.strokeStyle = '#80ffb5'; g.lineWidth = 3; g.strokeRect(x + 3, y + 3, size - 6, size - 6);
          g.fillStyle = '#80ffb5';
          g.fillRect(x + size / 2 - 2, y + size / 4, 4, size / 2);
          g.fillRect(x + size / 4, y + size / 2 - 2, size / 2, 4);
        }
        if (state.crates.includes(cell)) {
          plate(g, x + 4, y + 4, size - 8, size - 8, dock ? '#80ffb5' : '#ffbd55');
          g.fillStyle = palette.background;
          if (dock) {
            g.font = 'bold ' + Math.floor(size / 2) + 'px sans-serif'; g.textAlign = 'center';
            g.fillText('✓', x + size / 2, y + size * 0.68);
          } else for (let i = -1; i <= 1; i++) g.fillRect(x + size * (0.5 + i * 0.14) - 1, y + 10, 3, size - 20);
        }
      });
      probe(g, left + (state.at % state.cols + 0.5) * size, top + (Math.floor(state.at / state.cols) + 0.5) * size, size * 0.3);
      return;
    }
    clear(g, W, H, palette);
    const size = cellSize(state), left = (W - size * state.cols) / 2, top = (H - size * rows(state)) / 2;
    state.walls.forEach((wall, cell) => {
      const x = left + (cell % state.cols) * size, y = top + Math.floor(cell / state.cols) * size;
      if (wall) block(g, x + 1, y + 1, size - 2, size - 2, palette.dim, 3);
      if (state.goals[cell]) { g.strokeStyle = palette.good; g.lineWidth = 2; g.strokeRect(x + size * 0.3, y + size * 0.3, size * 0.4, size * 0.4); }
    });
    for (const cell of state.crates) {
      const x = left + (cell % state.cols) * size + 4, y = top + Math.floor(cell / state.cols) * size + 4;
      block(g, x, y, size - 8, size - 8, state.goals[cell] ? palette.good : '#c08a3e', 4);
      g.strokeStyle = 'rgba(0, 0, 0, 0.3)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x + 5, y + 5); g.lineTo(x + size - 13, y + size - 13); g.moveTo(x + size - 13, y + 5); g.lineTo(x + 5, y + size - 13); g.stroke();
    }
    orb(g, left + (state.at % state.cols + 0.5) * size, top + (Math.floor(state.at / state.cols) + 0.5) * size, size * 0.3, palette.accent, true);
  },
  status: state => `Caisses : ${placed(state)} / ${state.crates.length} · Coups : ${state.moves}`,
  tally: state => ({ score: placed(state), hurt: 0, moves: state.moves }),
};

export const mount = arcade('crates', cratesGame);
export const preview = arcadePreview(cratesGame);
