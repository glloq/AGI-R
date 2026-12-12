/*
 * Lot E-7a (docs/73, greg answers 420–422): the panel of a mini-game seen from above, opened in the
 * focus panel of its screen (the frame of the terminal). « Tuyaux »: a click (or Space on the tile
 * chosen with the arrows) turns a tile a quarter; the water fills what the entry reaches. Loaded
 * on the first mini-game opened: nothing in the game's first download.
 */
import { EAST, GRID_GAMES, NORTH, SOUTH, WEST, gridPress, gridPuzzle, gridSolved, pipeFlow, type GridGameId, type PipeGrid } from '../content/grid-games';
import { el } from './dom';

interface GridSettings { readonly game: GridGameId; readonly size: number; readonly seed: number; readonly reset?: true }

/** The grids being played, kept when the panel closes (answer 422) unless the author resets them. */
const kept = new Map<string, { grid: PipeGrid; moves: number; key: string }>();

const CELL = 56;
const MARGIN = 18;

/** Draws the grid: tiles, the water that flows, the entry and exit arrows, the chosen tile. */
export function drawPipes(canvas: HTMLCanvasElement, grid: PipeGrid, cursor = -1, solved = false) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const { size } = grid;
  const { wet } = pipeFlow(grid);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#10181d';
  g.fillRect(0, 0, canvas.width, canvas.height);
  const at = (cell: number) => [MARGIN + (cell % size) * CELL, MARGIN + Math.floor(cell / size) * CELL] as const;
  for (let cell = 0; cell < size * size; cell++) {
    const [x, y] = at(cell);
    g.fillStyle = cell === cursor ? '#2b3c46' : '#1b262d';
    g.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    const tile = grid.tiles[cell]!;
    const cx = x + CELL / 2, cy = y + CELL / 2;
    g.strokeStyle = wet.has(cell) ? (solved ? '#6fdc8c' : '#4fb3e8') : '#7d8b93';
    g.lineWidth = 10;
    g.lineCap = 'round';
    for (const [side, dx, dy] of [[NORTH, 0, -1], [EAST, 1, 0], [SOUTH, 0, 1], [WEST, -1, 0]] as const) {
      if (!(tile & side)) continue;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + dx * CELL / 2, cy + dy * CELL / 2);
      g.stroke();
    }
  }
  // Entry (west) and exit (east).
  g.fillStyle = '#4fb3e8';
  const arrow = (x: number, y: number) => { g.beginPath(); g.moveTo(x - 8, y - 8); g.lineTo(x + 4, y); g.lineTo(x - 8, y + 8); g.fill(); };
  arrow(MARGIN - 4, MARGIN + grid.entry * CELL + CELL / 2);
  g.fillStyle = solved ? '#6fdc8c' : '#e2b13c';
  arrow(MARGIN + size * CELL + 12, MARGIN + grid.exit * CELL + CELL / 2);
}

/** Taquin: numbered tiles, the empty cell dark; in place, a tile turns green. */
function drawSliding(g: CanvasRenderingContext2D, grid: PipeGrid, cursor: number, solved: boolean) {
  const { size } = grid;
  g.font = `bold ${Math.round(CELL * 0.42)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  grid.tiles.forEach((tile, cell) => {
    const x = MARGIN + (cell % size) * CELL, y = MARGIN + Math.floor(cell / size) * CELL;
    if (tile === 0) { g.fillStyle = cell === cursor ? '#2b3c46' : '#0b1114'; g.fillRect(x + 2, y + 2, CELL - 4, CELL - 4); return; }
    g.fillStyle = solved ? '#2f6b43' : cell === cursor ? '#4a6170' : tile === cell + 1 ? '#2d4a3a' : '#33434d';
    g.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
    g.fillStyle = '#e8eef1';
    g.fillText(String(tile), x + CELL / 2, y + CELL / 2 + 1);
  });
}

/** Interrupteurs: a round light per cell, lit yellow or off grey. */
function drawLights(g: CanvasRenderingContext2D, grid: PipeGrid, cursor: number, solved: boolean) {
  const { size } = grid;
  grid.tiles.forEach((tile, cell) => {
    const x = MARGIN + (cell % size) * CELL, y = MARGIN + Math.floor(cell / size) * CELL;
    g.fillStyle = cell === cursor ? '#2b3c46' : '#1b262d';
    g.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    g.beginPath();
    g.arc(x + CELL / 2, y + CELL / 2, CELL * 0.3, 0, Math.PI * 2);
    g.fillStyle = tile ? (solved ? '#6fdc8c' : '#f2c94c') : '#3a454c';
    g.fill();
  });
}

/** Draws the board of any mini-game (the panel and the Studio preview). */
export function drawGrid(canvas: HTMLCanvasElement, game: GridGameId, grid: PipeGrid, cursor = -1, solved = false) {
  if (game === 'pipes') return drawPipes(canvas, grid, cursor, solved);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.fillStyle = '#10181d';
  g.fillRect(0, 0, canvas.width, canvas.height);
  (game === 'sliding' ? drawSliding : drawLights)(g, grid, cursor, solved);
}

export function gridGame(id: string, title: string, settings: GridSettings, solvedAlready: boolean, solve: () => boolean) {
  const key = `${settings.game}:${settings.size}:${settings.seed}`;
  const fresh = () => ({ grid: gridPuzzle(settings.game, settings.size, settings.seed), moves: 0, key });
  const about = GRID_GAMES[settings.game];
  let state = !settings.reset && kept.get(id)?.key === key ? kept.get(id)! : fresh();
  let solved = solvedAlready;
  let cursor = 0;
  const side = MARGIN * 2 + settings.size * CELL;
  const canvas = el('canvas', { className: 'grid-game-canvas', width: side, height: side, tabIndex: 0 });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Mini-jeu « ${about.label} » ${settings.size} × ${settings.size} : ${about.rule.toLowerCase()}`);
  canvas.dataset.gridGame = settings.game;
  const status = el('p', { className: 'grid-game-status' });
  status.setAttribute('role', 'status');
  const restart = el('button', { type: 'button' }, 'Recommencer');
  restart.dataset.gridRestart = '';
  const show = () => {
    kept.set(id, state);
    canvas.dataset.gridMoves = String(state.moves);
    canvas.dataset.gridSolved = String(solved);
    canvas.dataset.gridTiles = state.grid.tiles.join(',');
    drawGrid(canvas, settings.game, state.grid, solved ? -1 : cursor, solved);
    status.textContent = solved ? about.done : `Coups : ${state.moves}`;
    restart.disabled = solved;
  };
  const turn = (cell: number) => {
    if (solved || cell < 0 || cell >= settings.size * settings.size) return;
    cursor = cell;
    const grid = gridPress(settings.game, state.grid, cell);
    if (grid === state.grid) { show(); return; }
    state = { ...state, grid, moves: state.moves + 1 };
    if (gridSolved(settings.game, state.grid)) solved = solve();
    show();
  };
  canvas.onclick = event => {
    const box = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - box.left) * canvas.width / box.width - MARGIN) / CELL);
    const y = Math.floor(((event.clientY - box.top) * canvas.height / box.height - MARGIN) / CELL);
    if (x >= 0 && y >= 0 && x < settings.size && y < settings.size) turn(y * settings.size + x);
  };
  canvas.onkeydown = event => {
    const n = settings.size;
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n };
    if (event.key in moves) {
      const next = cursor + moves[event.key]!;
      if (next >= 0 && next < n * n && !(Math.abs(moves[event.key]!) === 1 && Math.floor(next / n) !== Math.floor(cursor / n))) cursor = next;
      show();
    } else if (event.key === ' ' || event.key === 'Enter') turn(cursor);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  restart.onclick = () => { state = fresh(); cursor = 0; show(); };
  const element = el('div', { className: 'grid-game' },
    el('p', { className: 'grid-game-title' }, title),
    canvas,
    el('p', { className: 'hint' }, about.hint),
    el('div', { className: 'grid-game-actions' }, status, restart));
  show();
  return { element, focus: () => canvas.focus() };
}
