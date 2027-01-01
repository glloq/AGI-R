import { collisionBodies, type TurnedBox, type TurnedCell } from '../../content/collision-bodies';
import type { TurnedObstacles } from '../../content/animation/turning';
import type { Entity } from '../../content/room';
import type { PushBlocks } from '../push-blocks';

/**
 * Obstacles that turn with their picture (docs/224, ADR 0296). Every box of a turned solid is held
 * twice: exactly (`TurnedBox`, a box at any angle), which R-01 and the crates are tested against,
 * and as a few upright boxes that cover it (`TurnedCell`), the bodies every other test already
 * knows: ground, sight lines, camera, beams, slimes. At a quarter turn one cell is the box itself.
 */
type Vec3 = [number, number, number];
/** A turn (three rows of three) then a shift. */
type Affine = Float64Array;

type Locate = (entity: Entity) => Vec3;

const RADIANS = Math.PI / 180;
/** Width of the slices that cover a leaning box (m), and their largest number. */
const SLICE = 0.12, MOST = 24, TRIED = 5;
/** Where the cells a box does not need wait. */
const AWAY = -1000;
/** Least upright part of the normal of a face that is ground: 55 degrees. On bare concrete R-01 slides down from 45. */
const WALKABLE = 0.574;
/** Gap left between a crate and what pushed it, and how much deeper than its own move a solid may push it (m). */
const GAP = 1e-4, GIVE = 0.01;
/** A crate this close to a face stands on it (m). */
const RESTS = 0.01;

const identity = (out: Affine = new Float64Array(12)) => { out.fill(0); out[0] = out[4] = out[8] = 1; return out; };

/** out = a then b seen from outside: out(p) = a(b(p)). `out` may not be `a` nor `b`. */
function multiply(a: Affine, b: Affine, out: Affine) {
  for (let row = 0; row < 3; row++) {
    const x = a[row * 3]!, y = a[row * 3 + 1]!, z = a[row * 3 + 2]!;
    for (let column = 0; column < 3; column++) out[row * 3 + column] = x * b[column]! + y * b[3 + column]! + z * b[6 + column]!;
    out[9 + row] = x * b[9]! + y * b[10]! + z * b[11]! + a[9 + row]!;
  }
  return out;
}

export const apply = (m: Affine, [x, y, z]: Readonly<Vec3>): Vec3 =>
  [0, 3, 6].map((row, k) => m[row]! * x + m[row + 1]! * y + m[row + 2]! * z + m[9 + k]!) as Vec3;

/** The turn of Three.js Euler angles in XYZ order (degrees), about `centre`, moved by `offset`. */
export function turnAbout(centre: Readonly<Vec3>, offset: Readonly<Vec3>, turn: Readonly<Vec3>, out: Affine) {
  const a = Math.cos(turn[0] * RADIANS), b = Math.sin(turn[0] * RADIANS);
  const c = Math.cos(turn[1] * RADIANS), d = Math.sin(turn[1] * RADIANS);
  const e = Math.cos(turn[2] * RADIANS), f = Math.sin(turn[2] * RADIANS);
  out[0] = c * e; out[1] = -c * f; out[2] = d;
  out[3] = a * f + b * e * d; out[4] = a * e - b * f * d; out[5] = -b * c;
  out[6] = b * f - a * e * d; out[7] = b * e + a * f * d; out[8] = a * c;
  for (let row = 0; row < 3; row++) {
    out[9 + row] = centre[row]! + offset[row]! - out[row * 3]! * centre[0] - out[row * 3 + 1]! * centre[1] - out[row * 3 + 2]! * centre[2];
  }
  return out;
}

const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
/** Bounds of one slice: least then greatest, along each axis. */
const bounds = new Float64Array(6);

class Box implements TurnedBox {
  /** Turn of the box (its columns are its axes in the room) and place of its middle. */
  readonly at = identity();
  readonly corners = new Float64Array(24);
  readonly cells: TurnedCell[];
  private readonly low: Vec3 = [0, 0, 0];
  private readonly high: Vec3 = [0, 0, 0];
  lean = false;
  readonly normal: Vec3 = [0, 1, 0];
  /** The axis of its upper face, and which way it goes up. */
  private up = 1;
  private side = 1;
  /** Where `on` found the point of the upper face, along its two axes: in half sizes, not clamped. */
  private readonly spot = [0, 0];

  constructor(entity: Entity, private readonly base: Affine, private readonly half: Vec3) {
    const slices = Math.max(2, Math.min(MOST, Math.ceil(2 * Math.hypot(...half) / SLICE)));
    const { colliders: _colliders, angle: _angle, ...rest } = entity;
    void _colliders; void _angle;
    this.cells = Array.from({ length: slices }, () => ({ ...rest, position: [0, AWAY, 0] as Vec3, size: [0.01, 0.01, 0.01] as Vec3, turned: this }));
  }

  /** Puts the box where `world` takes it, and its cells over it (`cells` false: a try, they stay). */
  place(world: Affine, cells = true) {
    const { at, corners, half, low, high } = this;
    multiply(world, this.base, at);
    for (let axis = 0; axis < 3; axis++) {
      low[axis] = Infinity; high[axis] = -Infinity;
      for (let i = 0; i < 8; i++) {
        const value = at[9 + axis]! + (i & 1 ? 1 : -1) * at[axis * 3]! * half[0] + (i & 2 ? 1 : -1) * at[axis * 3 + 1]! * half[1] + (i & 4 ? 1 : -1) * at[axis * 3 + 2]! * half[2];
        corners[i * 3 + axis] = value;
        low[axis] = Math.min(low[axis]!, value); high[axis] = Math.max(high[axis]!, value);
      }
    }
    // Its upper face: the one that shows most from above.
    this.up = 0;
    for (let axis = 1; axis < 3; axis++) if (Math.abs(at[3 + axis]!) / half[axis]! > Math.abs(at[3 + this.up]!) / half[this.up]! + 1e-9) this.up = axis;
    this.side = Math.sign(at[3 + this.up]!);
    for (let row = 0; row < 3; row++) this.normal[row] = at[row * 3 + this.up]! * this.side;
    this.lean = this.normal[1] < 1 - 1e-9 && this.normal[1] >= WALKABLE;
    if (!cells) return;
    // Upright again (a quarter turn): it is its own cell. Else cut along the axis that leaves least around it.
    const own = 8 * half[0] * half[1] * half[2];
    const whole = (high[0] - low[0]) * (high[1] - low[1]) * (high[2] - low[2]);
    let best = 1, count = 1, least = whole;
    if (whole > own * 1.001 + 1e-9) {
      for (let axis = 0; axis < 3; axis++) {
        const slices = Math.min(this.cells.length, Math.ceil((high[axis]! - low[axis]!) / SLICE - 1e-9));
        // A few wide slices are enough to tell which way to cut.
        const wide = Math.min(TRIED, slices);
        let volume = 0;
        for (let k = 0; k < wide; k++) volume += this.slice(axis, k, wide);
        if (volume < least - 1e-9) { least = volume; best = axis; count = slices; }
      }
    }
    for (let k = 0; k < this.cells.length; k++) {
      const { position, size } = this.cells[k]!;
      if (k >= count) {
        position[0] = 0; position[1] = AWAY; position[2] = 0;
        size[0] = size[1] = size[2] = 0.01;
        continue;
      }
      this.slice(best, k, count);
      for (let axis = 0; axis < 3; axis++) {
        position[axis] = (bounds[axis]! + bounds[axis + 3]!) / 2;
        size[axis] = bounds[axis + 3]! - bounds[axis]!;
      }
    }
  }

  /** Bounds of what the box holds between two planes across `axis` (left in `bounds`); returns their volume. */
  private slice(axis: number, index: number, count: number) {
    const { corners, low, high } = this;
    const step = (high[axis]! - low[axis]!) / count;
    const from = low[axis]! + index * step, to = index === count - 1 ? high[axis]! : from + step;
    bounds[0] = bounds[1] = bounds[2] = Infinity;
    bounds[3] = bounds[4] = bounds[5] = -Infinity;
    for (const [a, b] of EDGES) {
      const start = corners[a * 3 + axis]!, along = corners[b * 3 + axis]! - start;
      let t0 = 0, t1 = 1;
      if (Math.abs(along) < 1e-12) {
        if (start < from - 1e-12 || start > to + 1e-12) continue;
      } else {
        const first = (from - start) / along, second = (to - start) / along;
        t0 = Math.max(0, Math.min(first, second)); t1 = Math.min(1, Math.max(first, second));
        if (t0 > t1) continue;
      }
      for (let other = 0; other < 3; other++) {
        const p = corners[a * 3 + other]!, d = corners[b * 3 + other]! - p;
        const one = p + d * t0, two = p + d * t1;
        bounds[other] = Math.min(bounds[other]!, one, two);
        bounds[other + 3] = Math.max(bounds[other + 3]!, one, two);
      }
    }
    bounds[axis] = from; bounds[axis + 3] = to;
    return Math.max(0, bounds[3]! - bounds[0]!) * Math.max(0, bounds[4]! - bounds[1]!) * Math.max(0, bounds[5]! - bounds[2]!);
  }

  /** The point of the upper face under (x, z), left in `spot`. */
  private on(x: number, z: number) {
    const { at, half, up, side, spot } = this;
    const a = (up + 1) % 3, b = (up + 2) % 3;
    const px = x - at[9]! - at[up]! * side * half[up]!, pz = z - at[11]! - at[6 + up]! * side * half[up]!;
    const det = at[a]! * at[6 + b]! - at[6 + a]! * at[b]!;
    spot[0] = (px * at[6 + b]! - pz * at[b]!) / det / half[a]!;
    spot[1] = (at[a]! * pz - at[6 + a]! * px) / det / half[b]!;
    return spot;
  }

  over(x: number, z: number) {
    const [u, v] = this.on(x, z);
    return Math.abs(u!) <= 1 && Math.abs(v!) <= 1;
  }

  top(x: number, z: number, hx = 0, hz = 0) {
    const { at, half, up, side, normal } = this;
    const [u, v] = this.on(x - Math.sign(normal[0]) * hx, z - Math.sign(normal[2]) * hz);
    const a = (up + 1) % 3, b = (up + 2) % 3;
    return at[10]! + at[3 + up]! * side * half[up]! + Math.max(-1, Math.min(1, u!)) * half[a]! * at[3 + a]! + Math.max(-1, Math.min(1, v!)) * half[b]! * at[3 + b]!;
  }

  /** Separating axes of two boxes, this one at any angle, the other turned by `yaw` about the vertical. */
  meets(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0, margin = 1e-6, out?: Push): boolean {
    const { at, half } = this;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const dx = x - at[9]!, dy = y - at[10]!, dz = z - at[11]!;
    const apart = (nx: number, ny: number, nz: number) => {
      const length = Math.hypot(nx, ny, nz);
      if (length < 1e-6) return false;
      const mine = half[0] * Math.abs(nx * at[0]! + ny * at[3]! + nz * at[6]!) + half[1] * Math.abs(nx * at[1]! + ny * at[4]! + nz * at[7]!) + half[2] * Math.abs(nx * at[2]! + ny * at[5]! + nz * at[8]!);
      const its = hx * Math.abs(nx * c - nz * s) + hy * Math.abs(ny) + hz * Math.abs(nx * s + nz * c);
      const gap = nx * dx + ny * dy + nz * dz, deep = mine + its - Math.abs(gap);
      if (deep <= margin * length) return true;
      const flat = out ? Math.hypot(nx, nz) : 0;
      // Moved along the floor only, the other box leaves this axis after deep / flat.
      if (flat > 1e-6 * length && deep / flat < out!.depth - 1e-9) {
        const way = (gap < 0 ? -1 : 1) / flat;
        out!.depth = deep / flat; out!.nx = nx * way; out!.nz = nz * way;
      }
      return false;
    };
    if (out) out.depth = Infinity;
    if (apart(0, 1, 0) || apart(c, 0, -s) || apart(s, 0, c)) return false;
    for (let axis = 0; axis < 3; axis++) {
      const ax = at[axis]!, ay = at[3 + axis]!, az = at[6 + axis]!;
      // Its face, then its edge against each edge of the other: (0, 1, 0), (c, 0, −s) and (s, 0, c).
      if (apart(ax, ay, az) || apart(-az, 0, ax) || apart(-ay * s, az * c + ax * s, -ay * c) || apart(ay * c, az * s - ax * c, -ay * s)) return false;
    }
    return true;
  }
}

/** The shortest way along the floor out of a turned box: unit vector and length. */
interface Push { nx: number; nz: number; depth: number }
/** A crate standing on a turned box. */
export interface Rider { readonly block: Entity; readonly box: TurnedBox }

interface Mover {
  readonly entity: Entity;
  readonly local: Affine;
  readonly world: Affine;
  readonly parent: Mover | undefined;
  /** The solids it carries, itself included. */
  readonly boxes: Box[];
  /** The movers its own moves take along, itself first, parents before children. */
  readonly below: Mover[];
}

/** The point where a box standing at `at`, turned by `yaw`, touches `box`, (nx, nz) pointing into it: the nearest to its middle. */
function touching(box: Box, at: Readonly<Vec3>, [width, , depth]: Readonly<Vec3>, yaw: number, nx: number, nz: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw), middle = at[2] * nx - at[0] * nz;
  /** Span along the face of the corners that lie furthest along the normal. */
  const span = (points: ArrayLike<number>, step: number, way: number) => {
    let far = -Infinity, low = Infinity, high = -Infinity;
    for (let i = 0; i < points.length; i += step) far = Math.max(far, way * (points[i]! * nx + points[i + step - 1]! * nz));
    for (let i = 0; i < points.length; i += step) {
      if (way * (points[i]! * nx + points[i + step - 1]! * nz) < far - 1e-3) continue;
      const along = points[i + step - 1]! * nx - points[i]! * nz;
      low = Math.min(low, along); high = Math.max(high, along);
    }
    return { far: far * way, low, high };
  };
  const own = [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([i, j]) => [at[0] + i! * width / 2 * c + j! * depth / 2 * s, at[2] - i! * width / 2 * s + j! * depth / 2 * c]);
  const mine = span(box.corners, 3, 1), its = span(own, 2, -1);
  const low = Math.max(mine.low, its.low), high = Math.min(mine.high, its.high);
  const along = low > high ? (low + high) / 2 : Math.max(low, Math.min(high, middle));
  return [its.far * nx - along * nz, its.far * nz + along * nx] as const;
}

export class Turning {
  readonly bodies: readonly TurnedCell[];
  private readonly movers = new Map<string, Mover>();
  private readonly old = identity();
  private readonly inverse = identity();
  private readonly delta = identity();

  constructor(entities: readonly Entity[], private readonly found: TurnedObstacles) {
    const byId = new Map(entities.map(entity => [entity.id, entity]));
    const all: Box[] = [];
    for (const [id, chain] of found.solids) {
      let above: Mover | undefined;
      const links: Mover[] = [];
      for (const link of chain) {
        let mover = this.movers.get(link);
        if (!mover) this.movers.set(link, mover = { entity: byId.get(link)!, local: identity(), world: identity(), parent: above, boxes: [], below: [] });
        links.push(mover);
        links.forEach(up => { if (!up.below.includes(mover)) up.below.push(mover); });
        above = mover;
      }
      const entity = byId.get(id)!;
      const { angle = 0, ...straight } = entity;
      const stand = turnAbout(entity.position, [0, 0, 0], [0, angle, 0], identity());
      for (const { position, size } of collisionBodies([straight as Entity])) {
        const middle = identity();
        middle.set(position, 9);
        const box = new Box(entity, multiply(stand, middle, identity()), size.map(value => value / 2) as Vec3);
        box.place(identity(this.delta));
        all.push(box);
        for (const mover of links) mover.boxes.push(box);
      }
    }
    // Which mover places a box: its own solid's, the last of its chain.
    this.own = new Map([...found.solids.keys()].map(id => [this.movers.get(id)!, this.movers.get(id)!.boxes.filter(box => box.cells[0]!.id === id)]));
    this.bodies = all.flatMap(box => box.cells);
  }
  private readonly own: ReadonlyMap<Mover, readonly Box[]>;

  /** Whether this solid is held by cells of its own (the room's own entity is then no body). */
  holds(id: string) { return this.found.solids.has(id); }
  /** Whether the moves of this object move turned obstacles. */
  moves(id: string) { return this.movers.has(id); }
  boxes(id: string): readonly TurnedBox[] { return this.movers.get(id)!.boxes; }

  /** Moves an object (offset, angles in degrees, pivot from its middle) and all it carries; `cells` false: only to try, put back before anything else asks. */
  set(id: string, offset: Readonly<Vec3>, turn: Readonly<Vec3>, pivot: readonly number[] | undefined, cells = true) {
    const mover = this.movers.get(id)!;
    this.old.set(mover.world);
    const [x, y, z] = mover.entity.position;
    turnAbout([x + (pivot?.[0] ?? 0), y + (pivot?.[1] ?? 0), z + (pivot?.[2] ?? 0)], offset, turn, mover.local);
    for (const item of mover.below) {
      if (item.parent) multiply(item.parent.world, item.local, item.world); else item.world.set(item.local);
      for (const box of this.own.get(item) ?? []) box.place(item.world, cells);
    }
  }

  /** After a `set` without the cells: puts them over the boxes too. */
  cover(id: string) {
    for (const item of this.movers.get(id)!.below) for (const box of this.own.get(item) ?? []) box.place(item.world);
  }

  /** Where the last `set` of `id` takes a point that goes along with it, and by how much it turns it about the vertical (0 when it only leans). */
  carry(id: string, point: Readonly<Vec3>): { readonly to: Vec3; readonly turn: number } {
    const { old, inverse, delta } = this;
    const { world } = this.movers.get(id)!;
    // The inverse of a turn is its transpose.
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 3; column++) inverse[row * 3 + column] = old[column * 3 + row]!;
      inverse[9 + row] = -(old[row]! * old[9]! + old[3 + row]! * old[10]! + old[6 + row]! * old[11]!);
    }
    multiply(world, inverse, delta);
    return { to: apply(delta, point), turn: Math.atan2(delta[2]! - delta[6]!, delta[0]! + delta[8]!) };
  }

  /** The crates that stand on what `id` turns, their middle above it: they go along with it. */
  riders(id: string, blocks: PushBlocks, crates: readonly Entity[], locate: Locate): Rider[] {
    const found: Rider[] = [];
    for (const block of crates) {
      const [x, y, z] = locate(block), [width, height, depth] = blocks.box(block);
      const box = this.movers.get(id)!.boxes.find(item => (item.lean || item.normal[1] > 1 - 1e-9) && item.over(x, z) &&
        Math.abs(y - height / 2 - item.top(x, z, width / 2, depth / 2)) < RESTS);
      if (box) found.push({ block, box });
    }
    return found;
  }

  /**
   * After a `set`: the crates that stood on it go along, those it meets are pushed out of its way along
   * the floor, turning when met off their middle (ADR 0319). False when one cannot go: all is as before.
   */
  sweep(id: string, riders: readonly Rider[], blocks: PushBlocks, crates: readonly Entity[], locate: Locate): boolean {
    const boxes = this.movers.get(id)!.boxes;
    const push: Push = { nx: 0, nz: 0, depth: 0 };
    /** How this crate meets the solid, in `push`. */
    const met = (block: Entity) => {
      for (const piece of blocks.pieces(block)) {
        const [x, y, z] = locate(piece), [width, height, depth] = piece.size;
        for (const box of boxes) if (box.meets(x, y, z, width / 2, height / 2, depth / 2, blocks.angle(block), 1e-6, push)) return { box, piece };
      }
      return undefined;
    };
    blocks.begin();
    const done = blocks.past(boxes, () => {
      const moves = riders.map(({ block, box }) => {
        const { to, turn } = this.carry(id, locate(block));
        const [width, height, depth] = blocks.box(block);
        to[1] = box.top(to[0], to[2], width / 2, depth / 2) + height / 2;
        return { block, to, turn };
      });
      if (moves.length && !blocks.ride(moves, locate)) return false;
      // A crate pushed against another, or turned by the push, may need a second look.
      for (let pass = 0; pass < 4; pass++) {
        let clear = true;
        for (const block of crates) {
          const hit = met(block);
          if (!hit) continue;
          clear = false;
          const { nx, nz } = push, out = push.depth + GAP;
          const [px, pz] = touching(hit.box, locate(hit.piece), hit.piece.size, blocks.angle(block), nx, nz);
          const { to } = this.carry(id, [px, locate(hit.piece)[1], pz]);
          // Its own move in this tick, seen from above: from over a crate, it does not throw it aside.
          const mx = to[0] - px, mz = to[2] - pz;
          if (out > Math.hypot(mx, mz) + GIVE) return false;
          let vx = nx * out, vz = nz * out;
          if (pass === 0) {
            const along = mz * nx - mx * nz;
            const { w, ...go } = blocks.twist(block, locate, px, pz, vx - nz * along, vz + nx * along, nx, nz);
            blocks.turn(block, -w, locate);
            [vx, vz] = [go.vx, go.vz];
          }
          blocks.shove(block, vx, vz, locate);
          blocks.slide(block, 0, vx, locate, true);
          blocks.slide(block, 2, vz, locate, true);
        }
        if (clear) return true;
      }
      return !crates.some(met);
    });
    blocks.end();
    if (!done) blocks.revert();
    return done;
  }

  /** Where the middle of a turned solid is now. */
  centre(entity: Entity): Vec3 { return apply(this.movers.get(entity.id)!.world, entity.position); }
}
