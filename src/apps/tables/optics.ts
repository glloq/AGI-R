/* Lot TABLES-1: the optical table in the common window (rules: content/tables/optics.ts). */
import { COLOR_HEX, DX, DY } from '../../content/tables/light';
import { optics, trace, type OpticsPuzzle } from '../../content/tables/optics';
import { glass, glow, lens, mirror, ray, shade, wallBlock } from './art';
import { BOARD, INK, LIT, disc, pad, plate, text, type Box, type TableView } from './bench-game';

const cellOf = (puzzle: OpticsPuzzle) => Math.min(84, 540 / puzzle.w, 296 / puzzle.h);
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
        wallBlock(g, box.x, box.y, box.w, box.h);
      } else pad(g, box, look.held >= 0 && !bench.at.includes(cell), '#4f7fae66');
    }
    // The emitter, outside the board, and the receivers where light must come out.
    const { cell, direction } = puzzle.source;
    const [ex, ey] = at(puzzle, cell % puzzle.w + 0.5 - DX[direction]! * 0.5, Math.floor(cell / puzzle.w) + 0.5 - DY[direction]! * 0.5);
    const { out, segments } = trace(puzzle, bench);
    for (const [x0, y0, x1, y1, color] of segments) {
      ray(g, [at(puzzle, x0, y0), at(puzzle, x1, y1)], COLOR_HEX[color]!);
    }
    // The lamp: its body, its muzzle towards the board, its light.
    const [lx, ly] = [ex - DX[direction]! * 15, ey - DY[direction]! * 15];
    plate(g, lx + DX[direction]! * 13, ly + DY[direction]! * 13, DX[direction] ? 12 : 16, DX[direction] ? 16 : 12, '#6d7b87');
    plate(g, lx, ly, 30, 30, '#c9d3da');
    lens(g, lx, ly, 7, '#fff3c4', '#55626d', 2.5);
    puzzle.sensors.forEach((sensor, index) => {
      const [sx, sy] = at(puzzle, sensor.cell % puzzle.w + 0.5 + DX[sensor.direction]! * 0.5, Math.floor(sensor.cell / puzzle.w) + 0.5 + DY[sensor.direction]! * 0.5);
      const x = sx + DX[sensor.direction]! * 15, y = sy + DY[sensor.direction]! * 15;
      const got = out.get(sensor.cell * 4 + sensor.direction) ?? 0;
      // The ring is the colour asked, the heart the colour that arrives.
      if (got === sensor.want) glow(g, x, y, 36, COLOR_HEX[got]!);
      lens(g, x, y, 11, got ? COLOR_HEX[got]! : '#2a333c', COLOR_HEX[sensor.want]!, 5);
      if (got === sensor.want) disc(g, x, y, 17, 'transparent', LIT, 2);
      text(g, String(index + 1), x + DX[sensor.direction]! * 24 + (DX[sensor.direction] ? 0 : 22), y + DY[sensor.direction]! * 0 + (DY[sensor.direction] ? 0 : -20), INK, 'bold 13px sans-serif');
    });
  },
  tile(g, puzzle, tile, x, y, size, turn) {
    const kind = puzzle.tiles[tile]!, r = size * 0.36, s = turn ? 1 : -1;
    if (kind === 'mirror' || kind === 'splitter') {
      // « / » when straight, « \ » when turned.
      mirror(g, x, y, r, s, kind === 'splitter');
    } else if (kind === 'prism') {
      g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y + r * 0.8); g.lineTo(x - r, y + r * 0.8); g.closePath();
      g.fillStyle = shade(g, y - r, r * 1.8, '#ffffffe6', '#8fc4eab3'); g.fill();
      g.strokeStyle = '#e8f6ff'; g.lineWidth = 2; g.stroke();
      [1, 2, 4].forEach((color, index) => disc(g, x + (index - 1) * r * 0.45, y + r * 0.35, r * 0.16, COLOR_HEX[color]!));
    } else {
      glass(g, x, y, r * 1.9, r * 1.9, COLOR_HEX[Number(kind.slice(7))]!);
    }
  },
  words: (puzzle, tile) => OPTICS_WORDS[puzzle.tiles[tile]!] ?? `Filtre ${FILTERS[Number(puzzle.tiles[tile]!.slice(7))]} : ne garde que ses couleurs.`,
  form: (puzzle, tile, turn) => ['mirror', 'splitter'].includes(puzzle.tiles[tile]!) ? turn ? 'back' : 'slash' : undefined,
  color: (puzzle, tile) => puzzle.tiles[tile]!.startsWith('filter') ? COLOR_HEX[Number(puzzle.tiles[tile]!.slice(7))]! : puzzle.tiles[tile] === 'prism' ? '#d8e6f2' : puzzle.tiles[tile] === 'splitter' ? '#7fc4e8' : '#e8f1f7',
};
