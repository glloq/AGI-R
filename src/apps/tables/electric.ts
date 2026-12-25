/* Lot TABLES-1: the electric table in the common window (rules: content/tables/electric.ts). */
import { SWITCH_NAMES, currents, electric, lampsOf, lightOf, type ElectricPuzzle, type Net } from '../../content/tables/electric';
import { BOARD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

const COPPER = '#e0a565', OFF = '#5b4a3a';
/** The size of a part of the circuit, in places: series side by side, parallel one above the other. */
const span = (net: Net): readonly [number, number] => typeof net === 'number' ? [1, 1]
  : 's' in net ? [net.s.reduce<number>((sum, part) => sum + span(part)[0], 0), Math.max(...net.s.map(part => span(part)[1]))]
    : [Math.max(...net.p.map(part => span(part)[0])), net.p.reduce<number>((sum, part) => sum + span(part)[1], 0)];

/** The circuit laid out: where every place is, and the tracks that join them. */
function layout(puzzle: ElectricPuzzle) {
  const [wide, high] = span(puzzle.net);
  const stepX = Math.min(118, 520 / wide), stepY = Math.min(96, 230 / high);
  const left = BOARD.x + BOARD.w / 2 - wide * stepX / 2, top = BOARD.y + 150 - high * stepY / 2;
  const places: Box[] = [], tracks: (readonly [number, number])[][] = [];
  const lay = (net: Net, x: number, y: number, w: number, h: number): void => {
    const mid = y + h / 2;
    if (typeof net === 'number') {
      places[net] = { x: x + w / 2, y: mid, w: 62, h: 50 };
      tracks.push([[x, mid], [x + w, mid]]);
    } else if ('s' in net) {
      let at = x;
      const total = span(net)[0];
      for (const part of net.s) { const share = w * span(part)[0] / total; lay(part, at, y, share, h); at += share; }
    } else {
      let at = y;
      const total = span(net)[1], rails: number[] = [];
      for (const part of net.p) { const share = h * span(part)[1] / total; lay(part, x + 12, at, w - 24, share); rails.push(at + share / 2); at += share; }
      for (const rail of rails) tracks.push([[x, rail], [x + 12, rail]], [[x + w - 12, rail], [x + w, rail]]);
      tracks.push([[x + 12, rails[0]!], [x + 12, rails.at(-1)!]], [[x + w - 12, rails[0]!], [x + w - 12, rails.at(-1)!]], [[x, mid], [x + 12, mid]], [[x + w - 12, mid], [x + w, mid]]);
    }
  };
  lay(puzzle.net, left, top, wide * stepX, high * stepY);
  // Back to the battery, under the circuit.
  const mid = top + high * stepY / 2, low = top + high * stepY + 44, right = left + wide * stepX;
  tracks.push([[left, mid], [left - 22, mid], [left - 22, low], [BOARD.x + BOARD.w / 2 - 24, low]], [[right, mid], [right + 22, mid], [right + 22, low], [BOARD.x + BOARD.w / 2 + 24, low]]);
  return { places, tracks, battery: [BOARD.x + BOARD.w / 2, low] as const, left: left - 22 };
}
const laidOut = new WeakMap<ElectricPuzzle, ReturnType<typeof layout>>();
const laidOf = (puzzle: ElectricPuzzle) => laidOut.get(puzzle) ?? (laidOut.set(puzzle, layout(puzzle)), laidOut.get(puzzle)!);
/** The switches of the board: one button a letter, at the top left. */
const button = (input: number): Box => ({ x: BOARD.x + 48 + input * 62, y: BOARD.y + 34, w: 54, h: 34 });

/** A lamp, a switch (open or closed) or a wire, in a square of `size`. */
function piece(g: CanvasRenderingContext2D, kind: string, x: number, y: number, size: number, closed: boolean, light: number) {
  const r = size * 0.42;
  line(g, [[x - r, y], [x + r, y]], kind === 'wire' ? COPPER : '#00000000', 4);
  if (kind.startsWith('lamp')) {
    if (light) disc(g, x, y, r * (light > 1 ? 1.05 : 0.8), light > 1 ? '#ffe9a655' : '#ffe9a62a');
    disc(g, x, y, r * 0.62, light > 1 ? '#fff3c4' : light ? '#b9933f' : '#3a3026', COPPER, 3);
    line(g, [[x - r * 0.4, y - r * 0.4], [x + r * 0.4, y + r * 0.4]], '#2a2118', 2);
    line(g, [[x + r * 0.4, y - r * 0.4], [x - r * 0.4, y + r * 0.4]], '#2a2118', 2);
    text(g, `L${kind.slice(5)}`, x, y - r * 0.95, INK, 'bold 11px sans-serif');
  } else if (kind.startsWith('switch')) {
    // The blade is down when the switch lets the current through.
    line(g, [[x - r, y], [x - r * 0.45, y]], COPPER, 4);
    line(g, [[x + r * 0.45, y], [x + r, y]], COPPER, 4);
    line(g, [[x - r * 0.45, y], closed ? [x + r * 0.45, y] : [x + r * 0.3, y - r * 0.6]], closed ? LIT : '#c9d3da', 4);
    disc(g, x - r * 0.45, y, 3, COPPER);
    disc(g, x + r * 0.45, y, 3, COPPER);
    const name = SWITCH_NAMES[kind.charCodeAt(7) - 97]!;
    text(g, name, x, y + r * 0.75, INK, 'bold 13px sans-serif');
    // An opening switch wears a bar over its letter.
    if (kind.endsWith('not')) line(g, [[x - 6, y + r * 0.75 - 9], [x + 6, y + r * 0.75 - 9]], INK, 2);
  }
}

export const view: TableView<ElectricPuzzle> = {
  kind: 'electric', rules: electric, ownTiles: true,
  slot: (puzzle, slot) => laidOf(puzzle).places[slot]!,
  extras: puzzle => Array.from({ length: puzzle.inputs }, (_, input) => button(input)),
  // A switch pressed flips its letter: the board shows that state of the switches.
  press: (_puzzle, _bench, extra, row) => ({ row: row ^ 1 << extra }),
  board(g, puzzle, bench, _reading, look) {
    const { places, tracks, battery } = laidOf(puzzle), state = look.row % (1 << puzzle.inputs);
    const { flow, short } = currents(puzzle, bench, state);
    for (const track of tracks) { line(g, track, '#00000055', 8); line(g, track, OFF, 4); }
    // The battery, and its fuse that blows on a short circuit.
    plate(g, battery[0], battery[1], 48, 30, short ? '#b0543f' : '#5d6f4a');
    text(g, short ? 'fusible !' : '+  pile  −', battery[0], battery[1], INK, 'bold 11px sans-serif', 46);
    for (let input = 0; input < puzzle.inputs; input++) {
      const box = button(input), on = state >> input & 1;
      plate(g, box.x, box.y, box.w, box.h, on ? '#c98f2c' : '#4b5a66');
      text(g, `${SWITCH_NAMES[input]} = ${on}`, box.x, box.y + 1, INK, 'bold 14px sans-serif');
    }
    g.textAlign = 'left';
    text(g, 'Interrupteurs : cliquez pour voir chaque état', BOARD.x + 30 + puzzle.inputs * 62, BOARD.y + 34, '#d9c7b2', '11px sans-serif', 330);
    g.textAlign = 'center';
    const lamps = lampsOf(puzzle);
    places.forEach((box, slot) => {
      const tile = bench.at.indexOf(slot);
      g.fillStyle = '#2a1e14'; g.fillRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h);
      if (tile < 0) { pad(g, box, look.held >= 0, '#8a6f55'); return; }
      const kind = puzzle.tiles[tile]!, on = (state >> (kind.charCodeAt(7) - 97) & 1) === 1;
      piece(g, kind, box.x, box.y, 62, kind.startsWith('switch') && on !== kind.endsWith('not'), lamps.includes(tile) && !short ? lightOf(flow[slot]!) : 0);
    });
  },
  tile: (g, puzzle, tile, x, y, size) => {
    plate(g, x, y, size * 0.94, size * 0.8, '#6b4a2c');
    piece(g, puzzle.tiles[tile]!, x, y, size * 0.9, false, 0);
  },
  words(puzzle, tile) {
    const kind = puzzle.tiles[tile]!;
    return kind === 'wire' ? 'Fil : laisse passer tout le courant.' : kind.startsWith('lamp') ? `Lampe L${kind.slice(5)} : brille fort seule, faiblement si elle partage le courant.`
      : `Interrupteur ${SWITCH_NAMES[kind.charCodeAt(7) - 97]} : ${kind.endsWith('not') ? 'ouvert quand sa lettre vaut 1, fermé à 0.' : 'fermé quand sa lettre vaut 1.'}`;
  },
  form: (puzzle, tile) => puzzle.tiles[tile]!.startsWith('lamp') ? 'round' : undefined,
  color: (puzzle, tile) => puzzle.tiles[tile]!.startsWith('lamp') ? '#fff3c4' : puzzle.tiles[tile] === 'wire' ? COPPER : '#c9d3da',
};
