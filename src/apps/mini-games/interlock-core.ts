/** INTERLOCK: quarter-turn plates on fixed pivots. All lengths are integer board cells.
 * No scene, Canvas, physics, randomness or global state in the geometry/solver.
 * The 24-bit state stores the angle (0..3) of each of the 12 plates.
 */
export const INTERLOCK_WIDTH = 9;
export const INTERLOCK_HEIGHT = 7;
export const INTERLOCK_AXES = 12;
const W = INTERLOCK_WIDTH, H = INTERLOCK_HEIGHT, N = INTERLOCK_AXES;
export const INTERLOCK_LABELS = 'ABCDEFGHIJKL';
export type Cell = readonly [x: number, y: number];
export type Direction = -1 | 1;
export interface InterlockPiece { readonly x: number; readonly y: number; readonly shape: readonly Cell[] }
export interface InterlockSpec {
  readonly name: string;
  readonly shapes: readonly number[];
  readonly target: number;
  readonly start: number;
  readonly optimum: number;
  readonly states: number;
}
const SHAPES: readonly (readonly Cell[])[] = [
  [[0, 0], [1, 0]],
  [[0, 0], [1, 0], [0, 1]],
  [[0, 0], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [1, 1], [0, 1]],
  [[0, 0], [1, 0], [-1, 0], [0, 1]],
  [[0, 0], [1, 0], [1, 1], [1, -1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [0, 1], [-1, 1]],
];
export const INTERLOCK_SPECS: readonly InterlockSpec[] = [
  { name: 'Pressage', shapes: [5, 0, 8, 0, 5, 8, 6, 6, 5, 3, 0, 7], target: 11025516, start: 12767958, optimum: 28, states: 1352 },
  { name: 'Dégagement', shapes: [3, 2, 3, 8, 0, 6, 0, 4, 7, 3, 2, 7], target: 9896773, start: 10234211, optimum: 32, states: 6808 },
  { name: 'Interférence', shapes: [8, 6, 3, 3, 4, 4, 4, 7, 6, 8, 6, 8], target: 13408540, start: 13408572, optimum: 44, states: 877 },
];
/** All starts were selected by shortest-path distance from an exact coverage, not by random moves.
 * Six existing arcade sizes, without new schema fields. The seed picks one certified start.
 */
export const INTERLOCK_LEVELS = [
  { board: 0, optimum: 8, starts: [11157230, 10829550, 10043118, 10174190, 10108590, 10826414, 10567342, 9780910, 10108462, 10826286, 10567214, 9780782, 10564206, 9777774, 10632814, 10501742] },
  { board: 0, optimum: 14, starts: [10433262, 10498285, 10495470, 10501356, 10501353, 9449647, 10236078, 10544558, 9452716, 9449519, 9449517, 10495262, 10237230, 9452585, 10498149, 10495346] },
  { board: 0, optimum: 20, starts: [10236135, 10236902, 13685214, 14733534, 14930670, 9646758, 12625246, 13685678, 14865070, 9646630, 14734630, 13685278, 14733326, 13750830, 14864942, 10433126] },
  { board: 0, optimum: 28, starts: [12767958, 12964566] },
  { board: 1, optimum: 32, starts: [10234211, 11021647, 10226019, 11013455, 9961807, 9961799] },
  { board: 2, optimum: 44, starts: [13408572, 5609788] },
] as const;
export const angleOf = (state: number, axis: number) => (state >>> (2 * axis)) & 3;
export const cellOf = (x: number, y: number) => x + y * W;
const inside = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H;
export function rotateCell([x, y]: Cell, quarterTurns: number): Cell {
  for (let r = 0; r < (quarterTurns & 3); r++) [x, y] = [-y, x];
  return [x, y];
}
export interface Obstruction {
  readonly blockers: readonly number[];
  readonly hits: readonly Cell[];
  readonly edge: boolean;
  readonly angle: number;
}
export interface InterlockBoard {
  readonly spec: InterlockSpec;
  readonly pieces: readonly InterlockPiece[];
  readonly cells: readonly (readonly (readonly Cell[])[])[];
  readonly target: ReadonlySet<number>;
  /** Legal destination without overlaps; -1 if a plate or frame blocks the operation. */
  move(state: number, axis: number, direction: Direction): number;
  occupancy(state: number): Int8Array;
  covered(state: number): number;
  won(state: number): boolean;
  validState(state: number): boolean;
  obstruction(state: number, axis: number, direction: Direction): Obstruction;
}
const boards = new Map<number, InterlockBoard>();

export function interlockBoard(index: number): InterlockBoard {
  const cached = boards.get(index);
  if (cached) return cached;
  const spec = INTERLOCK_SPECS[index];
  if (!spec) throw new RangeError('Unknown INTERLOCK board');
  const pieces = spec.shapes.map((shape, i) => ({ x: 1 + 2 * (i % 4), y: 1 + 2 * Math.floor(i / 4), shape: SHAPES[shape]! }));
  const cells = pieces.map(piece => Array.from({ length: 4 }, (_, r) => piece.shape.map(c => {
    const [x, y] = rotateCell(c, r);
    return [x + piece.x, y + piece.y] as Cell;
  })));
  const ids = cells.map(angles => angles.map(points => points.map(([x, y]) => cellOf(x, y))));
  const legal = cells.map((angles, i) => angles.map(points => points.every(([x, y]) => inside(x, y) && !pieces.some((p, j) => i !== j && p.x === x && p.y === y))));
  // Compatibility is independent of the current state: for each pair and own angle,
  // a four-bit mask lists the other angles that occupy an identical cell.
  const neighbors: { axis: number; masks: number[] }[][] = Array.from({ length: N }, () => []);
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const a = [0, 0, 0, 0], b = [0, 0, 0, 0];
    let touches = false;
    for (let r = 0; r < 4; r++) for (let s = 0; s < 4; s++) {
      if (!legal[i]![r] || !legal[j]![s]) continue;
      if (ids[i]![r]!.some(p => ids[j]![s]!.includes(p))) {
        a[r] = a[r]! | (1 << s);
        b[s] = b[s]! | (1 << r);
        touches = true;
      }
    }
    if (touches) {
      neighbors[i]!.push({ axis: j, masks: a });
      neighbors[j]!.push({ axis: i, masks: b });
    }
  }
  const occupancy = (state: number) => {
    const owner = new Int8Array(W * H).fill(-1);
    for (let i = 0; i < N; i++) for (const p of ids[i]![angleOf(state, i)]!) owner[p] = i;
    return owner;
  };
  const target = new Set<number>();
  occupancy(spec.target).forEach((owner, cell) => { if (owner >= 0) target.add(cell); });
  const covered = (state: number) => {
    const owner = occupancy(state);
    let count = 0;
    for (const p of target) if (owner[p]! >= 0) count++;
    return count;
  };
  const validState = (state: number) => {
    if (!Number.isInteger(state) || state < 0 || state >= 4 ** N) return false;
    const used = new Set<number>();
    for (let i = 0; i < N; i++) {
      const r = angleOf(state, i);
      if (!legal[i]![r]) return false;
      for (const p of ids[i]![r]!) {
        if (used.has(p)) return false;
        used.add(p);
      }
    }
    return true;
  };
  const board: InterlockBoard = {
    spec, pieces, cells, target, occupancy, covered, validState,
    won: state => validState(state) && covered(state) === target.size,
    move(state, axis, direction) {
      if (!Number.isInteger(axis) || axis < 0 || axis >= N || (direction !== 1 && direction !== -1)) return -1;
      const r = (angleOf(state, axis) + direction + 4) & 3;
      if (!legal[axis]![r]) return -1;
      for (const { axis: other, masks } of neighbors[axis]!) if (masks[r]! & (1 << angleOf(state, other))) return -1;
      return (state & ~(3 << (2 * axis))) | (r << (2 * axis));
    },
    obstruction(state, axis, direction) {
      const r = (angleOf(state, axis) + direction + 4) & 3, owner = occupancy(state), blockers = new Set<number>(), hits: Cell[] = [];
      let edge = false;
      for (const [x, y] of cells[axis]![r]!) {
        if (!inside(x, y)) { edge = true; continue; }
        const j = owner[cellOf(x, y)]!;
        if (j >= 0 && j !== axis) { blockers.add(j); hits.push([x, y]); }
      }
      return { blockers: [...blockers], hits, edge, angle: r };
    },
  };
  if (!validState(spec.target) || !validState(spec.start)) throw new Error('Invalid authored INTERLOCK board');
  boards.set(index, board);
  return board;
}

export const interlockStart = (level: number, seed: number) => {
  const preset = INTERLOCK_LEVELS[Math.max(0, Math.min(5, Math.round(level) + 1))]!;
  return { board: interlockBoard(preset.board), state: preset.starts[(seed >>> 0) % preset.starts.length]!, optimum: preset.optimum };
};
export interface InterlockSolution {
  readonly distances: ReadonlyMap<number, number>;
  readonly goals: readonly number[];
  hint(state: number): readonly [axis: number, direction: Direction] | undefined;
}
const solutions = new WeakMap<InterlockBoard, InterlockSolution>();
function breadthFirst(board: InterlockBoard, starts: readonly number[], admissible: (state: number) => boolean = () => true) {
  const distances = new Map(starts.map(state => [state, 0])), queue = [...starts];
  for (let head = 0; head < queue.length; head++) {
    const state = queue[head]!, distance = distances.get(state)!;
    for (let i = 0; i < N; i++) for (const dir of [-1, 1] as const) {
      const next = board.move(state, i, dir);
      if (next < 0 || distances.has(next) || !admissible(next)) continue;
      distances.set(next, distance + 1);
      queue.push(next);
    }
  }
  return distances;
}
/** Full proof over the connected component of the authored target. The two directions
 * are inverse actions, so an accessible state cannot turn into an unreachable dead end.
 * The search is lazy: ordinary draws and moves do not run it. */
export function solveInterlock(board: InterlockBoard): InterlockSolution {
  const cached = solutions.get(board);
  if (cached) return cached;
  const component = breadthFirst(board, [board.spec.target]);
  const goals = [...component.keys()].filter(board.won);
  const distances = breadthFirst(board, goals);
  const solution: InterlockSolution = {
    distances, goals,
    hint(state) {
      const d = distances.get(state);
      if (d === undefined || d === 0) return undefined;
      for (let i = 0; i < N; i++) for (const dir of [-1, 1] as const) {
        const next = board.move(state, i, dir);
        if (next >= 0 && distances.get(next) === d - 1) return [i, dir];
      }
      return undefined;
    },
  };
  solutions.set(board, solution);
  return solution;
}
/** Diagnostic for level design: can the target be reached without ever dropping below a given coverage? */
export function canSolveAboveCoverage(board: InterlockBoard, start: number, minimum: number): boolean {
  if (board.covered(start) < minimum) return false;
  return [...breadthFirst(board, [start], state => board.covered(state) >= minimum).keys()].some(board.won);
}
