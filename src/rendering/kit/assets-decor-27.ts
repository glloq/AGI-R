import type { KitAssetId } from '../../content/asset-kit';
import { shades, type Builder } from './parts';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';

/*
 * Lot 27 of the kit (ADR 0083): columns for the pillars of the floor plan, in the tint of the
 * walls of their room. Low poly (8 to 12 sides), floor to ceiling: the entity box is the pillar,
 * centred, and collides as that box. Same rules as the rest of the kit (ADR 0045).
 */

/** Height of a moulding: a share of the column, never thicker than `most` metres. */
const band = (h: number, share: number, most: number) => Math.min(share * h, most);

/** Round column: a 12-sided shaft between two thin collars. */
const roundColumn: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  const collar = band(h, 0.03, 0.06);
  body.prism([0, 0, 0], 1, -h / 2, -h / 2 + collar, 0.98 * r, 12, c.dark);
  body.prism([0, 0, 0], 1, -h / 2 + collar, h / 2 - collar, 0.86 * r, 12, c.base);
  body.prism([0, 0, 0], 1, h / 2 - collar, h / 2, 0.98 * r, 12, c.dark);
};

/**
 * Column with a base: square plinth, a round torus, a shaft that tapers a little, then an echinus
 * and a square abacus under the ceiling.
 */
const plinthColumn: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  const plinth = band(h, 0.07, 0.18);
  const torus = band(h, 0.03, 0.07);
  const abacus = band(h, 0.05, 0.12);
  const echinus = band(h, 0.04, 0.09);
  const y0 = -h / 2;
  body.box([0, y0 + plinth / 2, 0], [w, plinth, d], c.dark);
  body.prism([0, 0, 0], 1, y0 + plinth, y0 + plinth + torus, 0.9 * r, 12, c.light);
  body.prism([0, 0, 0], 1, y0 + plinth + torus, h / 2 - abacus - echinus, 0.72 * r, 12, c.base, 0.64 * r);
  body.prism([0, 0, 0], 1, h / 2 - abacus - echinus, h / 2 - abacus, 0.64 * r, 12, c.light, 0.9 * r);
  body.box([0, h / 2 - abacus / 2, 0], [w, abacus, d], c.dark);
};

/** Octagonal column: a chamfered shaft (flat faces along X and Z) on a square base plate, under a cap plate. */
const octagonalColumn: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const apothem = 0.44 * Math.min(w, d);
  const plate = band(h, 0.025, 0.06);
  // Eight sides, the first corner at π/8 (the default phase): flat faces across X and Z, like the walls.
  const radius = apothem / Math.cos(Math.PI / 8);
  body.box([0, -h / 2 + plate / 2, 0], [w, plate, d], c.dark);
  body.prism([0, 0, 0], 1, -h / 2 + plate, h / 2 - plate, radius, 8, c.base);
  body.box([0, h / 2 - plate / 2, 0], [w, plate, d], c.dark);
};

/**
 * The workshop capsule closed, decor only (ADR 0148, variant `decor` of
 * prototypes/capsule-atelier-v4): its box, the dark plinth band, the orange stripe of the front
 * and the steel seam under the lid, as flat faces. 30 triangles; it stacks like any box.
 */
const capsuleCrate: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  // Heights of the V4 drawing (0.90 m high), as shares of the box.
  const at = (y: number) => -h / 2 + y / 0.9 * h;
  const skin = 0.0012;
  const around = (y0: number, y1: number, tint: ReturnType<typeof rgb>) => {
    const band: [number, number, number] = [w + skin, at(y1) - at(y0), d + skin];
    const centre: [number, number, number] = [0, (at(y0) + at(y1)) / 2, 0];
    for (const sign of [1, -1] as const) {
      body.face(centre, band, 0, sign, tint);
      body.face(centre, band, 2, sign, tint);
    }
  };
  body.box([0, 0, 0], [w, h, d], c.base);
  around(0.035, 0.15, rgb('#343c42'));
  around(0.781, 0.79, rgb('#8c999d'));
  body.face([0, (at(0.2) + at(0.245)) / 2, 0], [w * 0.76 / 1.14, at(0.245) - at(0.2), d + skin], 2, 1, rgb('#de792d'));
};

/**
 * The same capsule after its robot has left (greg, 2027-01-02): open at the front, nothing inside, its front
 * panel turned up as that of R-01's own (`capsulePose`). The box holds the panel too: the crate takes
 * the back 62.5 % of its depth and the low 86 % of its height.
 */
const openCapsuleCrate: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const [back, top] = [-d / 2, -h / 2 + 0.857 * h], deep = 0.625 * d, front = back + deep;
  const wall = 0.045 * w, floor = -h / 2 + 0.14 * h, roof = 0.055 * h;
  const part = (x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], tint: ReturnType<typeof rgb>) =>
    body.box([(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], [x[1] - x[0], y[1] - y[0], z[1] - z[0]], tint);
  part([-w / 2, w / 2], [-h / 2, floor], [back, front], rgb('#343c42'));
  for (const side of [-1, 1]) part(side < 0 ? [-w / 2, -w / 2 + wall] : [w / 2 - wall, w / 2], [floor, top], [back, front], c.base);
  part([-w / 2 + wall, w / 2 - wall], [floor, top], [back, back + wall], c.dark);
  part([-w / 2 + wall, w / 2 - wall], [top - roof, top], [back + wall, front], c.base);
  // The two rails the tracks stood on, and the plug of the charge, on nobody.
  for (const x of [-0.22, 0.22]) part([(x - 0.06) * w, (x + 0.06) * w], [floor, floor + 0.02 * h], [back + 0.1 * d, front - 0.03 * d], rgb('#de792d'));
  body.face([0, floor + 0.36 * h, back + wall], [0.16 * w, 0.1 * h, 0.004], 2, 1, rgb('#22262a'));
  // The front panel, hinged under the lid.
  const a = 10 * Math.PI / 180, long = (d - deep) / Math.cos(a) - 0.02 * d, thick = 0.035 * h;
  const out: Vec3 = [0, Math.sin(a), Math.cos(a)], up: Vec3 = [0, Math.cos(a), -Math.sin(a)];
  const hinge = top - thick;
  body.orientedBox([0, hinge + out[1] * long / 2, front + out[2] * long / 2], [[1, 0, 0], up, out], [0.47 * w, thick / 2, long / 2], c.light);
};

// ---- Store rooms in one object each (greg, 2027-01-02): a full rack, a heap of cartons, a heap of junk. ----
// The same size always gives the same heap; a few centimetres more give another one.

type Draw = (from: number, to: number) => number;
/** Repeatable numbers, drawn from the size of the object. */
const drawFrom = (size: readonly number[]): Draw => {
  let state = size.reduce((sum, side) => { const mixed = Math.imul(sum ^ Math.round(side * 1000), 2654435761); return (mixed ^ (mixed >>> 15)) >>> 0; }, 7);
  return (from, to) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return from + (to - from) * (state >>> 8) / 0x1000000;
  };
};
const pick = <T>(draw: Draw, list: readonly T[]): T => list[Math.floor(draw(0, list.length))]!;
const KRAFT = ['#b98a58', '#a87947', '#c79c6a', '#94683c', '#b98a58', '#d8cdb8', '#4a7ba6', '#a8503f', '#6f8a5a'].map(hex => rgb(hex));
const GAUDY = ['#a8433f', '#2f6f9f', '#c9992e', '#5c7d4a', '#7a5a86', '#d8cdb8'].map(hex => rgb(hex));
const [TAPE, WOOD, IRON, DARK] = ['#d9c08a', '#7d5a3a', '#6d777d', '#22272b'].map(hex => rgb(hex)) as [RGB, RGB, RGB, RGB];

/** A carton standing at `y`, turned by `turn`: its strip of tape, its label, or its four flaps up when it is `open`. */
function carton(body: Mesher, [x, y, z]: Vec3, [w, h, d]: Vec3, turn: number, tint: RGB, open = false, label = true) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)], u: Vec3 = [c, 0, -s], v: Vec3 = [s, 0, c];
  const at = (a: number, up: number, b: number): Vec3 => [x + a * c + b * s, y + up, z - a * s + b * c];
  body.orientedBox(at(0, h / 2, 0), [u, [0, 1, 0], v], [w / 2, h / 2, d / 2], tint);
  if (!open) {
    if (label) body.orientedBox(at(0, h + 0.002, 0), [u, [0, 1, 0], v], [0.03, 0.003, d / 2], TAPE);
    if (label) body.orientedBox(at(w * 0.2, h * 0.55, d / 2), [u, [0, 1, 0], v], [w * 0.14, h * 0.14, 0.003], [0.85, 0.83, 0.76]);
    return;
  }
  body.orientedBox(at(0, h, 0), [u, [0, 1, 0], v], [w * 0.46, 0.003, d * 0.46], DARK);
  for (const side of [-1, 1]) {
    body.orientedBox(at(side * (w / 2 + 0.05), h + 0.04, 0), [[c * 0.77 * side, 0.64, -s * 0.77 * side], [-c * 0.64 * side, 0.77, s * 0.64 * side], v], [0.07, 0.004, d * 0.48], tint);
    body.orientedBox(at(0, h + 0.05, side * (d / 2 + 0.03)), [u, [s * 0.5 * side, 0.866, c * 0.5 * side], [-s * 0.866 * side, 0.5, -c * 0.866 * side]], [w * 0.48, 0.06, 0.004], tint);
  }
}

/** Things nobody threw away, in a square of side `r` and at most `h` high. */
const JUNK: readonly ((body: Mesher, x: number, z: number, y: number, r: number, h: number, draw: Draw) => void)[] = [
  // Rolled carpets, standing.
  (body, x, z, y, r, h, draw) => [[-0.25, -0.1], [0.22, -0.2], [0.02, 0.24]].forEach(([dx, dz]) =>
    body.tube([x + dx! * r, y, z + dz! * r], [x + (dx! + draw(-0.2, 0.2)) * r, y + h * draw(0.75, 1), z + (dz! - 0.1) * r], 0.17 * r, 7, pick(draw, GAUDY))),
  // An old screen on its carton.
  (body, x, z, y, r, h, draw) => {
    const top = Math.min(0.45, h * 0.5), turn = draw(-0.4, 0.4), [c, s] = [Math.cos(turn), Math.sin(turn)];
    carton(body, [x, y, z], [r * 0.9, top, r * 0.8], turn, pick(draw, KRAFT));
    body.orientedBox([x, y + top + 0.2, z], [[c, 0, -s], [0, 1, 0], [s, 0, c]], [r * 0.36, 0.19, r * 0.3], rgb('#b8b2a0'));
    body.orientedBox([x + s * r * 0.3, y + top + 0.21, z + c * r * 0.3], [[c, 0, -s], [0, 1, 0], [s, 0, c]], [r * 0.29, 0.14, 0.006], DARK);
  },
  // A chair thrown upside down on a crate.
  (body, x, z, y, r, h, draw) => {
    const top = Math.min(0.42, h * 0.45), tint = pick(draw, GAUDY);
    carton(body, [x, y, z], [r * 0.85, top, r * 0.85], draw(-0.3, 0.3), pick(draw, KRAFT));
    body.box([x, y + top + 0.03, z], [r * 0.62, 0.05, r * 0.62], tint);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) body.tube([x + dx! * r * 0.26, y + top + 0.05, z + dz! * r * 0.26], [x + dx! * r * 0.31, y + Math.min(h, top + 0.5), z + dz! * r * 0.31], 0.018, 4, IRON);
  },
  // Suitcases, one on the other.
  (body, x, z, y, r, h, draw) => {
    for (let k = 0, up = y; k < 4 && up + 0.22 < y + h; k++, up += 0.2) {
      const turn = draw(-0.3, 0.3), [c, s] = [Math.cos(turn), Math.sin(turn)], wide = r * (0.48 - 0.05 * k);
      body.orientedBox([x, up + 0.1, z], [[c, 0, -s], [0, 1, 0], [s, 0, c]], [wide, 0.095, wide * 0.75], GAUDY[(k + Math.floor(x * 7 + 99)) % GAUDY.length]!);
      body.orientedBox([x + s * wide * 0.78, up + 0.1, z + c * wide * 0.78], [[c, 0, -s], [0, 1, 0], [s, 0, c]], [0.08, 0.02, 0.02], DARK);
    }
  },
  // A dustbin full of poles and brooms.
  (body, x, z, y, r, h, draw) => {
    body.prism([x, 0, z], 1, y, y + 0.55 * Math.min(1, h), r * 0.34, 8, IRON, r * 0.4);
    for (let k = 0; k < 5; k++) { const a = k * 1.3; body.tube([x, y + 0.2, z], [x + Math.cos(a) * r * 0.4, y + h * draw(0.8, 1), z + Math.sin(a) * r * 0.4], 0.02, 4, pick(draw, [WOOD, WOOD, ...GAUDY])); }
  },
  // A floor lamp nobody switches on, among books.
  (body, x, z, y, r, h, draw) => {
    body.prism([x, 0, z], 1, y, y + 0.05, r * 0.3, 8, DARK);
    body.tube([x, y, z], [x + 0.03, y + h * 0.82, z], 0.02, 5, rgb('#c9992e'));
    body.prism([x + 0.03, 0, z], 1, y + h * 0.78, y + h, r * 0.36, 8, rgb('#d8cdb8'), r * 0.2);
    for (let k = 0; k < 5; k++) body.box([x - r * 0.22, y + 0.04 + k * 0.07, z + r * 0.25 + draw(-0.03, 0.03)], [r * 0.4, 0.06, r * 0.34], pick(draw, GAUDY));
  },
  // Frames and boards, leaning on a drum.
  (body, x, z, y, r, h, draw) => {
    body.prism([x, 0, z - r * 0.12], 1, y, y + Math.min(0.8, h * 0.7), r * 0.33, 10, pick(draw, GAUDY));
    for (let k = 0; k < 3; k++) {
      const tall = h * (0.42 - 0.07 * k);
      body.orientedBox([x + (k - 1) * 0.07, y + tall * 0.97, z + r * (0.3 + 0.07 * k)], [[1, 0, 0], [0, 0.97, -0.24], [0, 0.24, 0.97]], [r * 0.36, tall, 0.012], pick(draw, [WOOD, ...GAUDY]));
    }
  },
];

/** A heap built in columns, each one resting on the floor: low in front (+z), high at the back. `junk` = the share of columns that are not cartons. */
const heap = (junk: number): Builder => ({ body }, { size }) => {
  const [w, h, d] = size, draw = drawFrom(size), rows = Math.min(3, Math.max(2, Math.round(d / 0.66))), deep = d / rows;
  for (let row = 0; row < rows; row++) {
    const columns = Math.min(4, Math.max(1, Math.round(w / draw(0.52, 0.72)))), wide = w / columns, back = row / (rows - 1);
    const spare = Math.floor(draw(0, columns));
    for (let column = 0; column < columns; column++) {
      const x = -w / 2 + (column + 0.5) * wide, z = -d / 2 + (row + 0.5) * deep, r = Math.min(wide, deep) * 0.94;
      // One column of the back row reaches the full height, so the box of the object is the heap's.
      const tall = row === 0 && column === spare ? h : h * (1 - 0.6 * back) * draw(0.6, 0.98);
      if (!(row === 0 && column === spare) && draw(0, 1) < junk) { pick(draw, JUNK)(body, x, z, -h / 2, r, tall, draw); continue; }
      let up = 0, [bw, bd] = [wide * draw(0.82, 0.94), deep * draw(0.82, 0.94)];
      for (let floor = 3; floor >= 0 && up < tall - 0.12; floor--) {
        const left = tall - up, high = left < 0.5 || !floor ? left : Math.min(Math.max(left / (floor + 1), draw(0.24, 0.52)), left - 0.14), last = up + high >= tall - 0.12;
        const open = last && high > 0.3 && draw(0, 1) < 0.35;
        carton(body, [x, -h / 2 + up, z], [open ? bw - 0.14 : bw, open ? high - 0.12 : high - 0.005, open ? bd - 0.12 : bd], draw(-0.07, 0.07), pick(draw, KRAFT), open, last || row === rows - 1);
        up += high;
        [bw, bd] = [bw * draw(0.8, 1), bd * draw(0.8, 1)];
      }
    }
  }
};

/** A heavy rack, every shelf full and tidy: cartons, bins, files. */
const stockedRack: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size, c = shades(color), draw = drawFrom(size), floors = Math.max(2, Math.round(h / 0.6)), step = (h - 0.04) / floors, orange = rgb('#d98a2c');
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.box([x * (w / 2 - 0.03), 0, z * (d / 2 - 0.03)], [0.06, h, 0.06], c.base);
  for (const x of [-1, 1]) body.tube([x * (w / 2 - 0.03), -h / 2 + 0.1, -d / 2 + 0.05], [x * (w / 2 - 0.03), h / 2 - 0.1, d / 2 - 0.05], 0.015, 4, c.dark);
  for (let floor = 0; floor < floors; floor++) {
    const y = -h / 2 + 0.06 + floor * step;
    body.box([0, y, 0], [w - 0.12, 0.03, d - 0.06], rgb('#a9a08c'));
    body.box([0, y, d / 2 - 0.02], [w - 0.12, 0.08, 0.04], orange);
    const kind = Math.floor(draw(0, 3)), count = [4, 4, 9][kind]!, wide = (w - 0.16) / count, tint = pick(draw, KRAFT.slice(0, 5));
    for (let k = 0; k < count; k++) {
      const x = -w / 2 + 0.08 + (k + 0.5) * wide, high = step * (kind === 1 ? 0.45 : kind === 2 ? 0.62 : draw(0.6, 0.78));
      if (kind === 0) carton(body, [x, y + 0.015, -0.02], [wide * 0.92, high, d * 0.76], 0, tint, false, false);
      else if (kind === 1) {
        // Bins for small parts: lower in front, something dark in them.
        body.frustum([x, y + 0.015 + high / 2, -0.01], [wide * 0.86, high, d * 0.7], [wide * 0.94, d * 0.78], GAUDY[floor % 4]!);
        body.box([x, y + 0.02 + high, -0.01], [wide * 0.84, 0.012, d * 0.68], DARK);
      } else if (k !== 6) body.box([x, y + 0.015 + high / 2, 0], [wide * 0.86, high, d * 0.62], GAUDY[Math.floor(k / 3) % GAUDY.length]!);
    }
  }
};

export const decorLot27Builders = {
  'round-column': roundColumn, 'plinth-column': plinthColumn, 'octagonal-column': octagonalColumn, 'capsule-crate': capsuleCrate, 'capsule-crate-open': openCapsuleCrate,
  'stocked-rack': stockedRack, 'carton-heap': heap(0.12), 'junk-heap': heap(0.72),
} satisfies Partial<Record<KitAssetId, Builder>>;
