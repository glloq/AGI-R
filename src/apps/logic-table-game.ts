/*
 * Lot LOGIQUE-1 (docs/164): the components table played in the common 2D window. Components are
 * taken from the drawer and laid on the sockets of a board, wires go from an output to an input,
 * and the lamp must give the column « voulu » for every state of the inputs. Everything works two
 * ways: drag, or click what is taken then where it goes (arrows and Enter do the same).
 * Drawn only when something changes. Loaded when a table is opened, in the game or in the Lab.
 */
import { GATE_WORDS, INPUT_NAMES, connect, emptyWiring, gateAt, hasPin, lampPin, place, refusal, remove, rightRows, rowsOf, solutionWiring, solved as isSolved, tableOf, valueOf, wanted, type Gate, type LogicTable, type Wiring } from '../content/logic-table';
import { withSolution } from '../content/logic-solver';
import type { CircuitSettings } from '../runtime/affordance';
import { soundEnabled } from './layout';
import { beep } from './mini-games/beeps';
import { canvasPoint, mix, stageCanvas, type MiniGame, type MiniGameContext } from './mini-games/stage';

const WIDTH = 860, HEIGHT = 500;
const BOARD = { x: 10, y: 10, w: 646, h: 372 };
const PANEL = { x: 666, y: 10, w: 184, h: 372 };
const DRAWER = { x: 10, y: 392, w: 840, h: 98 };
const CHIP = { w: 92, h: 66 };
const LAMP = { x: 604, y: 196 };
/** Colours of a wire: 1, 0, no signal yet. */
const LIT = '#ffd257', UNLIT = '#6d93a6', DEAD = '#3f5a55';
const CHIPS: Readonly<Record<Gate, string>> = { and: '#4f9be0', or: '#5cc07a', xor: '#c58cff', not: '#e8894f' };

type Point = { readonly x: number; readonly y: number };
type Spot =
  | { readonly kind: 'chip'; readonly at: number }
  | { readonly kind: 'socket'; readonly at: number }
  | { readonly kind: 'source'; readonly at: number }
  | { readonly kind: 'pin'; readonly at: number }
  | { readonly kind: 'input'; readonly at: number }
  | { readonly kind: 'row'; readonly at: number };
type Held = { readonly kind: 'chip'; readonly at: number } | { readonly kind: 'wire'; readonly at: number } | { readonly kind: 'pin'; readonly at: number };

/** Centres of the sockets: up to three columns, one or two rows. */
export function socketPoint(table: LogicTable, socket: number): Point {
  const rows = table.sockets > 2 ? 2 : 1;
  const columns = Math.ceil(table.sockets / rows);
  const column = Math.floor(socket / rows), row = socket % rows;
  const alone = rows === 2 && socket === table.sockets - 1 && table.sockets % 2 === 1;
  return { x: 330 + (column - (columns - 1) / 2) * 164, y: rows === 1 || alone ? 196 : 112 + row * 168 };
}
const inputPoint = (table: LogicTable, input: number): Point => ({ x: 48, y: 196 + (input - (table.inputs - 1) / 2) * 78 });
export const sourcePoint = (table: LogicTable, source: number): Point => {
  if (source < table.inputs) { const { x, y } = inputPoint(table, source); return { x: x + 46, y }; }
  const { x, y } = socketPoint(table, source - table.inputs);
  return { x: x + CHIP.w / 2 + 8, y };
};
export function pinPoint(table: LogicTable, wiring: Wiring, pin: number): Point {
  if (pin === lampPin(table)) return { x: LAMP.x - 34, y: LAMP.y };
  const { x, y } = socketPoint(table, pin >> 1);
  return { x: x - CHIP.w / 2 - 8, y: gateAt(table, wiring, pin >> 1) === 'not' ? y : y + (pin % 2 ? 18 : -18) };
}
const drawerPoint = (table: LogicTable, chip: number): Point => ({ x: DRAWER.x + DRAWER.w / 2 + (chip - (table.drawer.length - 1) / 2) * 116, y: DRAWER.y + 56 });
const rowHeight = (table: LogicTable) => Math.min(34, 312 / (1 << table.inputs));
const rowPoint = (table: LogicTable, index: number): Point => ({ x: PANEL.x + PANEL.w / 2, y: PANEL.y + 54 + (index + 0.5) * rowHeight(table) });

/** Everything that can be pointed at now, the smallest things first. */
function spots(table: LogicTable, wiring: Wiring): { readonly spot: Spot; readonly point: Point; readonly w: number; readonly h: number }[] {
  const list: { spot: Spot; point: Point; w: number; h: number }[] = [];
  for (let pin = 0; pin <= lampPin(table); pin++) if (hasPin(table, wiring, pin)) list.push({ spot: { kind: 'pin', at: pin }, point: pinPoint(table, wiring, pin), w: 34, h: 34 });
  for (let source = 0; source < table.inputs + table.sockets; source++) {
    if (source < table.inputs || gateAt(table, wiring, source - table.inputs)) list.push({ spot: { kind: 'source', at: source }, point: sourcePoint(table, source), w: 34, h: 40 });
  }
  for (let input = 0; input < table.inputs; input++) list.push({ spot: { kind: 'input', at: input }, point: inputPoint(table, input), w: 56, h: 56 });
  for (let socket = 0; socket < table.sockets; socket++) list.push({ spot: { kind: 'socket', at: socket }, point: socketPoint(table, socket), w: CHIP.w + 10, h: CHIP.h + 14 });
  table.drawer.forEach((_, chip) => { if (!wiring.chips.includes(chip)) list.push({ spot: { kind: 'chip', at: chip }, point: drawerPoint(table, chip), w: CHIP.w + 14, h: CHIP.h + 12 }); });
  rowsOf(table).forEach((row, index) => list.push({ spot: { kind: 'row', at: row }, point: rowPoint(table, index), w: PANEL.w, h: rowHeight(table) }));
  return list;
}
const same = (a: Spot | undefined, b: Spot | undefined) => a !== undefined && b !== undefined && a.kind === b.kind && a.at === b.at;

/** The symbol of a gate (inputs on the left, output on the right), centred, 44 × 30. */
export function gateSymbol(g: CanvasRenderingContext2D, gate: Gate, x: number, y: number, color: string) {
  g.strokeStyle = color;
  g.lineWidth = 2.5;
  g.lineJoin = 'round';
  g.beginPath();
  if (gate === 'not') {
    g.moveTo(x - 15, y - 13); g.lineTo(x + 9, y); g.lineTo(x - 15, y + 13); g.closePath();
    g.moveTo(x + 18, y); g.arc(x + 13.5, y, 4.5, 0, Math.PI * 2);
    g.moveTo(x - 22, y); g.lineTo(x - 15, y);
    g.moveTo(x + 18, y); g.lineTo(x + 23, y);
  } else {
    if (gate === 'and') {
      g.moveTo(x - 14, y - 14); g.lineTo(x, y - 14); g.arc(x, y, 14, -Math.PI / 2, Math.PI / 2); g.lineTo(x - 14, y + 14); g.closePath();
    } else {
      g.moveTo(x - 14, y - 14); g.quadraticCurveTo(x + 7, y - 14, x + 15, y); g.quadraticCurveTo(x + 7, y + 14, x - 14, y + 14); g.quadraticCurveTo(x - 6, y, x - 14, y - 14);
      if (gate === 'xor') { g.moveTo(x - 19, y - 14); g.quadraticCurveTo(x - 11, y, x - 19, y + 14); }
    }
    for (const dy of [-7, 7]) { g.moveTo(x - 23, y + dy); g.lineTo(gate === 'and' ? x - 14 : gate === 'xor' ? x - 16 : x - 11, y + dy); }
    g.moveTo(x + 15, y); g.lineTo(x + 23, y);
  }
  g.stroke();
}

/** A component, as those of the kit: a cut body, its legs, its lighter lid with the symbol. */
function chip(g: CanvasRenderingContext2D, gate: Gate, { x, y }: Point, ghost = false) {
  const { w, h } = CHIP, color = CHIPS[gate];
  g.globalAlpha = ghost ? 0.75 : 1;
  g.fillStyle = '#a9bac2';
  for (const dy of [-18, 0, 18]) g.fillRect(x - w / 2 - 7, y + dy - 4, w + 14, 8);
  g.fillStyle = mix(color, '#000000', 0.62);
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle = mix(color, '#000000', 0.4);
  g.fillRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 8);
  g.fillStyle = mix(color, '#000000', 0.2);
  g.fillRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, 2);
  g.fillStyle = '#f2f8ff';
  g.beginPath(); g.arc(x - w / 2 + 10, y - h / 2 + 11, 2.5, 0, Math.PI * 2); g.fill();
  gateSymbol(g, gate, x, y - 8, '#f7fbff');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 14px sans-serif';
  g.fillText(GATE_WORDS[gate].name, x, y + h / 2 - 13);
  g.globalAlpha = 1;
}

/** A wire hanging from left to right, over the board; one going back passes round. */
function cable(g: CanvasRenderingContext2D, from: Point, to: Point, value: 0 | 1 | undefined, thin = false) {
  const reach = to.x > from.x ? Math.max(24, (to.x - from.x) / 2) : 60;
  g.beginPath();
  g.moveTo(from.x, from.y);
  g.bezierCurveTo(from.x + reach, from.y, to.x - reach, to.y, to.x, to.y);
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  g.lineWidth = 9;
  g.stroke();
  g.strokeStyle = value === 1 ? LIT : value === 0 ? UNLIT : DEAD;
  g.lineWidth = thin ? 3 : 5;
  if (value === undefined) g.setLineDash([3, 9]);
  g.stroke();
  g.setLineDash([]);
}
function dot(g: CanvasRenderingContext2D, { x, y }: Point, value: 0 | 1 | undefined, big = false) {
  g.beginPath(); g.arc(x, y, big ? 11 : 8, 0, Math.PI * 2);
  g.fillStyle = '#d9b04a'; g.fill();
  g.beginPath(); g.arc(x, y, big ? 6 : 4.5, 0, Math.PI * 2);
  g.fillStyle = value === 1 ? LIT : value === 0 ? '#3b5563' : '#101c18'; g.fill();
}

interface View {
  /** The state of the inputs shown on the wires. */
  readonly row: number;
  readonly solved?: boolean;
  readonly cursor?: Spot | undefined;
  readonly held?: Held | undefined;
  readonly pointer?: Point | undefined;
}

export function draw(canvas: HTMLCanvasElement, table: LogicTable, wiring: Wiring, view: View) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const text = (value: string, x: number, y: number, color: string, font = 'bold 16px sans-serif') => { g.font = font; g.fillStyle = color; g.fillText(value, x, y); };
  g.fillStyle = '#0d1a16';
  g.fillRect(0, 0, WIDTH, HEIGHT);
  // The board: green lacquer, its edge, holes in the corners.
  g.fillStyle = '#0c3b2c'; g.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  g.fillStyle = '#12503b'; g.fillRect(BOARD.x + 4, BOARD.y + 4, BOARD.w - 8, BOARD.h - 8);
  g.fillStyle = '#17604a';
  for (let y = BOARD.y + 28; y < BOARD.y + BOARD.h - 12; y += 24) for (let x = BOARD.x + 28; x < BOARD.x + BOARD.w - 12; x += 24) g.fillRect(x - 1, y - 1, 3, 3);
  for (const [x, y] of [[26, 26], [640, 26], [26, 366], [640, 366]] as const) dot(g, { x, y }, undefined);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Sockets, empty or not.
  for (let socket = 0; socket < table.sockets; socket++) {
    const { x, y } = socketPoint(table, socket);
    g.strokeStyle = view.held?.kind === 'chip' ? LIT : '#7fb8a1';
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.strokeRect(x - CHIP.w / 2 - 4, y - CHIP.h / 2 - 4, CHIP.w + 8, CHIP.h + 8);
    g.setLineDash([]);
    const gate = gateAt(table, wiring, socket);
    if (gate) chip(g, gate, { x, y });
    else text(view.held?.kind === 'chip' ? 'poser ici' : 'composant', x, y, '#9fd0bb', '14px sans-serif');
  }
  // Inputs: a switch and its name; the lamp, the output.
  for (let input = 0; input < table.inputs; input++) {
    const { x, y } = inputPoint(table, input), on = view.row >> input & 1;
    g.fillStyle = '#1b2b30'; g.fillRect(x - 24, y - 24, 48, 48);
    g.fillStyle = on ? LIT : '#516a75'; g.fillRect(x - 20, on ? y - 20 : y + 2, 40, 18);
    text(INPUT_NAMES[input]!, x - 8, on ? y + 11 : y - 10, '#f2f8ff', 'bold 18px sans-serif');
    text(String(on), x + 11, on ? y + 11 : y - 10, on ? LIT : '#a9bac2', 'bold 16px monospace');
  }
  const result = valueOf(table, wiring, wiring.wires[lampPin(table)]!, view.row);
  if (result === 1) { g.globalAlpha = 0.25; g.beginPath(); g.arc(LAMP.x, LAMP.y, 38, 0, Math.PI * 2); g.fillStyle = LIT; g.fill(); g.globalAlpha = 1; }
  g.beginPath(); g.arc(LAMP.x, LAMP.y, 25, 0, Math.PI * 2); g.fillStyle = '#1b2b30'; g.fill();
  g.beginPath(); g.arc(LAMP.x, LAMP.y, 19, 0, Math.PI * 2); g.fillStyle = result === 1 ? LIT : '#34474f'; g.fill();
  text(result === undefined ? '?' : String(result), LAMP.x, LAMP.y + 1, result === 1 ? '#2a2008' : '#d5e2e8', 'bold 18px monospace');
  text('Sortie', LAMP.x, LAMP.y + 42, '#e2f3ec', 'bold 14px sans-serif');
  // Wires over the components, then the pins over the wires.
  wiring.wires.forEach((source, pin) => { if (source >= 0) cable(g, sourcePoint(table, source), pinPoint(table, wiring, pin), valueOf(table, wiring, source, view.row)); });
  const { held, pointer } = view;
  for (const { spot, point } of spots(table, wiring)) {
    if (spot.kind === 'pin') dot(g, point, valueOf(table, wiring, wiring.wires[spot.at]!, view.row), held?.kind === 'wire' && !refusal(table, wiring, held.at, spot.at));
    if (spot.kind === 'source') dot(g, point, valueOf(table, wiring, spot.at, view.row), held?.kind === 'pin' && !refusal(table, wiring, spot.at, held.at));
  }
  // The result asked, row by row, and what the board gives now.
  g.fillStyle = '#e9e2cb'; g.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  g.fillStyle = '#cfc6a8'; g.fillRect(PANEL.x, PANEL.y, PANEL.w, 24);
  text('Résultat à obtenir', PANEL.x + PANEL.w / 2, PANEL.y + 13, '#2b2a22', 'bold 14px sans-serif');
  const inX = (input: number) => PANEL.x + 16 + input * 20, wantX = PANEL.x + 122, gotX = PANEL.x + 163;
  for (let input = 0; input < table.inputs; input++) text(INPUT_NAMES[input]!, inX(input), PANEL.y + 40, '#2b2a22', 'bold 14px monospace');
  text('voulu', wantX, PANEL.y + 40, '#2b2a22', '12px sans-serif');
  text('obtenu', gotX - 2, PANEL.y + 40, '#2b2a22', '12px sans-serif');
  const high = rowHeight(table), size = Math.min(17, high - 3);
  rowsOf(table).forEach((row, index) => {
    const { y } = rowPoint(table, index);
    const got = valueOf(table, wiring, wiring.wires[lampPin(table)]!, row), want = wanted(table, row);
    if (row === view.row) { g.fillStyle = '#ffdf8a'; g.fillRect(PANEL.x + 3, y - high / 2 + 1, PANEL.w - 6, high - 2); }
    for (let input = 0; input < table.inputs; input++) text(String(row >> input & 1), inX(input), y, '#2b2a22', `${size}px monospace`);
    text(String(want), wantX, y, '#2b2a22', `bold ${size}px monospace`);
    const right = got === want;
    text(got === undefined ? '–' : `${got} ${right ? '✓' : '✗'}`, gotX, y, got === undefined ? '#6b6652' : right ? '#14663a' : '#a3241a', `bold ${size}px monospace`);
  });
  // The drawer and what is left in it.
  g.fillStyle = '#22343a'; g.fillRect(DRAWER.x, DRAWER.y, DRAWER.w, DRAWER.h);
  g.fillStyle = '#16242a'; g.fillRect(DRAWER.x + 5, DRAWER.y + 5, DRAWER.w - 10, DRAWER.h - 10);
  g.textAlign = 'left';
  text('Tiroir', DRAWER.x + 12, DRAWER.y + 14, '#a9bac2', 'bold 13px sans-serif');
  g.textAlign = 'center';
  table.drawer.forEach((gate, at) => { if (!wiring.chips.includes(at) && !(held?.kind === 'chip' && held.at === at && pointer)) chip(g, gate, drawerPoint(table, at)); });
  // The keyboard's place, what is held.
  const around = (spot: Spot | undefined, color: string) => {
    const found = spots(table, wiring).find(item => same(item.spot, spot));
    if (!found) return;
    g.strokeStyle = color; g.lineWidth = 3;
    g.strokeRect(found.point.x - found.w / 2, found.point.y - found.h / 2, found.w, found.h);
  };
  if (!view.solved) around(view.cursor, '#ffffff');
  if (held?.kind === 'chip') {
    const socket = wiring.chips.indexOf(held.at);
    around(socket >= 0 ? { kind: 'socket', at: socket } : { kind: 'chip', at: held.at }, LIT);
    if (pointer) chip(g, table.drawer[held.at]!, pointer, true);
  } else if (held && pointer) {
    if (held.kind === 'wire') cable(g, sourcePoint(table, held.at), pointer, valueOf(table, wiring, held.at, view.row), true);
    else cable(g, pointer, pinPoint(table, wiring, held.at), undefined, true);
  } else if (held) around(held.kind === 'wire' ? { kind: 'source', at: held.at } : { kind: 'pin', at: held.at }, LIT);
}

/** The boards being wired, kept when the window closes unless the author resets them. */
const sessions = new WeakMap<object, Map<string, { key: string; wiring: Wiring; edits: number }>>();

/** `left`: called when the window closes with another board than the one the 3D table shows (CIRCUIT-3). */
export function mount(context: Omit<MiniGameContext, 'settings'>, settings: CircuitSettings, left?: (board: Wiring) => void): MiniGame {
  const table = tableOf(settings);
  const key = JSON.stringify(settings.own ?? [settings.level, settings.seed]);
  const kept = context.session ? sessions.get(context.session) ?? new Map() : undefined;
  if (context.session && kept) sessions.set(context.session, kept);
  const previous = settings.reset ? undefined : kept?.get(context.id);
  let { wiring, edits } = previous?.key === key ? previous : { wiring: emptyWiring(table), edits: 0 };
  const shown = wiring;
  let solved = context.solved;
  // Solved in another visit (a saved game): the board shows its circuit.
  if (solved && !isSolved(table, wiring)) {
    const done = withSolution(table);
    if (done) wiring = solutionWiring(done);
  }
  let row = 0;
  let cursor: Spot | undefined;
  let held: Held | undefined;
  let pointer: Point | undefined;
  /** Where the button went down; `fresh`: what is held was taken by this very press. */
  let down: { point: Point; fresh: boolean; dragged: boolean } | undefined;
  let note = '';

  const canvas = stageCanvas(WIDTH, HEIGHT, 'circuit');
  canvas.setAttribute('aria-label', `Table à composants : ${table.inputs} entrées, ${table.drawer.length} composants, ${table.sockets} emplacement${table.sockets > 1 ? 's' : ''}. Flèches pour se déplacer, Entrée pour prendre ou poser, Suppr pour retirer.`);
  const show = () => {
    const right = rightRows(table, wiring), rows = 1 << table.inputs;
    Object.assign(canvas.dataset, { circuitChips: wiring.chips.join(','), circuitWires: wiring.wires.join(','), circuitRight: `${right}/${rows}`, circuitHeld: held ? `${held.kind}:${held.at}` : '', circuitSolved: String(solved) });
    draw(canvas, table, wiring, { row, solved, cursor, held, pointer });
    context.status(solved ? `Circuit juste : la sortie donne le résultat demandé.${edits ? ` En ${edits} gestes.` : ''}`
      : note || (held?.kind === 'chip' ? `${GATE_WORDS[table.drawer[held.at]!].name} ${GATE_WORDS[table.drawer[held.at]!].rule}. Posez-le sur un emplacement.`
        : held?.kind === 'wire' ? 'Menez le fil à une entrée de composant ou à la sortie.' : held?.kind === 'pin' ? 'Choisissez d’où vient le signal.'
          : `Lignes justes : ${right} / ${rows}`));
  };
  const change = (next: Wiring) => {
    if (next === wiring) return;
    wiring = next;
    edits++;
    kept?.delete(context.id);
    if (!settings.reset) kept?.set(context.id, { key, wiring, edits });
    if (isSolved(table, wiring) && !solved) solved = context.win();
    beep(solved ? 'win' : 'move', soundEnabled());
  };

  const take = (spot: Spot): Held | undefined => {
    if (spot.kind === 'chip') return { kind: 'chip', at: spot.at };
    if (spot.kind === 'socket') { const at = wiring.chips[spot.at]!; return at < 0 ? undefined : { kind: 'chip', at }; }
    if (spot.kind === 'source') return { kind: 'wire', at: spot.at };
    if (spot.kind !== 'pin') return undefined;
    const source = wiring.wires[spot.at]!;
    if (source < 0) return { kind: 'pin', at: spot.at };
    // A wire already there is unplugged at this end and follows the hand.
    change(connect(table, wiring, -1, spot.at));
    return { kind: 'wire', at: source };
  };
  const plug = (source: number, pin: number) => {
    note = refusal(table, wiring, source, pin) ?? '';
    if (note) beep('bad', soundEnabled());
    else change(connect(table, wiring, source, pin));
  };
  const drop = (thing: Held, spot: Spot | undefined, point: Point | undefined) => {
    if (thing.kind === 'chip') {
      const from = wiring.chips.indexOf(thing.at);
      if (spot && spot.kind !== 'chip' && spot.kind !== 'row') {
        // A pin or an output belongs to its component: near enough to its socket.
        const socket = spot.kind === 'socket' ? spot.at : spot.kind === 'pin' && spot.at < lampPin(table) ? spot.at >> 1 : spot.kind === 'source' && spot.at >= table.inputs ? spot.at - table.inputs : -1;
        if (socket >= 0) { change(place(table, wiring, thing.at, socket)); return; }
      }
      if (from >= 0 && (spot?.kind === 'chip' || (point && point.y > DRAWER.y))) change(remove(table, wiring, from));
      return;
    }
    if (!spot) return;
    // Let go on the component itself: its first free input, or its output.
    const own = spot.kind === 'socket' ? spot.at : -1;
    if (thing.kind === 'wire') {
      const pins = own < 0 ? [] : [own * 2, own * 2 + 1].filter(pin => hasPin(table, wiring, pin));
      const pin = spot.kind === 'pin' ? spot.at : pins.find(at => wiring.wires[at]! < 0) ?? pins[0];
      if (pin !== undefined) plug(thing.at, pin);
    } else {
      const source = spot.kind === 'source' || spot.kind === 'input' ? spot.at : own >= 0 ? table.inputs + own : undefined;
      if (source !== undefined) plug(source, thing.at);
    }
  };
  /** A click (or Enter) on a spot: what is held goes there, else it is taken. */
  const act = (spot: Spot | undefined, point?: Point) => {
    if (solved && spot?.kind !== 'input' && spot?.kind !== 'row') return;
    note = '';
    if (held) {
      const thing = held;
      held = undefined;
      drop(thing, spot, point);
    } else if (spot?.kind === 'input') row ^= 1 << spot.at;
    else if (spot?.kind === 'row') row = spot.at;
    else if (spot) held = take(spot);
  };
  const at = (point: Point) => {
    const near = spots(table, wiring).filter(({ point: p, w, h }) => Math.abs(point.x - p.x) <= w / 2 && Math.abs(point.y - p.y) <= h / 2);
    // Two pins side by side: the nearest.
    near.sort((a, b) => Number(a.spot.kind !== 'pin' && a.spot.kind !== 'source') - Number(b.spot.kind !== 'pin' && b.spot.kind !== 'source')
      || Math.hypot(a.point.x - point.x, a.point.y - point.y) - Math.hypot(b.point.x - point.x, b.point.y - point.y));
    return near[0]?.spot;
  };

  const events = new AbortController();
  const listen = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void) => canvas.addEventListener(type, handler, { signal: events.signal });
  listen('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.focus();
    canvas.setPointerCapture?.(event.pointerId);
    const point = canvasPoint(canvas, event);
    const fresh = !held;
    cursor = undefined;
    pointer = undefined;
    act(at(point), point);
    down = { point, fresh: fresh && held !== undefined, dragged: false };
    show();
  });
  listen('pointermove', event => {
    if (!held) return;
    const point = canvasPoint(canvas, event);
    if (down && Math.hypot(point.x - down.point.x, point.y - down.point.y) > 8) down.dragged = true;
    // A finger lifted leaves nothing in the air; a mouse shows what it carries all along.
    if (!down?.dragged && event.pointerType !== 'mouse') return;
    pointer = point;
    show();
  });
  const release = (event: PointerEvent) => {
    const from = down;
    down = undefined;
    if (!from?.dragged || !from.fresh || !held) return;
    const point = canvasPoint(canvas, event);
    pointer = undefined;
    act(at(point), point);
    show();
  };
  listen('pointerup', release);
  listen('pointercancel', () => { down = held = pointer = undefined; show(); });
  listen('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.key === 'Tab') return;
    if (event.key === 'Escape') {
      // Échap first puts back what is held; the window closes with the next one.
      if (!held) return;
      held = pointer = undefined;
    } else if (event.key.startsWith('Arrow')) {
      const list = spots(table, wiring);
      const from = list.find(item => same(item.spot, cursor));
      const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key] as [number, number];
      if (!from) cursor = (list.find(item => item.spot.kind === 'chip') ?? list[0])?.spot;
      else {
        // The nearest thing that way, those straight ahead first.
        const next = list.map(item => {
          const x = item.point.x - from.point.x, y = item.point.y - from.point.y;
          const ahead = x * dx + y * dy, aside = Math.abs(x * dy) + Math.abs(y * dx);
          return { item, ahead, cost: ahead + 2 * aside };
        }).filter(({ ahead }) => ahead > 4).sort((a, b) => a.cost - b.cost)[0];
        if (next) cursor = next.item.spot;
      }
      pointer = undefined;
    } else if (event.key === 'Enter' || event.key === ' ') {
      pointer = undefined;
      act(cursor);
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && !solved) {
      if (cursor?.kind === 'socket') change(remove(table, wiring, cursor.at));
      else if (cursor?.kind === 'pin') change(connect(table, wiring, -1, cursor.at));
      held = undefined;
    } else return;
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
      wiring = emptyWiring(table);
      edits = 0;
      held = pointer = cursor = undefined;
      note = '';
      kept?.delete(context.id);
      show();
    },
    dispose: () => {
      events.abort();
      // Reset at each opening: an unfinished board goes back to the drawer.
      const board = settings.reset && !solved ? emptyWiring(table) : wiring;
      if (board !== shown) left?.(board);
    },
  };
}

/** The table as first seen, or solved, for the Lab's sheet. */
export function preview(canvas: HTMLCanvasElement, settings: CircuitSettings, answer = false) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const table = tableOf(settings), done = answer ? withSolution(table) : undefined;
  draw(canvas, table, done ? solutionWiring(done) : emptyWiring(table), { row: 0, solved: true });
}
