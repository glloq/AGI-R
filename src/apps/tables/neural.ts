/* Lot TABLES-1: the neural table in the common window (rules: content/tables/neural.ts). */
import { INPUT_NAMES, rowsOf } from '../../content/logic-table';
import { fired, neural, neurons, numberOf, type NeuralPuzzle } from '../../content/tables/neural';
import { BAD, BOARD, GOOD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

const POSITIVE = '#5cc07a', NEGATIVE = '#e8706a', THRESHOLD = '#c98f2c';
const inputAt = (puzzle: NeuralPuzzle, input: number) => [BOARD.x + 62, BOARD.y + BOARD.h / 2 + (input - (puzzle.inputs - 1) / 2) * (puzzle.inputs > 2 ? 104 : 130)] as const;
/** The centre of each neuron, the output one last. */
const neuronAt = (puzzle: NeuralPuzzle, neuron: number) => !puzzle.hidden ? [BOARD.x + 400, BOARD.y + BOARD.h / 2] as const
  : neuron < 2 ? [BOARD.x + 318, BOARD.y + BOARD.h / 2 + (neuron ? 96 : -96)] as const : [BOARD.x + 540, BOARD.y + BOARD.h / 2] as const;
/** What a neuron reads: the inputs, or the two neurons before the output one. */
const sourceAt = (puzzle: NeuralPuzzle, neuron: number, at: number) => puzzle.hidden && neuron === 2 ? neuronAt(puzzle, at) : inputAt(puzzle, at);
/** How far along its link a weight sits: apart for the two hidden neurons, so that crossing links do not stack them. */
const along = (puzzle: NeuralPuzzle, neuron: number) => !puzzle.hidden ? 0.52 : neuron === 2 ? 0.5 : neuron ? 0.3 : 0.7;

export const view: TableView<NeuralPuzzle> = {
  kind: 'neural', rules: neural,
  slot(puzzle, slot): Box {
    const all = neurons(puzzle);
    for (const [index, neuron] of all.entries()) {
      const [nx, ny] = neuronAt(puzzle, index);
      if (neuron.threshold === slot) return { x: nx, y: ny + 6, w: 50, h: 30 };
      const at = neuron.weights.indexOf(slot);
      if (at < 0) continue;
      const [sx, sy] = sourceAt(puzzle, index, at), t = along(puzzle, index);
      return { x: sx + (nx - sx) * t, y: sy + (ny - sy) * t, w: 46, h: 30 };
    }
    return { x: 0, y: 0, w: 0, h: 0 };
  },
  // An input pressed flips: the board shows that state, and its line of the result.
  extras: puzzle => Array.from({ length: puzzle.inputs }, (_, input) => { const [x, y] = inputAt(puzzle, input); return { x, y, w: 50, h: 50 }; }),
  press(puzzle, _bench, extra, row) {
    const rows = rowsOf(puzzle);
    return { row: rows.indexOf(rows[row % rows.length]! ^ 1 << extra) };
  },
  board(g, puzzle, bench, _reading, look) {
    const rows = rowsOf(puzzle), state = rows[look.row % rows.length]!, all = neurons(puzzle), fires = fired(puzzle, bench, state);
    const laid = (slot: number) => { const kind = puzzle.tiles[bench.at.indexOf(slot)]; return kind === undefined ? undefined : numberOf(kind); };
    all.forEach((neuron, index) => {
      const [nx, ny] = neuronAt(puzzle, index);
      neuron.weights.forEach((slot, at) => {
        const [sx, sy] = sourceAt(puzzle, index, at), weight = laid(slot);
        const carries = puzzle.hidden && index === 2 ? fires[at] : state >> at & 1;
        // A link is drawn by its weight; lit while what it reads is at 1.
        line(g, [[sx, sy], [nx, ny]], weight === undefined ? '#5d4f86' : carries ? LIT : weight > 0 ? '#3f7a52' : '#8a4a46', weight === undefined ? 2 : 2 + Math.abs(weight) * 1.5, weight === undefined ? [5, 6] : []);
      });
    });
    for (let input = 0; input < puzzle.inputs; input++) {
      const [x, y] = inputAt(puzzle, input), on = state >> input & 1;
      plate(g, x, y, 48, 48, on ? '#c98f2c' : '#4a3f6b');
      text(g, `${INPUT_NAMES[input]} = ${on}`, x, y + 1, INK, 'bold 14px sans-serif');
    }
    all.forEach((neuron, index) => {
      const [nx, ny] = neuronAt(puzzle, index), fire = fires[index], last = index === all.length - 1;
      const want = puzzle.target >> state & 1;
      disc(g, nx, ny, 40, fire ? '#5a4a1c' : '#241b3d', last ? (fire === undefined ? '#b9a5e8' : fire === want ? GOOD : BAD) : '#b9a5e8', last ? 4 : 2.5);
      const sum = neuron.weights.reduce((total, slot, at) => total + (laid(slot) ?? 0) * (puzzle.hidden && index === 2 ? fires[at] ?? 0 : state >> at & 1), 0);
      text(g, `somme ${sum}`, nx, ny - 22, '#d9cdf5', '11px sans-serif');
      text(g, fire === undefined ? '?' : `→ ${fire}`, nx, ny + 30, fire ? LIT : '#d9cdf5', 'bold 12px sans-serif');
      text(g, last ? 'Sortie' : `Neurone ${index + 1}`, nx, ny - 52, INK, 'bold 12px sans-serif');
      if (!bench.at.includes(neuron.threshold)) { pad(g, this.slot(puzzle, neuron.threshold), look.held >= 0, THRESHOLD); text(g, 'seuil', nx, ny + 7, '#b9a5e8', '10px sans-serif'); }
      for (const slot of neuron.weights) if (!bench.at.includes(slot)) { const place = this.slot(puzzle, slot); g.fillStyle = '#2c2148'; g.fillRect(place.x - place.w / 2, place.y - place.h / 2, place.w, place.h); pad(g, place, look.held >= 0, '#8f7fc0'); }
    });
    g.textAlign = 'left';
    text(g, 'Un neurone donne 1 quand sa somme atteint son seuil. Cliquez une entrée pour la changer.', BOARD.x + 18, BOARD.y + BOARD.h - 16, '#b9a5e8', '11px sans-serif', 600);
    g.textAlign = 'center';
  },
  tile(g, puzzle, tile, x, y, size) {
    const kind = puzzle.tiles[tile]!, value = numberOf(kind), threshold = kind[0] === 's';
    plate(g, x, y, Math.min(size * 1.4, 46), Math.min(size * 0.9, 28), threshold ? THRESHOLD : value > 0 ? POSITIVE : NEGATIVE);
    text(g, threshold ? `≥ ${value}` : `${value > 0 ? '+' : '−'}${Math.abs(value)}`, x, y + 1, '#ffffff', `bold ${Math.round(Math.min(15, size * 0.5))}px sans-serif`);
  },
  words(puzzle, tile) {
    const kind = puzzle.tiles[tile]!, value = numberOf(kind);
    return kind[0] === 's' ? `Seuil ${value} : le neurone donne 1 quand sa somme atteint ${value}.` : `Poids ${value > 0 ? '+' : '−'}${Math.abs(value)} : ce que la liaison ajoute à la somme quand elle porte un 1.`;
  },
  form: (puzzle, tile) => puzzle.tiles[tile]![0] === 's' ? 'round' : undefined,
  color: (puzzle, tile) => puzzle.tiles[tile]![0] === 's' ? THRESHOLD : numberOf(puzzle.tiles[tile]!) > 0 ? POSITIVE : NEGATIVE,
};
