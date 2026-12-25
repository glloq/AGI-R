/* Lot TABLES-1: the electric table in the common window (rules: content/tables/electric.ts). */
import { SWITCH_NAMES, currents, electric, lampsOf, lightOf, type ElectricPuzzle, type Net } from '../../content/tables/electric';
import { glow, hollow, ray, shade } from './art';
import { BOARD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

const COPPER = '#e0a565', OFF = '#a8713f';
/** The size of a part of the circuit, in places: series side by side, parallel one above the other. */
const span = (net: Net): readonly [number, number] => typeof net === 'number' ? [1, 1]
  : 's' in net ? [net.s.reduce<number>((sum, part) => sum + span(part)[0], 0), Math.max(...net.s.map(part => span(part)[1]))]
    : [Math.max(...net.p.map(part => span(part)[0])), net.p.reduce<number>((sum, part) => sum + span(part)[1], 0)];

/** The circuit laid out: where every place is, and the tracks that join them. */
function layout(puzzle: ElectricPuzzle) {
  const [wide, high] = span(puzzle.net);
  const stepX = Math.min(134, 540 / wide), stepY = Math.min(104, 216 / high);
  const left = BOARD.x + BOARD.w / 2 - wide * stepX / 2, top = BOARD.y + 150 - high * stepY / 2;
  const places: Box[] = [], tracks: (readonly [number, number])[][] = [];
  const lay = (net: Net, x: number, y: number, w: number, h: number): void => {
    const mid = y + h / 2;
    if (typeof net === 'number') {
      places[net] = { x: x + w / 2, y: mid, w: 72, h: 60 };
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
  const mid = top + high * stepY / 2, low = top + high * stepY + 40, right = left + wide * stepX;
  tracks.push([[left, mid], [left - 22, mid], [left - 22, low], [BOARD.x + BOARD.w / 2 - 50, low]], [[right, mid], [right + 22, mid], [right + 22, low], [BOARD.x + BOARD.w / 2 + 45, low]]);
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
    // A bulb seen from the front: its two wires, its brass ring, the glass, the filament.
    line(g, [[x - r, y], [x - r * 0.6, y]], COPPER, 4);
    line(g, [[x + r * 0.6, y], [x + r, y]], COPPER, 4);
    if (light) glow(g, x, y, r * (light > 1 ? 2.4 : 1.5), '#ffd257', light > 1 ? 0.75 : 0.45);
    disc(g, x, y, r * 0.66, '#1a1510', COPPER, 3);
    const glass = g.createRadialGradient(x - r * 0.2, y - r * 0.25, 1, x, y, r * 0.62);
    glass.addColorStop(0, light ? '#ffffff' : '#8f9aa0');
    glass.addColorStop(1, light > 1 ? '#ffd257' : light ? '#b07f2a' : '#343b40');
    g.beginPath(); g.arc(x, y, r * 0.58, 0, Math.PI * 2);
    g.fillStyle = glass; g.fill();
    g.beginPath();
    for (let at = 0; at <= 6; at++) g[at ? 'lineTo' : 'moveTo'](x + (at - 3) * r * 0.12, y + (at % 2 ? -1 : 1) * r * 0.14);
    g.strokeStyle = light ? '#e4762a' : '#1a1510'; g.lineWidth = 2; g.stroke();
    text(g, `L${kind.slice(5)}`, x + r * 0.8, y - r * 0.8, INK, 'bold 12px sans-serif');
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
    const runs = !short && flow.some(current => current);
    for (const track of tracks) { line(g, track, '#00000066', 9); line(g, track, OFF, 5); line(g, track, '#ffffff38', 1.2); }
    // The two wires of the battery light up as soon as a current leaves it.
    if (runs) for (const track of tracks.slice(-2)) ray(g, track, '#ffc04a', 3);
    // The battery, and its fuse that blows on a short circuit.
    const [bx, by] = battery;
    plate(g, bx - 48, by, 8, 14, '#c9d3da');
    g.fillStyle = shade(g, by - 18, 36, short ? '#e08a70' : '#4d5a62', short ? '#7a2f1f' : '#171d21'); g.fillRect(bx - 45, by - 18, 90, 36);
    g.fillStyle = shade(g, by - 18, 36, '#f2b06a', '#a55f24'); g.fillRect(bx - 45, by - 18, 24, 36);
    g.strokeStyle = '#0d1114'; g.lineWidth = 1.5; g.strokeRect(bx - 45, by - 18, 90, 36);
    text(g, '+', bx - 33, by + 1, '#2a1a0c', 'bold 18px sans-serif');
    text(g, short ? 'fusible !' : 'pile  −', bx + 12, by + 1, INK, 'bold 12px sans-serif', 60);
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
      if (tile >= 0) hollow(g, box.x, box.y, box.w, box.h, '#e0a56540');
      if (tile < 0) { pad(g, box, look.held >= 0, '#8a6f55'); return; }
      const kind = puzzle.tiles[tile]!, on = (state >> (kind.charCodeAt(7) - 97) & 1) === 1;
      piece(g, kind, box.x, box.y, 74, kind.startsWith('switch') && on !== kind.endsWith('not'), lamps.includes(tile) && !short ? lightOf(flow[slot]!) : 0);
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
