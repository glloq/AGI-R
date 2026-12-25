/* Lot TABLES-1: the shadow theatre in the common window (rules: content/tables/shadows.ts). */
import { heightsOf, shadowsOf, shadows, type ShadowsPuzzle } from '../../content/tables/shadows';
import { BOARD, GOOD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

/** Side of a floor cell, height of one cube on a wall. */
const cellOf = (puzzle: ShadowsPuzzle) => Math.min(58, 250 / puzzle.w, 190 / puzzle.d);
const UNIT = 24;
/** The top left corner of the floor: the back wall is above it, the side wall on its right. */
const floor = (puzzle: ShadowsPuzzle) => {
  const c = cellOf(puzzle), wall = puzzle.max * UNIT;
  return [BOARD.x + (BOARD.w - puzzle.w * c - wall) / 2 - 10, BOARD.y + (BOARD.h - puzzle.d * c - wall) / 2 + wall + 4] as const;
};
const CUBE = '#d9a441';

function cube(g: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const s = size * 0.3;
  plate(g, x, y + s * 0.25, s * 2, s * 2, CUBE);
  g.fillStyle = '#f4cf7c';
  g.beginPath(); g.moveTo(x - s, y - s * 0.75); g.lineTo(x - s * 0.55, y - s * 1.25); g.lineTo(x + s * 1.45, y - s * 1.25); g.lineTo(x + s, y - s * 0.75); g.closePath(); g.fill();
  g.fillStyle = '#8a6322';
  g.beginPath(); g.moveTo(x + s, y - s * 0.75); g.lineTo(x + s * 1.45, y - s * 1.25); g.lineTo(x + s * 1.45, y + s * 0.75); g.lineTo(x + s, y + s * 1.25); g.closePath(); g.fill();
}

export const view: TableView<ShadowsPuzzle> = {
  kind: 'shadows', rules: shadows, ownTiles: true,
  slot(puzzle, slot): Box {
    const c = cellOf(puzzle), [fx, fy] = floor(puzzle);
    return { x: fx + (slot % puzzle.w + 0.5) * c, y: fy + (Math.floor(slot / puzzle.w) + 0.5) * c, w: c - 4, h: c - 4 };
  },
  board(g, puzzle, bench, _reading, look) {
    const c = cellOf(puzzle), [fx, fy] = floor(puzzle), { w, d, max } = puzzle;
    const heights = heightsOf(puzzle, bench), cast = shadowsOf(w, d, heights);
    // The two walls: the shadow cast (dark), the outline asked (dashed).
    const wall = (x: number, y: number, wide: number, high: number, label: string) => {
      g.fillStyle = '#efe6cf'; g.fillRect(x, y, wide, high);
      g.fillStyle = '#d8ccae'; g.fillRect(x, y, wide, 3);
      text(g, label, x + wide / 2, y - 10, INK, 'bold 12px sans-serif');
    };
    const back = { x: fx, y: fy - 8 - max * UNIT, w: w * c, h: max * UNIT };
    const side = { x: fx + w * c + 8, y: fy, w: max * UNIT, h: d * c };
    wall(back.x, back.y, back.w, back.h, 'Mur du fond');
    wall(side.x, side.y, side.w, side.h, 'Mur de côté');
    for (let x = 0; x < w; x++) {
      const right = cast.front[x] === puzzle.front[x];
      g.fillStyle = right ? '#3d4a43' : '#4a3d3d';
      g.fillRect(back.x + x * c + 2, back.y + back.h - cast.front[x]! * UNIT, c - 4, cast.front[x]! * UNIT);
      if (puzzle.front[x]) pad(g, { x: back.x + (x + 0.5) * c, y: back.y + back.h - puzzle.front[x]! * UNIT / 2, w: c - 4, h: puzzle.front[x]! * UNIT }, false, right ? GOOD : '#b0543f');
    }
    for (let z = 0; z < d; z++) {
      const right = cast.side[z] === puzzle.side[z];
      g.fillStyle = right ? '#3d4a43' : '#4a3d3d';
      g.fillRect(side.x, side.y + z * c + 2, cast.side[z]! * UNIT, c - 4);
      if (puzzle.side[z]) pad(g, { x: side.x + puzzle.side[z]! * UNIT / 2, y: side.y + (z + 0.5) * c, w: puzzle.side[z]! * UNIT, h: c - 4 }, false, right ? GOOD : '#b0543f');
    }
    // The floor seen from above, the two lamps facing their wall.
    g.fillStyle = '#2a251c'; g.fillRect(fx - 3, fy - 3, w * c + 6, d * c + 6);
    for (let cell = 0; cell < w * d; cell++) {
      const box = this.slot(puzzle, cell), height = heights[cell]!;
      if (puzzle.blocked.includes(cell)) {
        g.fillStyle = '#14110c'; g.fillRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h);
        line(g, [[box.x - box.w / 4, box.y - box.h / 4], [box.x + box.w / 4, box.y + box.h / 4]], '#5c5140', 3);
        line(g, [[box.x + box.w / 4, box.y - box.h / 4], [box.x - box.w / 4, box.y + box.h / 4]], '#5c5140', 3);
        continue;
      }
      g.fillStyle = '#4a4233'; g.fillRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h);
      if (!height) { pad(g, { ...box, w: box.w - 6, h: box.h - 6 }, look.held >= 0, '#7a6d55'); continue; }
      // A stack: its cubes one behind the other, and its height in a corner.
      for (let level = 0; level < height; level++) cube(g, box.x - 4 + level * 3, box.y + 4 - level * 3, box.w * 0.92);
      disc(g, box.x + box.w / 2 - 11, box.y - box.h / 2 + 11, 9, '#1c1810', LIT, 1.5);
      text(g, String(height), box.x + box.w / 2 - 11, box.y - box.h / 2 + 12, LIT, 'bold 12px sans-serif');
    }
    const lamp = (x: number, y: number, dx: number, dy: number) => {
      for (const spread of [-0.5, 0, 0.5]) line(g, [[x, y], [x + dx * 26 - dy * spread * 22, y + dy * 26 + dx * spread * 22]], '#ffe9a6', 2);
      disc(g, x, y, 9, LIT, '#7a5a12', 2);
    };
    lamp(fx + w * c / 2, fy + d * c + 34, 0, -1);
    lamp(fx - 36, fy + d * c / 2, 1, 0);
  },
  tile: (g, _puzzle, _tile, x, y, size) => cube(g, x - size * 0.06, y, size),
  words: () => 'Cube : posé sur une case, ou sur un autre cube.',
  color: () => CUBE,
};
