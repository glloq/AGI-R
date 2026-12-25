/* Lot TABLES-1: the programming table in the common window (rules: content/tables/program.ts). */
import { execute, symbols, type Op } from '../../content/microcode';
import { TILE_WORDS, program, unfold, type ProgramPuzzle } from '../../content/tables/program';
import { BAD, BOARD, GOOD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

const cellOf = (puzzle: ProgramPuzzle) => Math.min(52, 330 / puzzle.round.size);
const origin = (puzzle: ProgramPuzzle) => [BOARD.x + 26, BOARD.y + BOARD.h / 2 - puzzle.round.size * cellOf(puzzle) / 2] as const;
const centre = (puzzle: ProgramPuzzle, cell: number) => {
  const c = cellOf(puzzle), [x, y] = origin(puzzle), { size } = puzzle.round;
  return [x + (cell % size + 0.5) * c, y + (Math.floor(cell / size) + 0.5) * c] as const;
};
const ORDER = '#3f8f5f', REPEAT = '#c98f2c';

/** The robot: an arrow head pointing where it goes (0 east, 1 south, 2 west, 3 north). */
function robot(g: CanvasRenderingContext2D, x: number, y: number, r: number, direction: number, color: string) {
  g.save();
  g.translate(x, y);
  g.rotate(direction * Math.PI / 2);
  g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.7, -r * 0.75); g.lineTo(-r * 0.35, 0); g.lineTo(-r * 0.7, r * 0.75); g.closePath();
  g.fillStyle = color; g.fill();
  g.strokeStyle = '#0c1a12'; g.lineWidth = 2; g.stroke();
  g.restore();
}

export const view: TableView<ProgramPuzzle> = {
  kind: 'program', rules: program,
  // The row of orders, read down the first column then the second.
  slot(puzzle, slot): Box {
    const rows = Math.ceil(puzzle.row / 2), high = Math.min(56, 320 / rows);
    return { x: BOARD.x + 440 + Math.floor(slot / rows) * 110, y: BOARD.y + BOARD.h / 2 + (slot % rows - (rows - 1) / 2) * high + 8, w: 92, h: high - 8 };
  },
  board(g, puzzle, bench, _reading, look) {
    const { round } = puzzle, c = cellOf(puzzle), [x0, y0] = origin(puzzle);
    g.fillStyle = '#0f2418'; g.fillRect(x0 - 4, y0 - 4, round.size * c + 8, round.size * c + 8);
    for (let cell = 0; cell < round.size * round.size; cell++) {
      const [x, y] = centre(puzzle, cell);
      if (round.walls[cell]) plate(g, x, y, c - 3, c - 3, '#5f6f66');
      else { g.fillStyle = '#1d3a2a'; g.fillRect(x - c / 2 + 1.5, y - c / 2 + 1.5, c - 3, c - 3); }
    }
    const [gx, gy] = centre(puzzle, round.goal);
    disc(g, gx, gy, c * 0.3, 'transparent', LIT, 4);
    disc(g, gx, gy, c * 0.1, LIT);
    // The run of the row as it is now: the way taken, where it stops.
    const { ops, error } = unfold(puzzle, bench), ran = error ? undefined : execute(round, ops);
    if (ran && ran.trail.length > 1) line(g, ran.trail.map(cell => centre(puzzle, cell)), ran.won ? GOOD : '#9fd0b4', 4);
    const [sx, sy] = centre(puzzle, round.start.cell);
    robot(g, sx, sy, c * 0.3, round.start.direction, '#6f8a7c');
    if (ran && ops.length) { const [rx, ry] = centre(puzzle, ran.pose.cell); robot(g, rx, ry, c * 0.34, ran.pose.direction, ran.won ? GOOD : ran.error ? BAD : '#eaf6ef'); }
    const rows = Math.ceil(puzzle.row / 2), first = this.slot(puzzle, 0);
    text(g, `Programme : ${ops.length} ordre${ops.length > 1 ? 's' : ''} sur ${round.limit}`, BOARD.x + 440 + (puzzle.row > rows ? 55 : 0), first.y - first.h / 2 - 16, INK, 'bold 12px sans-serif', 210);
    for (let slot = 0; slot < puzzle.row; slot++) {
      const box = this.slot(puzzle, slot);
      g.textAlign = 'right';
      text(g, String(slot + 1), box.x - box.w / 2 - 5, box.y, '#9fd0b4', '11px sans-serif');
      g.textAlign = 'center';
      if (!bench.at.includes(slot)) pad(g, box, look.held >= 0, '#5f9a7a');
    }
  },
  tile(g, puzzle, tile, x, y, size) {
    const kind = puzzle.tiles[tile]!, repeat = kind[0] === 'x';
    plate(g, x, y, Math.min(size * 1.5, size > 56 ? 62 : 84), Math.min(size * 0.8, 42), repeat ? REPEAT : ORDER);
    text(g, repeat ? `× ${kind[1]}` : symbols[kind as Op], x, y + 1, '#ffffff', `bold ${Math.round(Math.min(24, size * 0.44))}px sans-serif`);
  },
  words: (puzzle, tile) => `${TILE_WORDS[puzzle.tiles[tile]!]}.`,
  color: (puzzle, tile) => puzzle.tiles[tile]![0] === 'x' ? REPEAT : ORDER,
};
