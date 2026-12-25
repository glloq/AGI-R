/* Lot TABLES-1: the mirror box in the common window (rules: content/tables/mirror-box.ts). */
import { marked } from '../../content/tables/bench';
import { DX, DY } from '../../content/tables/light';
import { PORT_NAMES, mirrorBox, mirrorsOf, port, portCount, ray, type MirrorBoxPuzzle } from '../../content/tables/mirror-box';
import { lens, mirror, ray as beam, round, shade } from './art';
import { BAD, BOARD, GOOD, INK, LIT, line, pad, text, type Box, type TableView } from './bench-game';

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
    // The box: its thick frame, its dark bottom.
    round(g, x0 - 36, y0 - 36, x1 - x0 + 72, y1 - y0 + 72, 12);
    g.fillStyle = shade(g, y0 - 36, y1 - y0 + 72, '#5b5192', '#2f2954'); g.fill();
    g.strokeStyle = '#14102a'; g.lineWidth = 2; g.stroke();
    round(g, x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8, 6);
    g.fillStyle = shade(g, y0, y1 - y0, '#0b0916', '#1b1732'); g.fill();
    for (let cell = 0; cell < puzzle.w * puzzle.h; cell++) pad(g, this.slot(puzzle, cell), look.held >= 0 && !bench.at.includes(cell), '#6a63a066');
    // For every ray shot: where the box sent it (the ring), and the way it takes on this board.
    const mirrors = mirrorsOf(bench);
    const shot = [...new Set(bench.marks.map(mark => Math.min(mark, puzzle.exits[mark]!)))];
    shot.forEach((entry, index) => {
      const mine = ray(puzzle.w, puzzle.h, mirrors, entry), right = mine.exit === puzzle.exits[entry];
      const way = mine.points.map(([x, y]) => at(puzzle, x, y));
      if (index === look.row) beam(g, way, right ? GOOD : BAD); else line(g, way, right ? GOOD : BAD, 2, [5, 5]);
    });
    for (let p = 0; p < portCount(puzzle.w, puzzle.h); p++) {
      const box = letter(puzzle, p), known = bench.marks.some(mark => mark === p || puzzle.exits[mark] === p);
      const pair = shot.indexOf(Math.min(p, puzzle.exits[p]!));
      lens(g, box.x, box.y, 11, known ? '#6a5fb0' : '#2b2648', pair >= 0 && pair === look.row ? LIT : '#a39bd6', 2.5);
      text(g, PORT_NAMES[p]!, box.x, box.y + 1, known ? INK : '#b9b4de', 'bold 14px sans-serif');
    }
  },
  tile(g, _puzzle, _tile, x, y, size, turn) {
    mirror(g, x, y, size * 0.36, turn ? 1 : -1);
  },
  words: () => 'Miroir : renvoie le rayon à angle droit. Reposé sur sa case, il se retourne.',
  form: (_puzzle, _tile, turn) => turn ? 'back' : 'slash',
  color: () => '#e8f1f7',
};
