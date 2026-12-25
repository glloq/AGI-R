/* Lot TABLES-1: the light table in the common window (rules: content/tables/light-table.ts). */
import { lightTable, rotated, through, type LightTablePuzzle } from '../../content/tables/light-table';
import { BOARD, INK, LIT, pad, text, type Box, type TableView } from './bench-game';

const side = (puzzle: LightTablePuzzle) => Math.min(112, 330 / puzzle.stack - 14);
const GLASS = 150;
const slotX = (puzzle: LightTablePuzzle, slot: number) => BOARD.x + 40 + side(puzzle) / 2 + slot * (side(puzzle) + 16);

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
  slot: (puzzle, slot): Box => ({ x: slotX(puzzle, slot), y: BOARD.y + 214, w: side(puzzle), h: side(puzzle) }),
  board(g, puzzle, bench, _reading, look) {
    const { n } = puzzle, light = through(puzzle, bench), right = BOARD.x + BOARD.w - 40 - GLASS / 2;
    text(g, 'Plaques empilées sur la vitre', (slotX(puzzle, 0) + slotX(puzzle, puzzle.stack - 1)) / 2, BOARD.y + 214 - side(puzzle) / 2 - 16, INK, 'bold 12px sans-serif');
    for (let slot = 0; slot < puzzle.stack; slot++) {
      const box = this.slot(puzzle, slot);
      g.fillStyle = '#1c1b22'; g.fillRect(box.x - box.w / 2 - 4, box.y - box.h / 2 - 4, box.w + 8, box.h + 8);
      if (!bench.at.includes(slot)) pad(g, box, look.held >= 0, '#77738a');
    }
    // The pattern asked, small, above the plates.
    g.fillStyle = '#14131a'; g.fillRect(BOARD.x + 36, BOARD.y + 24, 88, 88);
    cells(g, puzzle.target, n, BOARD.x + 80, BOARD.y + 68, 80, '#ffe9a6', '#2a2833');
    g.textAlign = 'left';
    text(g, 'Motif voulu', BOARD.x + 136, BOARD.y + 68, INK, 'bold 12px sans-serif');
    g.textAlign = 'center';
    text(g, 'Lumière obtenue', right, BOARD.y + 214 - GLASS / 2 - 16, INK, 'bold 12px sans-serif');
    g.fillStyle = light === puzzle.target ? LIT : '#14131a';
    g.fillRect(right - GLASS / 2 - 5, BOARD.y + 214 - GLASS / 2 - 5, GLASS + 10, GLASS + 10);
    g.fillStyle = '#14131a'; g.fillRect(right - GLASS / 2 - 2, BOARD.y + 214 - GLASS / 2 - 2, GLASS + 4, GLASS + 4);
    // A cell lit where it should be dark, or dark where it should be lit, shows in red.
    cells(g, light & puzzle.target, n, right, BOARD.y + 214, GLASS, '#fff3c4', '#2a2833');
    cells(g, light & ~puzzle.target, n, right, BOARD.y + 214, GLASS, '#ff8f7a', 'transparent');
    cells(g, ~light & puzzle.target, n, right, BOARD.y + 214, GLASS, '#5a2f2a', 'transparent');
  },
  tile(g, puzzle, tile, x, y, size, turn) {
    g.fillStyle = '#0f0e14'; g.fillRect(x - size / 2, y - size / 2, size, size);
    cells(g, rotated(puzzle.plates[tile]!, puzzle.n, turn), puzzle.n, x, y, size - 6, '#ffe9a6', '#5d5a6e', size > 70 ? 3 : 1.5);
    // The corner mark shows which way up the plate is.
    const k = turn & 3, cx = x + (k === 1 || k === 2 ? 1 : -1) * (size / 2 - 3), cy = y + (k >= 2 ? 1 : -1) * (size / 2 - 3);
    g.fillStyle = '#ff8f7a'; g.fillRect(cx - 3, cy - 3, 6, 6);
  },
  words: (puzzle, tile) => `Plaque ${puzzle.tiles[tile]!.slice(6)} : la lumière ne passe que par ses trous. Reposée sur sa place, elle tourne d’un quart de tour.`,
  form: () => 'pane',
  color: () => '#5d5a6e',
};
