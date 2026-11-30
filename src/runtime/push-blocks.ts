import type { Entity } from '../content/room';

type Position = Entity['position'];
type Locate = (entity: Entity) => Position;
const STEP = 0.25;
const EPSILON = 1e-8;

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

  signals() {
    return this.plates.map(plate => {
      const [x, y, z] = plate.position;
      const [width, height, depth] = plate.size;
      const top = y + height / 2;
      let weight = 0;
      for (const block of this.blocks) {
        const [bx, by, bz] = this.positions.get(block.id) ?? block.position;
        if (Math.abs(bx - x) <= width / 2 && Math.abs(bz - z) <= depth / 2 &&
            Math.abs(by - block.size[1] / 2 - top) <= 0.05 && block.mechanism?.type === 'push-block') {
          weight += block.mechanism.weight;
        }
      }
      return [plate.id, plate.mechanism?.type === 'weight-plate' && weight >= plate.mechanism.threshold] as const;
    });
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

  push(block: Entity, player: Position, locate: Locate, publish: () => boolean) {
    const from = locate(block);
    const dx = from[0] - player[0];
    const dz = from[2] - player[2];
    if (Math.hypot(dx, dz) < EPSILON) return false;
    const axis = Math.abs(dx) > Math.abs(dz) ? 0 : 2;
    const to: Position = [...from];
    to[axis] += Math.sign(axis === 0 ? dx : dz) * STEP;
    const center: Position = [...from];
    center[axis] = (from[axis] + to[axis]) / 2;
    const swept: Position = [...block.size];
    swept[axis] += STEP;
    if (this.solids.some(entity => entity.id !== block.id && overlaps(center, swept, locate(entity), entity.size))) {
      return false;
    }
    this.positions.set(block.id, to);
    if (publish()) return true;
    this.positions.set(block.id, from);
    return false;
  }
}
