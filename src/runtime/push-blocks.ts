import type { Entity } from '../content/room';
import { combineSurfaces, NEUTRAL_SURFACE, resolveBlock, resolveSurface, type BlockPhysics, type SurfacePhysics } from '../content/physics-materials';
import { partAt, turnedOf, wholeOf, type BlockPart, type TurnedBox } from '../content/collision-bodies';
import { homeYaw } from '../content/riders';
import { GRAVITY, isSlope, surfaceUnderRect } from './terrain';
import { boxesMeet, extentX, extentZ, type BoxContact } from './boxes2d';

type Position = Entity['position'];
type Locate = (entity: Entity) => Position;
/** Whether R-01 leaves room for `block`, in a box of `size` at `at`. */
type Free = (at: Position, size: Position, block: Entity) => boolean;
import { PUSH_STEP } from './push-limits';
export { PUSH_SPEED, PUSH_STEP, PUSH_STEP_RANGE } from './push-limits';
const EPSILON = 1e-8;
/** Below this speed (m/s) a block landing or stopped against a solid makes no knock (A9). */
export const KNOCK_SPEED = 0.6;
/** Gap left between a block pushed up to contact and the solid that stops it (m). */
const CONTACT = 1e-6;
/** A pushed block slides over a lip this high (a lift platform at floor level, a threshold). */
export const BLOCK_STEP = 0.07;
/** A block carried by a belt rides over a lip this high (where two belts meet). */
const CARRY_LIP = 0.02;
/** Gap under which a block rests on what is below it. */
const REST = 0.02;
/** Outward speed of a block tipping off a ledge once its centre is past the edge (m/s, ADR 0132). */
const TIP_SPEED = 0.6;
/** How fast a block over a hole turns straight to go through it (rad/s). */
const STRAIGHTEN = 5;
/** Up to this much askew (radians), a block is squared by the straight belt it rides on: it comes out of a curve. */
const BELT_SQUARES = 0.15;
/** Share of the footprint, around its centre, that must be held up for a block with gravity to stay. */
const CENTRE = 0.1;
/**
 * Share of Coulomb's deceleration a gliding block gets: pushes are slow (0.45 m/s), the glide
 * must still be seen (4 cm on concrete, 70 cm on ice).
 */
const GLIDE = 0.25;
const NO_CARGO: Entity[] = [];
/** Height of a block R-01 holds, for the tests of the room (m): under everything, within what a save keeps. */
const LIFTED = -100;
/** Friction between the front of R-01 and a block of the reference material (ADR 0151, μ ≈ 0.5). */
export const CONTACT_FRICTION = 0.5;
/** Steps of the search for the contact of a turned block (each halves the gap left: 1.5 cm → 0.1 mm). */
const SEARCH = 8;
/** A block up to this mass (kg) is shoved along by another one (PORTER-3): a cone, a chair, a carton; never a crate. */
export const SMALL_MASS = 15;
/** Most small blocks shoved along at once, and through how many of them. */
const MOST_AHEAD = 6;
const DEEPEST = 4;
/** Hair left between two blocks that push each other (m). */
const GAP = 1e-5;

/** A block with `physics` (v60, ADR 0132): its dynamics, its underside, and what it last rested on. */
interface Dynamic {
  readonly physics: BlockPhysics;
  readonly contact: SurfacePhysics;
  /** The surface of its contact with `on` (kept while it rests on the same body). */
  on: Entity | undefined | null;
  combined: SurfacePhysics;
}

/** Velocity of an awake block: x, y (negative falling), z, in m/s. */
export type BlockMotion = [number, number, number];

function overlaps(a: Position, sizeA: Position, b: Position, sizeB: Position) {
  return ([0, 1, 2] as const).every(axis =>
    Math.abs(a[axis] - b[axis]) < (sizeA[axis] + sizeB[axis]) / 2 - EPSILON,
  );
}

/** Whether a box over a cell of a solid that an animation turns meets that solid itself (docs/224); true for any other. */
const leans = (entity: Entity, [x, y, z]: Position, size: Position) => turnedOf(entity)?.meets(x, y, z, size[0] / 2, size[1] / 2, size[2] / 2) ?? true;

export class PushBlocks {
  private readonly blocks: Entity[];
  /** The boxes drawn on a block (docs/208), each a solid of its own; a block without any is not in it. */
  private readonly parts = new Map<Entity, readonly BlockPart[]>();
  private readonly plates: Entity[];
  private solids: Entity[];
  private readonly positions = new Map<string, Position>();
  /** What the last slide moved, and from where (undefined: the block's authored place). */
  private readonly saved = new Map<string, Position | undefined>();
  /** Scratch boxes of the swept tests, reused at every slide. */
  private readonly center: [number, number, number] = [0, 0, 0];
  private readonly swept: [number, number, number] = [0, 0, 0];

  /** Blocks with `physics` (v60): the others move as before, and none of what follows runs for them. */
  private readonly dynamics = new Map<Entity, Dynamic>();
  private readonly slopes: Entity[];
  /** Some slope is a belt (lot CONVOYEURS-2): blocks rest on it whatever their physics. */
  private readonly belts: boolean;
  /**
   * Awake blocks and their velocity (ADR 0132): gliding after a push, falling, sliding down a
   * ramp, tipping off a ledge. A block at rest is not in it and costs nothing (« sommeil »).
   */
  private readonly motion = new Map<string, BlockMotion>();
  /** The body the last `supportUnder` found under the block (undefined: the base floor). */
  private under: Entity | undefined;
  /** Diagnostics (Lab): swept or support tests of solids made by the dynamics since the world was made. */
  tests = 0;
  /**
   * Turn of the blocks that pivoted (ADR 0151), in radians; a block that never turned is not in it.
   * `boxes`: their box along the axes, enclosing the turned one (what the tests along the axes use).
   */
  private readonly yaws = new Map<string, number>();
  private readonly boxes = new Map<string, Position>();
  private readonly savedYaws = new Map<string, number | undefined>();
  /** Lever of each block (mean distance of its footprint to its centre), worked out once. */
  private readonly levers = new Map<Entity, number>();
  /** When set, `slide` and `turn` add to what `revert` puts back instead of starting afresh. */
  private batch = false;
  private readonly touch: BoxContact = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0, t0: 0, t1: 0 };
  /** The blocks a robot carries (ROBOTS-3, docs/229): nobody pushes them, they go where it puts them (`seat`). */
  readonly seated = new Set<string>();
  /** Velocity (x, z, turn rate) that `twist` gives a pushed block. */
  readonly twisted = { vx: 0, vz: 0, w: 0 };

  /** `surface`: the resolved physical material of a body (undefined: the base floor), from the world. */
  /**
   * Knocks of the last `advance` (audio v2, A9): a block that landed, or that a solid stopped while
   * it glided, and how fast. Presentation only: never saved nor replayed, emptied each tick.
   */
  readonly knocks: { readonly block: Entity; readonly speed: number; readonly landed: boolean }[] = [];

  constructor(entities: Entity[], private readonly surface: (entity: Entity | undefined) => SurfacePhysics = () => NEUTRAL_SURFACE) {
    this.blocks = [...new Set(entities.filter(entity => entity.mechanism?.type === 'push-block').map(wholeOf))];
    for (const block of this.blocks) if (block.colliders) this.parts.set(block, entities.filter((entity): entity is BlockPart => entity !== block && wholeOf(entity) === block));
    this.plates = entities.filter(entity => entity.mechanism?.type === 'weight-plate');
    this.solids = entities.filter(entity => entity.solid);
    this.slopes = entities.filter(isSlope);
    this.belts = this.slopes.some(slope => slope.mechanism?.type === 'conveyor');
    for (const block of this.blocks) {
      if (block.angle) this.setYaw(block, homeYaw(block));
      const physics = resolveBlock(block.physics);
      if (!physics) continue;
      this.dynamics.set(block, { physics, contact: resolveSurface(block.physics), on: null, combined: NEUTRAL_SURFACE });
      // Looked at once: a block authored in the air or on a slope starts moving, the others sleep.
      if (physics.gravity || physics.slide) this.motion.set(block.id, [0, 0, 0]);
    }
  }

  get state(): Record<string, Position> {
    return Object.fromEntries(this.positions);
  }

  /** Turns of the blocks that pivoted (snapshot); empty when none did. */
  get yawState(): Record<string, number> {
    return Object.fromEntries(this.yaws);
  }

  /** Two boxes seen from above (`boxesMeet`), for the world: the hull of R-01 against a block. */
  readonly meet = boxesMeet;

  /** Whether a block has pivoted (the snapshot then keeps the turns). */
  get angled() {
    return this.yaws.size > 0;
  }

  /** Turn of a block about the vertical (radians), its authored angle included. */
  angle(entity: Entity) {
    return this.yaws.size ? this.yaws.get(entity.id) ?? 0 : 0;
  }

  /** The box along the axes of a body: its own, or the one enclosing a block that pivoted. */
  box(entity: Entity): Position {
    if (!this.boxes.size) return entity.size;
    if (this.parts.size && wholeOf(entity) !== entity) {
      const yaw = this.angle(entity), [width, height, depth] = entity.size;
      return [2 * extentX(width / 2, depth / 2, yaw), height, 2 * extentZ(width / 2, depth / 2, yaw)];
    }
    return this.boxes.get(entity.id) ?? entity.size;
  }

  /** Whether R-01 meets this block by boxes drawn on it, not by its whole box. */
  drawn(block: Entity) {
    return this.parts.size > 0 && this.parts.has(block);
  }

  /** Moves are tried with the boxes as they lie: some block has pivoted, or is made of several boxes. */
  private get exact() {
    return this.yaws.size > 0 || this.parts.size > 0;
  }

  /**
   * Where a box seen from above, from `low` to `high`, meets `block` standing at `at` turned by `yaw`:
   * its whole box (whatever its height), or the deepest of those drawn on it at that height.
   */
  contact(block: Entity, at: Position, yaw: number, x: number, z: number, hx: number, hz: number, turn: number, low: number, high: number, out?: BoxContact, margin?: number) {
    const parts = this.parts.size ? this.parts.get(block) : undefined;
    if (!parts) return boxesMeet(x, z, hx, hz, turn, at[0], at[2], block.size[0] / 2, block.size[2] / 2, yaw, out, margin);
    let found = false;
    for (const part of parts) {
      const [px, py, pz] = partAt(part, at, yaw), half = part.size[1] / 2;
      if (py - half >= high - EPSILON || py + half <= low + EPSILON) continue;
      if (!boxesMeet(x, z, hx, hz, turn, px, pz, part.size[0] / 2, part.size[2] / 2, yaw, out && this.touch, margin)) continue;
      if (!out) return true;
      if (!found || this.touch.depth > out.depth) Object.assign(out, this.touch);
      found = true;
    }
    return found;
  }

  private setYaw(block: Entity, yaw: number) {
    const turned = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    if (Math.abs(turned) < 1e-9) {
      this.yaws.delete(block.id);
      this.boxes.delete(block.id);
      return;
    }
    this.yaws.set(block.id, turned);
    const [width, height, depth] = block.size;
    this.boxes.set(block.id, [2 * extentX(width / 2, depth / 2, turned), height, 2 * extentZ(width / 2, depth / 2, turned)]);
  }

  /** Velocities of the awake blocks (snapshot); empty when all sleep. */
  get motionState(): Record<string, BlockMotion> {
    const state: Record<string, BlockMotion> = {};
    for (const [id, [vx, vy, vz]] of this.motion) state[id] = [vx, vy, vz];
    return state;
  }

  /** Awake blocks (ADR 0132): the world only calls `advance` when there is one. */
  get activeCount() {
    return this.motion.size;
  }

  /** Blocks with dynamics (`physics`), awake or asleep. */
  get dynamicCount() {
    return this.dynamics.size;
  }

  awake(id: string) {
    return this.motion.has(id);
  }

  /** Whether a block has dynamics (`physics`). */
  dynamic(block: Entity) {
    return this.dynamics.has(block);
  }

  restore(state: Record<string, Position>, motion?: Record<string, BlockMotion>, yaws?: Record<string, number>) {
    if (!Object.keys(state).every(id => this.blocks.some(block => block.id === id))) return false;
    if (yaws && !Object.keys(yaws).every(id => this.blocks.some(block => block.id === id))) return false;
    this.yaws.clear();
    this.boxes.clear();
    for (const [id, yaw] of Object.entries(yaws ?? {})) this.setYaw(this.blocks.find(block => block.id === id)!, yaw);
    if (motion && !Object.keys(motion).every(id => this.blocks.some(block => block.id === id && this.dynamics.has(block)))) return false;
    this.positions.clear();
    for (const [id, position] of Object.entries(state)) this.positions.set(id, [...position]);
    this.motion.clear();
    // Absent (a snapshot older than v60, or all asleep): nothing moves on its own.
    for (const [id, velocity] of Object.entries(motion ?? {})) this.motion.set(id, [...velocity]);
    return true;
  }

  position(entity: Entity) {
    return this.positions.get(entity.id);
  }

  /**
   * What rests on each weight plate. A block counts when it rests on the plate, or on a block
   * that counts (a stack built by pushing a block off a ledge onto another).
   */
  private loads() {
    const placed = this.blocks.map(block => ({ block, at: this.positions.get(block.id) ?? block.position }));
    const footprint = (a: Position, sizeA: Position, b: Position, sizeB: Position) =>
      Math.abs(a[0] - b[0]) < (sizeA[0] + sizeB[0]) / 2 - EPSILON && Math.abs(a[2] - b[2]) < (sizeA[2] + sizeB[2]) / 2 - EPSILON;
    return this.plates.map(plate => {
      const [x, y, z] = plate.position;
      const [width, height, depth] = plate.size;
      const top = y + height / 2;
      const counted = new Set(placed.filter(({ block, at: [bx, by, bz] }) =>
        Math.abs(bx - x) <= width / 2 && Math.abs(bz - z) <= depth / 2 && Math.abs(by - this.box(block)[1] / 2 - top) <= 0.05));
      for (let grown = true; grown;) {
        grown = false;
        for (const item of placed) {
          if (counted.has(item)) continue;
          const bottom = item.at[1] - this.box(item.block)[1] / 2;
          if ([...counted].some(below => (this.drawn(below.block) ? this.upon(item.block, item.at, below.block, below.at, 0.05)
            : Math.abs(below.at[1] + this.box(below.block)[1] / 2 - bottom) <= 0.05 && footprint(item.at, this.box(item.block), below.at, this.box(below.block))))) {
            counted.add(item);
            grown = true;
          }
        }
      }
      let weight = 0;
      for (const { block } of counted) if (block.mechanism?.type === 'push-block') weight += block.mechanism.weight;
      return { plate, weight, threshold: plate.mechanism?.type === 'weight-plate' ? plate.mechanism.threshold : Infinity, blocks: [...counted].map(({ block }) => block.id) };
    });
  }

  /** Plates active when the blocks on them weigh enough. */
  signals() {
    return this.loads().map(({ plate, weight, threshold }) => [plate.id, weight >= threshold] as const);
  }

  /** The load of one plate (Lab diagnostic, never called by the tick). */
  load(id: string) {
    const found = this.loads().find(({ plate }) => plate.id === id);
    return found && { weight: found.weight, threshold: found.threshold, blocks: found.blocks };
  }

  /** Whether `item` stands on one of the boxes drawn on `below`. */
  private upon(item: Entity, at: Position, below: Entity, to: Position, gap: number) {
    const bottom = at[1] - this.box(item)[1] / 2, size = this.box(item), yaw = this.angle(below);
    return this.parts.get(below)!.some(part => {
      const [x, y, z] = partAt(part, to, yaw), box = this.box(part);
      return Math.abs(y + box[1] / 2 - bottom) <= gap && Math.abs(x - at[0]) < (box[0] + size[0]) / 2 - EPSILON && Math.abs(z - at[2]) < (box[2] + size[2]) / 2 - EPSILON;
    });
  }

  intersectsMovedActuator(before: Locate, after: Locate) {
    return this.solids.some(entity => {
      if (entity.mechanism?.type !== 'door' && entity.mechanism?.type !== 'slider') return false;
      const from = before(entity);
      const to = after(entity);
      if (from.every((value, axis) => value === to[axis])) return false;
      return this.blocks.some(block => (this.parts.get(block) ?? [block]).some(part => overlaps(to, this.box(entity), after(part), this.box(part))));
    });
  }

  /**
   * Top of the highest solid under the block footprint, at most `reach` above its bottom (the
   * floor: 0); the body found is left in `under`. A block that slides (`physics.slide`) also rests
   * on ramps and stairs. `share`: only that share of the footprint, around its centre.
   */
  private supportUnder(block: Entity, at: Position, locate: Locate, reach = 0, dynamic?: Dynamic, share = 1) {
    const bottom = at[1] - this.box(block)[1] / 2;
    const sizeX = share === 1 ? this.box(block)[0] : this.box(block)[0] * share;
    const sizeZ = share === 1 ? this.box(block)[2] : this.box(block)[2] * share;
    let support = 0;
    this.under = undefined;
    const parts = share === 1 && this.parts.size ? this.parts.get(block) : undefined;
    if (parts) support = this.supportParts(block, parts, at, locate, bottom + reach);
    else for (const entity of this.solids) {
      if (entity.id === block.id) continue;
      const position = locate(entity);
      if (Math.abs(position[0] - at[0]) >= (this.box(entity)[0] + sizeX) / 2 - EPSILON ||
          Math.abs(position[2] - at[2]) >= (this.box(entity)[2] + sizeZ) / 2 - EPSILON) continue;
      const turned = turnedOf(entity);
      const top = turned?.lean ? turned.top(at[0], at[2], sizeX / 2, sizeZ / 2) : position[1] + this.box(entity)[1] / 2;
      if (top <= bottom + reach + 1e-6 && top > support) {
        support = top;
        this.under = entity;
      }
    }
    // A sloped belt (lot CONVOYEURS-2) carries any block up and down it: it rests on its surface.
    if (dynamic?.physics.slide || this.belts) {
      for (const slope of this.slopes) {
        if (!dynamic?.physics.slide && slope.mechanism?.type !== 'conveyor') continue;
        const top = surfaceUnderRect(slope, locate(slope), at[0], at[2], sizeX / 2, sizeZ / 2);
        if (top !== undefined && top <= bottom + reach + 1e-6 && top > support) {
          support = top;
          this.under = slope;
        }
      }
    }
    return reach > 0 ? support : Math.min(bottom, support);
  }

  /** The same for a block of several boxes: as high as the first of them to meet a top below it holds its foot. */
  private supportParts(block: Entity, parts: readonly BlockPart[], at: Position, locate: Locate, highest: number) {
    const yaw = this.angle(block), foot = at[1] - block.size[1] / 2;
    let support = 0;
    for (const part of parts) {
      const [x, y, z] = partAt(part, at, yaw), size = this.box(part), rise = y - size[1] / 2 - foot;
      for (const entity of this.solids) {
        if (entity.id === block.id) continue;
        const to = locate(entity), box = this.box(entity);
        if (Math.abs(to[0] - x) >= (box[0] + size[0]) / 2 - EPSILON || Math.abs(to[2] - z) >= (box[2] + size[2]) / 2 - EPSILON) continue;
        const top = to[1] + box[1] / 2 - rise;
        if (top <= highest + 1e-6 && top > support) {
          support = top;
          this.under = entity;
        }
      }
    }
    return support;
  }

  /**
   * Height of a block's centre once moved to `to` from the height `from`: on the highest support
   * under it (a lip is climbed). A block with gravity whose support is lower stays at its height
   * and wakes: it falls from there, tick by tick, instead of dropping at once.
   */
  private rest(block: Entity, to: Position, from: number, locate: Locate, dynamic: Dynamic | undefined) {
    const y = this.supportUnder(block, to, locate, BLOCK_STEP, dynamic) + this.box(block)[1] / 2;
    return dynamic?.physics.gravity && y < from - REST ? from : y;
  }

  /** Wakes a block with dynamics: the next ticks look at it until it is at rest again. */
  private wake(block: Entity) {
    if (this.dynamics.has(block) && !this.motion.has(block.id)) this.motion.set(block.id, [0, 0, 0]);
  }

  /** The surface of the contact between a block and what it rests on (kept from tick to tick). */
  private contactOf(dynamic: Dynamic, under: Entity | undefined) {
    if (dynamic.on !== under) {
      dynamic.on = under;
      dynamic.combined = combineSurfaces(dynamic.contact, this.surface(under));
    }
    return dynamic.combined;
  }

  /**
   * How a push of `capacity` (kg, the robot mode's) moves `block`: 0, it does not move; else the
   * share of the push speed it goes at. Starting it takes mass × adherence (+ its threshold),
   * keeping it going mass × friction (`moving`: it slid ahead of the robot at the last tick). A
   * block without `physics` always moves at the full push speed, as before v60. `extra`: what the
   * small blocks it shoves along add to the load (kg).
   */
  effort(block: Entity, capacity: number, moving: boolean, locate: Locate, extra = 0) {
    const dynamic = this.dynamics.get(block);
    if (!dynamic) return extra === 0 ? 1 : extra > capacity ? 0 : Math.max(0.25, Math.min(1, 1.25 - extra / capacity));
    const { physics } = dynamic;
    this.supportUnder(block, locate(block), locate, 0, dynamic);
    const surface = this.contactOf(dynamic, this.under);
    let share = (1 - physics.resistance) * (1 - surface.drag);
    if (physics.mass !== undefined) {
      const load = (physics.mass * surface.friction + extra) / capacity;
      if (load > 1 || (!moving && physics.mass * surface.grip + physics.threshold + extra > capacity)) return 0;
      share *= Math.max(0.25, Math.min(1, 1.25 - load));
    }
    return share;
  }

  /** Whether another block may shove this one along (PORTER-3): light, by a mass its author gave it. */
  small(block: Entity) {
    return (this.dynamics.get(block)?.physics.mass ?? Infinity) <= SMALL_MASS && !this.seated.has(block.id);
  }

  /** The small blocks in the way of `blocks` moved by (dx, dz), and those in their way in turn. */
  ahead(blocks: readonly Entity[], dx: number, dz: number, locate: Locate): Entity[] {
    const found = [...blocks];
    for (let i = 0; i < found.length && found.length < blocks.length + MOST_AHEAD; i++) {
      for (const other of this.blocks) if (!found.includes(other) && this.small(other) && this.against(found[i]!, other, dx, dz, locate)) found.push(other);
    }
    return found.slice(blocks.length);
  }

  /** What the small blocks add to a push (kg). */
  loadOf(blocks: readonly Entity[], locate: Locate) {
    let load = 0;
    for (const block of blocks) load += this.need(block, locate)?.keep ?? 0;
    return load;
  }

  /** Whether `block`, moved by (dx, dz), would be in `other`; `out`: where they meet. */
  private against(block: Entity, other: Entity, dx: number, dz: number, locate: Locate, out?: BoxContact) {
    const at = locate(block), to = locate(other);
    // Seen as `slide` does: a low lip is climbed, what stands on the block is not in its way.
    if (Math.abs(to[1] - at[1] - BLOCK_STEP / 2) >= (block.size[1] - BLOCK_STEP + other.size[1]) / 2 - EPSILON) return false;
    if (this.drawn(block) || this.drawn(other)) {
      const yaw = this.angle(block), foot = at[1] - block.size[1] / 2 + BLOCK_STEP;
      const found: BoxContact = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0, t0: 0, t1: 0 };
      let met = false;
      for (const part of this.parts.get(block) ?? [block]) {
        const [x, y, z] = part === block ? at : partAt(part as BlockPart, at, yaw), half = part.size[1] / 2;
        if (y + half <= foot || !this.contact(other, to, this.angle(other), x + dx, z + dz, part.size[0] / 2, part.size[2] / 2, yaw, Math.max(foot, y - half), y + half, found, EPSILON)) continue;
        if (this.parts.get(other) === undefined && (y + half <= to[1] - other.size[1] / 2 + EPSILON || Math.max(foot, y - half) >= to[1] + other.size[1] / 2 - EPSILON)) continue;
        if (!out) return true;
        if (!met || found.depth > out.depth) Object.assign(out, found);
        met = true;
      }
      return met;
    }
    return boxesMeet(at[0] + dx, at[2] + dz, block.size[0] / 2, block.size[2] / 2, this.angle(block),
      to[0], to[2], other.size[0] / 2, other.size[2] / 2, this.angle(other), out, EPSILON);
  }

  /**
   * Before `block` moves by (dx, dz): the small blocks in its way go ahead of it, each as its own
   * contact pushes it (it turns when met off its centre). What cannot go stays: `slide` then stops
   * the block against it. Inside a batch (`begin`): `revert` puts them all back.
   */
  shove(block: Entity, dx: number, dz: number, locate: Locate, deep = 0) {
    const touch: BoxContact = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0, t0: 0, t1: 0 };
    for (const other of this.blocks) {
      if (other === block || !this.small(other)) continue;
      if (!this.against(block, other, dx, dz, locate, touch)) continue;
      const at = locate(other), out = touch.depth + GAP;
      const tx = -touch.nz, tz = touch.nx;
      const along = Math.min(touch.t1, Math.max(touch.t0, at[0] * tx + at[2] * tz));
      const normal = touch.px * touch.nx + touch.pz * touch.nz;
      const { vx, vz, w } = this.twist(other, locate, touch.nx * normal + tx * along, touch.nz * normal + tz * along, touch.nx * out, touch.nz * out, touch.nx, touch.nz);
      if (deep < DEEPEST) this.shove(other, vx, vz, locate, deep + 1);
      this.slide(other, 0, vx, locate, true);
      this.slide(other, 2, vz, locate, true);
      this.turn(other, -w, locate);
      // Not quite out (it turned, or was held back): straight out of the way.
      if (this.against(block, other, dx, dz, locate, touch)) {
        this.slide(other, 0, touch.nx * (touch.depth + GAP), locate, true);
        this.slide(other, 2, touch.nz * (touch.depth + GAP), locate, true);
      }
    }
  }

  /**
   * What `block` rubs on (docs/228): the body its centre is over, else the one that holds its edge (no
   * `floor`: the base floor); undefined in the air. `supportUnder` leaves out the floors at height 0.
   */
  footing(block: Entity, locate: Locate): { floor: Entity | undefined } | undefined {
    const [x, y, z] = locate(block), [width, height, depth] = this.box(block), bottom = y - height / 2;
    let edge: Entity | undefined;
    for (const entity of this.solids) {
      if (wholeOf(entity) === block) continue;
      const at = locate(entity), size = this.box(entity), dx = Math.abs(at[0] - x), dz = Math.abs(at[2] - z);
      if (Math.abs(at[1] + size[1] / 2 - bottom) > REST || dx >= (size[0] + width) / 2 || dz >= (size[2] + depth) / 2) continue;
      if (dx <= size[0] / 2 && dz <= size[2] / 2) return { floor: entity };
      edge ??= entity;
    }
    for (const slope of this.slopes) {
      const top = surfaceUnderRect(slope, locate(slope), x, z, width / 2, depth / 2);
      if (top !== undefined && Math.abs(top - bottom) <= REST) return { floor: slope };
    }
    return edge || bottom <= REST ? { floor: edge } : undefined;
  }

  /** The fastest block gliding on its own along what it rests on, and its speed (m/s). */
  gliding(): { block: Entity; speed: number } | undefined {
    let id: string | undefined, speed = 0;
    for (const [key, [vx, vy, vz]] of this.motion) {
      const pace = vy === 0 ? Math.hypot(vx, vz) : 0;
      if (pace > speed) { id = key; speed = pace; }
    }
    return id === undefined ? undefined : { block: this.blocks.find(block => block.id === id)!, speed };
  }

  /** What a push must overcome (Lab diagnostic, never called by the tick): kg to start it, kg to keep it going. */
  need(block: Entity, locate: Locate) {
    const dynamic = this.dynamics.get(block);
    if (!dynamic || dynamic.physics.mass === undefined) return undefined;
    this.supportUnder(block, locate(block), locate, 0, dynamic);
    const surface = combineSurfaces(dynamic.contact, this.surface(this.under));
    return { start: dynamic.physics.mass * surface.grip + dynamic.physics.threshold, keep: dynamic.physics.mass * surface.friction, grip: surface.grip, friction: surface.friction };
  }

  /** The robot lets go of a block it pushed at (`vx`, `vz`): it keeps its share of it (`inertia`). */
  release(block: Entity, vx: number, vz: number) {
    const dynamic = this.dynamics.get(block);
    if (!dynamic || !(dynamic.physics.inertia > 0)) return;
    this.wake(block);
    const motion = this.motion.get(block.id)!;
    motion[0] = vx * dynamic.physics.inertia;
    motion[2] = vz * dynamic.physics.inertia;
  }

  /** Friction between the front of the robot and the block: its underside's, against a fixed bumper. */
  contactFriction(block: Entity) {
    const dynamic = this.dynamics.get(block);
    return CONTACT_FRICTION * Math.min(1, dynamic ? dynamic.contact.friction : 1);
  }

  /**
   * How a block pushed at the point (`px`, `pz`) by a pusher going at (`vpx`, `vpz`) moves, the
   * contact normal (`nx`, `nz`) pointing into it (ADR 0151, quasi-static pushing with an ellipsoidal
   * limit surface, Lynch 1992). Inside the motion cone the point follows the pusher (it sticks);
   * outside, the robot slides along the block at the edge of the friction cone. The friction of the
   * floor sets how hard the push is (`effort`), not where the block goes. Result in `twisted`.
   */
  twist(block: Entity, locate: Locate, px: number, pz: number, vpx: number, vpz: number, nx: number, nz: number) {
    const at = locate(block);
    const rx = px - at[0], rz = pz - at[2];
    let lever = this.levers.get(block);
    if (lever === undefined) {
      lever = 0;
      const [width, , depth] = block.size;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) lever += Math.hypot(((i + 0.5) / 8 - 0.5) * width, ((j + 0.5) / 8 - 0.5) * depth) / 64;
      this.levers.set(block, lever);
    }
    const c2 = lever * lever;
    const mu = this.contactFriction(block);
    const tx = -nz, tz = nx;
    // The two edges of the friction cone, and how each moves the contact point (v + ω × r).
    const lx = nx + mu * tx, lz = nz + mu * tz, lw = (rx * lz - rz * lx) / c2;
    const qx = nx - mu * tx, qz = nz - mu * tz, qw = (rx * qz - rz * qx) / c2;
    const lpx = lx - lw * rz, lpz = lz + lw * rx;
    const qpx = qx - qw * rz, qpz = qz + qw * rx;
    const span = lpx * qpz - lpz * qpx;
    const out = this.twisted;
    if ((lpx * vpz - lpz * vpx) * span >= 0 && (qpx * vpz - qpz * vpx) * -span >= 0) {
      const d = c2 + rx * rx + rz * rz;
      out.vx = ((c2 + rx * rx) * vpx + rx * rz * vpz) / d;
      out.vz = (rx * rz * vpx + (c2 + rz * rz) * vpz) / d;
      out.w = (rx * out.vz - rz * out.vx) / c2;
    } else {
      // Outside the cone on the side of the left edge when the pusher turns away from it.
      const left = (lpx * vpz - lpz * vpx) * span < 0;
      const ex = left ? lpx : qpx, ez = left ? lpz : qpz;
      const k = (vpx * nx + vpz * nz) / (ex * nx + ez * nz || 1e-9);
      out.vx = k * (left ? lx : qx);
      out.vz = k * (left ? lz : qz);
      out.w = k * (left ? lw : qw);
    }
    return out;
  }

  /**
   * Turns `block` (and what rests on it, about its centre) by `delta` radians when nothing is in
   * the way; `revert` puts it back. Returns whether it turned.
   */
  turn(block: Entity, delta: number, locate: Locate) {
    if (!(Math.abs(delta) > 1e-9) || this.seated.has(block.id)) return false;
    if (!this.batch) { this.saved.clear(); this.savedYaws.clear(); }
    const dynamic = this.dynamics.get(block);
    const cargo = dynamic && !dynamic.physics.carry ? NO_CARGO : this.cargo(block, locate);
    const centre = locate(block);
    const items = [block, ...cargo];
    const before = items.map(item => [this.positions.get(item.id), this.yaws.get(item.id)] as const);
    const keep = (item: Entity) => {
      if (!this.saved.has(item.id)) this.saved.set(item.id, this.positions.get(item.id));
      if (!this.savedYaws.has(item.id)) this.savedYaws.set(item.id, this.yaws.get(item.id));
    };
    keep(block);
    this.setYaw(block, this.angle(block) + delta);
    const c = Math.cos(delta), s = Math.sin(delta);
    for (const item of cargo) {
      keep(item);
      const [x, y, z] = locate(item);
      const dx = x - centre[0], dz = z - centre[2];
      this.positions.set(item.id, [centre[0] + dx * c + dz * s, y, centre[2] - dx * s + dz * c]);
      this.setYaw(item, this.angle(item) + delta);
    }
    const lifted: Position = [centre[0], centre[1] + BLOCK_STEP / 2, centre[2]];
    if (this.meets(block, lifted, this.box(block)[1] - BLOCK_STEP, block, cargo, locate) ||
        cargo.some(item => this.meets(item, locate(item), this.box(item)[1], block, cargo, locate))) {
      // Only this turn is put back (inside a batch, the earlier moves stay).
      items.forEach((item, index) => {
        const [position, yaw] = before[index]!;
        if (position) this.positions.set(item.id, position); else this.positions.delete(item.id);
        if (yaw === undefined) { this.yaws.delete(item.id); this.boxes.delete(item.id); } else this.setYaw(item, yaw);
      });
      if (!this.batch) { this.saved.clear(); this.savedYaws.clear(); }
      return false;
    }
    if (dynamic) this.wake(block);
    return true;
  }

  /** Starts a push made of several moves (`slide`, `turn`): `revert` puts them all back. */
  begin() {
    this.saved.clear();
    this.savedYaws.clear();
    this.batch = true;
  }

  end() {
    this.batch = false;
  }

  /**
   * Whether `item` (a block, turned or not) with its centre at `at` and this height overlaps a solid
   * other than the block and its cargo: exactly for turned boxes, along the axes otherwise.
   */
  private meets(item: Entity, at: Position, height: number, block: Entity, cargo: readonly Entity[], locate: Locate) {
    const yaw = this.angle(item);
    const parts = this.parts.size ? this.parts.get(item) : undefined;
    if (parts) {
      // `height` is counted from the top down: what is left out is the lip under its foot.
      const low = at[1] - height / 2, middle = at[1] + height / 2 - item.size[1] / 2;
      return parts.some(part => {
        const [x, y, z] = partAt(part, [at[0], middle, at[2]], yaw);
        const top = y + part.size[1] / 2, bottom = Math.max(low, y - part.size[1] / 2);
        return top - bottom > EPSILON && this.meetsBox([x, (top + bottom) / 2, z], part.size, top - bottom, yaw, item, block, cargo, locate);
      });
    }
    return this.meetsBox(at, item.size, height, yaw, item, block, cargo, locate);
  }

  private meetsBox(at: Position, [width, , depth]: Position, height: number, yaw: number, item: Entity, block: Entity, cargo: readonly Entity[], locate: Locate) {
    for (const entity of this.solids) {
      const whole = this.parts.size ? wholeOf(entity) : entity;
      if (whole === block || whole === item || (cargo.length > 0 && cargo.includes(whole))) continue;
      const position = locate(entity);
      const size = entity.size;
      if (Math.abs(position[1] - at[1]) >= (size[1] + height) / 2 - EPSILON) continue;
      const other = this.angle(entity), leaning = turnedOf(entity);
      if (leaning) {
        if (leaning.meets(at[0], at[1], at[2], width / 2, height / 2, depth / 2, yaw)) return true;
      } else if (yaw === 0 && other === 0) {
        if (Math.abs(position[0] - at[0]) < (size[0] + width) / 2 - EPSILON && Math.abs(position[2] - at[2]) < (size[2] + depth) / 2 - EPSILON) return true;
      } else if (boxesMeet(at[0], at[2], width / 2, depth / 2, yaw, position[0], position[2], size[0] / 2, size[2] / 2, other, undefined, EPSILON)) return true;
    }
    return false;
  }

  /**
   * One tick of the awake blocks (ADR 0132): a fall under gravity, the pull of a slope steeper
   * than the adherence holds, the glide that friction wears down, a block tipping off a ledge once
   * its centre is past the edge. Each moves through `slide` (same swept tests, same stacking), is
   * never moved into the robot (`free`), and goes back to sleep once at rest. Returns whether a
   * block moved (the plates and the light paths are then recomputed, as for a push).
   */
  advance(seconds: number, locate: Locate, free: Free) {
    let moved = false;
    this.knocks.length = 0;
    for (const [id, velocity] of this.motion) {
      const block = this.blocks.find(candidate => candidate.id === id)!;
      const dynamic = this.dynamics.get(block)!;
      const { physics } = dynamic;
      const at = locate(block);
      const half = this.box(block)[1] / 2;
      const bottom = at[1] - half;
      // A block that follows slopes is lifted onto the surface under it (a lip's height at most).
      const floor = this.supportUnder(block, at, locate, physics.slide && velocity[1] === 0 ? BLOCK_STEP : 0, dynamic);
      const under = this.under;
      this.tests += this.solids.length;
      let busy = false;
      // Held up in the air by R-01 alone: it stays awake, and falls once R-01 has left (greg 2026-12-26).
      let waiting = false;
      if (floor - bottom > 1e-6) {
        this.positions.set(id, [at[0], floor + half, at[2]]);
        moved = busy = true;
      } else if (bottom - floor > 1e-6) {
        // In the air: it falls (or, without gravity, is put down at once, as before v60).
        let drop: number;
        if (physics.gravity) {
          velocity[1] -= GRAVITY * seconds;
          drop = Math.max(floor - bottom, velocity[1] * seconds);
        } else drop = floor - bottom;
        const cargo = physics.carry ? this.cargo(block, locate) : NO_CARGO;
        const to: Position = [at[0], at[1] + drop, at[2]];
        if (free(to, this.box(block), block)) {
          this.positions.set(id, to);
          if (cargo.length) this.raise(cargo, drop, locate);
          moved = busy = true;
        } else waiting = true;
        if (!busy || to[1] - half - floor <= 1e-6) {
          // A9: landing hard enough knocks (presentation only).
          if (-velocity[1] >= KNOCK_SPEED) this.knocks.push({ block, speed: -velocity[1], landed: true });
          velocity[1] = 0;
        }
      } else {
        // A9: put down by its glide in the same tick it was falling: it landed (presentation only).
        if (-velocity[1] >= KNOCK_SPEED) this.knocks.push({ block, speed: -velocity[1], landed: true });
        velocity[1] = 0;
        const slope = under && isSlope(under) ? under : undefined;
        const face = under && turnedOf(under), lean = face?.lean ? face.normal : undefined;
        let pulled = false;
        if (physics.gravity && !slope && !lean && under && bottom - this.supportUnder(block, at, locate, 0, dynamic, CENTRE) > REST) {
          if (this.settle(block, at, floor, velocity, seconds, locate, free)) pulled = true;
          else {
            // Its centre is past the edge: it tips off, away from what still holds it.
            const base = locate(under);
            const dx = (at[0] - base[0]) / this.box(under)[0];
            const dz = (at[2] - base[2]) / this.box(under)[2];
            const axis = Math.abs(dx) >= Math.abs(dz) ? 0 : 2;
            const sign = Math.sign(axis === 0 ? dx : dz) || 1;
            if (velocity[axis] * sign < TIP_SPEED) velocity[axis] = sign * TIP_SPEED;
          }
          pulled = true;
        } else {
          const surface = this.contactOf(dynamic, under);
          if (slope?.slope && physics.slide) {
            const axis = slope.slope[1] === 'x' ? 0 : 2;
            const length = Math.hypot(slope.size[axis], slope.size[1]);
            const sine = slope.size[1] / length;
            const cosine = slope.size[axis] / length;
            if (sine > surface.grip * cosine || velocity[axis] !== 0) {
              const pull = GRAVITY * (sine - surface.friction * cosine) * seconds;
              // Downhill is against the way the slope rises; friction alone never drives it back up.
              const down = slope.slope[0] === '+' ? -1 : 1;
              const next = velocity[axis] + down * pull;
              velocity[axis] = pull < 0 && next * down < 0 ? 0 : next;
              pulled = sine > surface.grip * cosine;
            }
          }
          if (lean && physics.slide) {
            // On a solid that leans (docs/224): down its face, whichever way it leans.
            const sine = Math.hypot(lean[0]!, lean[2]!);
            pulled = sine > surface.grip * lean[1]!;
            const pull = GRAVITY * (sine - surface.friction * lean[1]!) * seconds / sine;
            if (pulled) for (const axis of [0, 2] as const) velocity[axis] += lean[axis]! * pull;
          }
          if (!pulled) {
            const speed = Math.hypot(velocity[0], velocity[2]);
            const loss = surface.friction * GRAVITY * GLIDE * seconds;
            if (speed <= loss) velocity[0] = velocity[2] = 0;
            else {
              velocity[0] *= 1 - loss / speed;
              velocity[2] *= 1 - loss / speed;
            }
          }
        }
        busy = pulled;
      }
      for (const axis of [0, 2] as const) {
        const step = velocity[axis] * seconds;
        if (Math.abs(step) < 1e-7) {
          velocity[axis] = 0;
          continue;
        }
        this.tests += this.solids.length;
        let done = this.slide(block, axis, step, locate, true);
        if (done !== 0 && !free(locate(block), this.box(block), block)) {
          this.revert();
          done = 0;
        }
        if (done !== step) {
          // A9: stopped short by a solid while gliding fast enough: it knocks (presentation only).
          if (Math.abs(velocity[axis]) >= KNOCK_SPEED) this.knocks.push({ block, speed: Math.abs(velocity[axis]), landed: false });
          velocity[axis] = 0;
        }
        if (done !== 0) moved = busy = true;
      }
      if (!busy && !waiting && velocity[0] === 0 && velocity[1] === 0 && velocity[2] === 0) this.motion.delete(id);
    }
    return moved;
  }

  /**
   * A block over a hole, its centre in the empty and its rim held on several sides (a shape sorter):
   * it slips to the middle and turns straight until it goes through, instead of being thrown from
   * one rim to the other. One support alone (a ledge): false, it tips off as usual. A block too big for the hole ends up still.
   */
  private settle(block: Entity, at: Position, floor: number, velocity: BlockMotion, seconds: number, locate: Locate, free: Free) {
    const box = this.box(block);
    // How far the rim holds it on each side: -x, +x, -z, +z.
    const held = [0, 0, 0, 0];
    let supports = 0;
    for (const entity of this.solids) {
      if (entity.id === block.id) continue;
      const to = locate(entity), size = this.box(entity);
      if (Math.abs(to[1] + size[1] / 2 - floor) > REST) continue;
      const dx = at[0] - to[0], dz = at[2] - to[2];
      const inX = (size[0] + box[0]) / 2 - Math.abs(dx), inZ = (size[2] + box[2]) / 2 - Math.abs(dz);
      if (inX <= EPSILON || inZ <= EPSILON) continue;
      supports++;
      const side = inX <= inZ ? (dx > 0 ? 0 : 1) : dz > 0 ? 2 : 3;
      held[side] = Math.max(held[side]!, Math.min(inX, inZ));
    }
    if (supports < 2) return false;
    for (const axis of [0, 2] as const) {
      const low = held[axis]!, high = held[axis + 1]!;
      // Held on both sides: to the middle; on one side: just off it.
      const step = low && high ? (low - high) / 2 : low ? low + CONTACT : -(high && high + CONTACT);
      velocity[axis] = Math.sign(step) * Math.min(TIP_SPEED, Math.abs(step) / seconds);
    }
    const yaw = this.angle(block), off = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2) - yaw;
    if (Math.abs(off) > 1e-6 && this.turn(block, Math.sign(off) * Math.min(Math.abs(off), STRAIGHTEN * seconds), locate) && !free(locate(block), this.box(block), block)) this.revert();
    return true;
  }

  /**
   * Puts `block` at `to`, or back at its authored place, as authored (ADR 0255). False when a solid
   * or the robot (`free`) is there: nothing moves. What rested on it falls, it falls where it is put.
   */
  place(block: Entity, to: Position | undefined, locate: Locate, free: Free) {
    const at = to ?? block.position;
    if (!free(at, block.size, block)) return false;
    const yaw = this.angle(block);
    const cargo = this.cargo(block, locate);
    this.setYaw(block, homeYaw(block));
    if (this.meets(block, at, block.size[1], block, NO_CARGO, locate)) {
      this.setYaw(block, yaw);
      return false;
    }
    if (to) this.positions.set(block.id, [...to]);
    else this.positions.delete(block.id);
    this.motion.delete(block.id);
    this.seated.delete(block.id);
    this.wake(block);
    for (const item of cargo) this.wake(item);
    return true;
  }

  /**
   * Takes `block` off the floor (MAINS-9: R-01 lifts it): out of the solids and of the plates, far
   * under the room. What stood on it falls. Returns what puts it back as it was.
   */
  lift(block: Entity, locate: Locate) {
    const at = this.positions.get(block.id), motion = this.motion.get(block.id), yaw = this.angle(block);
    const [x, , z] = locate(block);
    for (const item of this.cargo(block, locate)) this.wake(item);
    this.setYaw(block, 0);
    this.positions.set(block.id, [x, LIFTED, z]);
    this.motion.delete(block.id);
    return () => {
      if (at) this.positions.set(block.id, at);
      else this.positions.delete(block.id);
      this.setYaw(block, yaw);
      if (motion) this.motion.set(block.id, motion);
    };
  }

  /** Puts a lifted block back on the floor at `at`, turned by `yaw`; false, still lifted: a solid or R-01 (`free`) is there. */
  land(block: Entity, at: Position, yaw: number, locate: Locate, free: (at: Position) => boolean) {
    this.setYaw(block, yaw);
    if (!free(at) || this.meets(block, at, block.size[1], block, NO_CARGO, locate)) {
      this.setYaw(block, 0);
      return false;
    }
    this.positions.set(block.id, [...at]);
    this.wake(block);
    return true;
  }

  /** Whether nothing solid but the robot that brings it, nor R-01 (`free`), is where `block` would stand at `at` turned by `yaw`. */
  fits(block: Entity, at: Position, yaw: number, locate: Locate, free: Free, robot: Entity) {
    const now = this.angle(block);
    this.setYaw(block, yaw);
    const clear = free(at, this.box(block), block) && !this.meets(block, at, block.size[1], block, [robot], locate);
    this.setYaw(block, now);
    return clear;
  }

  /** Puts a block a robot carries at `at`, turned by `yaw`: asleep, nothing tested. */
  seat(block: Entity, at: Position, yaw: number) {
    this.seated.add(block.id);
    this.setYaw(block, yaw);
    this.positions.set(block.id, [...at]);
    this.motion.delete(block.id);
  }
  /** The robot has let go of it: it is pushed again, and falls if nothing holds it. */
  unseat(block: Entity) {
    this.seated.delete(block.id);
    this.wake(block);
  }

  /** Blocks resting on `base` (a lift platform), and the blocks stacked on them. */
  cargo(base: Entity, locate: Locate): Entity[] {
    const found: Entity[] = [];
    const queue = [base];
    while (queue.length) {
      const below = queue.shift()!;
      const at = locate(below);
      // On a sloped belt (lot CONVOYEURS-2), the surface under each block.
      const sloped = below === base && isSlope(base) && base.mechanism?.type === 'conveyor';
      const flatTop = at[1] + this.box(below)[1] / 2;
      for (const block of this.blocks) {
        if (block === base || found.includes(block)) continue;
        const position = locate(block);
        if (this.drawn(below)) {
          if (this.upon(block, position, below, at, REST)) {
            found.push(block);
            queue.push(block);
          }
          continue;
        }
        const top = sloped ? surfaceUnderRect(base, at, position[0], position[2], this.box(block)[0] / 2, this.box(block)[2] / 2) : flatTop;
        if (top === undefined || Math.abs(position[1] - this.box(block)[1] / 2 - top) > REST) continue;
        if (Math.abs(position[0] - at[0]) >= (this.box(below)[0] + this.box(block)[0]) / 2 - EPSILON ||
            Math.abs(position[2] - at[2]) >= (this.box(below)[2] + this.box(block)[2]) / 2 - EPSILON) continue;
        found.push(block);
        queue.push(block);
      }
    }
    return found;
  }

  /**
   * Slides a block carried by a belt by (dx, dz) when nothing is in the way (`free`: the robot is
   * not there), then rests it on what is under it: at the end of the belt it drops to the floor.
   * `turn`: how much a curved belt turns it on the way (radians).
   */
  carry(block: Entity, dx: number, dz: number, locate: Locate, free: Free, turn = 0, seconds = 0) {
    const from = locate(block);
    // Round a curved belt (docs/223) it turns with it; out of it, the straight one squares it.
    const yaw = this.angle(block);
    const off = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2) - yaw;
    if (turn) this.setYaw(block, yaw + turn);
    else if (off && Math.abs(off) < BELT_SQUARES) this.setYaw(block, yaw + Math.sign(off) * Math.min(Math.abs(off), STRAIGHTEN * seconds));
    const to: Position = [from[0] + dx, from[1], from[2] + dz];
    const others = this.solids.filter(entity => entity.id !== block.id);
    // Lot CONVOYEURS-1: from one belt to the next, a block rides over a lip of CARRY_LIP (two
    // pieces of a line meet a few millimetres apart in height); `rest` then puts it on top.
    const size = this.box(block);
    const lifted: Position = [to[0], to[1] + CARRY_LIP / 2, to[2]];
    const shorter: Position = [size[0], Math.max(EPSILON, size[1] - CARRY_LIP), size[2]];
    if (!free(to, size, block) || (this.parts.size ? this.meets(block, lifted, shorter[1], block, NO_CARGO, locate)
      : others.some(entity => overlaps(lifted, shorter, locate(entity), this.box(entity))))) {
      if (this.angle(block) !== yaw) this.setYaw(block, yaw);
      return false;
    }
    const dynamic = this.dynamics.get(block);
    to[1] = this.rest(block, to, from[1], locate, dynamic);
    this.positions.set(block.id, to);
    if (dynamic) this.wake(block);
    return true;
  }

  /** Its boxes: those drawn on it, or itself. */
  pieces(block: Entity): readonly Entity[] {
    return this.parts.get(block) ?? [block];
  }

  /** Does `act` as if these turned boxes were not there: what they push, or carry, is not held by them. */
  past<Result>(boxes: readonly TurnedBox[], act: () => Result): Result {
    const all = this.solids;
    this.solids = all.filter(entity => { const turned = turnedOf(entity); return !turned || !boxes.includes(turned); });
    const done = act();
    this.solids = all;
    return done;
  }

  /** Puts each block at `to`, turned by `turn`, with what stands on it, as rigid wholes that go together (inside a batch); false: a solid is in the way. */
  ride(moves: readonly { readonly block: Entity; readonly to: Readonly<Position>; readonly turn: number }[], locate: Locate) {
    const gone: Entity[] = [];
    const wholes = moves.map(({ block }) => [block, ...this.cargo(block, locate)]);
    moves.forEach(({ block, to, turn }, index) => {
      const from = [...locate(block)] as Position, c = Math.cos(turn), s = Math.sin(turn);
      for (const item of wholes[index]!) {
        if (gone.includes(item)) continue;
        gone.push(item);
        if (!this.saved.has(item.id)) this.saved.set(item.id, this.positions.get(item.id));
        if (!this.savedYaws.has(item.id)) this.savedYaws.set(item.id, this.yaws.get(item.id));
        const [x, y, z] = locate(item), dx = x - from[0], dz = z - from[2];
        this.positions.set(item.id, [to[0] + dx * c + dz * s, y + to[1] - from[1], to[2] - dx * s + dz * c]);
        if (turn) this.setYaw(item, this.angle(item) + turn);
        this.wake(item);
      }
    });
    return !gone.some(item => this.seated.has(item.id) || this.meets(item, locate(item), this.box(item)[1], item, gone, locate));
  }

  /** Moves blocks vertically (carried by a lift). */
  raise(blocks: readonly Entity[], delta: number, locate: Locate) {
    for (const block of blocks) {
      const [x, y, z] = locate(block);
      this.positions.set(block.id, [x, y + delta, z]);
    }
  }

  /** Step of one press of E for this block. */
  static step(block: Entity) {
    return block.mechanism?.type === 'push-block' ? block.mechanism.step ?? PUSH_STEP : PUSH_STEP;
  }

  /**
   * Slides `block` by `delta` along `axis` (0: x, 2: z), with the blocks stacked on it, when the
   * swept path is clear of every other solid; then rests it on what is under it (a lip of
   * BLOCK_STEP is climbed, a ledge is fallen from), its cargo following by the same height.
   * `upToContact` (a push by driving): when a solid is in the way, as far as it, not nothing.
   * Returns the distance moved (signed, 0: nothing moved); `revert` puts back the last slide. This runs at each tick of a push by
   * contact: the solids are scanned in place (no filtered copy), the scratch boxes are reused.
   */
  slide(block: Entity, axis: 0 | 2, delta: number, locate: Locate, upToContact = false): number {
    if (!this.batch) { this.saved.clear(); this.savedYaws.clear(); }
    if (this.seated.has(block.id)) return 0;
    const dynamic = this.dynamics.get(block);
    // `physics.carry: false`: what is stacked on it stays behind, and is put down or falls after.
    const riders = this.cargo(block, locate);
    const cargo = dynamic && !dynamic.physics.carry ? NO_CARGO : riders;
    const from = locate(block);
    if (this.exact) {
      // A block has pivoted (ADR 0151), or is of several boxes: exact tests of the turned boxes where the move ends (a tick
      // moves a block 1.5 cm at most); up to contact, the farthest free place by halving the gap.
      const clear = (move: number) => {
        const lifted: Position = [from[0], from[1] + BLOCK_STEP / 2, from[2]];
        lifted[axis] += move;
        if (this.meets(block, lifted, this.box(block)[1] - BLOCK_STEP, block, cargo, locate)) return false;
        for (const item of cargo) {
          const at: Position = [...locate(item)];
          at[axis] += move;
          if (this.meets(item, at, this.box(item)[1], block, cargo, locate)) return false;
        }
        return true;
      };
      if (!clear(delta)) {
        if (!upToContact) return 0;
        let free = 0;
        for (let step = 0, blocked = delta; step < SEARCH; step++) {
          const middle = (free + blocked) / 2;
          if (clear(middle)) free = middle; else blocked = middle;
        }
        delta = free;
      }
      if (!(Math.abs(delta) > EPSILON)) return 0;
    } else {
    // Up to contact (a push by driving): as far as the nearest solid in the way, short of touching it.
    if (upToContact) delta = Math.sign(delta) * Math.min(Math.abs(delta), this.room(block, block, cargo, axis, delta, locate, BLOCK_STEP),
      ...cargo.map(item => this.room(item, block, cargo, axis, delta, locate, 0)));
    if (!(Math.abs(delta) > EPSILON)) return 0;
    // The swept box leaves out the lowest BLOCK_STEP: the block slides over a low lip.
    const center = this.center;
    const swept = this.swept;
    center[0] = from[0]; center[1] = from[1] + BLOCK_STEP / 2; center[2] = from[2];
    center[axis] += delta / 2;
    swept[0] = this.box(block)[0]; swept[1] = this.box(block)[1] - BLOCK_STEP; swept[2] = this.box(block)[2];
    swept[axis] += Math.abs(delta);
    if (this.blocked(center, swept, block, cargo, locate)) return 0;
    for (const item of cargo) {
      const at = locate(item);
      center[0] = at[0]; center[1] = at[1]; center[2] = at[2];
      center[axis] += delta / 2;
      swept[0] = this.box(item)[0]; swept[1] = this.box(item)[1]; swept[2] = this.box(item)[2];
      swept[axis] += Math.abs(delta);
      if (this.blocked(center, swept, block, cargo, locate)) return 0;
    }
    }
    const to: Position = [from[0], from[1], from[2]];
    to[axis] += delta;
    // Onto a lip, or off a ledge: the block rests on the highest solid under it (or the floor).
    to[1] = this.rest(block, to, from[1], locate, dynamic);
    const rise = to[1] - from[1];
    const before = cargo.map(item => this.positions.get(item.id));
    const own = this.positions.get(block.id);
    if (!this.saved.has(block.id)) this.saved.set(block.id, own);
    for (const item of cargo) if (!this.saved.has(item.id)) this.saved.set(item.id, this.positions.get(item.id));
    const moved: Position[] = cargo.map(item => {
      const at = locate(item);
      const next: Position = [at[0], at[1] + rise, at[2]];
      next[axis] += delta;
      return next;
    });
    this.positions.set(block.id, to);
    cargo.forEach((item, index) => this.positions.set(item.id, moved[index]!));
    if (this.exact
      ? this.meets(block, to, this.box(block)[1], block, cargo, locate) || cargo.some((item, index) => this.meets(item, moved[index]!, this.box(item)[1], block, cargo, locate))
      : this.blocked(to, this.box(block), block, cargo, locate) || cargo.some((item, index) => this.blocked(moved[index]!, this.box(item), block, cargo, locate))) {
      // Only this move is put back (inside a batch, the earlier ones stay).
      if (own) this.positions.set(block.id, own); else this.positions.delete(block.id);
      cargo.forEach((item, index) => { const at = before[index]; if (at) this.positions.set(item.id, at); else this.positions.delete(item.id); });
      if (!this.batch) this.saved.clear();
      return 0;
    }
    if (dynamic) this.wake(block);
    if (cargo !== riders) {
      // Left behind: a block with gravity falls from there, another one is put down at once.
      for (const rider of riders) {
        const riderDynamic = this.dynamics.get(rider);
        if (riderDynamic?.physics.gravity) {
          this.wake(rider);
          continue;
        }
        const at = locate(rider);
        if (!this.saved.has(rider.id)) this.saved.set(rider.id, this.positions.get(rider.id));
        this.positions.set(rider.id, [at[0], this.supportUnder(rider, at, locate, 0, riderDynamic) + this.box(rider)[1] / 2, at[2]]);
      }
    } else if (this.dynamics.size) for (const item of cargo) this.wake(item);
    return delta;
  }

  /**
   * How far `item` (the block, or a box it carries) may travel by up to `delta` along `axis`
   * before a solid stops it, less a micron: the gap to the nearest solid its swept box meets
   * (`lip`: the lowest part left out, as for the block). 0 when one is already against it.
   */
  private room(item: Entity, block: Entity, cargo: readonly Entity[], axis: 0 | 2, delta: number, locate: Locate, lip: number) {
    const at = locate(item);
    const sign = Math.sign(delta);
    const center = this.center;
    const swept = this.swept;
    center[0] = at[0]; center[1] = at[1] + lip / 2; center[2] = at[2];
    center[axis] += delta / 2;
    swept[0] = this.box(item)[0]; swept[1] = this.box(item)[1] - lip; swept[2] = this.box(item)[2];
    swept[axis] += Math.abs(delta);
    let room = Math.abs(delta);
    for (const entity of this.solids) {
      if (entity === block || (cargo.length > 0 && cargo.includes(entity))) continue;
      const position = locate(entity);
      if (!overlaps(center, swept, position, this.box(entity)) || !leans(entity, center, swept)) continue;
      const gap = sign * (position[axis] - at[axis]) - (this.box(entity)[axis] + this.box(item)[axis]) / 2;
      room = Math.min(room, Math.max(0, gap - CONTACT));
    }
    return room;
  }

  /** Puts back what the last `slide` moved (a refused publication, a robot that cannot follow). */
  revert() {
    for (const [id, position] of this.saved) {
      if (position) this.positions.set(id, position);
      else this.positions.delete(id);
    }
    for (const [id, yaw] of this.savedYaws) {
      const block = this.blocks.find(candidate => candidate.id === id)!;
      if (yaw === undefined) { this.yaws.delete(id); this.boxes.delete(id); } else this.setYaw(block, yaw);
    }
    this.saved.clear();
    this.savedYaws.clear();
  }

  /** Whether the box overlaps a solid other than the block and its cargo. */
  private blocked(at: Position, size: Position, block: Entity, cargo: readonly Entity[], locate: Locate) {
    for (const entity of this.solids) {
      if (entity === block || (cargo.length > 0 && cargo.includes(entity))) continue;
      if (overlaps(at, size, locate(entity), this.box(entity)) && leans(entity, at, size)) return true;
    }
    return false;
  }

  /**
   * One press of E: the block moves one whole step or not at all (`mechanism.step`, 5 cm by default) along the axis
   * that points most from the robot to it. `publish` commits the plates; refused, it is put back.
   */
  push(block: Entity, player: Position, locate: Locate, publish: () => boolean) {
    const from = locate(block);
    const dx = from[0] - player[0];
    const dz = from[2] - player[2];
    if (Math.hypot(dx, dz) < EPSILON) return false;
    const axis = Math.abs(dx) > Math.abs(dz) ? 0 : 2;
    if (!this.slide(block, axis, Math.sign(axis === 0 ? dx : dz) * PushBlocks.step(block), locate)) return false;
    if (publish()) return true;
    this.revert();
    return false;
  }
}
