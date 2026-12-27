/*
 * Lots E-7a, E-7b (docs/73, greg answers 420–422) and MJ-1 (docs/86): the grid mini-games
 * (Tuyaux, Taquin, Interrupteurs) played in the common 2D window. A click (or Space on the tile
 * chosen with the arrows) acts on a tile. The drawing is shared with the Studio sheet's preview.
 * Loaded on the first mini-game opened: nothing in the game's first download.
 */
import { EAST, NORTH, SOUTH, WEST, gridPress, gridPuzzle, gridSolved, pipeFlow, type GridGameId, type PipeGrid } from '../content/grid-games';
import { MINI_GAMES, sizeWords } from '../content/mini-games';
import type { MiniGameSettings } from '../runtime/affordance';
import { MINI_GAME_RULES } from '../content/mini-game-rules';
import { keepRecord, recordOf } from './mini-games/records';
import { beep } from './mini-games/beeps';
import { block, clear, orb, resultOf, roundRect } from './mini-games/arcade';
import { soundEnabled } from './layout';
import { canvasPoint, mix, paletteOf, sharpen, stageCanvas, type MountMiniGame, type Palette } from './mini-games/stage';

/** The grids being played, kept when the window closes (answer 422) unless the author resets them. */
type Boards = Map<string, { grid: PipeGrid; moves: number; key: string }>;
const sessions = new WeakMap<object, Boards>();

const CELL = 56;
const MARGIN = 18;
/** The side of the drawing of a grid. */
const sideOf = (size: number) => MARGIN * 2 + size * CELL;
const DEFAULT = paletteOf(undefined);

/** Draws the grid: tiles, the water that flows, the entry and exit arrows, the chosen tile. */
export function drawPipes(canvas: HTMLCanvasElement, grid: PipeGrid, cursor = -1, solved = false, palette: Palette = DEFAULT) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const { size } = grid;
  const { wet } = pipeFlow(grid);
  clear(g, sideOf(size), sideOf(size), palette);
  const at = (cell: number) => [MARGIN + (cell % size) * CELL, MARGIN + Math.floor(cell / size) * CELL] as const;
  for (let cell = 0; cell < size * size; cell++) {
    const [x, y] = at(cell);
    block(g, x + 2, y + 2, CELL - 4, CELL - 4, cell === cursor ? mix(palette.dim, palette.ink, 0.2) : palette.dim, 6);
    const metal = palette.generation === 'g2';
    if (metal) {
      g.fillStyle = '#283d4c'; g.fillRect(x + 3, y + 3, 50, 50);
      g.fillStyle = '#7795a6'; g.fillRect(x + 3, y + 3, 50, 3);
      g.fillStyle = '#11212d'; g.fillRect(x + 3, y + 50, 50, 3);
      g.fillStyle = '#9eb3bb';
      for (const d of [8, 44]) g.fillRect(x + d, y + d, 4, 4);
      if (cell === cursor) {
        g.strokeStyle = '#ffcd64'; g.lineWidth = 3; g.strokeRect(x + 3, y + 3, 50, 50);
      }
    }
    const tile = grid.tiles[cell]!;
    const cx = x + CELL / 2, cy = y + CELL / 2;
    g.strokeStyle = wet.has(cell) ? (solved ? palette.good : palette.accent) : mix(palette.ink, palette.background, 0.45);
    g.lineWidth = 10;
    g.lineCap = 'round';
    for (const [side, dx, dy] of [[NORTH, 0, -1], [EAST, 1, 0], [SOUTH, 0, 1], [WEST, -1, 0]] as const) {
      if (!(tile & side)) continue;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + dx * CELL / 2, cy + dy * CELL / 2);
      if (metal) {
        g.save();
        g.strokeStyle = '#081522'; g.lineWidth = 20; g.stroke();
        g.strokeStyle = '#98adba'; g.lineWidth = 15; g.stroke();
        g.strokeStyle = wet.has(cell) ? (solved ? palette.good : palette.accent) : '#192e39';
        g.lineWidth = 10; g.stroke();
        if (wet.has(cell)) {
          g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.setLineDash([4, 8]); g.stroke();
        }
        g.restore();
      } else g.stroke();
    }
  }
  // Entry (west) and exit (east).
  g.fillStyle = palette.accent;
  const arrow = (x: number, y: number) => { g.beginPath(); g.moveTo(x - 8, y - 8); g.lineTo(x + 4, y); g.lineTo(x - 8, y + 8); g.fill(); };
  arrow(MARGIN - 4, MARGIN + grid.entry * CELL + CELL / 2);
  g.fillStyle = solved ? palette.good : '#e2b13c';
  arrow(MARGIN + size * CELL + 12, MARGIN + grid.exit * CELL + CELL / 2);
}

/** Taquin: numbered tiles, the empty cell dark; in place, a tile turns green. */
function drawSliding(g: CanvasRenderingContext2D, grid: PipeGrid, cursor: number, solved: boolean, palette: Palette) {
  const { size } = grid;
  g.font = `bold ${Math.round(CELL * 0.42)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  grid.tiles.forEach((tile, cell) => {
    const x = MARGIN + (cell % size) * CELL, y = MARGIN + Math.floor(cell / size) * CELL;
    if (palette.generation === 'g0') {
      const { accent, background } = palette;
      const active = cell === cursor;
      g.strokeStyle = accent; g.lineWidth = active ? 4 : 2;
      g.strokeRect(x + 4, y + 4, CELL - 8, CELL - 8);
      g.fillStyle = accent;
      if (!tile) {
        for (let j = 0; j < 5; j++) g.fillRect(x + 12 + j * 7, y + 26, 4, 4);
        return;
      }
      if (active) g.fillRect(x + 8, y + 8, CELL - 16, CELL - 16);
      g.fillStyle = active ? background : accent;
      g.font = 'bold 26px monospace';
      g.fillText(String(tile), x + CELL / 2, y + CELL / 2);
      if (tile === cell + 1) g.fillRect(x + 15, y + 42, 26, 3);
      return;
    }
    if (tile === 0) { g.fillStyle = cell === cursor ? mix(palette.dim, palette.ink, 0.2) : mix(palette.background, '#000000', 0.3); roundRect(g, x + 2, y + 2, CELL - 4, CELL - 4, 6); g.fill(); return; }
    block(g, x + 3, y + 3, CELL - 6, CELL - 6, solved ? mix(palette.good, palette.background, 0.5) : cell === cursor ? mix(palette.dim, palette.ink, 0.3) : tile === cell + 1 ? mix(palette.good, palette.dim, 0.75) : mix(palette.dim, palette.ink, 0.1), 8);
    g.fillStyle = palette.ink;
    g.fillText(String(tile), x + CELL / 2, y + CELL / 2 + 1);
  });
}

/** Interrupteurs: a round light per cell, lit in the accent colour or off. */
function drawLights(g: CanvasRenderingContext2D, grid: PipeGrid, cursor: number, solved: boolean, palette: Palette) {
  const { size } = grid;
  grid.tiles.forEach((tile, cell) => {
    const x = MARGIN + (cell % size) * CELL, y = MARGIN + Math.floor(cell / size) * CELL;
    block(g, x + 2, y + 2, CELL - 4, CELL - 4, cell === cursor ? mix(palette.dim, palette.ink, 0.2) : palette.dim, 6);
    if (palette.generation === 'g0') {
      g.fillStyle = palette.background; g.fillRect(x, y, CELL, CELL);
      g.strokeStyle = palette.accent; g.lineWidth = 2; g.strokeRect(x + 8, y + 8, 40, 40);
      if (tile) {
        g.fillStyle = palette.accent;
        for (let dy = 12; dy < 44; dy += 8) g.fillRect(x + 12, y + dy, 32, 6);
      }
      if (cell === cursor) { g.lineWidth = 4; g.strokeRect(x + 2, y + 2, 52, 52); }
      return;
    }
    if (tile) orb(g, x + CELL / 2, y + CELL / 2, CELL * 0.3, solved ? palette.good : palette.accent, true);
    else { g.beginPath(); g.arc(x + CELL / 2, y + CELL / 2, CELL * 0.3, 0, Math.PI * 2); g.fillStyle = mix(palette.background, palette.ink, 0.22); g.fill(); }
  });
}

/** Draws the board of a grid game (the window and the Studio preview). */
export function drawGrid(canvas: HTMLCanvasElement, game: GridGameId, grid: PipeGrid, cursor = -1, solved = false, palette: Palette = DEFAULT) {
  if (game === 'pipes') return drawPipes(canvas, grid, cursor, solved, palette);
  const g = canvas.getContext('2d');
  if (!g) return;
  clear(g, sideOf(grid.size), sideOf(grid.size), palette, palette.generation === 'g0' ? palette.background : undefined);
  (game === 'sliding' ? drawSliding : drawLights)(g, grid, cursor, solved, palette);
}

export const mount: MountMiniGame = context => {
  const settings = context.settings;
  const game = settings.game as GridGameId;
  const key = `${game}:${settings.size}:${settings.seed}`;
  const fresh = () => ({ grid: gridPuzzle(game, settings.size, settings.seed), moves: 0, key });
  const about = MINI_GAMES[game], rules = MINI_GAME_RULES[game];
  const kept: Boards | undefined = context.session ? sessions.get(context.session) ?? new Map() : undefined;
  if (context.session && kept) sessions.set(context.session, kept);
  const previous = kept?.get(context.id);
  let state = !settings.reset && previous?.key === key ? previous : fresh();
  let solved = context.solved;
  let cursor = 0;
  let newRecord = false;
  const side = sideOf(settings.size);
  const canvas = stageCanvas(side, side, game);
  canvas.classList.add('grid-game-canvas');
  canvas.setAttribute('aria-label', `Mini-jeu « ${about.label} » ${settings.size} × ${settings.size} : ${rules.rule.toLowerCase()}. ${rules.hint}`);
  canvas.dataset.gridGame = game;
  // JEUX-4: a fresh grid opens on the window's card (the rule, the controls); one already begun does not.
  let waiting = !!context.card && !solved && !state.moves;
  const resume = () => { waiting = false; show(); canvas.focus(); };
  const show = () => {
    if (kept) {
      kept.delete(context.id);
      if (!settings.reset) kept.set(context.id, state);
      if (kept.size > 64) kept.delete(kept.keys().next().value!);
    }
    canvas.dataset.gridMoves = String(state.moves);
    canvas.dataset.gridSolved = String(solved);
    canvas.dataset.miniPhase = solved ? 'won' : 'play';
    canvas.dataset.gridTiles = state.grid.tiles.join(',');
    drawGrid(canvas, game, state.grid, solved ? -1 : cursor, solved, context.palette);
    // MJ-5: the fewest moves of this grid in this browser.
    const best = recordOf(`${key}:moves`);
    context.card?.(!solved && !waiting ? undefined : {
      kind: solved ? 'won' : state.moves ? 'pause' : 'ready', level: sizeWords(game, settings.size),
      ...(solved ? { text: `${resultOf(rules.done)}${state.moves ? ` En ${state.moves} coups.` : ''}` } : { go: resume }),
      ...(newRecord ? { record: 'Nouveau record !' } : best === undefined ? {} : { record: `Record : ${best} coups` }),
    });
    context.status(solved ? `${rules.done}${state.moves ? ` En ${state.moves} coups${newRecord ? ' : nouveau record !' : ''}` : ''}` : `Coups : ${state.moves}${best === undefined ? '' : ` · Record : ${best}`}`);
  };
  const turn = (cell: number) => {
    if (solved || cell < 0 || cell >= settings.size * settings.size) return;
    cursor = cell;
    const grid = gridPress(game, state.grid, cell);
    if (grid === state.grid) { show(); return; }
    state = { ...state, grid, moves: state.moves + 1 };
    if (gridSolved(game, state.grid)) {
      if (context.session) newRecord = keepRecord(`${key}:moves`, state.moves);
      solved = context.win();
    }
    beep(gridSolved(game, state.grid) ? 'win' : 'move', soundEnabled());
    show();
  };
  canvas.onclick = event => {
    if (waiting) { resume(); return; }
    const point = canvasPoint(canvas, event);
    const x = Math.floor((point.x - MARGIN) / CELL), y = Math.floor((point.y - MARGIN) / CELL);
    if (x >= 0 && y >= 0 && x < settings.size && y < settings.size) turn(y * settings.size + x);
  };
  canvas.onkeydown = event => {
    if (waiting && [' ', 'Enter'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); resume(); return; }
    if (event.key.startsWith('Arrow')) waiting = false;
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
  const settle = sharpen(canvas, show);
  show();
  return {
    element: canvas,
    focus: () => canvas.focus(),
    restart: () => { state = fresh(); cursor = 0; waiting = false; show(); },
    pause: () => { if (!solved) { waiting = !waiting; show(); } },
    dispose: () => { settle(); canvas.onclick = canvas.onkeydown = null; },
  };
};

/** MJ-4: the grid as first seen, for the Studio sheet. */
export function preview(canvas: HTMLCanvasElement, settings: MiniGameSettings, palette: Palette) {
  const side = sideOf(settings.size);
  canvas.width = side;
  canvas.height = side;
  const game = settings.game as GridGameId;
  const grid = gridPuzzle(game, settings.size, settings.seed);
  drawGrid(canvas, game, grid, -1, false, palette);
  // JEUX-1: what this grid asks, in a few words.
  return game === 'lights' ? `${grid.tiles.filter(tile => !tile).length} voyants éteints sur ${grid.tiles.length}`
    : game === 'sliding' ? `${grid.tiles.filter((tile, cell) => tile && tile !== cell + 1).length} fusibles à replacer sur ${grid.tiles.length - 1}`
      : `${grid.tiles.length} tuyaux à orienter`;
}
