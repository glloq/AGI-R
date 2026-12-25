/* Lot TABLES-1: the optical table in the common window (rules: content/tables/optics.ts). */
import { COLOR_HEX, DX, DY } from '../../content/tables/light';
import { optics, trace, type OpticsPuzzle } from '../../content/tables/optics';
import { BOARD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

const cellOf = (puzzle: OpticsPuzzle) => Math.min(84, 540 / puzzle.w, 318 / puzzle.h);
const origin = (puzzle: OpticsPuzzle) => { const c = cellOf(puzzle); return [BOARD.x + BOARD.w / 2 - puzzle.w * c / 2, BOARD.y + BOARD.h / 2 - puzzle.h * c / 2] as const; };
/** A point of the grid (in cells) on the canvas. */
const at = (puzzle: OpticsPuzzle, x: number, y: number) => { const c = cellOf(puzzle), [ox, oy] = origin(puzzle); return [ox + x * c, oy + y * c] as const; };

/** What each piece is called and does. */
export const OPTICS_WORDS: Readonly<Record<string, string>> = {
  mirror: 'Miroir : renvoie le rayon à angle droit.', splitter: 'Séparateur : une moitié du rayon passe, l’autre est renvoyée.',
  prism: 'Prisme : le rouge part à gauche du rayon, le vert continue, le bleu part à droite.',
};
const FILTERS = ['', 'rouge', 'vert', 'jaune', 'bleu', 'magenta', 'cyan'];

export const view: TableView<OpticsPuzzle> = {
  kind: 'optics', rules: optics,
  slot(puzzle, slot): Box {
    const c = cellOf(puzzle), [x, y] = at(puzzle, slot % puzzle.w + 0.5, Math.floor(slot / puzzle.w) + 0.5);
    return { x, y, w: c - 6, h: c - 6 };
  },
  board(g, puzzle, bench, _reading, look) {
    for (let cell = 0; cell < puzzle.w * puzzle.h; cell++) {
      const box = this.slot(puzzle, cell);
      if (puzzle.walls.includes(cell)) {
        plate(g, box.x, box.y, box.w, box.h, '#5a6a78');
        line(g, [[box.x - box.w / 4, box.y - box.h / 4], [box.x + box.w / 4, box.y + box.h / 4]], '#2a333c', 3);
        line(g, [[box.x + box.w / 4, box.y - box.h / 4], [box.x - box.w / 4, box.y + box.h / 4]], '#2a333c', 3);
      } else if (!bench.at.includes(cell)) pad(g, box, look.held >= 0, '#4f6f8f');
    }
    // The emitter, outside the board, and the receivers where light must come out.
    const { cell, direction } = puzzle.source;
    const [ex, ey] = at(puzzle, cell % puzzle.w + 0.5 - DX[direction]! * 0.5, Math.floor(cell / puzzle.w) + 0.5 - DY[direction]! * 0.5);
    plate(g, ex - DX[direction]! * 13, ey - DY[direction]! * 13, 26, 26, '#c9d3da');
    disc(g, ex - DX[direction]! * 13, ey - DY[direction]! * 13, 6, COLOR_HEX[7]);
    const { out, segments } = trace(puzzle, bench);
    for (const [x0, y0, x1, y1, color] of segments) {
      line(g, [at(puzzle, x0, y0), at(puzzle, x1, y1)], '#00000066', 8);
      line(g, [at(puzzle, x0, y0), at(puzzle, x1, y1)], COLOR_HEX[color]!, 4);
    }
    puzzle.sensors.forEach((sensor, index) => {
      const [sx, sy] = at(puzzle, sensor.cell % puzzle.w + 0.5 + DX[sensor.direction]! * 0.5, Math.floor(sensor.cell / puzzle.w) + 0.5 + DY[sensor.direction]! * 0.5);
      const x = sx + DX[sensor.direction]! * 15, y = sy + DY[sensor.direction]! * 15;
      const got = out.get(sensor.cell * 4 + sensor.direction) ?? 0;
      // The ring is the colour asked, the heart the colour that arrives.
      disc(g, x, y, 13, COLOR_HEX[got]!, COLOR_HEX[sensor.want]!, 5);
      if (got === sensor.want) disc(g, x, y, 17, 'transparent', LIT, 2);
      text(g, String(index + 1), x + DX[sensor.direction]! * 24 + (DX[sensor.direction] ? 0 : 22), y + DY[sensor.direction]! * 0 + (DY[sensor.direction] ? 0 : -20), INK, 'bold 13px sans-serif');
    });
  },
  tile(g, puzzle, tile, x, y, size, turn) {
    const kind = puzzle.tiles[tile]!, r = size * 0.36, s = turn ? 1 : -1;
    if (kind === 'mirror' || kind === 'splitter') {
      // « / » when straight, « \ » when turned.
      if (kind === 'splitter') { g.strokeStyle = '#9fd8ff'; g.lineWidth = 2; g.strokeRect(x - r, y - r, 2 * r, 2 * r); }
      line(g, [[x - r, y - s * r], [x + r, y + s * r]], '#10202c', 9);
      line(g, [[x - r, y - s * r], [x + r, y + s * r]], kind === 'mirror' ? '#e8f1f7' : '#9fd8ff', 5, kind === 'mirror' ? [] : [7, 5]);
    } else if (kind === 'prism') {
      g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y + r * 0.8); g.lineTo(x - r, y + r * 0.8); g.closePath();
      g.fillStyle = '#d8e6f2'; g.fill();
      g.strokeStyle = '#10202c'; g.lineWidth = 2; g.stroke();
      [1, 2, 4].forEach((color, index) => disc(g, x + (index - 1) * r * 0.45, y + r * 0.35, r * 0.16, COLOR_HEX[color]!));
    } else {
      const color = COLOR_HEX[Number(kind.slice(7))]!;
      g.globalAlpha *= 0.85;
      plate(g, x, y, r * 1.9, r * 1.9, color);
      g.globalAlpha /= 0.85;
      g.strokeStyle = '#10202c'; g.lineWidth = 2; g.strokeRect(x - r * 0.95, y - r * 0.95, r * 1.9, r * 1.9);
    }
  },
  words: (puzzle, tile) => OPTICS_WORDS[puzzle.tiles[tile]!] ?? `Filtre ${FILTERS[Number(puzzle.tiles[tile]!.slice(7))]} : ne garde que ses couleurs.`,
  form: (puzzle, tile, turn) => ['mirror', 'splitter'].includes(puzzle.tiles[tile]!) ? turn ? 'back' : 'slash' : undefined,
  color: (puzzle, tile) => puzzle.tiles[tile]!.startsWith('filter') ? COLOR_HEX[Number(puzzle.tiles[tile]!.slice(7))]! : puzzle.tiles[tile] === 'prism' ? '#d8e6f2' : puzzle.tiles[tile] === 'splitter' ? '#7fc4e8' : '#e8f1f7',
};
