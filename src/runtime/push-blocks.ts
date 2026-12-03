import type { Entity } from '../content/room';

type Position = Entity['position'];
type Locate = (entity: Entity) => Position;
const STEP = 0.25;
const EPSILON = 1e-8;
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

  push(block: Entity, player: Position, locate: Locate, publish: () => boolean) {
    const from = locate(block);
    const dx = from[0] - player[0];
    const dz = from[2] - player[2];
    if (Math.hypot(dx, dz) < EPSILON) return false;
    const axis = Math.abs(dx) > Math.abs(dz) ? 0 : 2;
    const to: Position = [...from];
    to[axis] += Math.sign(axis === 0 ? dx : dz) * STEP;
    // The swept box leaves out the lowest BLOCK_STEP: the block slides over a low lip.
    const center: Position = [...from];
    center[axis] = (from[axis] + to[axis]) / 2;
    center[1] += BLOCK_STEP / 2;
    const swept: Position = [...block.size];
    swept[axis] += STEP;
    swept[1] -= BLOCK_STEP;
    const others = this.solids.filter(entity => entity.id !== block.id);
    if (others.some(entity => overlaps(center, swept, locate(entity), entity.size))) return false;
    // Onto a lip, or off a ledge: the block rests on the highest solid under it (or the floor).
    to[1] = this.supportUnder(block, to, locate, BLOCK_STEP) + block.size[1] / 2;
    if (others.some(entity => overlaps(to, block.size, locate(entity), entity.size))) return false;
    this.positions.set(block.id, to);
    if (publish()) return true;
    this.positions.set(block.id, from);
    return false;
  }
}
