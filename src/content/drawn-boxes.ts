import { withMesh } from './mesh-config';
import { alongAxis } from './points-3d';
import type { Entity } from './room';

/**
 * Collision boxes an author draws by hand on an object (docs/208). Pure: the gestures are in
 * `apps/box-tool.ts`. A box is worked on in metres from the low corner of the object's box, in the
 * object's own frame (turned back by its free `angle`), and stored as `colliders`: fractions of that
 * box, that follow its moves, its size and its turns. `mesh.lod: 'drawn'` says they are the
 * author's: a change of model or of shape leaves them.
 */

export type V3 = [number, number, number];
export interface Box { min: V3; max: V3 }
type Collider = NonNullable<Entity['colliders']>[number];
type Placed = Pick<Entity, 'position' | 'size' | 'angle'>;

/** The most boxes of an object (as the schema). */
export const MAX_BOXES = 12;
/** Step of a drawn box (m), and the thinnest it may be. */
export const BOX_STEP = 0.01;

/** Why this object cannot have boxes of its own (undefined: it can). */
export function drawRefusal(entity: Entity): string | undefined {
  if (entity.structure) return 'une pièce du plan se règle dans l’outil Pièces';
  if (entity.mechanism?.type === 'zone') return 'une zone n’arrête rien';
  if (entity.mechanism?.type === 'push-block' || entity.grippable) return 'un objet que R-01 bouge se heurte par sa boîte entière';
  if (entity.mechanism) return 'un objet qui a un mécanisme se heurte par sa boîte entière';
  if (entity.shape === 'ramp' || entity.shape === 'stairs') return 'une rampe ou un escalier suit sa pente';
  if (entity.jacks || entity.slime || entity.mount !== undefined || entity.backstage) return 'ses collisions sont celles de son mouvement';
  return undefined;
}

const least = (size: number) => Math.min(BOX_STEP, size);
const snap = (value: number, size: number) => {
  // The far side of the object is reached even when its size is no whole number of steps.
  const near = Math.round(value / BOX_STEP) * BOX_STEP;
  return Math.max(0, Math.min(size, size - value < BOX_STEP / 2 ? size : Number(near.toFixed(4))));
};

export const boxesOf = (entity: Pick<Entity, 'size' | 'colliders'>): Box[] => (entity.colliders ?? []).map(({ min, max }) => ({
  min: min.map((value, k) => value * entity.size[k]!) as V3, max: max.map((value, k) => value * entity.size[k]!) as V3,
}));

/** The entity with these boxes, solid; none left: it collides as its whole box again. */
export function withDrawnBoxes(entity: Entity, boxes: readonly Box[]): Entity {
  const { colliders: _old, ...rest } = entity;
  void _old;
  const share = (value: number, k: number) => Math.min(1, Math.max(0, Math.round(value / entity.size[k]! * 1e6) / 1e6));
  const colliders: Collider[] = boxes.map(({ min, max }) => ({ min: min.map(share) as V3, max: max.map(share) as V3 }));
  const solid = withMesh({ ...rest, solid: true }, { geometric: undefined, lod: colliders.length ? 'drawn' : undefined });
  return colliders.length ? { ...solid, colliders } : solid;
}

function turned([x, y, z]: V3, degrees: number): V3 {
  if (!degrees) return [x, y, z];
  const radians = degrees * Math.PI / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  return [x * cos + z * sin, y, -x * sin + z * cos];
}

/** A point of the object's frame (m from its low corner), in the room. */
export function toRoom({ position, size, angle }: Placed, point: Readonly<V3>): V3 {
  const at = turned(point.map((value, k) => value - size[k]! / 2) as V3, angle ?? 0);
  return at.map((value, k) => value + position[k]!) as V3;
}

export interface Ray { origin: V3; direction: V3 }

/** A ray of the view, in the object's frame. */
export function toObject({ position, size, angle }: Placed, origin: readonly number[], direction: readonly number[]): Ray {
  const back = -(angle ?? 0);
  return {
    origin: turned(origin.map((value, k) => value - position[k]!) as V3, back).map((value, k) => value + size[k]! / 2) as V3,
    direction: turned([...direction] as V3, back),
  };
}

export interface BoxHit { point: V3; distance: number; axis: 0 | 1 | 2 }

/** Where a ray enters a box, and the axis of the face it enters by. */
export function hitBox({ origin, direction }: Ray, { min, max }: Box): BoxHit | undefined {
  let near = 0;
  let far = Infinity;
  let axis: 0 | 1 | 2 | undefined;
  for (const k of [0, 1, 2] as const) {
    if (Math.abs(direction[k]) < 1e-12) {
      if (origin[k] < min[k] || origin[k] > max[k]) return undefined;
      continue;
    }
    const ends = [(min[k] - origin[k]) / direction[k], (max[k] - origin[k]) / direction[k]] as const;
    if (Math.min(...ends) > near) [near, axis] = [Math.min(...ends), k];
    far = Math.min(far, Math.max(...ends));
  }
  // The eye inside the box sees no face to press.
  if (axis === undefined || near > far) return undefined;
  return { point: origin.map((value, k) => value + direction[k]! * near) as V3, distance: near, axis };
}

/** The boxes a ray goes through, nearest first. */
export function boxesUnder(ray: Ray, boxes: readonly Box[]): (BoxHit & { index: number })[] {
  return boxes.flatMap((box, index) => {
    const hit = hitBox(ray, box);
    return hit ? [{ ...hit, index }] : [];
  }).sort((a, b) => a.distance - b.distance);
}

/** Where a ray meets the plane across `axis` through `at` (undefined: it runs along it, or away). */
export function onPlane({ origin, direction }: Ray, axis: 0 | 1 | 2, at: number): V3 | undefined {
  if (Math.abs(direction[axis]) < 1e-3) return undefined;
  const distance = (at - origin[axis]) / direction[axis];
  return distance > 0 ? origin.map((value, k) => value + direction[k]! * distance) as V3 : undefined;
}

/** The rectangle drawn on a face of the object, from side to side of it along `axis` (undefined: too small a drag). */
export function drawnBox(size: readonly number[], axis: 0 | 1 | 2, from: Readonly<V3>, to: Readonly<V3>): Box | undefined {
  const box: Box = { min: [0, 0, 0], max: [...size] as V3 };
  for (const k of [0, 1, 2] as const) {
    if (k === axis) continue;
    const [a, b] = [snap(from[k], size[k]!), snap(to[k], size[k]!)];
    box.min[k] = Math.min(a, b);
    box.max[k] = Math.max(a, b);
    if (box.max[k] - box.min[k] < least(size[k]!) - 1e-9) return undefined;
  }
  return box;
}

export interface FaceId { axis: 0 | 1 | 2; side: 'min' | 'max' }
export const FACES: readonly FaceId[] = ([0, 1, 2] as const).flatMap(axis => [{ axis, side: 'min' as const }, { axis, side: 'max' as const }]);
export const faceCentre = ({ min, max }: Box, { axis, side }: FaceId): V3 => min.map((value, k) => (k === axis ? (side === 'min' ? value : max[k]!) : (value + max[k]!) / 2)) as V3;

/** Where the ray points on the axis of a face, through `at` (undefined: seen end-on). */
export const pulled = ({ origin, direction }: Ray, at: V3, axis: 0 | 1 | 2) => alongAxis(origin, direction, at, axis, 0);

/** The box with one face at `value`: it never passes the opposite face nor leaves the object. */
export function withFace(box: Box, { axis, side }: FaceId, value: number, size: readonly number[]): Box {
  const next: Box = { min: [...box.min], max: [...box.max] };
  const thin = least(size[axis]!);
  next[side][axis] = side === 'min' ? Math.min(snap(value, size[axis]!), Math.max(0, box.max[axis] - thin)) : Math.max(snap(value, size[axis]!), Math.min(size[axis]!, box.min[axis] + thin));
  return next;
}

/** The box moved by `delta`, kept whole inside the object. */
export function movedBox(box: Box, delta: readonly number[], size: readonly number[]): Box {
  const next: Box = { min: [...box.min], max: [...box.max] };
  for (const k of [0, 1, 2] as const) {
    if (!delta[k]) continue;
    const wide = box.max[k] - box.min[k];
    const low = Math.max(0, Math.min(size[k]! - wide, Number((Math.round((box.min[k] + delta[k]) / BOX_STEP) * BOX_STEP).toFixed(4))));
    next.min[k] = low;
    next.max[k] = low + wide;
  }
  return next;
}

/** Slanted lines over the six faces of a box, in the room: the chosen one reads as a volume at a glance. */
export function boxHatch(entity: Placed, { min, max }: Box, lines = 9): number[] {
  const out: number[] = [];
  for (const { axis, side } of FACES) {
    const [u, v] = [0, 1, 2].filter(k => k !== axis) as [number, number];
    const at = (a: number, b: number) => {
      const point: V3 = [0, 0, 0];
      point[axis] = side === 'min' ? min[axis] : max[axis];
      point[u] = min[u]! + (max[u]! - min[u]!) * a;
      point[v] = min[v]! + (max[v]! - min[v]!) * b;
      return toRoom(entity, point);
    };
    for (let line = 1; line < lines * 2; line++) {
      const sum = line / lines;
      out.push(...at(Math.min(1, sum), Math.max(0, sum - 1)), ...at(Math.max(0, sum - 1), Math.min(1, sum)));
    }
  }
  return out;
}

/** The twelve edges of a box in the room, two ends each (x, y, z). */
export function boxEdges(entity: Placed, { min, max }: Box): number[] {
  const corner = (index: number) => toRoom(entity, [index & 1 ? max[0] : min[0], index & 2 ? max[1] : min[1], index & 4 ? max[2] : min[2]]);
  const out: number[] = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) out.push(...corner(a), ...corner(a | bit));
  return out;
}
