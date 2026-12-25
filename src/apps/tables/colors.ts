/* Lot TABLES-1: the colour table in the common window (rules: content/tables/colors.ts). */
import { colors, lights, type ColorsPuzzle } from '../../content/tables/colors';
import { COLOR_HEX, COLOR_WORDS } from '../../content/tables/light';
import { glass, glow, lens, ray } from './art';
import { BOARD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

const stepX = (puzzle: ColorsPuzzle) => Math.min(112, 400 / puzzle.cols), stepY = (puzzle: ColorsPuzzle) => Math.min(84, 320 / puzzle.lanes);
const laneY = (puzzle: ColorsPuzzle, lane: number) => BOARD.y + BOARD.h / 2 + (lane - (puzzle.lanes - 1) / 2) * stepY(puzzle);
const colX = (puzzle: ColorsPuzzle, col: number) => BOARD.x + BOARD.w / 2 + (col - (puzzle.cols - 1) / 2) * stepX(puzzle);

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
        if (color) ray(g, [[stops[col]!, y], [stops[col + 1]!, y]], COLOR_HEX[color]!, 6);
        else line(g, [[stops[col]!, y], [stops[col + 1]!, y]], '#4b5762', 2, [3, 7]);
      }
      // The lamp: its body, its muzzle, its bulb.
      plate(g, left + 19, y, 14, 18, '#6d7b87');
      plate(g, left, y, 38, 38, '#aab6c0');
      lens(g, left, y, 11, COLOR_HEX[puzzle.lamps[lane]!]!, '#3a4650', 3);
      text(g, 'Lampe', left, y + 31, INK, '11px sans-serif');
      const want = puzzle.sensors[lane]!, got = steps.at(-1)![lane]!;
      if (want < 0) { text(g, '—', right, y, '#7f8c99', 'bold 16px sans-serif'); continue; }
      // The ring is the colour asked, the heart the colour that arrives.
      if (got === want) glow(g, right, y, 44, COLOR_HEX[got]!);
      lens(g, right, y, 12, got ? COLOR_HEX[got]! : '#2a333c', COLOR_HEX[want]!, 6);
      if (got === want) disc(g, right, y, 21, 'transparent', LIT, 2);
      text(g, `Capteur ${lane + 1} : ${COLOR_WORDS[want]}`, right, y + 33, INK, '11px sans-serif', 110);
    }
    for (let slot = 0; slot < puzzle.lanes * puzzle.cols; slot++) {
      const box = this.slot(puzzle, slot), above = slot >= puzzle.cols && puzzle.tiles[bench.at.indexOf(slot - puzzle.cols)] === 'mix';
      if (puzzle.tiles[bench.at.indexOf(slot)] === 'mix') {
        // The mixer reaches the lane under it.
        const under = this.slot(puzzle, slot + puzzle.cols);
        plate(g, box.x, (box.y + under.y) / 2, 20, under.y - box.y, '#8b99a5');
        lens(g, under.x, under.y, 11, '#e6eef4', '#55626d', 4);
      } else if (!bench.at.includes(slot) && !above) pad(g, box, look.held >= 0, '#5d7388');
    }
  },
  tile(g, puzzle, tile, x, y, size) {
    const kind = puzzle.tiles[tile]!, r = size * 0.38;
    if (kind === 'mix') {
      lens(g, x, y, r, '#e6eef4', '#55626d', 4);
      line(g, [[x, y - r * 0.5], [x, y + r * 0.5]], '#11161c', 3);
      line(g, [[x - r * 0.5, y], [x + r * 0.5, y]], '#11161c', 3);
      return;
    }
    glass(g, x, y, r * 1.6, r * 2.3, COLOR_HEX[Number(kind.slice(7))]!);
  },
  words: (puzzle, tile) => puzzle.tiles[tile] === 'mix' ? 'Mélangeur : sa ligne et celle du dessous portent toutes deux la somme de leurs lumières.'
    : `Filtre ${COLOR_WORDS[Number(puzzle.tiles[tile]!.slice(7))]} : ne garde que ses couleurs.`,
  form: (puzzle, tile) => puzzle.tiles[tile] === 'mix' ? 'round' : undefined,
  color: (puzzle, tile) => puzzle.tiles[tile] === 'mix' ? '#c9d3da' : COLOR_HEX[Number(puzzle.tiles[tile]!.slice(7))]!,
};
