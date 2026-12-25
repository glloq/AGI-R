/*
 * Lot TABLES-1 (docs/194): what the puzzle tables share in the common 2D window, as
 * the components table before them (docs/164). A board, the panel « Résultat à obtenir » (asked and
 * obtained, line by line) and the drawer. Pieces go two ways: drag, or click what is taken then
 * where it goes (arrows and Enter do the same); laid again on its own place, a piece turns.
 * Drawn only when something changes: no loop, no timer. Loaded when a table is opened.
 */
import { emptyBench, kindsOf, put, spare, takeOff, tilesAt, topAt, turned, whyNot, type Bench, type Puzzle, type Reading, type TableRules } from '../../content/tables/bench';
import { MAX_BLOCKS, MAX_PLACES, MAX_TRAY, TABLE_COLORS, type BlockForm, type TableBlock, type TableBoard, type TablePlace, type CycleMachine, type TableKind } from '../../content/tables/kinds';
import { soundEnabled } from '../layout';
import { beep } from '../mini-games/beeps';
import { block, hollow, round, shade } from './art';
import { canvasPoint, mix, stageCanvas, type MiniGame, type MiniGameContext } from '../mini-games/stage';

export const WIDTH = 860, HEIGHT = 500;
export const BOARD = { x: 10, y: 10, w: 646, h: 372 };
const PANEL = { x: 666, y: 10, w: 184, h: 372 };
const DRAWER = { x: 10, y: 392, w: 840, h: 98 };
/** Lit, the frame of an empty place, text on the board. */
export const LIT = '#ffd257', FRAME = '#8fb3a6', INK = '#eef5f2', GOOD = '#6fdc8c', BAD = '#ff7a6b';

/** A place on the canvas: its centre and its size. */
export interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface Look {
  /** The line of the result the board shows (a state of the inputs, a ray). */
  readonly row: number;
  /** The tile in hand, −1 for none. */
  readonly held: number;
  readonly solved: boolean;
}
/** What a table adds to the shared window: where its places are, how its board and its pieces are drawn. */
export interface TableView<P extends Puzzle> {
  readonly kind: TableKind;
  readonly rules: TableRules<P>;
  slot(puzzle: P, slot: number): Box;
  /** Things to press beside the places (the entries of the mirror box, the switches). */
  extras?(puzzle: P): readonly Box[];
  /** An extra pressed: the bench after it, or the line to show. */
  press?(puzzle: P, bench: Bench, extra: number, row: number): { readonly bench?: Bench; readonly row?: number };
  /** The board under the pieces: what is fixed, the empty places, what the bench gives. */
  board(g: CanvasRenderingContext2D, puzzle: P, bench: Bench, reading: Reading, look: Look): void;
  /** One piece, centred in a square of `size`. */
  tile(g: CanvasRenderingContext2D, puzzle: P, tile: number, x: number, y: number, size: number, turn: number): void;
  /** What a piece is and does, in words. */
  words(puzzle: P, tile: number): string;
  /** Its colour on the 3D table. */
  color(puzzle: P, tile: number): string;
  /** How it stands there, a plain block when absent (lot TABLES-3). */
  form?(puzzle: P, tile: number, turn: number): BlockForm | undefined;
  /** Where it stands there, when it is not on its place of the window (the gears, on their shaft). */
  stand?(puzzle: P, tile: number, slot: number): Box;
  /** The pieces are drawn by `board` itself (stacks, gears of every size). */
  readonly ownTiles?: true;
}
export interface TableSettings { readonly kind: TableKind; readonly level: number; readonly seed: number; readonly cycle?: CycleMachine | undefined; readonly reset?: true | undefined }

export const text = (g: CanvasRenderingContext2D, value: string, x: number, y: number, color = INK, font = 'bold 14px sans-serif', width?: number) => {
  g.font = font;
  g.fillStyle = color;
  g.fillText(value, x, y, width);
};
/** An empty place: a hollow in the board, its frame lit while a piece that fits is in hand. */
export function pad(g: CanvasRenderingContext2D, { x, y, w, h }: Box, lit = false, color = FRAME) {
  hollow(g, x, y, w, h, color);
  if (!lit) return;
  g.strokeStyle = LIT;
  g.lineWidth = 2;
  g.setLineDash([6, 5]);
  g.stroke();
  g.setLineDash([]);
}
/** The body of a piece: a bevelled plate of its colour. */
export const plate = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => block(g, x, y, w, h, mix(color, '#000000', 0.12), Math.min(6, h / 4));
export const line = (g: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], color: string, width = 3, dash: number[] = []) => {
  g.beginPath();
  points.forEach(([x, y], at) => at ? g.lineTo(x, y) : g.moveTo(x, y));
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = g.lineJoin = 'round';
  g.setLineDash(dash);
  g.stroke();
  g.setLineDash([]);
};
export const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, ring?: string, width = 3) => {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  if (ring) { g.strokeStyle = ring; g.lineWidth = width; g.stroke(); }
};
/** The pieces laid on their places, for the views that do not draw them themselves. */
export function laid<P extends Puzzle>(g: CanvasRenderingContext2D, view: TableView<P>, puzzle: P, bench: Bench) {
  bench.at.forEach((slot, tile) => {
    if (slot < 0) return;
    const { x, y, w, h } = view.slot(puzzle, slot);
    view.tile(g, puzzle, tile, x, y, Math.min(w, h), bench.turn[tile]!);
  });
}

type Spot = { readonly kind: 'slot' | 'kind' | 'extra' | 'row'; readonly at: number };
const same = (a: Spot | undefined, b: Spot | undefined) => a !== undefined && b !== undefined && a.kind === b.kind && a.at === b.at;

/** Where each kind of the drawer waits. */
export function drawerBox(puzzle: Puzzle, kind: number): Box {
  const count = kindsOf(puzzle).length, step = Math.min(104, (DRAWER.w - 70) / count);
  return { x: DRAWER.x + 30 + DRAWER.w / 2 + (kind - (count - 1) / 2) * step, y: DRAWER.y + 54, w: Math.min(step - 6, 70), h: 70 };
}
const rowBox = (rows: number, row: number): Box => {
  const high = Math.min(rows > 4 ? 34 : 84, (PANEL.h - 50) / Math.max(1, rows));
  return { x: PANEL.x + PANEL.w / 2, y: PANEL.y + 48 + (row + 0.5) * high, w: PANEL.w, h: high };
};

function spots<P extends Puzzle>(view: TableView<P>, puzzle: P, reading: Reading): { readonly spot: Spot; readonly box: Box }[] {
  const list: { spot: Spot; box: Box }[] = [];
  (view.extras?.(puzzle) ?? []).forEach((box, at) => list.push({ spot: { kind: 'extra', at }, box }));
  for (let slot = 0; slot < view.rules.slots(puzzle); slot++) list.push({ spot: { kind: 'slot', at: slot }, box: view.slot(puzzle, slot) });
  kindsOf(puzzle).forEach((_, at) => list.push({ spot: { kind: 'kind', at }, box: drawerBox(puzzle, at) }));
  reading.rows.forEach((_, at) => list.push({ spot: { kind: 'row', at }, box: rowBox(reading.rows.length, at) }));
  return list;
}

interface Shown extends Look {
  readonly cursor?: Spot | undefined;
  readonly pointer?: { readonly x: number; readonly y: number } | undefined;
}

export function draw<P extends Puzzle>(canvas: HTMLCanvasElement, view: TableView<P>, puzzle: P, bench: Bench, shown: Shown) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const lacquer = TABLE_COLORS[view.kind], reading = view.rules.read(puzzle, bench);
  g.setLineDash([]);
  g.globalAlpha = 1;
  g.fillStyle = mix(lacquer, '#000000', 0.62);
  g.fillRect(0, 0, WIDTH, HEIGHT);
  // The board: its metal edge, its lacquer lit from above, a grid of small dots, a screw in each corner.
  round(g, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 10);
  g.fillStyle = shade(g, BOARD.y, BOARD.h, mix(lacquer, '#ffffff', 0.3), mix(lacquer, '#000000', 0.45)); g.fill();
  round(g, BOARD.x + 4, BOARD.y + 4, BOARD.w - 8, BOARD.h - 8, 7);
  g.fillStyle = shade(g, BOARD.y, BOARD.h, mix(lacquer, '#ffffff', 0.07), mix(lacquer, '#000000', 0.2)); g.fill();
  g.fillStyle = mix(lacquer, '#ffffff', 0.09);
  for (let y = BOARD.y + 28; y < BOARD.y + BOARD.h - 12; y += 24) for (let x = BOARD.x + 28; x < BOARD.x + BOARD.w - 12; x += 24) g.fillRect(x - 1, y - 1, 3, 3);
  for (const x of [BOARD.x + 14, BOARD.x + BOARD.w - 14]) for (const y of [BOARD.y + 14, BOARD.y + BOARD.h - 14]) {
    disc(g, x, y, 4.5, mix(lacquer, '#ffffff', 0.32), mix(lacquer, '#000000', 0.5), 1.5);
    line(g, [[x - 2.5, y - 2.5], [x + 2.5, y + 2.5]], mix(lacquer, '#000000', 0.5), 1.5);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save();
  round(g, BOARD.x + 4, BOARD.y + 4, BOARD.w - 8, BOARD.h - 8, 7); g.clip();
  view.board(g, puzzle, bench, reading, shown);
  g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (!view.ownTiles) laid(g, view, puzzle, bench);

  // The result asked, line by line, and what the board gives now.
  round(g, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 8);
  g.fillStyle = shade(g, PANEL.y, PANEL.h, '#f0ead6', '#ddd4b6'); g.fill();
  g.save(); g.clip();
  g.fillStyle = '#cfc6a8'; g.fillRect(PANEL.x, PANEL.y, PANEL.w, 24);
  g.restore();
  const dark = '#2b2a22';
  text(g, 'Résultat à obtenir', PANEL.x + PANEL.w / 2, PANEL.y + 13, dark);
  const { rows } = reading, wide = rows.length <= 4;
  if (!wide) {
    text(g, 'voulu', PANEL.x + 100, PANEL.y + 38, dark, '12px sans-serif');
    text(g, 'obtenu', PANEL.x + 148, PANEL.y + 38, dark, '12px sans-serif');
  }
  rows.forEach((row, at) => {
    const { y, h } = rowBox(rows.length, at);
    if (at === shown.row) { g.fillStyle = '#ffdf8a'; g.fillRect(PANEL.x + 3, y - h / 2 + 1, PANEL.w - 6, h - 2); }
    const mark = row.right ? '✓' : '✗', tone = row.right ? '#14663a' : '#a3241a';
    const chip = (color: string | undefined, x: number, cy: number) => { if (color) disc(g, x, cy, 6, color, dark, 1); };
    if (wide) {
      // Few lines: the name, then what is asked and what is obtained under it.
      const top = y - h / 2 + 4, step = Math.min(24, (h - 8) / 3);
      g.textAlign = 'left';
      text(g, row.label, PANEL.x + 8, top + step * 0.5, dark, 'bold 13px sans-serif', PANEL.w - 16);
      text(g, 'voulu', PANEL.x + 8, top + step * 1.5, '#6b6652', '11px sans-serif');
      text(g, 'obtenu', PANEL.x + 8, top + step * 2.5, '#6b6652', '11px sans-serif');
      const lead = (color: string | undefined) => PANEL.x + (color ? 68 : 54);
      chip(row.wantColor, PANEL.x + 58, top + step * 1.5);
      chip(row.gotColor, PANEL.x + 58, top + step * 2.5);
      text(g, row.want, lead(row.wantColor), top + step * 1.5, dark, 'bold 13px sans-serif', PANEL.x + PANEL.w - 6 - lead(row.wantColor));
      text(g, `${row.got} ${mark}`, lead(row.gotColor), top + step * 2.5, tone, 'bold 13px sans-serif', PANEL.x + PANEL.w - 6 - lead(row.gotColor));
      g.textAlign = 'center';
    } else {
      const size = Math.min(14, h - 5), small = Math.min(size, row.want.length > 3 ? 11 : size);
      g.textAlign = 'left';
      text(g, row.label, PANEL.x + 7, y, dark, `${size}px sans-serif`, 66);
      g.textAlign = 'center';
      if (row.wantColor) chip(row.wantColor, PANEL.x + 100, y); else text(g, row.want, PANEL.x + 100, y, dark, `bold ${small}px monospace`, 44);
      if (row.gotColor) { chip(row.gotColor, PANEL.x + 142, y); text(g, mark, PANEL.x + 164, y, tone, `bold ${size}px monospace`); }
      else {
        text(g, row.got, PANEL.x + 146, y, tone, `bold ${small}px monospace`, 44);
        text(g, mark, PANEL.x + 174, y, tone, `bold ${size}px monospace`);
      }
    }
  });

  // The drawer: each kind of piece once, with how many are left.
  round(g, DRAWER.x, DRAWER.y, DRAWER.w, DRAWER.h, 10);
  g.fillStyle = shade(g, DRAWER.y, DRAWER.h, '#4a5c64', '#1c2a30'); g.fill();
  round(g, DRAWER.x + 5, DRAWER.y + 5, DRAWER.w - 10, DRAWER.h - 10, 7);
  g.fillStyle = shade(g, DRAWER.y, DRAWER.h, '#101b20', '#1f3038'); g.fill();
  g.textAlign = 'left';
  text(g, 'Tiroir', DRAWER.x + 12, DRAWER.y + 16, '#a9bac2', 'bold 13px sans-serif');
  g.textAlign = 'center';
  const { held, pointer } = shown;
  kindsOf(puzzle).forEach((kind, at) => {
    const box = drawerBox(puzzle, at);
    const left = puzzle.tiles.filter((name, tile) => name === kind && bench.at[tile] === -1 && !(tile === held && pointer)).length;
    const sample = puzzle.tiles.indexOf(kind), size = Math.min(box.w, 58);
    hollow(g, box.x, box.y - 1, box.w, box.h + 6, '#ffffff1f');
    g.globalAlpha = left ? 1 : 0.22;
    view.tile(g, puzzle, sample, box.x, box.y - 4, size, 0);
    g.globalAlpha = 1;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (left > 1) text(g, `× ${left}`, box.x, box.y + 30, '#ffffff', 'bold 12px sans-serif');
  });
  // The keyboard's place, what is in hand.
  const around = (spot: Spot | undefined, color: string) => {
    const found = spots(view, puzzle, reading).find(item => same(item.spot, spot));
    if (!found) return;
    g.strokeStyle = color; g.lineWidth = 3;
    g.strokeRect(found.box.x - found.box.w / 2, found.box.y - found.box.h / 2, found.box.w, found.box.h);
  };
  if (!shown.solved || shown.cursor?.kind === 'row' || shown.cursor?.kind === 'extra') around(shown.cursor, '#ffffff');
  if (held >= 0) {
    const from = bench.at[held]!;
    if (pointer) { g.globalAlpha = 0.8; view.tile(g, puzzle, held, pointer.x, pointer.y, 56, bench.turn[held]!); g.globalAlpha = 1; }
    else around(from >= 0 ? { kind: 'slot', at: from } : { kind: 'kind', at: kindsOf(puzzle).indexOf(puzzle.tiles[held]!) }, LIT);
  }
}

/** What the 3D table shows of a bench: the pieces on their places, those left in the tray. */
export function boardOf<P extends Puzzle>(view: TableView<P>, puzzle: P, bench: Bench): TableBoard {
  const blocks: TableBlock[] = [], places: TablePlace[] = [];
  const side = (size: number, most: number, widest = 0.18) => Math.round(Math.min(widest, Math.max(0.035, size / most * 0.9)) * 1000) / 1000;
  const spot = ({ x, y, w, h }: Box, widest?: number): TablePlace =>
    [Math.round((x - BOARD.x) / BOARD.w * 1000) / 1000, Math.round((1 - (y - BOARD.y) / BOARD.h) * 1000) / 1000, side(w, BOARD.w, widest), side(h, BOARD.h, widest)];
  for (let slot = 0; slot < view.rules.slots(puzzle); slot++) {
    const tiles = tilesAt(bench, slot), top = tiles.at(-1);
    if (top === undefined || view.stand) { if (places.length < MAX_PLACES) places.push(spot(view.slot(puzzle, slot))); }
    if (top === undefined || blocks.length === MAX_BLOCKS) continue;
    const form = view.form?.(puzzle, top, bench.turn[top]!);
    const block = [...spot(view.stand?.(puzzle, top, slot) ?? view.slot(puzzle, slot), view.stand ? 0.6 : undefined), view.color(puzzle, top), tiles.length] as const;
    blocks.push(form ? [...block, form] : block);
  }
  return { laid: blocks, places, tray: bench.at.flatMap((slot, tile) => slot < 0 ? [view.color(puzzle, tile)] : []).slice(0, MAX_TRAY) };
}

/** The benches being built, kept when the window closes unless the author resets them. */
const sessions = new WeakMap<object, Map<string, { key: string; bench: Bench; edits: number }>>();

/** `left`: called when the window closes with another bench than the one the 3D table shows. */
export function mount<P extends Puzzle>(context: Omit<MiniGameContext, 'settings'>, settings: TableSettings, view: TableView<P>, left?: (board: TableBoard) => void): MiniGame {
  const { rules } = view;
  const puzzle = rules.draw(settings.level, settings.seed, settings.cycle);
  const key = `${settings.kind}:${settings.level}:${settings.seed}:${settings.cycle ?? ''}`;
  const kept = context.session ? sessions.get(context.session) ?? new Map() : undefined;
  if (context.session && kept) sessions.set(context.session, kept);
  const previous = settings.reset ? undefined : kept?.get(context.id);
  let { bench, edits } = previous?.key === key ? previous : { bench: emptyBench(puzzle), edits: 0 };
  const first = bench;
  let solved = context.solved;
  // Solved in another visit (a saved game): the board shows a solution.
  if (solved && !rules.read(puzzle, bench).won) bench = puzzle.solution;
  let row = 0, held = -1, note = '';
  let cursor: Spot | undefined;
  let pointer: { x: number; y: number } | undefined;
  /** Where the button went down; `fresh`: what is in hand was taken by this very press. */
  let down: { point: { x: number; y: number }; fresh: boolean; dragged: boolean } | undefined;

  const canvas = stageCanvas(WIDTH, HEIGHT, `table-${settings.kind}`);
  canvas.setAttribute('aria-label', `Table d’énigme : ${puzzle.tiles.length} pièces au tiroir, ${rules.slots(puzzle)} emplacements. Flèches pour se déplacer, Entrée pour prendre ou poser, R pour tourner, Suppr pour retirer.`);
  // For the tests and the tools: where the places and the kinds of the drawer are, once.
  const place = ({ x, y }: Box) => `${Math.round(x)},${Math.round(y)}`;
  canvas.dataset.tableSlots = Array.from({ length: rules.slots(puzzle) }, (_, slot) => place(view.slot(puzzle, slot))).join(';');
  canvas.dataset.tableKinds = kindsOf(puzzle).map((kind, at) => `${kind}:${place(drawerBox(puzzle, at))}`).join(';');
  canvas.dataset.tableExtras = (view.extras?.(puzzle) ?? []).map(place).join(';');

  const show = () => {
    const reading = rules.read(puzzle, bench), right = reading.rows.filter(line => line.right).length;
    Object.assign(canvas.dataset, { tableAt: bench.at.join(','), tableTurn: bench.turn.join(','), tableMarks: bench.marks.join(','), tableRight: `${right}/${reading.rows.length}`, tableHeld: String(held), tableSolved: String(solved) });
    draw(canvas, view, puzzle, bench, { row, held, solved, cursor, pointer });
    context.status(solved ? `Table juste : elle donne le résultat demandé.${edits ? ` En ${edits} gestes.` : ''}`
      : note || (held >= 0 ? `${view.words(puzzle, held)} Posez la pièce sur un emplacement.` : reading.note ?? `Lignes justes : ${right} / ${reading.rows.length}`));
  };
  const change = (next: Bench) => {
    if (next === bench) return false;
    bench = next;
    edits++;
    kept?.delete(context.id);
    if (!settings.reset) kept?.set(context.id, { key, bench, edits });
    if (rules.read(puzzle, bench).won && !solved) solved = context.win();
    beep(solved ? 'win' : 'move', soundEnabled());
    return true;
  };
  /** A click (or Enter) on a spot: what is in hand goes there, else it is taken. */
  const act = (spot: Spot | undefined, point?: { x: number; y: number }) => {
    note = '';
    if (spot?.kind === 'row') { row = spot.at; return; }
    if (spot?.kind === 'extra' && held < 0) {
      const pressed = view.press?.(puzzle, bench, spot.at, row);
      if (pressed?.row !== undefined) row = pressed.row;
      if (pressed?.bench && !solved) change(pressed.bench);
      return;
    }
    if (solved) return;
    if (held >= 0) {
      const tile = held;
      if (spot?.kind === 'slot') {
        note = whyNot(rules, puzzle, bench, tile, spot.at) ?? '';
        if (note) { beep('bad', soundEnabled()); return; }
        change(put(rules, puzzle, bench, tile, spot.at));
      } else if (spot?.kind === 'kind' || (point && point.y > DRAWER.y)) change(takeOff(bench, tile));
      held = -1;
    } else if (spot?.kind === 'slot') held = topAt(bench, spot.at);
    else if (spot?.kind === 'kind') held = spare(puzzle, bench, kindsOf(puzzle)[spot.at]!);
  };
  const at = (point: { x: number; y: number }) => {
    const near = spots(view, puzzle, rules.read(puzzle, bench)).filter(({ box }) => Math.abs(point.x - box.x) <= box.w / 2 && Math.abs(point.y - box.y) <= box.h / 2);
    near.sort((a, b) => Math.hypot(a.box.x - point.x, a.box.y - point.y) - Math.hypot(b.box.x - point.x, b.box.y - point.y));
    return near[0]?.spot;
  };

  const events = new AbortController();
  const listen = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void) => canvas.addEventListener(type, handler, { signal: events.signal });
  listen('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.focus();
    canvas.setPointerCapture?.(event.pointerId);
    const point = canvasPoint(canvas, event);
    const fresh = held < 0;
    cursor = pointer = undefined;
    act(at(point), point);
    down = { point, fresh: fresh && held >= 0, dragged: false };
    show();
  });
  listen('pointermove', event => {
    if (held < 0) return;
    const point = canvasPoint(canvas, event);
    if (down && Math.hypot(point.x - down.point.x, point.y - down.point.y) > 8) down.dragged = true;
    // A finger lifted leaves nothing in the air; a mouse shows what it carries all along.
    if (!down?.dragged && event.pointerType !== 'mouse') return;
    pointer = point;
    show();
  });
  listen('pointerup', event => {
    const from = down;
    down = undefined;
    if (!from?.dragged || !from.fresh || held < 0) return;
    const point = canvasPoint(canvas, event);
    pointer = undefined;
    act(at(point), point);
    // Let go nowhere: the piece stays where it was.
    held = -1;
    show();
  });
  listen('pointercancel', () => { down = pointer = undefined; held = -1; show(); });
  listen('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.key === 'Tab') return;
    const under = cursor?.kind === 'slot' ? topAt(bench, cursor.at) : -1;
    if (event.key === 'Escape') {
      // Échap first puts back what is in hand; the window closes with the next one.
      if (held < 0) return;
      held = -1;
      pointer = undefined;
    } else if (event.key.startsWith('Arrow')) {
      const list = spots(view, puzzle, rules.read(puzzle, bench));
      const from = list.find(item => same(item.spot, cursor));
      const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key] as [number, number];
      if (!from) cursor = (list.find(item => item.spot.kind === 'kind') ?? list[0])?.spot;
      else {
        // The nearest thing that way, those straight ahead first.
        const next = list.map(item => {
          const x = item.box.x - from.box.x, y = item.box.y - from.box.y;
          const ahead = x * dx + y * dy, aside = Math.abs(x * dy) + Math.abs(y * dx);
          return { item, ahead, cost: ahead + 2 * aside };
        }).filter(({ ahead }) => ahead > 4).sort((a, b) => a.cost - b.cost)[0];
        if (next) cursor = next.item.spot;
      }
      pointer = undefined;
    } else if (event.key === 'Enter' || event.key === ' ') {
      pointer = undefined;
      act(cursor);
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && !solved && under >= 0) {
      change(takeOff(bench, under));
      held = -1;
    } else if ((event.key === 'r' || event.key === 'R') && !solved && under >= 0) change(turned(rules, puzzle, bench, under));
    else return;
    event.preventDefault();
    event.stopPropagation();
    show();
  });
  show();
  return {
    element: canvas,
    focus: () => canvas.focus(),
    restart: () => {
      if (solved) return;
      bench = emptyBench(puzzle);
      edits = 0;
      held = -1;
      pointer = cursor = undefined;
      note = '';
      kept?.delete(context.id);
      show();
    },
    dispose: () => {
      events.abort();
      // Reset at each opening: an unfinished table goes back to the drawer.
      const last = settings.reset && !solved ? emptyBench(puzzle) : bench;
      if (last !== first) left?.(boardOf(view, puzzle, last));
    },
  };
}

/** The table as first seen, or solved, for the Lab's sheet; says what it asks. */
export function preview<P extends Puzzle>(canvas: HTMLCanvasElement, settings: TableSettings, view: TableView<P>, answer = false): string {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const puzzle = view.rules.draw(settings.level, settings.seed, settings.cycle);
  draw(canvas, view, puzzle, answer ? puzzle.solution : emptyBench(puzzle), { row: 0, held: -1, solved: true });
  const needed = puzzle.solution.at.filter(slot => slot >= 0).length;
  return `${puzzle.tiles.length} pièces au tiroir, ${needed} suffi${needed > 1 ? 'sent' : 't'} ; ${view.rules.slots(puzzle)} emplacements.`;
}
