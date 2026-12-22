import type { Entity } from './room';

/**
 * The air of a level (docs/157): space cut by the faces of its opaque boxes, then filled from where
 * R-01 or a camera may be. What touches that air may be seen, heard at hand or reached; what lies
 * only in the rest is behind closed walls. Exact: the grid follows the boxes themselves, so any slit
 * wider than `JOIN` lets the air through. Pure; the game never imports it.
 */
export type Vec3 = readonly [number, number, number];
export interface Box { readonly min: Vec3; readonly max: Vec3 }

export const boxOf = (entity: Pick<Entity, 'position' | 'size'>, margin = 0): Box => ({
  min: entity.position.map((centre, axis) => centre - entity.size[axis]! / 2 - margin) as unknown as Vec3,
  max: entity.position.map((centre, axis) => centre + entity.size[axis]! / 2 + margin) as unknown as Vec3,
});

/** Two faces closer than this are one (m): the joints of walls computed apart. */
const JOIN = 0.003;
const EPS = 1e-6;
export const overlap = (a: Box, b: Box) => a.min.every((low, axis) => low < b.max[axis]! - EPS && b.min[axis]! < a.max[axis]! - EPS);
/** Beyond this the level is not analysed (and nothing is said to be sealed). */
const MAX_CELLS = 12_000_000;

/** Index of the last line at or before `value`. */
function below(lines: readonly number[], value: number) {
  let [low, high] = [0, lines.length - 1];
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (lines[middle]! <= value) low = middle; else high = middle - 1;
  }
  return low;
}

export class Air {
  private readonly lines: readonly (readonly number[])[];
  private readonly n: readonly [number, number, number];
  /** 0: air not reached, 1: opaque, 2: reached. */
  private readonly cells: Uint8Array;
  private readonly queue: Int32Array;

  /** Undefined when the level is too intricate to be cut. `around`: everything that must be inside the grid. */
  static of(solids: readonly Box[], around: readonly Box[]): Air | undefined {
    const lines = [0, 1, 2].map(axis => {
      const all = [...solids, ...around];
      const low = Math.min(...all.map(box => box.min[axis]!)) - 1;
      const high = Math.max(...all.map(box => box.max[axis]!)) + 1;
      const faces = [low, ...solids.flatMap(box => [box.min[axis]!, box.max[axis]!]), high].sort((a, b) => a - b);
      const kept: number[] = [];
      for (const face of faces) if (!kept.length || face - kept.at(-1)! > JOIN) kept.push(face);
      return kept;
    });
    const count = lines.reduce((product, line) => product * (line.length - 1), 1);
    return count > MAX_CELLS ? undefined : new Air(lines, count, solids);
  }

  private constructor(lines: readonly (readonly number[])[], count: number, solids: readonly Box[]) {
    this.lines = lines;
    this.n = [lines[0]!.length - 1, lines[1]!.length - 1, lines[2]!.length - 1];
    this.cells = new Uint8Array(count);
    this.queue = new Int32Array(count);
    for (const box of solids) {
      // Faces were merged within JOIN: the nearest line is the box's own.
      const from = [0, 1, 2].map(axis => below(lines[axis]!, box.min[axis]! + EPS));
      const to = [0, 1, 2].map(axis => below(lines[axis]!, box.max[axis]! + EPS));
      this.each(from, to, cell => { this.cells[cell] = 1; });
    }
  }

  private index(x: number, y: number, z: number) { return (x * this.n[1] + y) * this.n[2] + z; }

  private each(from: readonly number[], to: readonly number[], visit: (cell: number) => void) {
    for (let x = from[0]!; x < to[0]!; x++) for (let y = from[1]!; y < to[1]!; y++) for (let z = from[2]!; z < to[2]!; z++) visit(this.index(x, y, z));
  }

  /** The cells a box overlaps. */
  private over(box: Box, visit: (cell: number) => void) {
    const from = [0, 1, 2].map(axis => Math.min(this.n[axis]! - 1, below(this.lines[axis]!, box.min[axis]!)));
    const to = [0, 1, 2].map(axis => Math.min(this.n[axis]!, below(this.lines[axis]!, box.max[axis]! - EPS) + 1));
    this.each(from, to, visit);
  }

  /** Fills the air from these boxes, through everything that is not opaque. */
  fill(seeds: readonly Box[]) {
    const [, ny, nz] = this.n;
    const { cells, queue } = this;
    const line = ny * nz;
    let [head, tail] = [0, 0];
    const push = (cell: number) => { if (cells[cell] === 0) { cells[cell] = 2; queue[tail++] = cell; } };
    for (const seed of seeds) this.over(seed, push);
    while (head < tail) {
      const cell = queue[head++]!;
      const z = cell % nz;
      const y = Math.floor(cell / nz) % ny;
      if (z > 0) push(cell - 1);
      if (z < nz - 1) push(cell + 1);
      if (y > 0) push(cell - nz);
      if (y < ny - 1) push(cell + nz);
      if (cell >= line) push(cell - line);
      if (cell < cells.length - line) push(cell + line);
    }
  }

  /** Whether the box touches air that was filled. */
  touches(box: Box): boolean { return this.meets(box, 2); }

  /** Whether the box touches air that was not: false for what is buried in a wall. */
  touchesClosed(box: Box): boolean { return this.meets(box, 0); }

  private meets(box: Box, state: number) {
    let found = false;
    this.over(box, cell => { if (this.cells[cell] === state) found = true; });
    return found;
  }

  /** The closed volume that holds these boxes, as its own air: what shares it, `holds` tells. */
  pocket(seeds: readonly Box[]): { holds(box: Box): boolean } {
    const inside = new Set<number>();
    const list: number[] = [];
    const push = (cell: number) => { if (this.cells[cell] === 0 && !inside.has(cell)) { inside.add(cell); list.push(cell); } };
    for (const seed of seeds) this.over(seed, push);
    const [, ny, nz] = this.n;
    const line = ny * nz;
    for (let at = 0; at < list.length; at++) {
      const cell = list[at]!;
      const z = cell % nz;
      const y = Math.floor(cell / nz) % ny;
      if (z > 0) push(cell - 1);
      if (z < nz - 1) push(cell + 1);
      if (y > 0) push(cell - nz);
      if (y < ny - 1) push(cell + nz);
      if (cell >= line) push(cell - line);
      if (cell < this.cells.length - line) push(cell + line);
    }
    return { holds: box => { let found = false; this.over(box, cell => { if (inside.has(cell)) found = true; }); return found; } };
  }
}
