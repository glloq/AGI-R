import type { KitAssetId } from '../../content/asset-kit';
import { emptyWiring, gateAt, lampPin, tableOf, type Gate } from '../../content/logic-table';
import { MAX_BLOCKS, MAX_TRAY, TABLE_COLORS, type TableKind } from '../../content/tables/kinds';
import { logicTableLayout } from '../../content/terminal-screen';
import { rgb, type Vec3 } from './mesher';
import { darkSteel, fitted, shades, steel, type Builder } from './parts';

/*
 * Lot 38 of the kit (lot LOGIQUE-1, docs/164, greg 2026-12-23): the components table. A workbench
 * with a green board leaning toward the player: its input switches, components like the kit's logic
 * module, golden tracks, and the output lamp (the light part: on once the circuit is right). The
 * drawer of the components is in front. Front is +z.
 */

const lacquer = rgb('#12503b');
const gold = rgb('#d9b04a');
const legs = rgb('#a9bac2');
/** The colours of the game (apps/logic-table-game.ts). */
const CHIPS: Readonly<Record<Gate, string>> = { and: '#4f9be0', or: '#5cc07a', xor: '#c58cff', not: '#e8894f' };
/** The sockets, the inputs and the lamp are centred there on the slope; the tray is in front. */
const MIDDLE = 0.1;

const logicTable: Builder = ({ body, light }, { size, color, mechanism, board }) => {
  const [w, h] = size;
  const c = shades(color);
  const put = fitted(size);
  // Two solid sides, a back panel and the drawer's block between them.
  for (const side of [-1, 1]) put(body, side < 0 ? [-0.47, -0.4] : [0.4, 0.47], [0, 0.66], [-0.44, 0.44], darkSteel);
  put(body, [-0.4, 0.4], [0.2, 0.62], [-0.42, -0.36], c.dark);
  put(body, [-0.4, 0.4], [0.46, 0.62], [-0.36, 0.45], c.base);
  put(body, [-0.34, 0.34], [0.49, 0.6], [0.45, 0.47], c.light);
  put(body, [-0.1, 0.1], [0.53, 0.56], [0.47, 0.5], steel);
  // The leaning top, then everything on it in the board's own axes: x, `up` the slope, height above it.
  const { up, normal, center, height } = logicTableLayout(size);
  const axes = [[1, 0, 0], up, normal] as const;
  const on = (mesh: typeof body, x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], paint: typeof gold) => {
    const [px, py, pz] = [(x[0] + x[1]) / 2 * w, (y[0] + y[1]) / 2 * height, (z[0] + z[1]) / 2 * h];
    mesh.orientedBox([px, center[1] + up[1] * py + normal[1] * pz, center[2] + up[2] * py + normal[2] * pz] as Vec3, axes as unknown as [Vec3, Vec3, Vec3],
      [(x[1] - x[0]) / 2 * w, (y[1] - y[0]) / 2 * height, (z[1] - z[0]) / 2 * h], paint);
  };
  on(body, [-0.48, 0.48], [-0.48, 0.48], [-0.09, -0.03], c.base);
  const puzzle = mechanism?.type === 'terminal' ? mechanism.table : undefined;
  if (puzzle) {
    // TABLES-1: a puzzle table on the same bench. Its board in the lacquer of its kind, the pieces
    // the player laid as flat blocks where they are in the game, those left in the tray at the front.
    on(body, [-0.45, 0.45], [-0.44, 0.44], [-0.03, 0], rgb(TABLE_COLORS[puzzle.kind]));
    on(body, [-0.45, 0.45], [-0.44, -0.27], [-0.02, 0.004], darkSteel);
    const played = board && 'laid' in board ? board : undefined;
    for (const [x, y, wide, high, tone, stack = 1] of played?.laid.slice(0, MAX_BLOCKS) ?? []) {
      on(body, [-0.43 + (x - wide / 2) * 0.86, -0.43 + (x + wide / 2) * 0.86], [-0.24 + (y - high / 2) * 0.66, -0.24 + (y + high / 2) * 0.66], [-0.005, 0.03 + 0.035 * Math.min(4, stack)], rgb(tone));
    }
    (played?.tray.slice(0, MAX_TRAY) ?? TRAY_AT_REST[puzzle.kind]).forEach((tone, at, tray) => on(body, [(at - (tray.length - 1) / 2) * 0.068 - 0.026, (at - (tray.length - 1) / 2) * 0.068 + 0.026], [-0.4, -0.31], [-0.005, 0.045], rgb(tone)));
    // Its lamp, in a corner: on once the board is right.
    on(body, [0.36, 0.44], [0.3, 0.42], [-0.005, 0.03], darkSteel);
    on(light, [0.375, 0.425], [0.32, 0.4], [0.03, 0.09], c.light);
    return;
  }
  on(body, [-0.45, 0.45], [-0.44, 0.44], [-0.03, 0], lacquer);
  // CIRCUIT-3: the player's board. Components not laid yet wait in the tray at the front, the others
  // are on their socket, and every wire is a golden track.
  const table = tableOf((mechanism?.type === 'terminal' ? mechanism.circuit : undefined) ?? { level: 1, seed: 1 });
  const wiring = board && 'chips' in board ? board : emptyWiring(table);
  const rows = table.sockets > 2 ? 2 : 1, columns = Math.ceil(table.sockets / rows);
  const socketAt = (socket: number): readonly [number, number] => {
    const alone = rows === 2 && socket === table.sockets - 1 && table.sockets % 2 === 1;
    return [-0.02 + (Math.floor(socket / rows) - (columns - 1) / 2) * 0.23, rows === 1 || alone ? MIDDLE : MIDDLE + (socket % 2 ? -0.16 : 0.16)];
  };
  const inputAt = (input: number) => MIDDLE + ((table.inputs - 1) / 2 - input) * 0.15;
  const component = ([x, y]: readonly [number, number], gate: Gate, half: readonly [number, number], laid: boolean) => {
    const tone = shades(CHIPS[gate]);
    on(body, [x - half[0] - 0.015, x + half[0] + 0.015], [y - half[1] * 0.6, y + half[1] * 0.6], [-0.005, 0.03], legs);
    on(body, [x - half[0], x + half[0]], [y - half[1], y + half[1]], [-0.005, 0.08], tone.base);
    if (laid) on(body, [x - half[0] * 0.65, x + half[0] * 0.65], [y - half[1] * 0.65, y + half[1] * 0.65], [0.075, 0.092], tone.light);
  };
  on(body, [-0.45, 0.45], [-0.44, -0.27], [-0.02, 0.004], darkSteel);
  table.drawer.forEach((gate, chip) => {
    const socket = wiring.chips.indexOf(chip);
    if (socket < 0) component([(chip - (table.drawer.length - 1) / 2) * 0.125, -0.355], gate, [0.043, 0.06], false);
    else component(socketAt(socket), gate, [0.07, 0.1], true);
  });
  for (let socket = 0; socket < table.sockets; socket++) if (!gateAt(table, wiring, socket)) {
    const [x, y] = socketAt(socket);
    on(body, [x - 0.08, x + 0.08], [y - 0.11, y + 0.11], [-0.005, 0.006], shades('#7fb8a1').dark);
  }
  wiring.wires.forEach((source, pin) => {
    if (source < 0) return;
    const [sx, sy] = source < table.inputs ? [-0.44, inputAt(source)] : socketAt(source - table.inputs);
    const [tx, ty] = pin === lampPin(table) ? [0.45, MIDDLE] : socketAt(pin >> 1);
    const lone = pin === lampPin(table) || gateAt(table, wiring, pin >> 1) === 'not';
    // In metres on the board, from the side of what gives to the side of what reads.
    const from = [(sx + 0.08) * w, sy * height] as const, to = [(tx - 0.08) * w, (ty + (lone ? 0 : pin % 2 ? -0.05 : 0.05)) * height] as const;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]), cos = (to[0] - from[0]) / length, sin = (to[1] - from[1]) / length;
    // Each at its own height: two that cross do not flicker.
    const thick = 0.004 + pin * 0.0004;
    const [px, py] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    body.orientedBox([px, center[1] + up[1] * py, center[2] + up[2] * py],
      [[cos, up[1] * sin, up[2] * sin], [-sin, up[1] * cos, up[2] * cos], normal], [length / 2, 0.004, thick], gold);
  });
  // The input switches, one on, one off.
  for (let input = 0; input < table.inputs; input++) {
    const y = inputAt(input), tip = input % 2 ? -0.03 : 0.03;
    on(body, [-0.44, -0.36], [y - 0.06, y + 0.06], [-0.005, 0.03], darkSteel);
    on(body, [-0.42, -0.38], [y + tip - 0.02, y + tip + 0.02], [0.025, 0.09], legs);
  }
  // The output lamp.
  on(body, [0.36, 0.44], [MIDDLE - 0.1, MIDDLE + 0.1], [-0.005, 0.03], darkSteel);
  on(light, [0.375, 0.425], [MIDDLE - 0.065, MIDDLE + 0.065], [0.03, 0.09], c.light);
};

/** What the tray of a table never opened holds: a few pieces of its kind, so that one tells a puzzle from a bare bench. */
const TRAY_AT_REST: Readonly<Record<TableKind, readonly string[]>> = {
  optics: ['#dfe9ee', '#dfe9ee', '#3f9e4d', '#7fc4e8'], 'mirror-box': ['#dfe9ee', '#dfe9ee', '#dfe9ee'], shadows: ['#c8963e', '#c8963e', '#c8963e', '#c8963e', '#c8963e'],
  colors: ['#c9443a', '#3f9e4d', '#4070c8', '#c9d3d8'], 'light-table': ['#ffeaa0', '#ffeaa0', '#ffeaa0'], electric: ['#ffd257', '#ffd257', '#d98c4a', '#8a5a34'],
  relay: ['#3f8f86', '#3f8f86', '#3f8f86', '#d9a441'], grafcet: ['#3f78b8', '#3f78b8', '#c06a35', '#c06a35', '#c06a35'], program: ['#3f9e5c', '#3f9e5c', '#3f9e5c', '#b8862e'],
  gears: ['#d9a441', '#d9a441', '#d9a441', '#d9a441'], neural: ['#b8862e', '#3f9e5c', '#3f9e5c', '#c04a50'],
};

export const decorLot38Builders: Readonly<Partial<Record<KitAssetId, Builder>>> = { 'logic-table': logicTable };
