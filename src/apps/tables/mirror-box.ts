/* Lot TABLES-1: the mirror box in the common window (rules: content/tables/mirror-box.ts). */
import { marked } from '../../content/tables/bench';
import { DX, DY } from '../../content/tables/light';
import { PORT_NAMES, mirrorBox, mirrorsOf, port, portCount, ray, type MirrorBoxPuzzle } from '../../content/tables/mirror-box';
import { BAD, BOARD, GOOD, INK, LIT, disc, line, pad, text, type Box, type TableView } from './bench-game';

const cellOf = (puzzle: MirrorBoxPuzzle) => Math.min(78, 470 / puzzle.w, 268 / puzzle.h);
const at = (puzzle: MirrorBoxPuzzle, x: number, y: number) => {
  const c = cellOf(puzzle);
  return [BOARD.x + BOARD.w / 2 + (x - puzzle.w / 2) * c, BOARD.y + BOARD.h / 2 + (y - puzzle.h / 2) * c] as const;
};
/** The letter of an entry, outside the box in front of its cell. */
const letter = (puzzle: MirrorBoxPuzzle, p: number): Box => {
  const { cell, direction } = port(puzzle.w, puzzle.h, p);
  const [x, y] = at(puzzle, cell % puzzle.w + 0.5 - DX[direction]! * 0.5, Math.floor(cell / puzzle.w) + 0.5 - DY[direction]! * 0.5);
  return { x: x - DX[direction]! * 20, y: y - DY[direction]! * 20, w: 30, h: 30 };
};

export const view: TableView<MirrorBoxPuzzle> = {
  kind: 'mirror-box', rules: mirrorBox,
  slot(puzzle, slot): Box {
    const c = cellOf(puzzle), [x, y] = at(puzzle, slot % puzzle.w + 0.5, Math.floor(slot / puzzle.w) + 0.5);
    return { x, y, w: c - 6, h: c - 6 };
  },
  extras: puzzle => Array.from({ length: portCount(puzzle.w, puzzle.h) }, (_, p) => letter(puzzle, p)),
  // A letter pressed shoots its ray into the closed box; its line of the result is shown.
  press(puzzle, bench, extra) {
    const next = marked(bench, extra);
    const shot = [...new Set(next.marks.map(mark => Math.min(mark, puzzle.exits[mark]!)))];
    return { bench: next, row: shot.indexOf(Math.min(extra, puzzle.exits[extra]!)) };
  },
  board(g, puzzle, bench, _reading, look) {
    const [x0, y0] = at(puzzle, 0, 0), [x1, y1] = at(puzzle, puzzle.w, puzzle.h);
    g.fillStyle = '#17142a'; g.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
    for (let cell = 0; cell < puzzle.w * puzzle.h; cell++) if (!bench.at.includes(cell)) pad(g, this.slot(puzzle, cell), look.held >= 0, '#5a5480');
    // For every ray shot: where the box sent it (the ring), and the way it takes on this board.
    const mirrors = mirrorsOf(bench);
    const shot = [...new Set(bench.marks.map(mark => Math.min(mark, puzzle.exits[mark]!)))];
    shot.forEach((entry, index) => {
      const mine = ray(puzzle.w, puzzle.h, mirrors, entry), right = mine.exit === puzzle.exits[entry];
      line(g, mine.points.map(([x, y]) => at(puzzle, x, y)), right ? GOOD : BAD, index === look.row ? 5 : 2, index === look.row ? [] : [5, 5]);
    });
    for (let p = 0; p < portCount(puzzle.w, puzzle.h); p++) {
      const box = letter(puzzle, p), known = bench.marks.some(mark => mark === p || puzzle.exits[mark] === p);
      const pair = shot.indexOf(Math.min(p, puzzle.exits[p]!));
      disc(g, box.x, box.y, 13, known ? '#3b3564' : '#221e3a', pair >= 0 && pair === look.row ? LIT : '#7d76b0', 2);
      text(g, PORT_NAMES[p]!, box.x, box.y + 1, known ? INK : '#b9b4de', 'bold 14px sans-serif');
    }
  },
  tile(g, _puzzle, _tile, x, y, size, turn) {
    const r = size * 0.36, s = turn ? 1 : -1;
    line(g, [[x - r, y - s * r], [x + r, y + s * r]], '#0d0b1a', 9);
    line(g, [[x - r, y - s * r], [x + r, y + s * r]], '#e8f1f7', 5);
  },
  words: () => 'Miroir : renvoie le rayon à angle droit. Reposé sur sa case, il se retourne.',
  form: (_puzzle, _tile, turn) => turn ? 'back' : 'slash',
  color: () => '#e8f1f7',
};
