import { collisionBodies } from './collision-bodies';
import type { Entity, Room } from './room';
import { freelyTurnable, orientationMatrix, rotateEntity, tiltEntity, turnEntity } from './room-edit';

type Vec3 = [number, number, number];
type Entities = readonly Entity[];

/** Ids of the entities attached (directly or not) to any of `ids`, in tree order. */
export function descendants(entities: Entities, ids: Iterable<string>): string[] {
  const children = new Map<string, string[]>();
  for (const entity of entities) if (entity.parent) children.set(entity.parent, [...children.get(entity.parent) ?? [], entity.id]);
  const out: string[] = [];
  const seen = new Set<string>();
  const visit = (id: string) => {
    for (const child of children.get(id) ?? []) {
      if (seen.has(child)) continue;
      seen.add(child);
      out.push(child);
      visit(child);
    }
  };
  for (const id of ids) visit(id);
  return out;
}

/** One node of the scene tree: an entity and the entities attached to it. */
export interface TreeNode {
  readonly entity: Entity;
  readonly children: TreeNode[];
}

/** The scene as an assembly tree: roots are the entities without parent, in document order. */
export function sceneTree(entities: Entities): TreeNode[] {
  const nodes = new Map(entities.map(entity => [entity.id, { entity, children: [] as TreeNode[] }]));
  const roots: TreeNode[] = [];
  for (const entity of entities) {
    const node = nodes.get(entity.id)!;
    const parent = entity.parent ? nodes.get(entity.parent) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

/**
 * Attaches `childIds` to `parentId`. Refused (Error) when it would create a loop: a parent cannot
 * be attached to one of its own descendants.
 */
export function attach<R extends { entities: Entity[] }>(room: R, childIds: readonly string[], parentId: string): R {
  const children = childIds.filter(id => id !== parentId);
  if (!room.entities.some(entity => entity.id === parentId)) throw new Error('Objet parent introuvable.');
  for (const id of children) {
    if (descendants(room.entities, [id]).includes(parentId)) {
      throw new Error('Liaison circulaire : un objet ne peut pas être lié à l’un de ses propres enfants.');
    }
  }
  const set = new Set(children);
  return { ...room, entities: room.entities.map(entity => set.has(entity.id) ? { ...entity, parent: parentId } : entity) };
}

/** Removes the link of `ids` to their parent (they become roots of the tree). */
export function detach<R extends { entities: Entity[] }>(room: R, ids: readonly string[]): R {
  const set = new Set(ids);
  return {
    ...room,
    entities: room.entities.map(entity => {
      if (!set.has(entity.id) || !entity.parent) return entity;
      const { parent: _parent, ...rest } = entity;
      void _parent;
      return rest as Entity;
    }),
  };
}

const TOUCH = 0.03;

/**
 * Finds what an entity rests on or hangs from, from the boxes in contact: the top it stands on
 * (floor, table top, shelf), else the wall it is flush against, else the ceiling above. Large
 * structural boxes (walls, slabs: 2.4 m or more) stay roots.
 */
export function supportOf(entities: Entities, entity: Entity): string | undefined {
  if (Math.max(...entity.size) >= 2.4) return undefined;
  const excluded = new Set([entity.id, ...descendants(entities, [entity.id])]);
  const bodies = collisionBodies(entities.filter(item => !excluded.has(item.id) && item.mechanism?.type !== 'decal' && (item.solid || item.surface)));
  const min = entity.position.map((value, k) => value - entity.size[k]! / 2) as Vec3;
  const max = entity.position.map((value, k) => value + entity.size[k]! / 2) as Vec3;
  const overlaps = (body: Entity, axes: number[]) => axes.every(k => min[k]! < body.position[k]! + body.size[k]! / 2 && max[k]! > body.position[k]! - body.size[k]! / 2);
  let best: { id: string; score: number } | undefined;
  const consider = (id: string, score: number) => { if (!best || score > best.score) best = { id, score }; };
  for (const body of bodies) {
    const top = body.position[1] + body.size[1] / 2;
    const bottom = body.position[1] - body.size[1] / 2;
    // Standing on it: the highest top just under the entity, under its centre.
    if (Math.abs(min[1] - top) < TOUCH && Math.abs(entity.position[0] - body.position[0]) <= body.size[0] / 2 && Math.abs(entity.position[2] - body.position[2]) <= body.size[2] / 2) {
      consider(body.id, 10 + top);
      continue;
    }
    // Flush against a side face (wall decor, switches, shelves).
    for (const k of [0, 2]) {
      const near = body.position[k]! - body.size[k]! / 2;
      const far = body.position[k]! + body.size[k]! / 2;
      if ((Math.abs(max[k]! - near) < TOUCH || Math.abs(min[k]! - far) < TOUCH) && overlaps(body, [1, 2 - k])) consider(body.id, 5);
    }
    // Hanging under it (ceiling lights).
    if (Math.abs(max[1] - bottom) < TOUCH && overlaps(body, [0, 2])) consider(body.id, 1);
  }
  return best?.id;
}

/** Fills the missing links of `ids` (all entities by default) from their contacts. */
export function inferParents<R extends { entities: Entity[] }>(room: R, ids?: Iterable<string>): R {
  const wanted = ids ? new Set(ids) : undefined;
  let next = room;
  for (const entity of room.entities) {
    if (entity.parent || (wanted && !wanted.has(entity.id))) continue;
    const support = supportOf(next.entities, entity);
    if (support) next = attach(next, [entity.id], support);
  }
  return next;
}

/** The level as the Lab opens it: one without any link gets its assembly tree from the contacts. */
export function withAssemblyTree<R extends { entities: Entity[] }>(room: R): R {
  return room.entities.some(item => item.parent) ? room : inferParents(room);
}

const mulVec = (m: readonly number[], v: readonly number[]): Vec3 => [
  m[0]! * v[0]! + m[1]! * v[1]! + m[2]! * v[2]!, m[3]! * v[0]! + m[4]! * v[1]! + m[5]! * v[2]!, m[6]! * v[0]! + m[7]! * v[1]! + m[8]! * v[2]!,
];
/** R = after · beforeᵀ (rotations are orthogonal). */
const relative = (after: readonly number[], before: readonly number[]) => Array.from({ length: 9 }, (_, k) => {
  const row = Math.floor(k / 3);
  const column = k % 3;
  return after[row * 3]! * before[column * 3]! + after[row * 3 + 1]! * before[column * 3 + 1]! + after[row * 3 + 2]! * before[column * 3 + 2]!;
});
const QUARTERS: Record<'x' | 'y' | 'z', readonly number[]> = {
  x: [1, 0, 0, 0, 0, -1, 0, 1, 0], y: [0, 0, 1, 0, 1, 0, -1, 0, 0], z: [0, -1, 0, 1, 0, 0, 0, 0, 1],
};
const same = (a: readonly number[], b: readonly number[]) => a.every((value, k) => Math.abs(value - b[k]!) < 1e-9);
/** The world quarter turns (axis, count) equal to R, if R is a turn about one axis. */
function turnOf(r: readonly number[]): { axis: 'x' | 'y' | 'z'; quarters: number } | undefined {
  for (const axis of ['y', 'x', 'z'] as const) {
    let m: readonly number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    for (let quarters = 1; quarters < 4; quarters++) {
      m = Array.from({ length: 9 }, (_, k) => {
        const row = Math.floor(k / 3);
        const column = k % 3;
        return QUARTERS[axis][row * 3]! * m[column]! + QUARTERS[axis][row * 3 + 1]! * m[3 + column]! + QUARTERS[axis][row * 3 + 2]! * m[6 + column]!;
      });
      if (same(m, r)) return { axis, quarters };
    }
  }
  return undefined;
}

/**
 * Carries the children along: every entity left unchanged by an edit follows its nearest edited
 * ancestor (same translation, and the same quarter turns about the ancestor's centre). Links to a
 * deleted parent are dropped. Throws when a child cannot follow a turn (a mechanism laid on a side).
 * `placed`: the parents whose children the plan already put in their place (its numbered walls).
 */
export function carryChildren<R extends { entities: Entity[] }>(before: { entities: Entities }, after: R, placed?: (parent: string) => boolean): R {
  const previous = new Map(before.entities.map(entity => [entity.id, entity]));
  const present = new Set(after.entities.map(entity => entity.id));
  const changed = new Set(after.entities.filter(entity => {
    const old = previous.get(entity.id);
    return !old || JSON.stringify(old) !== JSON.stringify(entity);
  }).map(entity => entity.id));
  const byId = new Map(after.entities.map(entity => [entity.id, entity]));
  const nearestEdited = (entity: Entity) => {
    let parent = entity.parent;
    for (let depth = 0; parent && depth < 16; depth++) {
      if (placed?.(parent)) return undefined;
      if (changed.has(parent)) return parent;
      parent = byId.get(parent)?.parent;
    }
    return undefined;
  };
  const entities = after.entities.map(entity => {
    let next = entity;
    if (next.parent && !present.has(next.parent)) next = detach({ entities: [next] }, [next.id]).entities[0]!;
    if (changed.has(entity.id)) return next;
    const anchor = nearestEdited(entity);
    if (!anchor) return next;
    const from = previous.get(anchor)!;
    const to = byId.get(anchor)!;
    const r = relative(orientationMatrix(to), orientationMatrix(from));
    // Edited without moving or turning (material, label…): the children stay as they are.
    if (to.position.every((value, k) => value === from.position[k]) && same(r, [1, 0, 0, 0, 1, 0, 0, 0, 1])) return next;
    let offset = mulVec(r, entity.position.map((value, k) => value - from.position[k]!));
    const turn = turnOf(r);
    if (turn) next = turn.axis === 'y' ? rotateEntity(next, turn.quarters) : tiltEntity(next, turn.axis, turn.quarters);
    // The free part of the parent's turn (its angle): the child's place turns with it, and the
    // child too when it may turn freely (a mechanism keeps its quarter turns).
    const free = (to.angle ?? 0) - (from.angle ?? 0);
    if (Math.abs(free) > 1e-9) {
      const radians = free * Math.PI / 180;
      const [x, y, z] = offset;
      offset = [x * Math.cos(radians) + z * Math.sin(radians), y, -x * Math.sin(radians) + z * Math.cos(radians)];
      if (freelyTurnable(next)) next = turnEntity(next, free);
    }
    return { ...next, position: offset.map((value, k) => Number((to.position[k]! + value).toFixed(4))) as Vec3 };
  });
  return { ...after, entities };
}

/** Type-check helper for callers holding a full room. */
export type RoomLike = Pick<Room, 'entities'>;
