import type { Entity } from '../content/room';
import { combineSurfaces, NEUTRAL_SURFACE, resolveBlock, resolveSurface, type BlockPhysics, type SurfacePhysics } from '../content/physics-materials';
import { GRAVITY, isSlope, surfaceUnderRect } from './terrain';

type Position = Entity['position'];
type Locate = (entity: Entity) => Position;
/** Default step of one press of E (v39, ADR 0086): fine placement, 5 cm. */
export const PUSH_STEP = 0.05;
/** Range of the step an author may give a block (`mechanism.step`), in metres. */
export const PUSH_STEP_RANGE = [0.02, 0.1] as const;
/** Top speed of the robot while it pushes a block by driving into it (m/s, ADR 0086). */
export const PUSH_SPEED = 0.45;
const EPSILON = 1e-8;
/** Gap left between a block pushed up to contact and the solid that stops it (m). */
const CONTACT = 1e-6;
/** A pushed block slides over a lip this high (a lift platform at floor level, a threshold). */
export const BLOCK_STEP = 0.07;
/** Gap under which a block rests on what is below it. */
const REST = 0.02;
/** Outward speed of a block tipping off a ledge once its centre is past the edge (m/s, ADR 0132). */
const TIP_SPEED = 0.6;
/** Share of the footprint, around its centre, that must be held up for a block with gravity to stay. */
const CENTRE = 0.1;
/**
 * Share of Coulomb's deceleration a gliding block gets: pushes are slow (0.45 m/s), the glide
 * must still be seen (4 cm on concrete, 70 cm on ice).
 */
const GLIDE = 0.25;
const NO_CARGO: Entity[] = [];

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

export class PushBlocks {
  private readonly blocks: Entity[];
  private readonly plates: Entity[];
  private readonly solids: Entity[];
  private readonly positions = new Map<string, Position>();
  /** What the last slide moved, and from where (undefined: the block's authored place). */
  private readonly saved = new Map<string, Position | undefined>();
  /** Scratch boxes of the swept tests, reused at every slide. */
  private readonly center: [number, number, number] = [0, 0, 0];
  private readonly swept: [number, number, number] = [0, 0, 0];

  /** Blocks with `physics` (v60): the others move as before, and none of what follows runs for them. */
  private readonly dynamics = new Map<Entity, Dynamic>();
  private readonly slopes: Entity[];
  /**
   * Awake blocks and their velocity (ADR 0132): gliding after a push, falling, sliding down a
   * ramp, tipping off a ledge. A block at rest is not in it and costs nothing (« sommeil »).
   */
  private readonly motion = new Map<string, BlockMotion>();
  /** The body the last `supportUnder` found under the block (undefined: the base floor). */
  private under: Entity | undefined;
  /** Diagnostics (Lab): swept or support tests of solids made by the dynamics since the world was made. */
  tests = 0;

  /** `surface`: the resolved physical material of a body (undefined: the base floor), from the world. */
  constructor(entities: Entity[], private readonly surface: (entity: Entity | undefined) => SurfacePhysics = () => NEUTRAL_SURFACE) {
    this.blocks = entities.filter(entity => entity.mechanism?.type === 'push-block');
    this.plates = entities.filter(entity => entity.mechanism?.type === 'weight-plate');
    this.solids = entities.filter(entity => entity.solid);
    this.slopes = entities.filter(isSlope);
    for (const block of this.blocks) {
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

  restore(state: Record<string, Position>, motion?: Record<string, BlockMotion>) {
    if (!Object.keys(state).every(id => this.blocks.some(block => block.id === id))) return false;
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
        Math.abs(bx - x) <= width / 2 && Math.abs(bz - z) <= depth / 2 && Math.abs(by - block.size[1] / 2 - top) <= 0.05));
      for (let grown = true; grown;) {
        grown = false;
        for (const item of placed) {
          if (counted.has(item)) continue;
          const bottom = item.at[1] - item.block.size[1] / 2;
          if ([...counted].some(below => Math.abs(below.at[1] + below.block.size[1] / 2 - bottom) <= 0.05 &&
              footprint(item.at, item.block.size, below.at, below.block.size))) {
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

  intersectsMovedActuator(before: Locate, after: Locate) {
    return this.solids.some(entity => {
      if (entity.mechanism?.type !== 'door' && entity.mechanism?.type !== 'slider') return false;
      const from = before(entity);
      const to = after(entity);
      if (from.every((value, axis) => value === to[axis])) return false;
      return this.blocks.some(block => overlaps(to, entity.size, after(block), block.size));
    });
  }

  /**
   * Top of the highest solid under the block footprint, at most `reach` above its bottom (the
   * floor: 0); the body found is left in `under`. A block that slides (`physics.slide`) also rests
   * on ramps and stairs. `share`: only that share of the footprint, around its centre.
   */
  private supportUnder(block: Entity, at: Position, locate: Locate, reach = 0, dynamic?: Dynamic, share = 1) {
    const bottom = at[1] - block.size[1] / 2;
    const sizeX = share === 1 ? block.size[0] : block.size[0] * share;
    const sizeZ = share === 1 ? block.size[2] : block.size[2] * share;
    let support = 0;
    this.under = undefined;
    for (const entity of this.solids) {
      if (entity.id === block.id) continue;
      const position = locate(entity);
      if (Math.abs(position[0] - at[0]) >= (entity.size[0] + sizeX) / 2 - EPSILON ||
          Math.abs(position[2] - at[2]) >= (entity.size[2] + sizeZ) / 2 - EPSILON) continue;
      const top = position[1] + entity.size[1] / 2;
      if (top <= bottom + reach + 1e-6 && top > support) {
        support = top;
        this.under = entity;
      }
    }
    if (dynamic?.physics.slide) {
      for (const slope of this.slopes) {
        const top = surfaceUnderRect(slope, locate(slope), at[0], at[2], sizeX / 2, sizeZ / 2);
        if (top !== undefined && top <= bottom + reach + 1e-6 && top > support) {
          support = top;
          this.under = slope;
        }
      }
    }
    return reach > 0 ? support : Math.min(bottom, support);
  }

  /**
   * Height of a block's centre once moved to `to` from the height `from`: on the highest support
   * under it (a lip is climbed). A block with gravity whose support is lower stays at its height
   * and wakes: it falls from there, tick by tick, instead of dropping at once.
   */
  private rest(block: Entity, to: Position, from: number, locate: Locate, dynamic: Dynamic | undefined) {
    const y = this.supportUnder(block, to, locate, BLOCK_STEP, dynamic) + block.size[1] / 2;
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
   * block without `physics` always moves at the full push speed, as before v60.
   */
  effort(block: Entity, capacity: number, moving: boolean, locate: Locate) {
    const dynamic = this.dynamics.get(block);
    if (!dynamic) return 1;
    const { physics } = dynamic;
    this.supportUnder(block, locate(block), locate, 0, dynamic);
    const surface = this.contactOf(dynamic, this.under);
    let share = (1 - physics.resistance) * (1 - surface.drag);
    if (physics.mass !== undefined) {
      const load = physics.mass * surface.friction / capacity;
      if (load > 1 || (!moving && physics.mass * surface.grip + physics.threshold > capacity)) return 0;
      share *= Math.max(0.25, Math.min(1, 1.25 - load));
    }
    return share;
  }

  /** What a push must overcome (Lab diagnostic, never called by the tick): kg to start it, kg to keep it going. */
  need(block: Entity, locate: Locate) {
    const dynamic = this.dynamics.get(block);
    if (!dynamic || dynamic.physics.mass === undefined) return undefined;
    this.supportUnder(block, locate(block), locate, 0, dynamic);
    const surface = combineSurfaces(dynamic.contact, this.surface(this.under));
    return { start: dynamic.physics.mass * surface.grip + dynamic.physics.threshold, keep: dynamic.physics.mass * surface.friction, grip: surface.grip, friction: surface.friction };
  }

  /** The robot lets go of a block it pushed at `velocity` along `axis`: it keeps its share of it (`inertia`). */
  release(block: Entity, axis: 0 | 2, velocity: number) {
    const dynamic = this.dynamics.get(block);
    if (!dynamic || !(dynamic.physics.inertia > 0)) return;
    this.wake(block);
    this.motion.get(block.id)![axis] = velocity * dynamic.physics.inertia;
  }

  /**
   * One tick of the awake blocks (ADR 0132): a fall under gravity, the pull of a slope steeper
   * than the adherence holds, the glide that friction wears down, a block tipping off a ledge once
   * its centre is past the edge. Each moves through `slide` (same swept tests, same stacking), is
   * never moved into the robot (`free`), and goes back to sleep once at rest. Returns whether a
   * block moved (the plates and the light paths are then recomputed, as for a push).
   */
  advance(seconds: number, locate: Locate, free: (at: Position, size: Position) => boolean) {
    let moved = false;
    for (const [id, velocity] of this.motion) {
      const block = this.blocks.find(candidate => candidate.id === id)!;
      const dynamic = this.dynamics.get(block)!;
      const { physics } = dynamic;
      const at = locate(block);
      const half = block.size[1] / 2;
      const bottom = at[1] - half;
      // A block that follows slopes is lifted onto the surface under it (a lip's height at most).
      const floor = this.supportUnder(block, at, locate, physics.slide && velocity[1] === 0 ? BLOCK_STEP : 0, dynamic);
      const under = this.under;
      this.tests += this.solids.length;
      let busy = false;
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
        if (free(to, block.size)) {
          this.positions.set(id, to);
          if (cargo.length) this.raise(cargo, drop, locate);
          moved = busy = true;
        }
        if (!busy || to[1] - half - floor <= 1e-6) velocity[1] = 0;
      } else {
        velocity[1] = 0;
        const slope = under && isSlope(under) ? under : undefined;
        let pulled = false;
        if (physics.gravity && !slope && under && bottom - this.supportUnder(block, at, locate, 0, dynamic, CENTRE) > REST) {
          // Its centre is past the edge: it tips off, away from what still holds it.
          const base = locate(under);
          const dx = (at[0] - base[0]) / under.size[0];
          const dz = (at[2] - base[2]) / under.size[2];
          const axis = Math.abs(dx) >= Math.abs(dz) ? 0 : 2;
          const sign = Math.sign(axis === 0 ? dx : dz) || 1;
          if (velocity[axis] * sign < TIP_SPEED) velocity[axis] = sign * TIP_SPEED;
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
        if (done !== 0 && !free(locate(block), block.size)) {
          this.revert();
          done = 0;
        }
        if (done !== step) velocity[axis] = 0;
        if (done !== 0) moved = busy = true;
      }
      if (!busy && velocity[0] === 0 && velocity[1] === 0 && velocity[2] === 0) this.motion.delete(id);
    }
    return moved;
  }

  /** Blocks resting on `base` (a lift platform), and the blocks stacked on them. */
  cargo(base: Entity, locate: Locate): Entity[] {
    const found: Entity[] = [];
    const queue = [base];
    while (queue.length) {
      const below = queue.shift()!;
      const at = locate(below);
      const top = at[1] + below.size[1] / 2;
      for (const block of this.blocks) {
        if (block === base || found.includes(block)) continue;
        const position = locate(block);
        if (Math.abs(position[1] - block.size[1] / 2 - top) > REST) continue;
        if (Math.abs(position[0] - at[0]) >= (below.size[0] + block.size[0]) / 2 - EPSILON ||
            Math.abs(position[2] - at[2]) >= (below.size[2] + block.size[2]) / 2 - EPSILON) continue;
        found.push(block);
        queue.push(block);
      }
    }
    return found;
  }

  /**
   * Slides a block carried by a belt by (dx, dz) when nothing is in the way (`free`: the robot is
   * not there), then rests it on what is under it: at the end of the belt it drops to the floor.
   */
  carry(block: Entity, dx: number, dz: number, locate: Locate, free: (at: Position, size: Position) => boolean) {
    const from = locate(block);
    const to: Position = [from[0] + dx, from[1], from[2] + dz];
    const others = this.solids.filter(entity => entity.id !== block.id);
    if (!free(to, block.size) || others.some(entity => overlaps(to, block.size, locate(entity), entity.size))) return false;
    const dynamic = this.dynamics.get(block);
    to[1] = this.rest(block, to, from[1], locate, dynamic);
    this.positions.set(block.id, to);
    if (dynamic) this.wake(block);
    return true;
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
    this.saved.clear();
    const dynamic = this.dynamics.get(block);
    // `physics.carry: false`: what is stacked on it stays behind, and is put down or falls after.
    const riders = this.cargo(block, locate);
    const cargo = dynamic && !dynamic.physics.carry ? NO_CARGO : riders;
    const from = locate(block);
    // Up to contact (a push by driving): as far as the nearest solid in the way, short of touching it.
    if (upToContact) delta = Math.sign(delta) * Math.min(Math.abs(delta), this.room(block, block, cargo, axis, delta, locate, BLOCK_STEP),
      ...cargo.map(item => this.room(item, block, cargo, axis, delta, locate, 0)));
    if (!(Math.abs(delta) > EPSILON)) return 0;
    // The swept box leaves out the lowest BLOCK_STEP: the block slides over a low lip.
    const center = this.center;
    const swept = this.swept;
    center[0] = from[0]; center[1] = from[1] + BLOCK_STEP / 2; center[2] = from[2];
    center[axis] += delta / 2;
    swept[0] = block.size[0]; swept[1] = block.size[1] - BLOCK_STEP; swept[2] = block.size[2];
    swept[axis] += Math.abs(delta);
    if (this.blocked(center, swept, block, cargo, locate)) return 0;
    for (const item of cargo) {
      const at = locate(item);
      center[0] = at[0]; center[1] = at[1]; center[2] = at[2];
      center[axis] += delta / 2;
      swept[0] = item.size[0]; swept[1] = item.size[1]; swept[2] = item.size[2];
      swept[axis] += Math.abs(delta);
      if (this.blocked(center, swept, block, cargo, locate)) return 0;
    }
    const to: Position = [from[0], from[1], from[2]];
    to[axis] += delta;
    // Onto a lip, or off a ledge: the block rests on the highest solid under it (or the floor).
    to[1] = this.rest(block, to, from[1], locate, dynamic);
    const rise = to[1] - from[1];
    this.saved.set(block.id, this.positions.get(block.id));
    for (const item of cargo) this.saved.set(item.id, this.positions.get(item.id));
    const moved: Position[] = cargo.map(item => {
      const at = locate(item);
      const next: Position = [at[0], at[1] + rise, at[2]];
      next[axis] += delta;
      return next;
    });
    this.positions.set(block.id, to);
    cargo.forEach((item, index) => this.positions.set(item.id, moved[index]!));
    if (this.blocked(to, block.size, block, cargo, locate) ||
        cargo.some((item, index) => this.blocked(moved[index]!, item.size, block, cargo, locate))) {
      this.revert();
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
        this.saved.set(rider.id, this.positions.get(rider.id));
        this.positions.set(rider.id, [at[0], this.supportUnder(rider, at, locate, 0, riderDynamic) + rider.size[1] / 2, at[2]]);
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
    swept[0] = item.size[0]; swept[1] = item.size[1] - lip; swept[2] = item.size[2];
    swept[axis] += Math.abs(delta);
    let room = Math.abs(delta);
    for (const entity of this.solids) {
      if (entity === block || (cargo.length > 0 && cargo.includes(entity))) continue;
      const position = locate(entity);
      if (!overlaps(center, swept, position, entity.size)) continue;
      const gap = sign * (position[axis] - at[axis]) - (entity.size[axis] + item.size[axis]) / 2;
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
    this.saved.clear();
  }

  /** Whether the box overlaps a solid other than the block and its cargo. */
  private blocked(at: Position, size: Position, block: Entity, cargo: readonly Entity[], locate: Locate) {
    for (const entity of this.solids) {
      if (entity === block || (cargo.length > 0 && cargo.includes(entity))) continue;
      if (overlaps(at, size, locate(entity), entity.size)) return true;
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
