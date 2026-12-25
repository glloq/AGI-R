/* Lot TABLES-1: the colour table in the common window (rules: content/tables/colors.ts). */
import { colors, lights, type ColorsPuzzle } from '../../content/tables/colors';
import { COLOR_HEX, COLOR_WORDS } from '../../content/tables/light';
import { BOARD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

const stepX = (puzzle: ColorsPuzzle) => Math.min(112, 400 / puzzle.cols), stepY = (puzzle: ColorsPuzzle) => Math.min(84, 320 / puzzle.lanes);
const laneY = (puzzle: ColorsPuzzle, lane: number) => BOARD.y + BOARD.h / 2 + (lane - (puzzle.lanes - 1) / 2) * stepY(puzzle);
const colX = (puzzle: ColorsPuzzle, col: number) => BOARD.x + BOARD.w / 2 + (col - (puzzle.cols - 1) / 2) * stepX(puzzle);
const beam = (color: number) => color ? COLOR_HEX[color]! : '#39424a';

export const view: TableView<ColorsPuzzle> = {
  kind: 'colors', rules: colors,
  slot: (puzzle, slot): Box => ({ x: colX(puzzle, slot % puzzle.cols), y: laneY(puzzle, Math.floor(slot / puzzle.cols)), w: 56, h: 56 }),
  board(g, puzzle, bench, _reading, look) {
    const steps = lights(puzzle, bench), left = colX(puzzle, 0) - stepX(puzzle) * 0.5 - 56, right = colX(puzzle, puzzle.cols - 1) + stepX(puzzle) * 0.5 + 56;
    for (let lane = 0; lane < puzzle.lanes; lane++) {
      const y = laneY(puzzle, lane);
      // The light of the lane, stretch by stretch: from the lamp, between two columns, to the receiver.
      const stops = [left, ...Array.from({ length: puzzle.cols }, (_, col) => colX(puzzle, col)), right];
      for (let col = 0; col <= puzzle.cols; col++) {
        const color = steps[col]![lane]!;
        line(g, [[stops[col]!, y], [stops[col + 1]!, y]], '#00000066', 10);
        line(g, [[stops[col]!, y], [stops[col + 1]!, y]], beam(color), color ? 6 : 3, color ? [] : [4, 6]);
      }
      disc(g, left, y, 17, COLOR_HEX[puzzle.lamps[lane]!]!, '#11161c', 3);
      text(g, 'Lampe', left, y + 30, INK, '11px sans-serif');
      const want = puzzle.sensors[lane]!, got = steps.at(-1)![lane]!;
      if (want < 0) { text(g, '—', right, y, '#7f8c99', 'bold 16px sans-serif'); continue; }
      // The ring is the colour asked, the heart the colour that arrives.
      disc(g, right, y, 15, COLOR_HEX[got]!, COLOR_HEX[want]!, 6);
      if (got === want) disc(g, right, y, 21, 'transparent', LIT, 2);
      text(g, `Capteur ${lane + 1} : ${COLOR_WORDS[want]}`, right, y + 33, INK, '11px sans-serif', 110);
    }
    for (let slot = 0; slot < puzzle.lanes * puzzle.cols; slot++) {
      const box = this.slot(puzzle, slot), above = slot >= puzzle.cols && puzzle.tiles[bench.at.indexOf(slot - puzzle.cols)] === 'mix';
      if (puzzle.tiles[bench.at.indexOf(slot)] === 'mix') {
        // The mixer reaches the lane under it.
        const under = this.slot(puzzle, slot + puzzle.cols);
        line(g, [[box.x, box.y], [under.x, under.y]], '#11161c', 16);
        line(g, [[box.x, box.y], [under.x, under.y]], '#c9d3da', 9);
        disc(g, under.x, under.y, 13, '#c9d3da', '#11161c', 3);
      } else if (!bench.at.includes(slot) && !above) pad(g, box, look.held >= 0, '#5d7388');
    }
  },
  tile(g, puzzle, tile, x, y, size) {
    const kind = puzzle.tiles[tile]!, r = size * 0.38;
    if (kind === 'mix') {
      disc(g, x, y, r, '#c9d3da', '#11161c', 3);
      line(g, [[x, y - r * 0.5], [x, y + r * 0.5]], '#11161c', 3);
      line(g, [[x - r * 0.5, y], [x + r * 0.5, y]], '#11161c', 3);
      return;
    }
    plate(g, x, y, r * 1.5, r * 2.1, COLOR_HEX[Number(kind.slice(7))]!);
    g.strokeStyle = '#11161c'; g.lineWidth = 2; g.strokeRect(x - r * 0.75, y - r * 1.05, r * 1.5, r * 2.1);
  },
  words: (puzzle, tile) => puzzle.tiles[tile] === 'mix' ? 'Mélangeur : sa ligne et celle du dessous portent toutes deux la somme de leurs lumières.'
    : `Filtre ${COLOR_WORDS[Number(puzzle.tiles[tile]!.slice(7))]} : ne garde que ses couleurs.`,
  form: (puzzle, tile) => puzzle.tiles[tile] === 'mix' ? 'round' : undefined,
  color: (puzzle, tile) => puzzle.tiles[tile] === 'mix' ? '#c9d3da' : COLOR_HEX[Number(puzzle.tiles[tile]!.slice(7))]!,
};
