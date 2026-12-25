/* Lot TABLES-1: the relay table in the common window (rules: content/tables/relay.ts). */
import { INSTANTS, contactSlot, relay, run, type RelayPuzzle } from '../../content/tables/relay';
import { BAD, BOARD, GOOD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

const RAIL = '#9fd0c8', WIRE = '#d9b04a';
/** The ladder on the left: its rails, the height of a rung. */
const LEFT = BOARD.x + 34, RIGHT = BOARD.x + 300;
const rungHeight = (puzzle: RelayPuzzle) => Math.min(112, 330 / puzzle.rungs.length);
const rungY = (puzzle: RelayPuzzle, rung: number) => BOARD.y + BOARD.h / 2 + (rung - (puzzle.rungs.length - 1) / 2) * rungHeight(puzzle);
const COILS = { k: 'Relais K', t: 'Tempo T', q: 'Sortie Q' } as const;

/** A contact: two plates, a slash across when it opens at 1, its letter above. */
function contact(g: CanvasRenderingContext2D, kind: string, x: number, y: number, size: number) {
  const r = size * 0.4;
  if (kind === 'wire') { line(g, [[x - r, y], [x + r, y]], WIRE, 4); return; }
  line(g, [[x - r, y], [x - r * 0.3, y]], WIRE, 3);
  line(g, [[x + r * 0.3, y], [x + r, y]], WIRE, 3);
  line(g, [[x - r * 0.3, y - r * 0.5], [x - r * 0.3, y + r * 0.5]], INK, 3);
  line(g, [[x + r * 0.3, y - r * 0.5], [x + r * 0.3, y + r * 0.5]], INK, 3);
  if (kind.endsWith('not')) line(g, [[x - r * 0.55, y + r * 0.55], [x + r * 0.55, y - r * 0.55]], INK, 2.5);
  text(g, kind[0]!.toUpperCase(), x, y - r * 0.95, LIT, `bold ${Math.round(size * 0.3)}px sans-serif`);
}

export const view: TableView<RelayPuzzle> = {
  kind: 'relay', rules: relay,
  slot(puzzle, slot): Box {
    const rung = Math.floor(slot / 3), place = slot % 3, gap = Math.min(27, rungHeight(puzzle) / 4.1);
    return { x: LEFT + (place === 2 ? 158 : 66), y: rungY(puzzle, rung) + (place === 0 ? -gap : place === 1 ? gap : 0), w: 60, h: Math.min(46, gap * 2 - 4) };
  },
  board(g, puzzle, bench, _reading, look) {
    line(g, [[LEFT, BOARD.y + 20], [LEFT, BOARD.y + BOARD.h - 20]], RAIL, 5);
    line(g, [[RIGHT, BOARD.y + 20], [RIGHT, BOARD.y + BOARD.h - 20]], RAIL, 5);
    puzzle.rungs.forEach((coil, rung) => {
      const y = rungY(puzzle, rung), [a, b, c] = [0, 1, 2].map(place => this.slot(puzzle, contactSlot(rung, place))) as [Box, Box, Box];
      // Two contacts side by side, then one in series, then the coil.
      line(g, [[LEFT, y], [LEFT + 22, y]], WIRE, 3);
      line(g, [[LEFT + 22, a.y], [LEFT + 22, b.y]], WIRE, 3);
      line(g, [[LEFT + 110, a.y], [LEFT + 110, b.y]], WIRE, 3);
      for (const box of [a, b]) { line(g, [[LEFT + 22, box.y], [box.x - 30, box.y]], WIRE, 3); line(g, [[box.x + 30, box.y], [LEFT + 110, box.y]], WIRE, 3); }
      line(g, [[LEFT + 110, y], [c.x - 30, y]], WIRE, 3);
      line(g, [[c.x + 30, y], [RIGHT - 60, y]], WIRE, 3);
      line(g, [[RIGHT - 22, y], [RIGHT, y]], WIRE, 3);
      disc(g, RIGHT - 41, y, 19, '#0c2c2b', coil === 'q' ? LIT : RAIL, 3);
      text(g, coil.toUpperCase(), RIGHT - 41, y + 1, INK, 'bold 16px sans-serif');
      text(g, coil === 't' ? `${COILS.t} (${puzzle.delay} instants)` : COILS[coil], RIGHT - 70, y - rungHeight(puzzle) / 2 + 12, '#bfe3dc', '11px sans-serif', 150);
      for (const box of [a, b, c]) if (!bench.at.includes(contactSlot(rung, [a, b, c].indexOf(box)))) pad(g, box, look.held >= 0, '#5f9a92');
    });
    // The timing chart: the inputs given, what the relays do, the output asked and the one obtained.
    const lines = run(puzzle, bench), x0 = BOARD.x + 372, step = 16, wide = INSTANTS * step;
    const rows: (readonly [string, readonly boolean[], string, boolean])[] = [['A', puzzle.a, '#8fd3ff', false], ['B', puzzle.b, '#8fd3ff', false]];
    if (puzzle.rungs.includes('k')) rows.push(['K', lines.k, '#c9a5ff', false]);
    if (puzzle.rungs.includes('t')) rows.push(['T', lines.t, '#c9a5ff', false]);
    rows.push(['Q voulu', puzzle.want, LIT, false], ['Q obtenu', lines.q, GOOD, true]);
    const high = Math.min(52, 330 / rows.length), top = BOARD.y + BOARD.h / 2 - rows.length * high / 2;
    text(g, 'Chronogramme', x0 + wide / 2, top - 8, INK, 'bold 12px sans-serif');
    rows.forEach(([name, values, color, checked], at) => {
      const base = top + (at + 1) * high - 8, up = high - 24;
      g.textAlign = 'right';
      text(g, name, x0 - 8, base - up / 2, INK, 'bold 12px sans-serif', 60);
      g.textAlign = 'center';
      g.fillStyle = '#0c2c2b'; g.fillRect(x0, base - up - 4, wide, up + 8);
      values.forEach((on, instant) => {
        const wrong = checked && on !== puzzle.want[instant];
        g.fillStyle = wrong ? BAD : color;
        g.globalAlpha = on ? 1 : 0.28;
        g.fillRect(x0 + instant * step + 1, on ? base - up : base - 3, step - 2, on ? up : 3);
        g.globalAlpha = 1;
        if (wrong && !on) { g.fillStyle = BAD; g.fillRect(x0 + instant * step + 1, base - 3, step - 2, 3); }
      });
    });
    plate(g, x0 + wide / 2, top + rows.length * high + 8, wide, 4, '#2c5a58');
  },
  tile(g, puzzle, tile, x, y, size) {
    plate(g, x, y, size * 0.96, size * 0.7, '#1f5a57');
    contact(g, puzzle.tiles[tile]!, x, y + size * 0.08, size * 0.9);
  },
  words(puzzle, tile) {
    const kind = puzzle.tiles[tile]!;
    if (kind === 'wire') return 'Fil : toujours fermé.';
    const what = { a: 'l’entrée A', b: 'l’entrée B', k: 'le relais K', t: 'la tempo T', q: 'la sortie Q' }[kind[0] as 'a' | 'b' | 'k' | 't' | 'q'];
    return kind.endsWith('not') ? `Contact à ouverture : fermé tant que ${what} est à 0.` : `Contact : fermé tant que ${what} est à 1.`;
  },
  color: (puzzle, tile) => puzzle.tiles[tile] === 'wire' ? WIRE : puzzle.tiles[tile]!.endsWith('not') ? '#e8894f' : '#5cc07a',
};
