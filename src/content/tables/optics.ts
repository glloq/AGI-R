import { random } from '../grid-games';
import { drawerOf, kept, pick, type Bench, type Puzzle, type Reading, type TableRules } from './bench';
import { COLOR_HEX, COLOR_WORDS, DX, DY, WHITE, reflect } from './light';

/*
 * Lot TABLES-1: the optical table. A white ray enters the board; mirrors, splitters, filters and a
 * prism from the drawer bring the colour asked to each receiver on the edge. Same rules as the
 * optics of the rooms (docs/28): a filter keeps its channels, a receiver wants exactly its colour,
 * a source has eight branches at most.
 */
export interface OpticsPuzzle extends Puzzle {
  readonly w: number;
  readonly h: number;
  /** Cells taken by a block: no light, no piece. */
  readonly walls: readonly number[];
  /** The emitter: the cell its white ray enters, and its direction. */
  readonly source: { readonly cell: number; readonly direction: number };
  /** Receivers on the edge: the light that leaves `cell` going `direction`, and the colour asked. */
  readonly sensors: readonly { readonly cell: number; readonly direction: number; readonly want: number }[];
}
/** As a laser of the rooms (docs/28 § 1). */
export const MAX_BRANCHES = 8;
export type Segment = readonly [x0: number, y0: number, x1: number, y1: number, color: number];

/** Where the light goes: what leaves the board (cell × 4 + direction → colour), the rays to draw, the free cells it crosses. */
export function trace(puzzle: Pick<OpticsPuzzle, 'w' | 'h' | 'walls' | 'source' | 'tiles'>, bench: Bench) {
  const { w, h } = puzzle;
  const laid = new Map<number, number>();
  bench.at.forEach((slot, tile) => { if (slot >= 0) laid.set(slot, tile); });
  const out = new Map<number, number>();
  const segments: Segment[] = [];
  const free = new Set<number>(), seen = new Set<number>();
  const first = puzzle.source.direction, sx0 = puzzle.source.cell % w, sy0 = Math.floor(puzzle.source.cell / w);
  const beams = [{ x: sx0, y: sy0, d: first, color: WHITE, sx: sx0 + 0.5 - DX[first]! / 2, sy: sy0 + 0.5 - DY[first]! / 2 }];
  let capped = false;
  const spawn = (x: number, y: number, d: number, color: number) => {
    if (beams.length >= MAX_BRANCHES) capped = true;
    else beams.push({ x: x + DX[d]!, y: y + DY[d]!, d, color, sx: x + 0.5, sy: y + 0.5 });
  };
  for (let index = 0; index < beams.length; index++) {
    let { x, y, d, color, sx, sy } = beams[index]!;
    for (;;) {
      const edge = [x + 0.5 - DX[d]! / 2, y + 0.5 - DY[d]! / 2] as const;
      if (x < 0 || y < 0 || x >= w || y >= h) {
        const key = ((y - DY[d]!) * w + x - DX[d]!) * 4 + d;
        out.set(key, (out.get(key) ?? 0) | color);
        segments.push([sx, sy, edge[0], edge[1], color]);
        break;
      }
      const cell = y * w + x;
      if (puzzle.walls.includes(cell)) { segments.push([sx, sy, edge[0], edge[1], color]); break; }
      const state = (cell * 4 + d) * 8 + color;
      if (seen.has(state)) { segments.push([sx, sy, x + 0.5, y + 0.5, color]); break; }
      seen.add(state);
      const tile = laid.get(cell);
      if (tile === undefined) free.add(cell);
      else {
        const kind = puzzle.tiles[tile]!, turn = bench.turn[tile]!;
        segments.push([sx, sy, x + 0.5, y + 0.5, color]);
        sx = x + 0.5; sy = y + 0.5;
        if (kind === 'mirror') d = reflect(d, turn);
        else if (kind === 'splitter') { spawn(x, y, d, color); d = reflect(d, turn); }
        else if (kind === 'prism') {
          // Red to the left of the ray, green straight on, blue to the right.
          const parts = ([[1, (d + 3) % 4], [2, d], [4, (d + 1) % 4]] as const).filter(([bit]) => color & bit);
          for (const [bit, way] of parts.slice(1)) spawn(x, y, way, bit);
          [color, d] = parts[0]!;
        } else {
          color &= Number(kind.slice(7));
          if (!color) break;
        }
      }
      x += DX[d]!; y += DY[d]!;
    }
  }
  return { out, segments, free, capped };
}

function read(puzzle: OpticsPuzzle, bench: Bench): Reading {
  const { out, capped } = trace(puzzle, bench);
  const rows = puzzle.sensors.map((sensor, at) => {
    const got = out.get(sensor.cell * 4 + sensor.direction) ?? 0;
    return { label: `Capteur ${at + 1}`, want: COLOR_WORDS[sensor.want]!, got: COLOR_WORDS[got]!, right: got === sensor.want, wantColor: COLOR_HEX[sensor.want]!, gotColor: COLOR_HEX[got]! };
  });
  return { rows, won: rows.every(row => row.right), ...(capped ? { note: `Trop de rayons : ${MAX_BRANCHES} branches au plus.` } : {}) };
}

const LEVELS = [
  { w: 4, h: 3, walls: 0, need: ['mirror'], extra: ['mirror'], sensors: 1 },
  { w: 5, h: 4, walls: 1, need: ['mirror', 'mirror'], extra: ['filter'], sensors: 1 },
  { w: 5, h: 4, walls: 2, need: ['mirror', 'mirror', 'filter'], extra: ['filter'], sensors: 1 },
  { w: 6, h: 4, walls: 2, need: ['splitter', 'mirror', 'filter'], extra: ['mirror'], sensors: 2 },
  { w: 6, h: 5, walls: 3, need: ['splitter', 'mirror', 'mirror', 'filter', 'filter'], extra: ['filter'], sensors: 2 },
  { w: 6, h: 5, walls: 3, need: ['prism', 'mirror', 'mirror', 'splitter', 'filter'], extra: ['mirror'], sensors: 3 },
] as const;

/** The table nothing else could be drawn for: one mirror sends the ray up. */
const plain = (): OpticsPuzzle => ({ w: 4, h: 3, walls: [], source: { cell: 4, direction: 0 }, sensors: [{ cell: 2, direction: 3, want: WHITE }],
  ...drawerOf([{ kind: 'mirror', at: 6, turn: 0 }, { kind: 'mirror' }]) });

function draw(level: number, seed: number): OpticsPuzzle {
  const spec = LEVELS[level]!, { w, h } = spec;
  const next = random(seed * 16 + level + 1);
  const named = (kind: string) => kind === 'filter' ? `filter-${1 + Math.floor(next() * 6)}` : kind;
  for (let attempt = 0; attempt < 300; attempt++) {
    const source = { cell: Math.floor(next() * h) * w, direction: 0 };
    const walls = new Set<number>();
    while (walls.size < spec.walls) {
      const cell = Math.floor(next() * w * h);
      if (cell !== source.cell) walls.add(cell);
    }
    const base = { w, h, walls: [...walls], source };
    // Each piece goes where light already passes: all of them are lit.
    const pieces: { kind: string; at: number; turn: number }[] = [];
    const lit = () => trace({ ...base, tiles: pieces.map(piece => piece.kind) }, { at: pieces.map(piece => piece.at), turn: pieces.map(piece => piece.turn), marks: [] });
    for (const kind of spec.need) {
      const cells = [...lit().free];
      if (!cells.length) break;
      pieces.push({ kind: named(kind), at: pick(cells, next), turn: Math.floor(next() * 2) });
    }
    if (pieces.length < spec.need.length) continue;
    const { out, capped } = lit();
    if (capped) continue;
    // Receivers where the pieces bring light, never where the bare ray goes; the first set of them that needs every piece.
    const bare = trace({ ...base, tiles: [] }, { at: [], turn: [], marks: [] }).out;
    const exits = [...out].filter(([key, color]) => bare.get(key) !== color).map(exit => ({ exit, order: next() })).sort((a, b) => a.order - b.order).map(({ exit }) => exit).slice(0, 6);
    const drawn = drawerOf([...pieces, ...spec.extra.map(kind => ({ kind: named(kind) }))]), { solution } = drawn;
    const sets: (typeof exits)[] = [];
    const choose = (from: number, set: typeof exits) => {
      if (set.length === spec.sensors) sets.push(set);
      else for (let at = from; at < exits.length; at++) choose(at + 1, [...set, exits[at]!]);
    };
    choose(0, []);
    for (const set of sets) {
      // Different colours when there are several receivers.
      if (spec.sensors > 1 && new Set(set.map(([, color]) => color)).size < 2) continue;
      const puzzle: OpticsPuzzle = { ...base, sensors: set.map(([key, want]) => ({ cell: key >> 2, direction: key & 3, want })), ...drawn };
      // Every piece serves: without it, a receiver is wrong.
      if (solution.at.every((slot, tile) => slot < 0 || !read(puzzle, { ...solution, at: solution.at.map((at, other) => other === tile ? -1 : at) }).won)) return puzzle;
    }
  }
  // A level down rather than nothing worth playing.
  return level ? draw(level - 1, seed + 1) : plain();
}

export const optics: TableRules<OpticsPuzzle> = {
  draw: kept(draw),
  slots: puzzle => puzzle.w * puzzle.h,
  turns: (puzzle, tile) => puzzle.tiles[tile] === 'mirror' || puzzle.tiles[tile] === 'splitter' ? 2 : 1,
  refusal: (puzzle, _bench, _tile, slot) => puzzle.walls.includes(slot) ? 'Un bloc occupe cette case.' : undefined,
  read,
};
