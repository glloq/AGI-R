/** INTERLOCK, event-driven G2 arcade game. The math is in interlock-core.ts. */
import { arcade, arcadePreview, type ArcadeGame, type ArcadeState } from './arcade';
import {
  angleOf, cellOf, INTERLOCK_AXES, INTERLOCK_HEIGHT, INTERLOCK_LABELS, INTERLOCK_WIDTH,
  interlockStart, rotateCell, solveInterlock, type Cell, type Direction, type InterlockBoard, type Obstruction,
} from './interlock-core';

export interface InterlockState extends ArcadeState {
  board: InterlockBoard;
  at: number;
  optimum: number;
  history: number[];
  selected: number;
  direction: Direction;
  plan: boolean;
  blocked: (Obstruction & { axis: number }) | undefined;
  hint: readonly [number, Direction] | undefined;
}
const W = 480, H = 360, S = 42, X = (W - INTERLOCK_WIDTH * S) / 2, Y = 6;
const COLORS = ['#cfa357', '#639ba6', '#9cae78', '#ad8dba', '#c78b69', '#7798b3', '#bda26f', '#82abb0', '#aba27c', '#c69882', '#8aaca3', '#9b9aba'];
const name = (axis: number) => INTERLOCK_LABELS[axis]!;
const origin = (x: number, y: number): Cell => [X + x * S, Y + y * S];
const center = (x: number, y: number): Cell => origin(x + 0.5, y + 0.5);

export function turnInterlock(state: InterlockState, axis: number, direction = state.direction) {
  if (state.phase !== 'play' || !Number.isInteger(axis) || axis < 0 || axis >= INTERLOCK_AXES) return false;
  state.selected = axis;
  state.plan = false;
  state.hint = undefined;
  const next = state.board.move(state.at, axis, direction);
  if (next < 0) {
    state.blocked = { axis, ...state.board.obstruction(state.at, axis, direction) };
    return true;
  }
  state.blocked = undefined;
  state.history.push(state.at);
  state.at = next;
  if (state.board.won(next)) state.phase = 'won';
  return true;
}
export function undoInterlock(state: InterlockState) {
  const previous = state.history.pop();
  if (previous === undefined) return false;
  state.at = previous;
  state.blocked = undefined;
  state.hint = undefined;
  state.plan = false;
  return true;
}
function togglePlan(state: InterlockState) {
  state.plan = !state.plan;
  state.blocked = undefined;
  state.hint = undefined;
}
function hint(state: InterlockState) {
  state.hint = solveInterlock(state.board).hint(state.at);
  if (state.hint) {
    state.selected = state.hint[0];
    state.direction = state.hint[1];
    state.blocked = undefined;
    state.plan = false;
  }
}

/** Draw the union of cells, removing shared edges: a rigid plate, not individual tiles. */
function outline(g: CanvasRenderingContext2D, cells: readonly Cell[]) {
  const edges = new Map<string, readonly [Cell, Cell]>();
  for (const [x, y] of cells) {
    const l = x * S - S / 2, t = y * S - S / 2, r = l + S, b = t + S;
    const points: Cell[] = [[l, t], [r, t], [r, b], [l, b]];
    for (let i = 0; i < 4; i++) {
      const a = points[i]!, b = points[(i + 1) % 4]!;
      const id = a.join(',') + '|' + b.join(','), reverse = b.join(',') + '|' + a.join(',');
      if (edges.has(reverse)) edges.delete(reverse); else edges.set(id, [a, b]);
    }
  }
  const remaining = [...edges.values()];
  g.beginPath();
  while (remaining.length) {
    const [start, end] = remaining.pop()!;
    g.moveTo(...start); g.lineTo(...end);
    let at = end;
    while (at.join(',') !== start.join(',')) {
      const i = remaining.findIndex(([a]) => a.join(',') === at.join(','));
      if (i < 0) break;
      at = remaining.splice(i, 1)[0]![1];
      g.lineTo(...at);
    }
    g.closePath();
  }
}
function drawPiece(g: CanvasRenderingContext2D, state: InterlockState, axis: number, angle: number, ghost?: string) {
  const piece = state.board.pieces[axis]!;
  g.save();
  g.translate(...center(piece.x, piece.y));
  // Discrete steps use an exact quarter turn; geometry and draw share the same transform.
  const cells = piece.shape.map(cell => rotateCell(cell, angle));
  outline(g, cells);
  g.lineJoin = 'round';
  if (ghost) {
    g.strokeStyle = ghost; g.lineWidth = 3; g.setLineDash([5, 3]); g.stroke();
  } else {
    g.fillStyle = COLORS[axis]!; g.fill();
    g.strokeStyle = '#12242e'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = '#f0f3e8'; g.lineWidth = 0.7; g.stroke();
    g.fillStyle = '#162b3688';
    for (const [x, y] of cells) if (x || y) {
      g.fillRect(x * S - 7, y * S - 3, 14, 6);
      g.fillStyle = '#f1f3e9a0'; g.fillRect(x * S - 5, y * S - 2, 10, 1); g.fillStyle = '#162b3688';
    }
  }
  g.restore();
}
function hatch(g: CanvasRenderingContext2D, x: number, y: number, color: string) {
  g.save(); g.beginPath(); g.rect(x + 2, y + 2, S - 4, S - 4); g.clip();
  g.strokeStyle = color; g.lineWidth = 1.5;
  for (let d = -S; d < S; d += 7) { g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + d + S, y + S); g.stroke(); }
  g.restore();
}
const actions = ['↻ +90°', '↺ −90°', 'Plan cible', 'Annuler', 'Indice'];
const buttonX = (i: number) => 4 + i * (W - 8) / actions.length;
const buttonY = 322, buttonW = (W - 8) / actions.length;

export const interlockGame: ArcadeGame<InterlockState> = {
  width: W, height: H, eventDriven: true, alternateTap: true,
  init(level, seed) {
    const { board, state: at, optimum } = interlockStart(level, seed);
    return { phase: 'ready', board, at, optimum, history: [], selected: 0, direction: 1, plan: false, blocked: undefined, hint: undefined };
  },
  step(state, input) {
    if (state.phase !== 'play') return false;
    let changed = false;
    for (const key of input.pressed) {
      if (key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown') {
        const x = state.selected % 4, y = Math.floor(state.selected / 4);
        const dx = key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0;
        const dy = key === 'arrowup' ? -1 : key === 'arrowdown' ? 1 : 0;
        state.selected = ((y + dy + 3) % 3) * 4 + ((x + dx + 4) % 4);
        state.blocked = undefined; state.hint = undefined; changed = true;
      } else if (key === ' ' || key === 'enter') changed = turnInterlock(state, state.selected) || changed;
      else if (key === 'r') { state.direction = state.direction === 1 ? -1 : 1; changed = true; }
      else if (key === 'u' || key === 'backspace') changed = undoInterlock(state) || changed;
      else if (key === 't') { togglePlan(state); changed = true; }
      else if (key === 'h') { hint(state); changed = true; }
      if (state.board.won(state.at)) return true;
    }
    for (const tap of input.taps) {
      if (tap.y >= buttonY && tap.y < H) {
        const i = Math.floor((tap.x - 4) / buttonW);
        if (i === 0 || i === 1) { state.direction = i === 0 ? 1 : -1; changed = true; }
        else if (i === 2) { togglePlan(state); changed = true; }
        else if (i === 3) changed = undoInterlock(state) || changed;
        else if (i === 4) { hint(state); changed = true; }
        continue;
      }
      const x = Math.floor((tap.x - X) / S), y = Math.floor((tap.y - Y) / S);
      if (x < 0 || x >= INTERLOCK_WIDTH || y < 0 || y >= INTERLOCK_HEIGHT) continue;
      const axis = state.board.occupancy(state.at)[cellOf(x, y)]!;
      if (axis >= 0) changed = turnInterlock(state, axis, tap.alt ? (state.direction === 1 ? -1 : 1) : state.direction) || changed;
      if (state.board.won(state.at)) return true;
    }
    return changed;
  },
  draw(g, state, palette) {
    g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
    g.fillStyle = '#415762'; g.fillRect(X - 4, Y - 4, INTERLOCK_WIDTH * S + 8, INTERLOCK_HEIGHT * S + 8);
    const occ = state.board.occupancy(state.at);
    for (let y = 0; y < INTERLOCK_HEIGHT; y++) for (let x = 0; x < INTERLOCK_WIDTH; x++) {
      const [px, py] = origin(x, y);
      const target = state.board.target.has(cellOf(x, y));
      g.fillStyle = target ? '#413624' : '#152630'; g.fillRect(px + 1, py + 1, S - 2, S - 2);
      if (target) { g.strokeStyle = '#edbb60'; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.strokeRect(px + 3, py + 3, S - 6, S - 6); g.setLineDash([]); }
      else { g.fillStyle = '#304853'; g.fillRect(px + S / 2 - 2, py + S / 2, 4, 1); }
    }
    if (!state.plan) {
      state.board.pieces.forEach((_, i) => drawPiece(g, state, i, angleOf(state.at, i)));
      for (let y = 0; y < INTERLOCK_HEIGHT; y++) for (let x = 0; x < INTERLOCK_WIDTH; x++) {
        const p = cellOf(x, y);
        if (occ[p]! >= 0 && !state.board.target.has(p)) {
          const [px, py] = origin(x, y);
          hatch(g, px, py, '#ffe2a650'); g.strokeStyle = '#e8b451'; g.lineWidth = 1.2; g.strokeRect(px + 3, py + 3, S - 6, S - 6);
        }
      }
      if (state.blocked) {
        drawPiece(g, state, state.blocked.axis, state.blocked.angle, '#ff8173');
        for (const [x, y] of state.blocked.hits) {
          const [px, py] = origin(x, y); hatch(g, px, py, '#ff8173a0');
          g.strokeStyle = '#ff8173'; g.lineWidth = 2; g.strokeRect(px + 3, py + 3, S - 6, S - 6);
        }
      }
      if (state.hint) drawPiece(g, state, state.hint[0], (angleOf(state.at, state.hint[0]) + state.hint[1] + 4) & 3, palette.good);
    }
    state.board.pieces.forEach((piece, i) => {
      const [x, y] = center(piece.x, piece.y);
      g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fillStyle = '#20333e'; g.fill();
      g.lineWidth = i === state.selected ? 2.5 : 1.2;
      g.strokeStyle = state.blocked?.blockers.includes(i) ? '#ff8173' : i === state.selected ? '#ffe09c' : COLORS[i]!;
      g.stroke();
      g.save(); g.translate(x, y); g.rotate(angleOf(state.at, i) * Math.PI / 2);
      g.fillStyle = COLORS[i]!; g.fillRect(-2, -10, 4, 3); g.restore();
      g.fillStyle = '#f4f9fa'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name(i), x, y + 2);
    });
    g.font = '11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = palette.ink;
    g.fillText('Pointillés = cible vide   ·   Hachures = dégagement   ·   Rouge = obstacle', W / 2, 313);
    actions.forEach((label, i) => {
      const selected = (i === 0 && state.direction === 1) || (i === 1 && state.direction === -1) || (i === 2 && state.plan);
      g.fillStyle = selected ? '#e6b353' : '#243a44'; g.fillRect(buttonX(i) + 1, buttonY + 1, buttonW - 3, 33);
      g.fillStyle = selected ? '#142029' : '#ebf1f2'; g.font = 'bold 12px sans-serif';
      g.fillText(label, buttonX(i) + buttonW / 2, buttonY + 17);
    });
  },
  status(state) {
    const counts = 'Couverture : ' + state.board.covered(state.at) + ' / ' + state.board.target.size + ' · Coups : ' + state.history.length + ' · Minimum : ' + state.optimum;
    if (state.blocked) {
      const blockers = state.blocked.blockers.map(name).join(', ');
      return counts + ' · ' + name(state.blocked.axis) + ' bloqué' + (blockers ? ' par ' + blockers : '') + (state.blocked.edge ? ' (cadre)' : '');
    }
    if (state.hint) return counts + ' · Indice : ' + name(state.hint[0]) + ' ' + (state.hint[1] === 1 ? '+90°' : '−90°');
    return counts;
  },
  tally: state => ({ score: state.board.covered(state.at), moves: state.history.length, hurt: 0 }),
};
export const mount = arcade('interlock', interlockGame);
export const preview = arcadePreview(interlockGame);
