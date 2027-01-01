import { conveyorLegBodies } from './conveyor-frame';
import { fittingBodies } from './fitting-place';
import type { Entity, Room } from './room';
import { slantSlices } from './slant-bodies';

type Vec3 = Entity['position'];
type Point = readonly [number, number];

/** Width of the slices that follow a freely turned footprint (m), and their largest number. */
const SLICE = 0.1;
const MAX_SLICES = 16;

/** A box of something R-01 moves (docs/208): a body of its own, that goes and turns with the whole. */
export interface BlockPart extends Entity {
  readonly whole: Entity;
  /** From the centre of the whole to its own, before any turn (m). */
  readonly offset: Vec3;
}
/** What a body belongs to: itself, or the block it is a box of. */
export const wholeOf = (body: Entity): Entity => (body as Partial<BlockPart>).whole ?? body;

/** A box of a solid that an animation turns, at any angle (docs/224, runtime/animation/turning.ts). */
export interface TurnedBox {
  /** Its eight corners, x, y, z one after the other. */
  readonly corners: ArrayLike<number>;
  /** The upright boxes that cover it now. */
  readonly cells: readonly TurnedCell[];
  /** Whether it meets a box standing at (x, y, z), of these half sizes, turned by `yaw` about the vertical. */
  meets(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw?: number): boolean;
  /** Its upper face leans, not too much to be driven on (docs/224): it is ground, as a ramp. */
  readonly lean: boolean;
  /** Unit normal of its upper face, upwards. */
  readonly normal: ArrayLike<number>;
  /** Height of its upper face at the point of it nearest to (x, z); with half sizes, the highest under that footprint. */
  top(x: number, z: number, hx?: number, hz?: number): number;
  /** Whether (x, z) is above its upper face. */
  over(x: number, z: number): boolean;
}
/** One of the upright boxes that cover a turned box: its place and size are written in at each move. */
export interface TurnedCell extends Entity {
  readonly turned: TurnedBox;
}
/** The turned box a body covers; undefined for any other body. */
export const turnedOf = (body: Entity): TurnedBox | undefined => (body as Partial<TurnedCell>).turned;

/** Where a box of a block is, the block being at `at` and turned by `yaw` (radians). */
export function partAt({ offset: [x, y, z] }: BlockPart, at: Vec3, yaw: number): Vec3 {
  const c = yaw ? Math.cos(yaw) : 1, s = yaw ? Math.sin(yaw) : 0;
  return [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
}

/** Boxes this close to the lowest one reach the foot of a block too (m). */
const FOOT = 0.02;

/** The boxes drawn on a block R-01 moves. It stands on its own foot: its lowest boxes go down to it. */
function blockParts(entity: Entity): BlockPart[] {
  const { colliders, ...rest } = entity;
  const lowest = Math.min(...colliders!.map(({ min }) => min[1]!)) + FOOT / entity.size[1];
  return colliders!.map(({ min, max }) => {
    const low = [min[0]!, min[1]! <= lowest ? 0 : min[1]!, min[2]!];
    const offset = entity.size.map((value, axis) => ((low[axis]! + max[axis]!) / 2 - 0.5) * value) as Vec3;
    return {
      ...rest, whole: entity, offset,
      position: entity.position.map((centre, axis) => centre + offset[axis]!) as Vec3,
      size: entity.size.map((value, axis) => (max[axis]! - low[axis]!) * value) as Vec3,
    };
  });
}

/**
 * Boxes the physics uses. A static prop with `colliders` becomes one body per collider (same id,
 * so obstruction ignore lists still work); everything else is its own box. A prop turned by a
 * free `angle` becomes thin axis-aligned slices that follow its turned footprint (the engine
 * only collides axis-aligned boxes). A raised conveyor adds the legs under its bed. Computed once per room: such props never move.
 */
export function collisionBodies(entities: readonly Entity[]): Entity[] {
  return entities.flatMap(entity => {
    const own = entity.fittings ? fittingBodies(entity) : [entity];
    return entity.mechanism?.type === 'conveyor' ? [...own, ...conveyorLegBodies(entity)] : own;
  }).flatMap(entity => {
    if (entity.jacks) return [jackBody(entity)];
    // A block R-01 moves is one box, or those drawn on it: the engine turns them itself (PORTER-1).
    if (entity.mechanism?.type === 'push-block') return entity.colliders ? blockParts(entity) : [entity];
    // A slanted wall of a duct (CONDUITS-31): it stops what its slope takes, not the box around it.
    if (entity.shear && entity.solid && !entity.shape) return slantSlices(entity).map(box => ({ ...entity, ...box, shear: undefined, surface: undefined }) as Entity);
    const { colliders, angle, ...rest } = entity;
    const boxes = colliders
      ? colliders.map(({ min, max }) => ({
        position: entity.position.map((centre, axis) => centre + ((min[axis]! + max[axis]!) / 2 - 0.5) * entity.size[axis]!) as Vec3,
        size: entity.size.map((value, axis) => (max[axis]! - min[axis]!) * value) as Vec3,
      }))
      : [{ position: entity.position, size: entity.size }];
    if (!angle) return boxes.map(box => (colliders ? { ...rest, ...box } : entity));
    return boxes.flatMap(box => turnedSlices(entity.position, box, angle).map(slice => ({ ...rest, ...slice })));
  });
}

/** A deck on jacks (docs/195): one box from its floor to its deck at work; its live height is in `runtime/jacks.ts`. */
function jackBody({ colliders: _none, ...entity }: Entity): Entity {
  void _none;
  const height = entity.form?.params.h ?? entity.size[1], thick = Math.min(height, 0.06);
  const top = entity.position[1] - entity.size[1] / 2 + thick;
  return { ...entity, position: [entity.position[0], top - height / 2, entity.position[2]], size: [entity.size[0], height, entity.size[2]] };
}

/**
 * The corners of a box's footprint (x, z) turned by `degrees` about the vertical through `pivot`
 * (three.js convention, like Object3D.rotation.y: +X goes towards −Z for a positive angle).
 */
export function turnedFootprint(pivot: Vec3, box: { position: Vec3; size: Vec3 }, degrees: number): Point[] {
  const radians = degrees * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const [w, , d] = box.size;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => {
    const x = box.position[0] - pivot[0] + sx! * w / 2;
    const z = box.position[2] - pivot[2] + sz! * d / 2;
    return [pivot[0] + x * cos + z * sin, pivot[2] - x * sin + z * cos] as const;
  });
}

/**
 * Axis-aligned slices covering a turned box: cut along the world axis where its footprint is
 * longest, each slice as deep as the footprint inside it. The overshoot is at most the slice
 * width times the slope of the sides (a few centimetres), never a gap.
 */
export function turnedSlices(pivot: Vec3, box: { position: Vec3; size: Vec3 }, degrees: number): { position: Vec3; size: Vec3 }[] {
  const corners = turnedFootprint(pivot, box, degrees);
  const xs = corners.map(([x]) => x);
  const zs = corners.map(([, z]) => z);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanZ = Math.max(...zs) - Math.min(...zs);
  // u: the axis the slices are taken along; v: the other one.
  const alongX = spanX >= spanZ;
  const u = (p: Point) => (alongX ? p[0] : p[1]);
  const v = (p: Point) => (alongX ? p[1] : p[0]);
  const low = Math.min(...corners.map(u));
  const high = Math.max(...corners.map(u));
  const count = Math.min(MAX_SLICES, Math.max(1, Math.ceil((high - low) / SLICE)));
  const step = (high - low) / count;
  const slices: { position: Vec3; size: Vec3 }[] = [];
  for (let k = 0; k < count; k++) {
    const a = low + k * step;
    const b = k === count - 1 ? high : a + step;
    // The footprint inside the strip a ≤ u ≤ b: its corners there and where its sides cross a and b.
    const values: number[] = [];
    corners.forEach((p, index) => {
      const q = corners[(index + 1) % corners.length]!;
      if (u(p) >= a - 1e-9 && u(p) <= b + 1e-9) values.push(v(p));
      for (const line of [a, b]) {
        if ((u(p) - line) * (u(q) - line) < 0) values.push(v(p) + (v(q) - v(p)) * (line - u(p)) / (u(q) - u(p)));
      }
    });
    if (!values.length) continue;
    const vMin = Math.min(...values);
    const vMax = Math.max(...values);
    const middle = [(a + b) / 2, (vMin + vMax) / 2];
    const extent = [b - a, vMax - vMin];
    slices.push({
      position: (alongX ? [middle[0], box.position[1], middle[1]] : [middle[1], box.position[1], middle[0]]) as Vec3,
      size: (alongX ? [extent[0], box.size[1], extent[1]] : [extent[1], box.size[1], extent[0]]) as Vec3,
    });
  }
  return slices;
}

/** The world box around an entity: its own box, or the box around its turned footprint. */
export function worldBox(entity: Pick<Entity, 'position' | 'size' | 'angle'>): { position: Vec3; size: Vec3 } {
  if (!entity.angle) return { position: entity.position, size: entity.size };
  const corners = turnedFootprint(entity.position, entity, entity.angle);
  const xs = corners.map(([x]) => x);
  const zs = corners.map(([, z]) => z);
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return {
    position: [(minX + maxX) / 2, entity.position[1], (minZ + maxZ) / 2],
    size: [maxX - minX, entity.size[1], maxZ - minZ],
  };
}

/**
 * The boxes of the solid pipes of a level (v61, docs/55 § 8.3), as bodies: solid, never moving,
 * each with the id of its pipe. They are not entities of the room: they use none of its 250
 * objects, and nothing of the logic reads them.
 */
export function routeBodies(room: Pick<Room, 'routes'>): Entity[] {
  return (room.routes ?? []).flatMap(route => (route.bodies ?? []).map(({ position, size }) =>
    ({ id: route.id, label: route.id, position, size, color: '#808080', solid: true }) as Entity));
}
