/* Lot TABLES-1: the light table in the common window (rules: content/tables/light-table.ts). */
import { lightTable, rotated, through, type LightTablePuzzle } from '../../content/tables/light-table';
import { block, glow, round, shade } from './art';
import { BOARD, INK, LIT, GOOD, disc, line, pad, text, type Box, type TableView } from './bench-game';

/** The two patterns to compare on top, the same size; the plates laid on the glass under them. */
const side = (puzzle: LightTablePuzzle) => Math.min(124, 560 / puzzle.stack - 24);
const GLASS = 150, TOP = BOARD.y + 112, LOW = BOARD.y + 288;
const slotX = (puzzle: LightTablePuzzle, slot: number) => BOARD.x + BOARD.w / 2 + (slot - (puzzle.stack - 1) / 2) * (side(puzzle) + 24);

/** A square of n × n cells: lit ones in `on`, the others in `off`. */
function cells(g: CanvasRenderingContext2D, mask: number, n: number, x: number, y: number, size: number, on: string, off: string, gap = 2) {
  const c = size / n;
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
    g.fillStyle = mask >> (r * n + col) & 1 ? on : off;
    g.fillRect(x - size / 2 + col * c + gap / 2, y - size / 2 + r * c + gap / 2, c - gap, c - gap);
  }
}

export const view: TableView<LightTablePuzzle> = {
  kind: 'light-table', rules: lightTable,
  slot: (puzzle, slot): Box => ({ x: slotX(puzzle, slot), y: LOW, w: side(puzzle), h: side(puzzle) }),
  board(g, puzzle, bench, _reading, look) {
    const { n } = puzzle, light = through(puzzle, bench), won = light === puzzle.target;
    const asked = BOARD.x + BOARD.w / 2 - 130, got = BOARD.x + BOARD.w / 2 + 130;
    // A lit pane in its metal frame: the pattern asked, and the light that comes through the plates.
    const pane = (x: number, label: string, frame: string) => {
      text(g, label, x, TOP - GLASS / 2 - 20, INK, 'bold 13px sans-serif');
      block(g, x, TOP, GLASS + 18, GLASS + 18, frame, 7);
      g.fillStyle = '#0d0c12'; g.fillRect(x - GLASS / 2 - 2, TOP - GLASS / 2 - 2, GLASS + 4, GLASS + 4);
    };
    if (won) glow(g, got, TOP, 150, '#ffe9a6', 0.5);
    pane(asked, 'Motif voulu', '#8d8798');
    cells(g, puzzle.target, n, asked, TOP, GLASS, '#ffe9a6', '#24222d');
    pane(got, 'Lumière obtenue', won ? LIT : '#8d8798');
    // A cell lit where it should be dark, or dark where it should be lit, shows in red.
    cells(g, light & puzzle.target, n, got, TOP, GLASS, '#fff3c4', '#24222d');
    cells(g, light & ~puzzle.target, n, got, TOP, GLASS, '#ff8f7a', 'transparent');
    cells(g, ~light & puzzle.target, n, got, TOP, GLASS, '#5a2f2a', 'transparent');
    line(g, [[asked + GLASS / 2 + 24, TOP], [got - GLASS / 2 - 24, TOP]], won ? GOOD : '#77738a', 3);
    disc(g, BOARD.x + BOARD.w / 2, TOP, 15, '#24222d', won ? GOOD : '#77738a', 3);
    text(g, won ? '=' : '≠', BOARD.x + BOARD.w / 2, TOP + 1, won ? GOOD : INK, 'bold 18px sans-serif');
    // The glass the plates are laid on, lit from under.
    const wide = puzzle.stack * (side(puzzle) + 24) + 12, high = side(puzzle) + 26;
    round(g, BOARD.x + BOARD.w / 2 - wide / 2, LOW - high / 2, wide, high, 9);
    g.fillStyle = shade(g, LOW - high / 2, high, '#6f6a7e', '#4a4656'); g.fill();
    g.strokeStyle = '#17151d'; g.lineWidth = 2; g.stroke();
    for (let slot = 0; slot < puzzle.stack; slot++) {
      const box = this.slot(puzzle, slot);
      if (!bench.at.includes(slot)) pad(g, box, look.held >= 0, '#a49eb8');
      if (slot) text(g, '+', box.x - side(puzzle) / 2 - 12, LOW, INK, 'bold 18px sans-serif');
    }
  },
  tile(g, puzzle, tile, x, y, size, turn) {
    // A plate of metal, and the light that comes through its holes.
    block(g, x, y, size, size, '#77728a', 5);
    cells(g, rotated(puzzle.plates[tile]!, puzzle.n, turn), puzzle.n, x, y, size - 10, '#ffe9a6', '#474355', size > 70 ? 3 : 1.5);
    // The corner mark shows which way up the plate is.
    const k = turn & 3, cx = x + (k === 1 || k === 2 ? 1 : -1) * (size / 2 - 4), cy = y + (k >= 2 ? 1 : -1) * (size / 2 - 4);
    disc(g, cx, cy, size > 70 ? 6 : 4, '#ff6f5a', '#2a1512', 1.5);
  },
  words: (puzzle, tile) => `Plaque ${puzzle.tiles[tile]!.slice(6)} : la lumière ne passe que par ses trous. Reposée sur sa place, elle tourne d’un quart de tour.`,
  form: () => 'pane',
  color: () => '#5d5a6e',
};
