import type { Entity } from '../content/room';
import { BASE_FLOOR, isSlope, rampTop, STEP_HEIGHT } from './terrain';
import type { MeshRegistry } from './mesh-registry';

type Position = [number, number, number];

/** The body that looks for its way: where it is, how wide and tall, and the drop it accepts (m). */
export interface Walker {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly feet: number;
  readonly half: number;
  readonly tall: number;
  readonly drop: number;
  /** How far past the edge of what carries it its middle may go (m); absent: its half width. */
  readonly hold?: number | undefined;
  /** It leaves the slopes to its owner (ROBOTS-7): above the ground, they carry it only where they are at its feet. */
  readonly wheels?: true | undefined;
  /** Something else in the way that is no body of the room: R-01 (x, z, half width, half depth). */
  readonly avoid?: readonly [number, number, number, number] | undefined;
}

export interface FoundPath {
  /** The corners to go through, x then z, the last one as near the target as it gets. */
  readonly points: readonly (readonly [number, number])[];
  /** Whether it leads to the target, or only nearer to it. */
  readonly full: boolean;
  /** Metres nearer to the target than now, as the crow flies. */
  readonly gain: number;
}

/** Cells of 20 cm over 6.4 m on each side: a room, and the way round what stands in it. `WIDE`: twice as far, for a robot sent there. */
const CELL = 0.2;
const REACH = 32;
export const WIDE = 64;
/** An end this near the target counts as reached: R-01 is wider than that. */
const NEAR = 0.5;
const EDGE = 1e-3;

/**
 * The way round walls, crates and holes on one level (SLIME-3, docs/147): A* over the cells
 * round the walker, then the corners of the way only. What blocks a cell is what blocks a step of
 * the slime (`Slimes.free`), read once per search as boxes grown by its half width. Ramps are left
 * to its steering: a search never leaves the level of its feet. One owner reuses the arrays.
 */
export class SlimePaths {
  private readonly side: number;
  private readonly shut: Uint8Array;
  private readonly held: Uint8Array;
  private readonly cost: Float32Array;
  private readonly from: Int32Array;
  private readonly rank: Float32Array;
  private readonly heap: number[] = [];
  /** Boxes a straight line must not cross: x0, x1, z0, z1. */
  private readonly walls: number[] = [];
  private x0 = 0;
  private z0 = 0;
  private ledges = false;

  constructor(private readonly layers: MeshRegistry, private readonly holes: readonly Entity[], private readonly locate: (entity: Entity) => Position, private readonly reach = REACH) {
    const count = (this.side = 2 * reach + 1) ** 2;
    this.shut = new Uint8Array(count);
    this.held = new Uint8Array(count);
    this.cost = new Float32Array(count);
    this.from = new Int32Array(count);
    this.rank = new Float32Array(count);
  }

  private begin(walker: Walker) {
    this.x0 = walker.x - this.reach * CELL;
    this.z0 = walker.z - this.reach * CELL;
    this.read(walker);
    return this.reach * this.side + this.reach;
  }

  /** Every place it can go to on its level, for `reaches` to tell. */
  flood(walker: Walker) { this.search(this.begin(walker), undefined, 0); }
  /** Whether the last flood came to (x, z), or `loose`, near enough. */
  reaches(x: number, z: number, loose = false): boolean {
    const { side, cost } = this, column = Math.round((x - this.x0) / CELL), row = Math.round((z - this.z0) / CELL), wide = loose ? 2 : 0;
    for (let cz = Math.max(0, row - wide); cz <= Math.min(side - 1, row + wide); cz++) for (let cx = Math.max(0, column - wide); cx <= Math.min(side - 1, column + wide); cx++) {
      const cell = cz * side + cx;
      if (cost[cell]! < Infinity && (!loose || Math.hypot(this.xOf(cell) - x, this.zOf(cell) - z) <= NEAR)) return true;
    }
    return false;
  }

  find(walker: Walker, x: number, z: number): FoundPath | undefined {
    const start = this.begin(walker);
    const end = this.search(start, x, z);
    const gap = (cell: number) => Math.hypot(this.xOf(cell) - x, this.zOf(cell) - z);
    const gain = gap(start) - gap(end);
    if (end === start) return undefined;
    const cells = [end];
    for (let cell = end; cell !== start; cells.push(cell)) cell = this.from[cell]!;
    cells.reverse();
    const full = gap(end) <= NEAR;
    const points: [number, number][] = [];
    let here = 0;
    while (here < cells.length - 1) {
      let next = cells.length - 1;
      while (next > here + 1 && !this.straight(cells[here]!, cells[next]!)) next--;
      points.push([this.xOf(cells[next]!), this.zOf(cells[next]!)]);
      here = next;
    }
    return { points, full, gain };
  }

  private xOf(cell: number) { return this.x0 + (cell % this.side) * CELL; }
  private zOf(cell: number) { return this.z0 + Math.floor(cell / this.side) * CELL; }

  /** Marks the cells whose centre lies strictly inside a box. */
  private mark(into: Uint8Array, x: number, z: number, width: number, depth: number) {
    const SIDE = this.side;
    const a = Math.max(0, Math.ceil((x - width - this.x0) / CELL + 1e-6)), b = Math.min(SIDE - 1, Math.floor((x + width - this.x0) / CELL - 1e-6));
    const c = Math.max(0, Math.ceil((z - depth - this.z0) / CELL + 1e-6)), d = Math.min(SIDE - 1, Math.floor((z + depth - this.z0) / CELL - 1e-6));
    if (a > b) return;
    for (let row = c; row <= d; row++) into.fill(1, row * SIDE + a, row * SIDE + b + 1);
  }
  private wall(walker: Walker, x: number, z: number, width: number, depth: number) {
    // What it already stands in (a crate pushed onto it) does not lock it in.
    if (Math.abs(walker.x - x) < width - EDGE && Math.abs(walker.z - z) < depth - EDGE) return;
    this.mark(this.shut, x, z, width, depth);
    this.walls.push(x - width + EDGE, x + width - EDGE, z - depth + EDGE, z + depth - EDGE);
  }

  private read(walker: Walker) {
    const { layers, locate, shut, held, side: SIDE } = this;
    const { feet, half } = walker;
    shut.fill(0);
    this.walls.length = 0;
    const far = this.reach * CELL;
    for (const body of layers.robot) {
      // Another slime moves on: waiting for it leaves R-01 a way out of a corner.
      if (body.id === walker.id || body.slime) continue;
      const at = locate(body), size = body.size;
      if (at[1] - size[1] / 2 >= feet + walker.tall || at[1] + size[1] / 2 <= feet + STEP_HEIGHT + 1e-9) continue;
      if (Math.abs(at[0] - walker.x) > far + size[0] / 2 + half || Math.abs(at[2] - walker.z) > far + size[2] / 2 + half) continue;
      this.wall(walker, at[0], at[2], half + size[0] / 2, half + size[2] / 2);
    }
    if (walker.avoid) this.wall(walker, walker.avoid[0], walker.avoid[1], half + walker.avoid[2], half + walker.avoid[3]);
    for (const hole of this.holes) {
      if (Math.abs(hole.position[1] - feet) < 1) this.wall(walker, hole.position[0], hole.position[2], half + hole.size[0] / 2, half + hole.size[2] / 2);
    }
    for (const slope of layers.slopes) {
      const at = locate(slope);
      const a = Math.max(0, Math.ceil((at[0] - slope.size[0] / 2 - half - this.x0) / CELL)), b = Math.min(SIDE - 1, Math.floor((at[0] + slope.size[0] / 2 + half - this.x0) / CELL));
      const c = Math.max(0, Math.ceil((at[2] - slope.size[2] / 2 - half - this.z0) / CELL)), d = Math.min(SIDE - 1, Math.floor((at[2] + slope.size[2] / 2 + half - this.z0) / CELL));
      const one = [slope];
      for (let row = c; row <= d; row++) for (let column = a; column <= b; column++) {
        if (rampTop(one, locate, this.x0 + column * CELL, this.z0 + row * CELL, half, feet, feet + walker.tall) > feet + STEP_HEIGHT + 1e-9) shut[row * SIDE + column] = 1;
      }
    }
    // Above the base floor, only what carries it is walkable.
    this.ledges = BASE_FLOOR < feet - walker.drop;
    if (!this.ledges) return;
    held.fill(0);
    const past = walker.hold ?? half;
    for (const body of layers.ground) {
      if (body.id === walker.id) continue;
      const at = locate(body), top = at[1] + body.size[1] / 2;
      if (isSlope(body) && walker.wheels) {
        // Where its surface is a step from its feet, and nowhere else.
        this.slope(body, at, walker);
        continue;
      }
      if (isSlope(body) || (top >= feet - walker.drop && top <= feet + STEP_HEIGHT + 1e-9)) this.mark(held, at[0], at[2], past + body.size[0] / 2, past + body.size[2] / 2);
    }
  }

  private slope(body: Entity, at: Position, { feet, drop }: Walker) {
    const { side, held } = this, one = [body], here = () => at;
    const a = Math.max(0, Math.ceil((at[0] - body.size[0] / 2 - this.x0) / CELL)), b = Math.min(side - 1, Math.floor((at[0] + body.size[0] / 2 - this.x0) / CELL));
    const c = Math.max(0, Math.ceil((at[2] - body.size[2] / 2 - this.z0) / CELL)), d = Math.min(side - 1, Math.floor((at[2] + body.size[2] / 2 - this.z0) / CELL));
    for (let row = c; row <= d; row++) for (let column = a; column <= b; column++) {
      const top = rampTop(one, here, this.x0 + column * CELL, this.z0 + row * CELL, 0);
      if (top >= feet - drop && top <= feet + STEP_HEIGHT + 1e-9) held[row * side + column] = 1;
    }
  }

  private open(cell: number) {
    return this.shut[cell] === 0 && (!this.ledges || this.held[cell] === 1);
  }

  /** The cell of the target, or the reachable one nearest to it; without a target, all of them are gone to. */
  private search(start: number, x: number | undefined, z: number) {
    const { cost, from, rank, heap, side: SIDE } = this, all = x === undefined;
    x ??= this.x0;
    const column = Math.max(0, Math.min(SIDE - 1, Math.round((x - this.x0) / CELL))), row = Math.max(0, Math.min(SIDE - 1, Math.round((z - this.z0) / CELL)));
    const goal = all ? -1 : row * SIDE + column;
    const guess = (cell: number) => {
      if (all) return 0;
      const a = Math.abs(cell % SIDE - column), b = Math.abs(Math.floor(cell / SIDE) - row);
      return Math.max(a, b) + (Math.SQRT2 - 1) * Math.min(a, b);
    };
    cost.fill(Infinity);
    cost[start] = 0;
    rank[start] = guess(start);
    heap.length = 0;
    this.push(start);
    let best = start, least = guess(start);
    while (heap.length) {
      const cell = this.pop();
      if (cell === goal) return goal;
      const reached = cost[cell]!;
      const left = guess(cell);
      if (left < least - 1e-6) { least = left; best = cell; }
      const cx = cell % SIDE, cz = Math.floor(cell / SIDE);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || cx + dx < 0 || cx + dx >= SIDE || cz + dz < 0 || cz + dz >= SIDE) continue;
        const next = cell + dz * SIDE + dx;
        if (!this.open(next) || (dx && dz && (!this.open(cell + dx) || !this.open(cell + dz * SIDE)))) continue;
        const total = reached + (dx && dz ? Math.SQRT2 : 1);
        if (!(total < cost[next]! - 1e-6)) continue;
        cost[next] = total;
        from[next] = cell;
        rank[next] = total + guess(next);
        this.push(next);
      }
    }
    return best;
  }

  private push(cell: number) {
    const { heap, rank } = this;
    let index = heap.push(cell) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (rank[heap[parent]!]! <= rank[cell]!) break;
      heap[index] = heap[parent]!;
      index = parent;
    }
    heap[index] = cell;
  }
  private pop() {
    const { heap, rank } = this;
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length) {
      let index = 0;
      for (;;) {
        let child = 2 * index + 1;
        if (child >= heap.length) break;
        if (child + 1 < heap.length && rank[heap[child + 1]!]! < rank[heap[child]!]!) child++;
        if (rank[heap[child]!]! >= rank[last]!) break;
        heap[index] = heap[child]!;
        index = child;
      }
      heap[index] = last;
    }
    return top;
  }

  /** Whether the straight line between two cells crosses nothing and stays on its ground. */
  private straight(a: number, b: number) {
    const SIDE = this.side;
    const ax = this.xOf(a), az = this.zOf(a), dx = this.xOf(b) - ax, dz = this.zOf(b) - az;
    const { walls } = this;
    for (let i = 0; i < walls.length; i += 4) {
      let low = 0, high = 1;
      for (const [at, by, from, to] of [[ax, dx, walls[i]!, walls[i + 1]!], [az, dz, walls[i + 2]!, walls[i + 3]!]] as const) {
        if (Math.abs(by) < 1e-9) { if (at <= from || at >= to) { high = -1; break; } continue; }
        const p = (from - at) / by, q = (to - at) / by;
        low = Math.max(low, Math.min(p, q));
        high = Math.min(high, Math.max(p, q));
      }
      if (low < high) return false;
    }
    const steps = Math.ceil(Math.hypot(dx, dz) / (CELL / 2));
    for (let i = 1; i < steps; i++) {
      const cell = Math.round((az + dz * i / steps - this.z0) / CELL) * SIDE + Math.round((ax + dx * i / steps - this.x0) / CELL);
      if (this.ledges && !this.held[cell]) return false;
      if (this.layers.slopes.length && this.shut[cell]) return false;
    }
    return true;
  }
}
