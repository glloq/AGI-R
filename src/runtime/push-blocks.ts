import type { Entity } from '../content/room';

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

  constructor(entities: Entity[]) {
    this.blocks = entities.filter(entity => entity.mechanism?.type === 'push-block');
    this.plates = entities.filter(entity => entity.mechanism?.type === 'weight-plate');
    this.solids = entities.filter(entity => entity.solid);
  }

  get state(): Record<string, Position> {
    return Object.fromEntries(this.positions);
  }

  restore(state: Record<string, Position>) {
    if (!Object.keys(state).every(id => this.blocks.some(block => block.id === id))) return false;
    this.positions.clear();
    for (const [id, position] of Object.entries(state)) this.positions.set(id, [...position]);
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

  /** Top of the highest solid under the block footprint, at most `reach` above its bottom (the floor: 0). */
  private supportUnder(block: Entity, at: Position, locate: Locate, reach = 0) {
    const bottom = at[1] - block.size[1] / 2;
    let support = 0;
    for (const entity of this.solids) {
      if (entity.id === block.id) continue;
      const position = locate(entity);
      if (Math.abs(position[0] - at[0]) >= (entity.size[0] + block.size[0]) / 2 - EPSILON ||
          Math.abs(position[2] - at[2]) >= (entity.size[2] + block.size[2]) / 2 - EPSILON) continue;
      const top = position[1] + entity.size[1] / 2;
      if (top <= bottom + reach + 1e-6 && top > support) support = top;
    }
    return reach > 0 ? support : Math.min(bottom, support);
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
    to[1] = this.supportUnder(block, to, locate, BLOCK_STEP) + block.size[1] / 2;
    this.positions.set(block.id, to);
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
    const cargo = this.cargo(block, locate);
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
    to[1] = this.supportUnder(block, to, locate, BLOCK_STEP) + block.size[1] / 2;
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
