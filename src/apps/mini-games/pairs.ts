/*
 * MJ-2 (docs/86) « Paires »: cards turned two by two; a pair found stays up. No loss: the moves
 * are counted. The deal comes from the seed.
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, disc, block, roundRect, type ArcadeGame, type ArcadeState } from './arcade';
import { mix } from './stage';

export interface PairsState extends ArcadeState { cols: number; rows: number; kinds: number[]; found: boolean[]; open: number[]; wait: number; moves: number; cursor: number }

const W = 480, H = 360;
/** By level, from « Découverte » (-1) to « Maître » (4) (JEUX-3). */
const SIZES = [[3, 2], [4, 3], [4, 4], [5, 4], [6, 4], [6, 5]] as const;
const COLORS = ['#f2c94c', '#4fb3e8', '#e5604f', '#6fdc8c'];

/** Card `index` at (x, y, w, h). */
function cell(state: PairsState, index: number) {
  const w = (W - 20) / state.cols, h = (H - 20) / state.rows;
  return { x: 10 + (index % state.cols) * w, y: 10 + Math.floor(index / state.cols) * h, w, h };
}

export function flip(state: PairsState, index: number) {
  if (state.wait > 0 || index < 0 || index >= state.kinds.length || state.found[index] || state.open.includes(index)) return;
  state.open.push(index);
  if (state.open.length < 2) return;
  state.moves++;
  const [a, b] = state.open as [number, number];
  if (state.kinds[a] === state.kinds[b]) { state.found[a] = state.found[b] = true; state.open = []; }
  else state.wait = 0.8;
  if (state.found.every(Boolean)) state.phase = 'won';
}

const badges = [
  [16, 56, 124, 254, 511, 254, 124, 56, 16],
  [511, 511, 511, 511, 511, 511, 511, 511, 511],
  [56, 56, 56, 511, 511, 511, 56, 56, 56],
  [257, 387, 455, 511, 511, 254, 124, 56, 16],
  [56, 124, 254, 511, 511, 511, 511, 455, 325],
];

export const pairsGame: ArcadeGame<PairsState> = {
  width: W, height: H, eventDriven: true,
  needsTime: state => state.wait > 0,
  init(level, seed) {
    const [cols, rows] = SIZES[level + 1]!;
    const next = random(seed);
    const kinds = Array.from({ length: cols * rows }, (_, index) => index >> 1);
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!]; }
    return { phase: 'ready', cols, rows, kinds, found: kinds.map(() => false), open: [], wait: 0, moves: 0, cursor: 0 };
  },
  step(state, input, seconds) {
    const waiting = state.wait > 0;
    if (waiting) {
      state.wait -= seconds;
      if (state.wait <= 0) { state.wait = 0; state.open = []; }
    }
    if (!input.pressed.size && !input.taps.length) return waiting && state.wait === 0;
    const n = state.cols;
    for (const key of input.pressed) {
      const move = { arrowleft: -1, arrowright: 1, arrowup: -n, arrowdown: n }[key];
      if (move !== undefined) {
        const next = state.cursor + move;
        if (next >= 0 && next < state.kinds.length && !(Math.abs(move) === 1 && Math.floor(next / n) !== Math.floor(state.cursor / n))) state.cursor = next;
      } else if (key === ' ' || key === 'enter') flip(state, state.cursor);
    }
    for (const tap of input.taps) {
      const index = state.kinds.findIndex((_, i) => { const c = cell(state, i); return tap.x >= c.x && tap.x < c.x + c.w && tap.y >= c.y && tap.y < c.y + c.h; });
      if (index >= 0) { state.cursor = index; flip(state, index); }
    }
  },
  draw(g, state, palette) {
    if (palette.generation === 'g1') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      state.kinds.forEach((kind, i) => {
        const { x, y, w, h } = cell(state, i);
        const cx = Math.round((x + w / 2) / 3) * 3, cy = Math.round((y + h / 2) / 3) * 3;
        const a = Math.floor((w - 8) / 6) * 3, b = Math.floor((h - 8) / 6) * 3;
        const up = state.found[i] || state.open.includes(i);
        g.fillStyle = state.cursor === i ? '#ffffff' : state.found[i] ? '#68f79a' : '#51427c';
        g.fillRect(cx - a, cy - b, 2 * a, 2 * b);
        g.fillStyle = up ? '#191435' : '#3c3070';
        const rim = state.cursor === i ? 6 : 3;
        g.fillRect(cx - a + rim, cy - b + rim, 2 * (a - rim), 2 * (b - rim));
        if (up) {
          // Five silhouettes × three cut-outs. Colour is redundant even on a 6 × 5 board.
          const unit = Math.max(3, Math.floor((Math.min(a, b) - 6) / 15) * 3);
          g.fillStyle = ['#ffad38', '#67eaff', '#ff7ab2'][kind % 3]!;
          const rows = badges[Math.floor(kind / 3)]!;
          rows.forEach((bits, row) => {
            for (let col = 0; col < 9; col++) {
              const hole = kind % 3 === 1 ? row === 4 && col >= 2 && col <= 6 : kind % 3 === 2 && col === 4 && row >= 2 && row <= 6;
              if ((bits & (1 << col)) && !hole) g.fillRect(cx + (col - 4) * unit, cy + (row - 4) * unit, unit, unit);
            }
          });
          if (state.found[i]) { g.fillStyle = '#68f79a'; g.fillRect(cx - 9, cy + b - 9, 18, 6); }
        } else {
          g.fillStyle = '#9485cf';
          for (let j = -1; j <= 1; j++) g.fillRect(cx + 9 * j - 3, cy - 9 + 6 * Math.abs(j), 6, 18 - 12 * Math.abs(j));
        }
      });
      return;
    }
    clear(g, W, H, palette);
    state.kinds.forEach((kind, index) => {
      const { x, y, w, h } = cell(state, index);
      const up = state.found[index] || state.open.includes(index);
      block(g, x + 4, y + 4, w - 8, h - 8, state.found[index] ? palette.dim : up ? '#e8eef1' : mix(palette.dim, palette.accent, 0.4), 8);
      if (!up) { g.strokeStyle = mix(palette.dim, palette.ink, 0.25); g.lineWidth = 1.5; roundRect(g, x + 12, y + 12, w - 24, h - 24, 5); g.stroke(); }
      if (index === state.cursor && state.phase === 'play') { g.strokeStyle = palette.accent; g.lineWidth = 3; roundRect(g, x + 4, y + 4, w - 8, h - 8, 8); g.stroke(); }
      if (!up) return;
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) * 0.26;
      const color = COLORS[kind % 4]!;
      g.fillStyle = color;
      // Three shapes × four colours: twelve kinds.
      const shape = Math.floor(kind / 4);
      if (shape === 0) disc(g, cx, cy, r, color);
      else if (shape === 1) block(g, cx - r, cy - r, 2 * r, 2 * r, color, 4);
      else { g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r); g.lineTo(cx - r, cy + r); g.fill(); }
      if (state.found[index]) { g.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(g, x + 4, y + 4, w - 8, h - 8, 8); g.fill(); }
    });
  },
  status: state => `Paires : ${state.found.filter(Boolean).length / 2} / ${state.kinds.length / 2} · Coups : ${state.moves}`,
  tally: state => ({ score: state.found.filter(Boolean).length, hurt: 0, moves: state.moves }),
};

export const mount = arcade('pairs', pairsGame);
export const preview = arcadePreview(pairsGame);
