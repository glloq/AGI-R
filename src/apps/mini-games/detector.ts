/*
 * MJ-3 (docs/86) « Détecteur »: hidden leaks on a grid; each opened cell counts the leaks around
 * it. Open every safe cell to win; touching more leaks than allowed loses. The first cell opened
 * is always safe (the leaks are placed after it, from the seed).
 */
import { plate } from './industrial';
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, block, type ArcadeGame, type ArcadeState } from './arcade';
import { mix } from './stage';

export interface DetectorState extends ArcadeState { cols: number; rows: number; count: number; seed: number; leaks: boolean[] | undefined; opened: boolean[]; marked: boolean[]; touched: number; lives: number; cursor: number; marking: boolean }

const W = 480, H = 360, BAR = 36;
/** By level, from « Découverte » (-1) to « Maître » (4) (JEUX-3). */
const SIZES = [[5, 4], [6, 5], [8, 6], [10, 7], [12, 8], [14, 9]] as const;
const SHARE = [0.1, 0.12, 0.14, 0.16, 0.18, 0.2];
const COLORS = ['', '#4fb3e8', '#6fdc8c', '#f2c94c', '#f2994a', '#e5604f', '#bb6bd9', '#e8eef1', '#e8eef1'];

const around = (state: DetectorState, cell: number) => {
  const x = cell % state.cols, y = Math.floor(cell / state.cols);
  const list: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if ((dx || dy) && x + dx >= 0 && y + dy >= 0 && x + dx < state.cols && y + dy < state.rows) list.push((y + dy) * state.cols + x + dx);
  }
  return list;
};
export const leaksNear = (state: DetectorState, cell: number) => around(state, cell).filter(other => state.leaks![other]).length;

/** Opens a cell (and the cells around a cell with no leak near). */
export function open(state: DetectorState, cell: number) {
  if (state.opened[cell] || state.marked[cell]) return;
  if (!state.leaks) {
    // The leaks are placed at the first opening, away from it.
    const next = random(state.seed);
    const free = new Set([cell, ...around(state, cell)]);
    state.leaks = state.opened.map(() => false);
    for (let placed = 0; placed < state.count;) {
      const at = Math.floor(next() * state.leaks.length);
      if (!free.has(at) && !state.leaks[at]) { state.leaks[at] = true; placed++; }
    }
  }
  if (state.leaks[cell]) {
    state.opened[cell] = true;
    state.touched++;
    if (state.touched >= state.lives) state.phase = 'lost';
    return;
  }
  const queue = [cell];
  while (queue.length) {
    const at = queue.pop()!;
    if (state.opened[at] || state.marked[at]) continue;
    state.opened[at] = true;
    if (!leaksNear(state, at)) queue.push(...around(state, at).filter(other => !state.opened[other]));
  }
  if (state.leaks.every((leak, index) => leak || state.opened[index])) state.phase = 'won';
}

const cellSize = (state: DetectorState) => Math.floor(Math.min((W - 20) / state.cols, (H - BAR - 14) / state.rows));
const origin = (state: DetectorState) => { const size = cellSize(state); return { size, left: (W - size * state.cols) / 2, top: BAR + 6 }; };

export const detectorGame: ArcadeGame<DetectorState> = {
  width: W, height: H, eventDriven: true, alternateTap: true,
  init(level, seed, tune) {
    const [cols, rows] = SIZES[level + 1]!;
    const cells = cols * rows;
    return { phase: 'ready', cols, rows, count: Math.round(cells * SHARE[level + 1]!), seed, leaks: undefined, opened: new Array<boolean>(cells).fill(false), marked: new Array<boolean>(cells).fill(false), touched: 0, lives: tune?.lives ?? 1, cursor: 0, marking: false };
  },
  step(state, input) {
    const n = state.cols;
    const mark = (cell: number) => { if (!state.opened[cell]) state.marked[cell] = !state.marked[cell]; };
    for (const key of input.pressed) {
      const step = { arrowleft: -1, arrowright: 1, arrowup: -n, arrowdown: n }[key];
      if (step !== undefined) {
        const next = state.cursor + step;
        if (next >= 0 && next < state.opened.length && !(Math.abs(step) === 1 && Math.floor(next / n) !== Math.floor(state.cursor / n))) state.cursor = next;
      } else if (key === ' ' || key === 'enter') open(state, state.cursor);
      else if (key === 'f' || key === 'm') mark(state.cursor);
    }
    const { size, left, top } = origin(state);
    for (const tap of input.taps) {
      // The bar at the top switches between opening and marking (for touch screens).
      if (tap.y < BAR) { state.marking = !state.marking; continue; }
      const x = Math.floor((tap.x - left) / size), y = Math.floor((tap.y - top) / size);
      if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) continue;
      state.cursor = y * n + x;
      if (tap.alt || state.marking) mark(state.cursor); else open(state, state.cursor);
      if (state.phase !== 'play') break;
    }
  },
  draw(g, state, palette) {
    if (palette.generation === 'g2') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      const { size, left, top } = origin(state);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      plate(g, 30, 2, W - 60, 32, state.marking ? '#ffd079' : palette.accent);
      g.fillStyle = palette.background; g.font = 'bold 16px monospace';
      g.fillText(state.marking ? '⚑ MARQUER   ·   Toucher pour ouvrir' : 'OUVRIR   ·   Toucher pour marquer', W / 2, 18);
      g.font = 'bold ' + Math.floor(size * 0.59) + 'px monospace';
      state.opened.forEach((opened, cell) => {
        const x = left + cell % state.cols * size, y = top + Math.floor(cell / state.cols) * size;
        const leak = opened && state.leaks?.[cell];
        if (!opened) plate(g, x + 1, y + 1, size - 2, size - 2);
        else {
          g.fillStyle = leak ? '#9f322d' : '#192e39';
          g.fillRect(x + 1, y + 1, size - 2, size - 2);
        }
        const count = opened && !leak ? leaksNear(state, cell) : 0;
        g.fillStyle = state.marked[cell] ? '#ffd079' : count > 2 ? '#ffaf98' : palette.ink;
        const label = leak ? '×' : state.marked[cell] ? '⚑' : count ? String(count) : '';
        if (label) g.fillText(label, x + size / 2, y + size / 2 + 1);
        if (state.cursor === cell) {
          g.strokeStyle = palette.accent; g.lineWidth = 3;
          g.strokeRect(x + 2, y + 2, size - 4, size - 4);
        }
      });
      return;
    }
    clear(g, W, H, palette);
    const { size, left, top } = origin(state);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    block(g, W / 2 - 170, 4, 340, BAR - 8, state.marking ? palette.accent : palette.dim, 8);
    g.fillStyle = state.marking ? palette.background : palette.ink;
    g.font = 'bold 14px sans-serif';
    g.fillText(state.marking ? 'Mode : marquer une fuite' : 'Mode : ouvrir (toucher pour marquer)', W / 2, BAR / 2);
    g.font = `bold ${Math.round(size * 0.5)}px sans-serif`;
    state.opened.forEach((opened, cell) => {
      const x = left + (cell % state.cols) * size, y = top + Math.floor(cell / state.cols) * size;
      const leak = opened && state.leaks?.[cell];
      if (opened && !leak) { g.fillStyle = mix(palette.background, palette.ink, 0.04); g.fillRect(x + 1, y + 1, size - 2, size - 2); }
      else block(g, x + 1, y + 1, size - 2, size - 2, leak ? palette.bad : palette.dim, 3);
      if (cell === state.cursor && state.phase === 'play') { g.strokeStyle = palette.accent; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, size - 4, size - 4); }
      if (state.marked[cell]) { g.fillStyle = palette.accent; g.beginPath(); g.moveTo(x + size * 0.3, y + size * 0.75); g.lineTo(x + size * 0.3, y + size * 0.2); g.lineTo(x + size * 0.75, y + size * 0.35); g.lineTo(x + size * 0.3, y + size * 0.5); g.fill(); }
      if (opened && !leak) {
        const near = leaksNear(state, cell);
        if (near) { g.fillStyle = COLORS[near]!; g.fillText(String(near), x + size / 2, y + size / 2 + 1); }
      }
    });
  },
  status: state => `Fuites : ${state.count} · Marquées : ${state.marked.filter(Boolean).length} · Touchées : ${state.touched} / ${state.lives}`,
  tally: state => ({ score: 0, hurt: state.touched, moves: state.opened.filter(Boolean).length + state.marked.filter(Boolean).length }),
};

export const mount = arcade('detector', detectorGame);
export const preview = arcadePreview(detectorGame);
