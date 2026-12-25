/* Lot TABLES-1: the shadow theatre in the common window (rules: content/tables/shadows.ts). */
import { heightsOf, shadowsOf, shadows, type ShadowsPuzzle } from '../../content/tables/shadows';
import { glow, lens, shade } from './art';
import { BOARD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

/** Side of a floor cell, height of one cube on a wall. */
const cellOf = (puzzle: ShadowsPuzzle) => Math.min(74, 300 / puzzle.w, (284 - puzzle.max * UNIT) / puzzle.d);
const UNIT = 24;
/** The top left corner of the floor: the back wall is above it, the side wall on its right. */
const floor = (puzzle: ShadowsPuzzle) => {
  const c = cellOf(puzzle), wall = puzzle.max * UNIT;
  return [BOARD.x + (BOARD.w - puzzle.w * c - wall) / 2 - 10, BOARD.y + (BOARD.h - 84 - puzzle.d * c - wall) / 2 + 40 + wall] as const;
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

/** The outline asked on a wall, over the shadow cast. */
function outline(g: CanvasRenderingContext2D, { x, y, w, h }: Box, color: string) {
  g.strokeStyle = color; g.lineWidth = 2.5;
  g.setLineDash([6, 4]);
  g.strokeRect(x - w / 2, y - h / 2, w, h);
  g.setLineDash([]);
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
      plate(g, x + wide / 2, y + high / 2, wide + 10, high + 10, '#8a7a5c');
      g.fillStyle = shade(g, y, high, '#fff6dc', '#d9ccab'); g.fillRect(x, y, wide, high);
      text(g, label, x + wide / 2 + (label.endsWith('côté') ? 14 : 0), y - 14, INK, 'bold 12px sans-serif');
    };
    const back = { x: fx, y: fy - 14 - max * UNIT, w: w * c, h: max * UNIT };
    const side = { x: fx + w * c + 14, y: fy, w: max * UNIT, h: d * c };
    // Lit by its lamp, behind everything.
    glow(g, back.x + back.w / 2, back.y + back.h / 2, back.w * 0.8, '#ffe9a6', 0.3);
    glow(g, side.x + side.w / 2, side.y + side.h / 2, side.h * 0.8, '#ffe9a6', 0.3);
    wall(back.x, back.y, back.w, back.h, 'Mur du fond');
    wall(side.x, side.y, side.w, side.h, 'Mur de côté');
    for (let x = 0; x < w; x++) {
      const right = cast.front[x] === puzzle.front[x];
      g.fillStyle = right ? '#33423a' : '#4a3a36';
      g.fillRect(back.x + x * c + 2, back.y + back.h - cast.front[x]! * UNIT, c - 4, cast.front[x]! * UNIT);
      if (puzzle.front[x]) outline(g, { x: back.x + (x + 0.5) * c, y: back.y + back.h - puzzle.front[x]! * UNIT / 2, w: c - 4, h: puzzle.front[x]! * UNIT }, right ? '#2f9e58' : '#c2452f');
    }
    for (let z = 0; z < d; z++) {
      const right = cast.side[z] === puzzle.side[z];
      g.fillStyle = right ? '#33423a' : '#4a3a36';
      g.fillRect(side.x, side.y + z * c + 2, cast.side[z]! * UNIT, c - 4);
      if (puzzle.side[z]) outline(g, { x: side.x + puzzle.side[z]! * UNIT / 2, y: side.y + (z + 0.5) * c, w: puzzle.side[z]! * UNIT, h: c - 4 }, right ? '#2f9e58' : '#c2452f');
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
      plate(g, box.x, box.y, box.w, box.h, '#5a503d');
      if (!height) { pad(g, { ...box, w: box.w - 12, h: box.h - 12 }, look.held >= 0, '#7a6d55'); continue; }
      // A stack: its cubes one behind the other, and its height in a corner.
      for (let level = 0; level < height; level++) cube(g, box.x - 4 + level * 3, box.y + 4 - level * 3, box.w * 0.92);
      disc(g, box.x + box.w / 2 - 11, box.y - box.h / 2 + 11, 9, '#1c1810', LIT, 1.5);
      text(g, String(height), box.x + box.w / 2 - 11, box.y - box.h / 2 + 12, LIT, 'bold 12px sans-serif');
    }
    const lamp = (x: number, y: number, dx: number, dy: number) => {
      for (const spread of [-0.5, 0, 0.5]) line(g, [[x, y], [x + dx * 26 - dy * spread * 22, y + dy * 26 + dx * spread * 22]], '#ffe9a6', 2);
      plate(g, x - dx * 7, y - dy * 7, dx ? 20 : 26, dx ? 26 : 20, '#6d7b87');
      lens(g, x, y, 8, '#ffe9a6', '#3a4650', 3);
    };
    lamp(fx + w * c / 2, fy + d * c + 32, 0, -1);
    lamp(fx - 36, fy + d * c / 2, 1, 0);
  },
  tile: (g, _puzzle, _tile, x, y, size) => cube(g, x - size * 0.06, y, size),
  words: () => 'Cube : posé sur une case, ou sur un autre cube.',
  color: () => CUBE,
};
