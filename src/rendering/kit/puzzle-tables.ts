import type { RGB, Vec3 } from './mesher';
import { Mesher, mix, rgb } from './mesher';
import { MAX_BLOCKS, MAX_PLACES, MAX_TRAY, TABLE_COLORS, type BlockForm, type TableBlock, type TableBoard, type TableKind } from '../../content/tables/kinds';
import { logicTableLayout } from '../../content/terminal-screen';
import { darkSteel, rod, shades, steel, white } from './parts';

/*
 * Lot TABLES-3 (docs/194 § 11; greg 2026-12-25): the puzzle tables in the room, each with its own
 * outline. One low bench for all; behind its board stands the apparatus of its game (a prism, gears,
 * bulbs, a lit pane…), in its own colour. Drawn in metres for a table of 80 × 50 × 56 cm, y from the
 * floor, then stretched to the box of the entity. Under 600 triangles, the fullest board included.
 */

const DESIGN: Vec3 = [0.8, 0.5, 0.56];
/** The colour of each table: its trim, the back of its apparatus. */
export const ACCENTS: Readonly<Record<TableKind, string>> = {
  optics: '#2f8fc4', 'mirror-box': '#6f62c9', shadows: '#e8d9b4', colors: '#c24a74', 'light-table': '#eef0ea', electric: '#dba02c',
  relay: '#22a294', grafcet: '#e4763a', program: '#43ad63', gears: '#b7793a', neural: '#a052b0',
};
const brass = rgb('#dda544'), silver = rgb('#a9bac6'), copper = rgb('#d98a4a'), ink = rgb('#161c22'), pale = rgb('#fff0b8');
const red = rgb('#e5483d'), green = rgb('#3fbf5c'), blue = rgb('#3f7fe0'), amber = rgb('#d9983a');
/** The front of the apparatus, the height where it leaves the board. */
const FACE = -0.215, LOW = 0.35;

/** A flat gear facing +z: 9 triangles a tooth, or 3 for a thin one, only seen from the front. */
function gear(m: Mesher, place: (x: number, y: number, z: number) => Vec3, radius: number, teeth: number, thick: number, color: RGB, thin = false) {
  const outline = Array.from({ length: teeth }, (_, tooth) => [[0, 0.78], [0.28, 1], [0.64, 1]]
    .map(([at, reach]) => { const turn = (tooth + at!) * 2 * Math.PI / teeth; return [Math.cos(turn) * radius * reach!, Math.sin(turn) * radius * reach!] as const; })).flat();
  const front: number[] = [], sides: number[] = [];
  outline.forEach(([x, y], at) => {
    const [nx, ny] = outline[(at + 1) % outline.length]!;
    front.push(0, 0, thick, x, y, thick, nx, ny, thick);
    sides.push(x, y, 0, nx, ny, 0, nx, ny, thick, x, y, 0, nx, ny, thick, x, y, thick);
  });
  m.facets(front, place, color);
  if (!thin) m.facets(sides, place, mix(color, ink, 0.35));
}

/** A box by its extents, in metres. */
const slab = (m: Mesher, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: RGB) =>
  m.box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], color);
/** A flat mark on the front of the apparatus. */
const mark = (m: Mesher, x: number, y: number, w: number, h: number, color: RGB, z = FACE) => m.face([x, y, z + 0.0015], [w, h, 0], 2, 1, color);

/** What stands behind the board of each table. */
const APPARATUS: Readonly<Record<TableKind, (m: Mesher, accent: ReturnType<typeof shades>) => void>> = {
  // A lamp, its white ray, a prism, and the three colours that leave it.
  optics(m, accent) {
    slab(m, -0.38, 0.38, LOW, 0.385, -0.28, FACE, accent.base);
    slab(m, -0.36, -0.24, 0.385, 0.475, -0.275, FACE, silver);
    m.prism([-0.24, 0.43, -0.245], 0, -0.24, -0.205, 0.03, 8, ink);
    rod(m, [-0.21, 0.43, -0.245], [-0.03, 0.43, -0.245], 0.005, pale);
    m.prism([0, 0.425, -0.245], 2, -0.275, FACE, 0.078, 3, rgb('#cfeaf7'), 0.078, Math.PI / 2);
    for (const [at, tone] of [red, green, blue].entries()) {
      rod(m, [0.03, 0.43, -0.245], [0.3, 0.475 - at * 0.035, -0.245], 0.005, tone);
      m.prism([0.305, 0.475 - at * 0.035, -0.245], 0, 0.29, 0.31, 0.016, 6, tone);
    }
  },
  // A dark box seen through its window: a green ray jumping from mirror to mirror, the entries along the edge.
  'mirror-box'(m, accent) {
    slab(m, -0.36, 0.3, LOW, 0.49, -0.28, FACE - 0.012, accent.dark);
    slab(m, -0.38, 0.32, 0.472, 0.5, -0.28, FACE, accent.base);
    slab(m, -0.38, 0.32, LOW, 0.378, -0.28, FACE, accent.base);
    slab(m, -0.38, -0.345, 0.378, 0.472, -0.28, FACE, accent.base);
    slab(m, 0.285, 0.32, 0.378, 0.472, -0.28, FACE, accent.base);
    const way: [number, number][] = [[-0.34, 0.4], [-0.2, 0.4], [-0.2, 0.452], [0.02, 0.452], [0.02, 0.4], [0.28, 0.4]];
    for (let at = 1; at < way.length; at++) {
      const [ax, ay] = way[at - 1]!, [bx, by] = way[at]!;
      mark(m, (ax + bx) / 2, (ay + by) / 2, Math.abs(bx - ax) + 0.007, Math.abs(by - ay) + 0.007, rgb('#5fe08a'), FACE - 0.011);
    }
    for (const [x, y, lean] of [[-0.2, 0.4, 1], [-0.2, 0.452, 1], [0.02, 0.452, -1], [0.02, 0.4, -1]] as const) {
      rod(m, [x - 0.02, y - 0.02 * lean, FACE - 0.004], [x + 0.02, y + 0.02 * lean, FACE - 0.004], 0.004, white);
    }
    for (let at = 0; at < 6; at++) m.disc([-0.28 + at * 0.1, 0.486, FACE + 0.0015], 2, 0.009, 6, accent.light, 1);
  },
  // Two white walls in a corner, the dark shadows on them, and the cubes that cast them.
  shadows(m, accent) {
    slab(m, -0.38, 0.38, LOW, 0.5, -0.28, FACE - 0.02, accent.base);
    slab(m, -0.38, -0.36, 0.3, 0.47, FACE - 0.02, 0.0, accent.base);
    const night = rgb('#3a352c');
    for (const [at, high] of [1, 3, 2, 0, 2].entries()) if (high) mark(m, -0.17 + at * 0.062, LOW + 0.01 + high * 0.021, 0.056, high * 0.042, night, FACE - 0.02);
    m.face([-0.359, 0.395, -0.14], [0, 0.08, 0.055], 0, 1, night);
    m.face([-0.359, 0.375, -0.08], [0, 0.05, 0.05], 0, 1, night);
    for (const [x, y] of [[-0.295, 0.375], [-0.295, 0.419], [-0.248, 0.375]] as const) m.box([x, y, -0.2], [0.043, 0.043, 0.043], y > 0.4 ? rgb('#efb95a') : amber);
    m.sphere([0.27, 0.45, -0.205], 0.024, 6, 4, () => pale);
  },
  // The three lights that make white, each with its cable.
  colors(m, accent) {
    slab(m, -0.38, 0.38, LOW, 0.378, -0.28, FACE, accent.base);
    slab(m, -0.15, 0.15, 0.378, 0.485, -0.28, -0.25, ink);
    for (const [x, y, tone, z] of [[-0.045, 0.415, red, -0.236], [0.045, 0.415, green, -0.231], [0, 0.452, blue, -0.226]] as const) {
      m.prism([x, y, 0], 2, -0.255, z, 0.046, 10, tone);
    }
    m.disc([0, 0.428, -0.2235], 2, 0.023, 8, white, 1);
    for (const [at, tone] of [red, green, blue].entries()) {
      slab(m, -0.36, -0.14, 0.392 + at * 0.031, 0.408 + at * 0.031, -0.262, -0.246, tone);
      m.prism([-0.35, 0.4 + at * 0.031, -0.254], 0, -0.375, -0.33, 0.014, 6, silver);
    }
    slab(m, 0.14, 0.29, 0.42, 0.44, -0.264, -0.244, white);
  },
  // The lit pane on its easel, the pattern to find on it.
  'light-table'(m, accent) {
    slab(m, -0.38, 0.32, LOW, 0.5, -0.28, FACE - 0.008, accent.base);
    mark(m, -0.03, 0.426, 0.64, 0.122, ink, FACE - 0.008);
    const rows = ['1101100110111', '1000101101001', '0110111011011'];
    rows.forEach((row, at) => [...row].forEach((lit, col) => { if (lit === '1') mark(m, -0.318 + col * 0.048, 0.464 - at * 0.038, 0.041, 0.032, pale, FACE - 0.0065); }));
  },
  // Two bulbs on their sockets, the battery between them, the copper wire.
  electric(m, accent) {
    slab(m, -0.38, 0.38, LOW, 0.375, -0.28, FACE, accent.dark);
    for (const x of [-0.27, 0.25]) {
      m.prism([x, 0, -0.247], 1, 0.375, 0.41, 0.022, 6, silver);
      m.sphere([x, 0.448, -0.247], 0.046, 8, 5, () => pale);
    }
    m.prism([0, 0.407, -0.247], 0, -0.13, 0.07, 0.032, 8, ink);
    m.prism([0, 0.407, -0.247], 0, 0.07, 0.115, 0.032, 8, accent.base);
    m.prism([0, 0.407, -0.247], 0, 0.115, 0.128, 0.012, 6, silver);
    for (const [from, to] of [[-0.25, -0.13], [0.128, 0.23]] as const) rod(m, [from, 0.392, -0.247], [to, 0.407, -0.247], 0.005, copper);
  },
  // Four relays on their rail, the lamp of each on or off, the timing chart above.
  relay(m, accent) {
    slab(m, -0.38, 0.32, LOW, 0.5, -0.28, -0.25, accent.dark);
    slab(m, -0.36, 0.02, 0.375, 0.39, -0.25, -0.24, silver);
    for (let at = 0; at < 4; at++) {
      const x = -0.31 + at * 0.093;
      slab(m, x - 0.036, x + 0.036, 0.36, 0.445, -0.25, FACE, at === 3 ? amber : accent.base);
      slab(m, x - 0.026, x + 0.026, 0.375, 0.41, FACE, FACE + 0.006, copper);
      mark(m, x, 0.43, 0.02, 0.012, at % 2 ? green : pale);
    }
    mark(m, 0.18, 0.425, 0.25, 0.125, ink, -0.25);
    for (const [row, line] of ['01100110', '00111100', '11000011'].entries()) [...line].forEach((on, at) =>
      mark(m, 0.082 + at * 0.028, 0.448 - row * 0.038 + (on === '1' ? 0.012 : 0), 0.026, on === '1' ? 0.024 : 0.004, [blue, amber, green][row]!, -0.249));
  },
  // A cylinder with its rod out, and under it the chart: steps, transitions, the double first step.
  grafcet(m, accent) {
    slab(m, -0.38, 0.32, LOW, 0.425, -0.28, FACE, ink);
    mark(m, -0.03, 0.388, 0.62, 0.006, white);
    for (let at = 0; at < 4; at++) {
      const x = -0.3 + at * 0.175;
      slab(m, x - 0.024, x + 0.024, 0.364, 0.412, FACE, FACE + 0.008, at ? blue : white);
      if (!at) mark(m, x, 0.388, 0.03, 0.03, ink, FACE + 0.008);
      if (at < 3) slab(m, x + 0.082, x + 0.092, 0.368, 0.408, FACE, FACE + 0.006, accent.base);
    }
    m.prism([0, 0.462, -0.247], 0, -0.36, -0.08, 0.034, 8, silver);
    m.prism([0, 0.462, -0.247], 0, -0.08, -0.05, 0.038, 8, accent.base);
    m.prism([0, 0.462, -0.247], 0, -0.05, 0.2, 0.011, 6, white);
    slab(m, 0.2, 0.235, 0.43, 0.494, -0.275, FACE, accent.base);
  },
  // The maze standing up: its walls, the way found, the little robot and its goal.
  program(m, accent) {
    slab(m, -0.38, 0.32, LOW, 0.5, -0.28, FACE - 0.02, accent.dark);
    for (const [col, row] of [[1, 0], [1, 1], [3, 2], [5, 0], [5, 1], [7, 2], [7, 1], [9, 0], [10, 0]] as const) {
      slab(m, -0.355 + col * 0.06, -0.303 + col * 0.06, 0.362 + row * 0.045, 0.402 + row * 0.045, FACE - 0.02, FACE, silver);
    }
    const way: [number, number][] = [[-0.33, 0.382], [-0.33, 0.472], [-0.21, 0.472], [-0.21, 0.382], [-0.09, 0.382], [-0.09, 0.472], [0.03, 0.472], [0.03, 0.382], [0.15, 0.382], [0.15, 0.472], [0.27, 0.472]];
    for (let at = 1; at < way.length; at++) {
      const [ax, ay] = way[at - 1]!, [bx, by] = way[at]!;
      mark(m, (ax + bx) / 2, (ay + by) / 2, Math.abs(bx - ax) + 0.008, Math.abs(by - ay) + 0.008, accent.light, FACE - 0.02);
    }
    m.prism([-0.33, 0.382, 0], 2, FACE - 0.02, FACE + 0.004, 0.024, 3, white, 0.024, Math.PI / 2);
    m.prism([0.27, 0.472, 0], 2, FACE - 0.02, FACE - 0.006, 0.02, 8, amber);
  },
  // A train of three gears standing on its bridge.
  gears(m, accent) {
    slab(m, -0.38, 0.38, LOW, 0.385, -0.28, -0.235, accent.dark);
    for (const [x, y, radius, teeth, tone] of [[-0.24, 0.424, 0.075, 9, brass], [-0.119, 0.424, 0.055, 6, silver], [0.002, 0.424, 0.075, 9, brass]] as const) {
      gear(m, (px, py, pz) => [x + px, y + py, -0.24 + pz], radius, teeth, 0.024, tone);
      m.disc([x, y, FACE + 0.0005], 2, radius * 0.24, 6, ink, 1);
    }
    slab(m, 0.13, 0.3, 0.385, 0.47, -0.275, FACE - 0.006, accent.base);
    m.disc([0.215, 0.428, FACE - 0.004], 2, 0.034, 10, white, 1);
    rod(m, [0.215, 0.428, FACE - 0.001], [0.236, 0.446, FACE - 0.001], 0.003, red);
  },
  // Three layers of neurons and the links between them.
  neural(m, accent) {
    slab(m, -0.38, 0.38, LOW, 0.37, -0.28, FACE, accent.dark);
    const layers = [[-0.3, [0.4, 0.468]], [-0.06, [0.392, 0.476]], [0.2, [0.434]]] as const;
    for (let at = 1; at < layers.length; at++) for (const from of layers[at - 1]![1]) for (const to of layers[at]![1]) {
      rod(m, [layers[at - 1]![0], from, -0.247], [layers[at]![0], to, -0.247], 0.004, from > to ? red : green);
    }
    for (const [at, [x, heights]] of layers.entries()) for (const y of heights) m.sphere([x, y, -0.247], at === 2 ? 0.032 : 0.023, 6, 4, () => at === 2 ? pale : accent.base);
  },
};

/** What the tray of a table never opened holds: a few pieces of its kind. */
const TRAY_AT_REST: Readonly<Record<TableKind, readonly string[]>> = {
  optics: ['#e8f1f7', '#e8f1f7', '#3f9e4d', '#7fc4e8'], 'mirror-box': ['#e8f1f7', '#e8f1f7', '#e8f1f7'], shadows: ['#c8963e', '#c8963e', '#c8963e', '#c8963e', '#c8963e'],
  colors: ['#c9443a', '#3f9e4d', '#4070c8', '#c9d3d8'], 'light-table': ['#ffeaa0', '#ffeaa0', '#ffeaa0'], electric: ['#ffd257', '#ffd257', '#d98c4a', '#8a5a34'],
  relay: ['#3f8f86', '#3f8f86', '#3f8f86', '#d9a441'], grafcet: ['#3f78b8', '#3f78b8', '#c06a35', '#c06a35', '#c06a35'], program: ['#3f9e5c', '#3f9e5c', '#3f9e5c', '#b8862e'],
  gears: ['#d9a441', '#d9a441', '#d9a441', '#d9a441'], neural: ['#b8862e', '#3f9e5c', '#3f9e5c', '#c04a50'],
};
/** The places marked on a board never opened: columns, rows. */
const PLACES_AT_REST: Readonly<Record<TableKind, readonly [number, number]>> = {
  optics: [7, 3], 'mirror-box': [6, 3], shadows: [5, 3], colors: [4, 3], 'light-table': [3, 1], electric: [4, 2], relay: [4, 3], grafcet: [6, 3], program: [5, 2], gears: [4, 1], neural: [4, 2],
};

/** Draws a puzzle table of `size`: its bench in `color`, its apparatus, and the board as the player left it. */
export function puzzleTable(body: Mesher, light: Mesher, size: Vec3, color: string, kind: TableKind, played?: TableBoard) {
  const m = new Mesher(), l = new Mesher();
  const c = shades(color), accent = shades(ACCENTS[kind]);
  // Two cheeks cut along the slope, a foot under each, the back, the drawer between them.
  for (const side of [-1, 1]) {
    const [inner, outer] = [0.345 * side, 0.385 * side];
    m.hexahedron([[inner, 0.02, -0.26], [outer, 0.02, -0.26], [inner, 0.35, -0.28], [outer, 0.35, -0.28], [inner, 0.02, 0.21], [outer, 0.02, 0.21], [inner, 0.245, 0.27], [outer, 0.245, 0.27]], c.base);
    slab(m, Math.min(inner, outer) - 0.008, Math.max(inner, outer) + 0.008, 0, 0.022, -0.27, 0.225, darkSteel);
  }
  slab(m, -0.345, 0.345, 0.1, 0.34, -0.26, -0.235, c.dark);
  slab(m, -0.345, 0.345, 0.15, 0.24, -0.235, 0.235, c.dark);
  slab(m, -0.32, 0.32, 0.16, 0.228, 0.235, 0.25, accent.base);
  slab(m, -0.08, 0.08, 0.187, 0.2, 0.25, 0.264, steel);

  // The board: x across, v up the slope, z above it, in metres.
  const { up, normal, center, height } = logicTableLayout(DESIGN, true);
  const middle = center[1] + DESIGN[1] / 2;
  const at = (x: number, v: number, z: number): Vec3 => [x, middle + up[1] * v + normal[1] * z, center[2] + up[2] * v + normal[2] * z];
  const axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], [...up], [...normal]];
  const on = (x: number, v: number, w: number, high: number, z0: number, z1: number, tone: RGB, lean = 0, to = m) => {
    const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
    const turned: [Vec3, Vec3, Vec3] = lean ? [[cos, up[1] * sin, up[2] * sin], [-sin, up[1] * cos, up[2] * cos], [...normal]] : axes;
    to.orientedBox(at(x, v, (z0 + z1) / 2), turned, [w / 2, high / 2, (z1 - z0) / 2], tone);
  };
  const flat = (x: number, v: number, w: number, high: number, z: number, tone: RGB) =>
    m.quad(at(x - w / 2, v - high / 2, z), at(x + w / 2, v - high / 2, z), at(x + w / 2, v + high / 2, z), at(x - w / 2, v + high / 2, z), tone, [...normal]);
  const half = height / 2, lacquer = kind === 'light-table' ? mix(pale, accent.base, 0.35) : mix(rgb(TABLE_COLORS[kind]), accent.base, 0.12);
  on(0, 0, 0.79, height, -0.03, 0, accent.base);
  // The lacquer stops short of the edge: the trim of the table's colour runs all around it.
  const front = -half + 0.09;
  flat(0, (front + half - 0.012) / 2, 0.762, half - 0.012 - front, 0.0015, lacquer);
  flat(0, -half + 0.049, 0.762, 0.07, 0.0015, darkSteel);
  // Board units (0 … 1) of the window to metres on the lacquer.
  const deep = half - 0.02 - front - 0.008;
  const X = (x: number) => (x - 0.5) * 0.74, V = (y: number) => front + 0.008 + y * deep;
  const socket = mix(lacquer, ink, kind === 'light-table' ? 0.35 : 0.55);
  const [cols, rows] = PLACES_AT_REST[kind];
  const places = played?.places ?? (played ? [] : Array.from({ length: cols * rows }, (_, place) =>
    [0.5 + (place % cols - (cols - 1) / 2) * 0.125, 0.5 + (Math.floor(place / cols) - (rows - 1) / 2) * 0.29, 0.1, 0.21] as const));
  for (const [x, y, w, high] of places.slice(0, MAX_PLACES)) flat(X(x), V(y), w * 0.74, high * deep, 0.003, socket);

  const laid = played?.laid.slice(0, MAX_BLOCKS) ?? [];
  const piece = ([x, y, w, high, hex, stack = 1, form]: TableBlock, turn: number) => {
    const tone = rgb(hex), [px, pv, pw, ph] = [X(x), V(y), w * 0.74, high * deep];
    const forms: Readonly<Record<BlockForm, () => void>> = {
      slash: () => on(px, pv, Math.max(0.05, Math.hypot(pw, ph) * 0.8), 0.009, -0.004, 0.04, tone, Math.PI / 4),
      back: () => on(px, pv, Math.max(0.05, Math.hypot(pw, ph) * 0.8), 0.009, -0.004, 0.04, tone, -Math.PI / 4),
      round: () => {
        const r = Math.max(0.018, Math.min(pw, ph) / 2);
        m.tube(at(px, pv, -0.004), at(px, pv, 0.03), r, 8, tone, r * 0.72);
      },
      // The gears of a train do not touch in one plane: each a hair higher than the last.
      gear: () => {
        const r = pw / 2, z = 0.004 + turn * 0.0012;
        gear(m, (gx, gy, gz) => at(px + gx, pv + gy, z + gz), Math.min(r, 0.14), laid.length > 5 ? 6 : laid.length > 3 ? 8 : 10, 0.014, turn % 2 ? silver : tone, true);
        if (laid.length <= 5) flat(px, pv, 0.018, 0.018, z + 0.015, ink);
      },
      pane: () => {
        const side = Math.max(pw, ph);
        on(px, pv, side, side, -0.004, 0.014, tone);
        for (const [ox, oy] of [[-1, 1], [1, 1], [1, -1]] as const) flat(px + ox * side * 0.22, pv + oy * side * 0.22, side * 0.36, side * 0.36, 0.0155, pale);
      },
    };
    if (form) forms[form]();
    else for (let level = 0; level < (laid.length > 8 ? 1 : Math.min(stack, 4)); level++) {
      const rise = laid.length > 8 ? 0.022 * Math.min(stack, 4) : 0.022;
      const inset = level * 0.002;
      on(px, pv, pw - inset, ph - inset, level * 0.022 - (level ? 0 : 0.004), level * 0.022 + rise, level % 2 ? mix(tone, white, 0.25) : tone);
    }
  };
  laid.forEach(piece);
  (played?.tray.slice(0, MAX_TRAY) ?? TRAY_AT_REST[kind]).forEach((tone, index, tray) =>
    on((index - (tray.length - 1) / 2) * 0.062, -half + 0.049, 0.044, 0.044, -0.004, 0.022, rgb(tone)));

  APPARATUS[kind](m, accent);
  // Solved, the beacon of the apparatus and the strip along the tray light up: seen from across the room.
  m.prism([0.35, 0, -0.247], 1, LOW, 0.44, 0.026, 6, darkSteel);
  l.prism([0.35, 0, -0.247], 1, 0.44, 0.497, 0.024, 6, c.light, 0.015);
  on(0, front - 0.003, 0.762, 0.007, -0.002, 0.006, c.light, 0, l);

  for (const [from, to] of [[m, body], [l, light]] as const) {
    // From the floor to the centre of the box, then to its size.
    const scale = size.map((length, axis) => length / DESIGN[axis]!);
    for (let i = 0; i < from.positions.length; i += 3) {
      const n = [0, 1, 2].map(axis => from.normals[i + axis]! / scale[axis]!), length = Math.hypot(...n);
      for (let axis = 0; axis < 3; axis++) {
        from.positions[i + axis] = (from.positions[i + axis]! - (axis === 1 ? DESIGN[1] / 2 : 0)) * scale[axis]!;
        from.normals[i + axis] = n[axis]! / length;
      }
    }
    to.append(from);
  }
}
