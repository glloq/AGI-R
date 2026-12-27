import { random } from '../grid-games';
import { kept, type Bench, type Puzzle, type Reading, type TableRules } from './bench';
import { DX, DY, reflect } from './light';

/*
 * Lot TABLES-1: the mirror box. Mirrors are hidden under a lid. The player shoots a ray from any
 * letter of the edge and sees where it comes out; on the twin board, the mirrors of the drawer
 * must send every ray to the same exit. Any arrangement that behaves like the box wins.
 */
export interface MirrorBoxPuzzle extends Puzzle {
  readonly w: number;
  readonly h: number;
  /** Where the ray of each entry comes out of the closed box. */
  readonly exits: readonly number[];
}
export const PORT_NAMES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const portCount = (w: number, h: number) => 2 * (w + h);

/** Entry `p`, clockwise from the top left: the cell the ray enters, and its direction. */
export function port(w: number, h: number, p: number): { cell: number; direction: number } {
  if (p < w) return { cell: p, direction: 1 };
  if (p < w + h) return { cell: (p - w) * w + w - 1, direction: 2 };
  if (p < 2 * w + h) return { cell: (h - 1) * w + (w - 1 - (p - w - h)), direction: 3 };
  return { cell: (h - 1 - (p - 2 * w - h)) * w, direction: 0 };
}

/** The ray shot from an entry: its exit, and its way through the cell centres. */
export function ray(w: number, h: number, mirrors: ReadonlyMap<number, number>, p: number) {
  const start = port(w, h, p);
  let x = start.cell % w, y = Math.floor(start.cell / w), d = start.direction;
  const points: [number, number][] = [[x + 0.5 - DX[d]! * 0.75, y + 0.5 - DY[d]! * 0.75]];
  while (x >= 0 && y >= 0 && x < w && y < h) {
    const turn = mirrors.get(y * w + x);
    if (turn !== undefined) {
      points.push([x + 0.5, y + 0.5]);
      d = reflect(d, turn);
    }
    x += DX[d]!; y += DY[d]!;
  }
  points.push([x + 0.5 - DX[d]! * 0.25, y + 0.5 - DY[d]! * 0.25]);
  const col = x - DX[d]!, row = y - DY[d]!;
  return { exit: d === 3 ? col : d === 0 ? w + row : d === 1 ? w + h + (w - 1 - col) : 2 * w + h + (h - 1 - row), points };
}
export const exitsOf = (w: number, h: number, mirrors: ReadonlyMap<number, number>) => Array.from({ length: portCount(w, h) }, (_, p) => ray(w, h, mirrors, p).exit);
/** The mirrors a bench lays: cell → turn. */
export const mirrorsOf = (bench: Bench) => new Map(bench.at.flatMap((slot, tile) => slot < 0 ? [] : [[slot, bench.turn[tile]!] as const]));

function read(puzzle: MirrorBoxPuzzle, bench: Bench): Reading {
  const got = exitsOf(puzzle.w, puzzle.h, mirrorsOf(bench));
  // A ray and its way back are one line.
  const shot = [...new Set(bench.marks.map(mark => Math.min(mark, puzzle.exits[mark]!)))];
  const rows = shot.map(entry => ({ label: `${PORT_NAMES[entry]} →`, want: PORT_NAMES[puzzle.exits[entry]!]!, got: PORT_NAMES[got[entry]!]!, right: got[entry] === puzzle.exits[entry] }));
  const won = got.every((exit, entry) => exit === puzzle.exits[entry]);
  return { rows, won, ...(won ? {} : !rows.length ? { note: 'Tirez un rayon : choisissez une lettre au bord de la boîte.' }
    : rows.every(row => row.right) ? { note: 'Ces rayons concordent, mais la boîte fait encore autre chose : tirez-en d’autres.' } : {}) };
}

const LEVELS = [{ w: 3, h: 3, mirrors: 1 }, { w: 4, h: 3, mirrors: 2 }, { w: 4, h: 4, mirrors: 3 }, { w: 5, h: 4, mirrors: 4 }, { w: 5, h: 5, mirrors: 5 }, { w: 6, h: 5, mirrors: 6 }] as const;

function draw(level: number, seed: number): MirrorBoxPuzzle {
  const { w, h, mirrors: count } = LEVELS[level]!;
  const next = random(seed * 16 + level + 1);
  for (let attempt = 0; ; attempt++) {
    const hidden = new Map<number, number>();
    while (hidden.size < count) hidden.set(Math.floor(next() * w * h), Math.floor(next() * 2));
    const exits = exitsOf(w, h, hidden);
    // Every mirror shows: without it, a ray comes out elsewhere. After many draws, any box will do.
    const shows = [...hidden.keys()].every(cell => exitsOf(w, h, new Map([...hidden].filter(([other]) => other !== cell))).some((exit, entry) => exit !== exits[entry]));
    if (!shows && attempt < 60) continue;
    const cells = [...hidden];
    // One mirror too many in the drawer: the box does not say how many it hides.
    return { w, h, exits, tiles: Array.from({ length: count + 1 }, () => 'mirror'),
      solution: { at: [...cells.map(([cell]) => cell), -1], turn: [...cells.map(([, turn]) => turn), 0], marks: [] } };
  }
}

export const mirrorBox: TableRules<MirrorBoxPuzzle> = {
  draw: kept(draw),
  slots: puzzle => puzzle.w * puzzle.h,
  turns: () => 2,
  read,
};
