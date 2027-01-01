import { unseenVolume } from '../content/unseen-volumes';
import { isDuctRoof } from '../content/floor-plan-ducts';
import type { Entity, Room } from '../content/room';
import { UPRIGHT_SUPPORTS } from '../content/room';
import type { Face } from '../content/surface-materials';
import { collisionBodies } from '../content/collision-bodies';
import { rayBox, snap } from './editor-pick';
import { rotateEntity, turnPiece } from '../content/room-edit';

type Vec3 = [number, number, number];

/** A point on an entity face under the cursor, with the face's outward normal (world axes). */
export interface SurfaceHit {
  readonly entity: Entity;
  readonly point: Vec3;
  readonly normal: Vec3;
  readonly face: Face;
}

const faceOf = (axis: number, sign: number): Face =>
  axis === 1 ? (sign > 0 ? 'top' : 'bottom') : axis === 0 ? (sign > 0 ? 'east' : 'west') : (sign > 0 ? 'south' : 'north');

/**
 * The nearest box face along a ray, from the collision bodies (a table offers its top, not its
 * bounding box). Boxes containing the origin are skipped, as in picking; so are the volumes nothing
 * can stand on (the approach zone of a door took the button aimed at the wall behind, FINITION-6).
 */
export function surfaceHit(room: Pick<Room, 'entities'>, origin: Vec3, direction: Vec3, ignore?: string): SurfaceHit | undefined {
  let best: SurfaceHit & { distance: number } | undefined;
  const owners = new Map<Entity, Entity>();
  for (const entity of room.entities) for (const body of collisionBodies([entity])) owners.set(body, entity);
  for (const [body, owner] of owners) {
    if (owner.id === ignore || owner.mechanism?.type === 'decal' || unseenVolume(owner)) continue;
    const distance = rayBox(origin, direction, body.position, body.size);
    if (distance === undefined || distance <= 0 || (best && distance >= best.distance)) continue;
    const point = origin.map((value, axis) => value + direction[axis]! * distance) as Vec3;
    // The face is the one the hit point lies on (closest box plane).
    let axis = 0;
    let gap = Infinity;
    for (let k = 0; k < 3; k++) {
      const offset = Math.abs(Math.abs(point[k]! - body.position[k]!) - body.size[k]! / 2);
      if (offset < gap) {
        gap = offset;
        axis = k;
      }
    }
    const sign = point[axis]! >= body.position[axis]! ? 1 : -1;
    const normal: Vec3 = [0, 0, 0];
    normal[axis] = sign;
    best = { entity: owner, point, normal, face: faceOf(axis, sign), distance };
  }
  if (!best) return undefined;
  const { distance: _distance, ...hit } = best;
  void _distance;
  return hit;
}

/** Where a catalogue element may be placed: on top of things, on walls, under the ceiling, or anywhere. */
export type Mount = 'floor' | 'wall' | 'ceiling' | 'any';

/** Side of an unseen volume laid in a duct (m): clear of the walls of the usual one. */
const IN_DUCT = 0.46;

export interface Placement {
  readonly entity: Entity;
  readonly valid: boolean;
  readonly reason?: string;
}

const turnsFor = (normal: Vec3) => (normal[2] > 0 ? 0 : normal[0] > 0 ? 1 : normal[2] < 0 ? 2 : 3);

/**
 * Positions a new entity against the surface under the cursor, following its mount rule: on a
 * top face (floor, table…), against a wall (front turned along the normal), or under a ceiling.
 * Horizontal coordinates snap to the grid. The result is checked against solids: overlapping
 * a solid (beyond touching) is invalid. `turn` (degrees about the vertical) is the author's, given
 * before placing (POSE-1, docs/250): on a wall the element faces the room, it does not apply.
 */
export function placeOn(room: Pick<Room, 'entities'>, entity: Entity, hit: SurfaceHit, mount: Mount, grid: number, turn = 0): Placement {
  const kind = hit.normal[1] > 0.5 ? 'floor' : hit.normal[1] < -0.5 ? 'ceiling' : 'wall';
  if (mount !== 'any' && mount !== kind) {
    const where = { floor: 'sur une surface horizontale', wall: 'sur une paroi verticale', ceiling: 'au plafond' }[mount];
    return { entity, valid: false, reason: `Cet élément se pose ${where} : ici, le curseur est sur « ${hit.entity.label} ».` };
  }
  let placed: Entity = structuredClone(entity);
  const unseen = unseenVolume(entity);
  if (unseen && kind === 'floor' && isDuctRoof(hit.entity.id)) {
    // Dropped on a duct, a zone or the end of the level goes inside, between its walls (docs/200):
    // R-01 drives through it there, not over the roof.
    const under = surfaceHit(room, [hit.point[0], hit.entity.position[1] - hit.entity.size[1] / 2 - 0.01, hit.point[2]], [0, -1, 0]);
    if (under) hit = under;
    placed.size = [Math.min(placed.size[0], IN_DUCT), placed.size[1], Math.min(placed.size[2], IN_DUCT)];
  }
  if (kind === 'wall') {
    // Wall items face the room: quarter turns bring their front (+Z) along the normal, and every
    // stored direction (marking side, light aim, door travel) turns with them.
    placed = rotateEntity(placed, turnsFor(hit.normal));
  } else if (placed.mechanism?.type === 'decal' && !standsOnTop(placed)) {
    placed.mechanism = { ...placed.mechanism, facing: kind === 'floor' ? '+y' : '-y' };
    const [w, , d] = entity.size;
    placed.size = [w, 0.01, Math.max(d, w)];
  }
  const axis = kind === 'wall' ? (hit.normal[0] ? 0 : 2) : 1;
  const position = [...hit.point] as Vec3;
  position[axis] = hit.point[axis]! + hit.normal[axis]! * (placed.size[axis]! / 2 + 0.001);
  // The grid applies in the surface plane; the distance to the surface follows the contact.
  for (let k = 0; k < 3; k++) if (k !== axis) position[k] = snap(position[k]!, grid);
  placed = { ...placed, position: position.map(value => Number(value.toFixed(3))) as Vec3 };
  if (turn && kind !== 'wall') placed = turnPiece(placed, turn);
  // What the game never draws may cross a wall or a duct: nothing touches it.
  const blocker = unseen ? undefined : overlapping(room, placed);
  return blocker
    ? { entity: placed, valid: false, reason: `Chevauche « ${blocker.label} ».` }
    : { entity: placed, valid: true };
}

/** An element that stands on the floor (an exit), set near a control in the same room, wherever that control is fixed. */
export function placeOnFloorNear(room: Pick<Room, 'entities'>, entity: Entity, anchor: Entity, grid: number): Entity | undefined {
  const [x, y, z] = anchor.position;
  const near = Math.max(anchor.size[0], anchor.size[2]) / 2 + Math.max(entity.size[0], entity.size[2]) / 2 + 0.3;
  // First with the room for R-01 to stand between the two, nearer only when nothing else fits.
  for (const away of [near + 0.6, near + 1, near + 0.3, near]) {
    for (const [dx, , dz] of [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]] as const) {
      // Nothing between them: not on the other side of a wall.
      const between = surfaceHit(room, [x, y, z], [dx, 0, dz], anchor.id);
      if (between && Math.hypot(between.point[0] - x, between.point[2] - z) < away) continue;
      const hit = surfaceHit(room, [x + dx * away, y, z + dz * away], [0, -1, 0], anchor.id);
      if (hit?.entity.structure !== 'floor') continue;
      const placed = placeOn(room, entity, hit, 'any', grid);
      if (placed.valid) return { ...placed.entity, parent: hit.entity.id };
    }
  }
  return undefined;
}

/**
 * A small element set beside another one (LIENS-8, docs/140): on the same wall, else on the ground
 * around it, at the first free place. Undefined when nothing fits: the caller places it as usual.
 */
export function placeBeside(room: Pick<Room, 'entities'>, entity: Entity, anchor: Entity, grid: number): Entity | undefined {
  const gap = Math.max(...anchor.size, ...entity.size) / 2 + Math.max(...entity.size) / 2 + 0.05;
  const from = anchor.position;
  const ends: Vec3[] = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]];
  const wall = ends.flatMap(direction => surfaceHit(room, [...from], direction, anchor.id) ?? [])
    .filter(hit => Math.abs(hit.normal[1]) < 0.5).map(hit => ({ hit, away: Math.hypot(hit.point[0] - from[0], hit.point[2] - from[2]) }))
    .filter(item => item.away < Math.min(anchor.size[0], anchor.size[2]) / 2 + 0.1).sort((a, b) => a.away - b.away)[0]?.hit;
  const tries: { origin: Vec3; direction: Vec3 }[] = [];
  if (wall) {
    const [nx, , nz] = wall.normal;
    for (const [along, up] of [[gap, 0], [-gap, 0], [0, gap], [gap * 2, 0], [-gap * 2, 0]] as const)
      tries.push({ origin: [from[0] + nz * along + nx * 0.4, from[1] + up, from[2] + nx * along + nz * 0.4], direction: [-nx, 0, -nz] });
  } else {
    for (const [dx, , dz] of ends) tries.push({ origin: [from[0] + dx * gap, from[1] + anchor.size[1] / 2 + 0.5, from[2] + dz * gap], direction: [0, -1, 0] });
  }
  for (const { origin, direction } of tries) {
    const hit = surfaceHit(room, origin, direction, anchor.id);
    // Still the same wall: not the next room through a door, nor a shelf in front.
    if (!hit || (wall && hit.entity.id !== wall.entity.id)) continue;
    const placed = placeOn(room, entity, hit, 'any', grid);
    if (placed.valid) return { ...placed.entity, parent: hit.entity.id };
  }
  return undefined;
}

const FACING_TURNS: Record<string, number> = { '+z': 0, '+x': 1, '-z': 2, '-x': 3 };

/**
 * Whether « Déplacer » slides this entity over the surfaces under the cursor instead of a
 * horizontal plane (lot AF-1, docs/77): a display (text, poster, paper, symbol).
 */
export const slidesOnSurfaces = (entity: Pick<Entity, 'mechanism'>) => entity.mechanism?.type === 'decal' && !standsOnTop(entity);

/**
 * A display on an upright holder (lots AF-4, AF-5): a desk tent, a leaning plate, a lectern or a
 * roll-up stands on a top or the floor, a hanging poster under the ceiling, like an object: its
 * picture keeps facing sideways.
 */
export const standsOnTop = (entity: Pick<Entity, 'mechanism'>) => entity.mechanism?.type === 'decal' && Boolean(entity.mechanism.support && UPRIGHT_SUPPORTS.includes(entity.mechanism.support));

/**
 * A display moved by « Déplacer » onto the face under the cursor (lot AF-1, docs/77). It turns to
 * face the room on a wall (sides of furniture, doors), and lies flat on a floor or a desk top, or
 * under a ceiling: it passes freely from one to the other (greg, answer 240), keeping the size of
 * its picture. Its centre goes under the cursor, the grid applies in the face's plane, and the
 * result is checked like a catalogue drop.
 */
export function slideOn(room: Pick<Room, 'entities'>, entity: Entity, hit: SurfaceHit, grid: number): Placement {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal') return { entity, valid: false, reason: 'Seul un affichage glisse sur les surfaces.' };
  const kind = hit.normal[1] > 0.5 ? 'floor' : hit.normal[1] < -0.5 ? 'ceiling' : 'wall';
  const upright = marking.facing[1] !== 'y';
  let placed: Entity = structuredClone(entity);
  if (upright && kind === 'wall') placed = rotateEntity(placed, turnsFor(hit.normal) - FACING_TURNS[marking.facing]!);
  else {
    // The picture keeps its width and height; its thickness stays the same.
    const [w, h, d] = entity.size;
    const axis = marking.facing[1];
    const [width, height, thickness] = axis === 'x' ? [d, h, w] : axis === 'y' ? [w, d, h] : [w, h, d];
    delete placed.yaw;
    delete placed.angle;
    if (kind === 'wall') {
      placed = rotateEntity({ ...placed, size: [width, height, thickness], mechanism: { ...marking, facing: '+z' } }, turnsFor(hit.normal));
    } else {
      placed = { ...placed, size: [width, thickness, height], mechanism: { ...marking, facing: kind === 'floor' ? '+y' : '-y' } };
    }
  }
  const axis = kind === 'wall' ? (hit.normal[0] ? 0 : 2) : 1;
  const position = [...hit.point] as Vec3;
  position[axis] = hit.point[axis]! + hit.normal[axis]! * (placed.size[axis]! / 2 + 0.001);
  for (let k = 0; k < 3; k++) if (k !== axis) position[k] = snap(position[k]!, grid);
  placed = { ...placed, position: position.map(value => Number(value.toFixed(3))) as Vec3 };
  const blocker = overlapping({ entities: room.entities.filter(item => item.id !== entity.id) }, placed);
  return blocker ? { entity: placed, valid: false, reason: `Chevauche « ${blocker.label} ».` } : { entity: placed, valid: true };
}

/**
 * First solid body that a new entity would overlap (touching faces are allowed). An object attached
 * to a piece of furniture (`parent`, a carton on a shelf, lot HABILLAGE-1) stands in its box.
 */
export function overlapping(room: Pick<Room, 'entities'>, entity: Entity) {
  const bodies = collisionBodies([entity]);
  for (const other of collisionBodies(room.entities)) {
    if (other.id === entity.id || !(other.solid || entity.solid)) continue;
    if (entity.parent !== undefined && other.id === entity.parent) continue;
    if (!other.solid) continue;
    for (const body of bodies) {
      if ([0, 1, 2].every(axis => Math.abs(body.position[axis]! - other.position[axis]!) < (body.size[axis]! + other.size[axis]!) / 2 - 2e-3)) {
        return room.entities.find(item => item.id === other.id) ?? other;
      }
    }
  }
  return undefined;
}

/** Yaw and pitch (or projector radians and elevation) aiming from `from` towards `to`. */
export function aimAngles(from: readonly number[], to: readonly number[]) {
  const dx = to[0]! - from[0]!;
  const dy = to[1]! - from[1]!;
  const dz = to[2]! - from[2]!;
  const length = Math.hypot(dx, dy, dz) || 1;
  return { yaw: Math.atan2(dx, -dz), pitch: Math.asin(Math.max(-1, Math.min(1, dy / length))) };
}

/** Applies an aim to a spot light or a projector; other entities are returned unchanged. */
export function aimEntity(entity: Entity, target: readonly number[]): Entity {
  const { yaw, pitch } = aimAngles(entity.position, target);
  const round = (value: number) => Number(value.toFixed(4));
  const mechanism = entity.mechanism;
  if (mechanism?.type === 'light' && mechanism.kind === 'spot') return { ...entity, mechanism: { ...mechanism, yaw: round(yaw), pitch: round(pitch) } };
  if (mechanism?.type === 'projector') return { ...entity, mechanism: { ...mechanism, radians: round(yaw), elevation: round(pitch) } };
  return entity;
}

/** Alignment tools of the Studio (selection of one or more entities). */
export type ArrangeMode = 'min-x' | 'centre-x' | 'max-x' | 'min-z' | 'centre-z' | 'max-z' | 'distribute-x' | 'distribute-z' | 'drop' | 'wall';

export interface Arrangement {
  /** Entities with their new position (only those that moved). */
  readonly moved: readonly Entity[];
  readonly reason?: string;
}

const round3 = (value: number) => Number(value.toFixed(3));

/**
 * Moves the selected entities without rotating them: align their sides or centres on the first
 * id (the active object, the reference), spread their centres evenly, drop each onto the surface below, or push
 * each against the nearest wall. Bodies are the collision boxes, so a lamp lands on a table top.
 * The result is refused when an entity would overlap a solid.
 */
export function arrange(room: Pick<Room, 'entities'>, ids: readonly string[], mode: ArrangeMode): Arrangement {
  const selected = ids.map(id => room.entities.find(entity => entity.id === id)).filter((entity): entity is Entity => Boolean(entity));
  if (!selected.length) return { moved: [], reason: 'Aucune sélection.' };
  let entities = [...room.entities];
  const replace = (entity: Entity) => { entities = entities.map(item => item.id === entity.id ? entity : item); };
  const moveTo = (entity: Entity, axis: number, value: number) => {
    const position = [...entity.position] as Vec3;
    position[axis] = round3(value);
    return { ...entity, position };
  };
  if (mode === 'distribute-x' || mode === 'distribute-z') {
    const axis = mode === 'distribute-x' ? 0 : 2;
    if (selected.length < 3) return { moved: [], reason: 'Répartir demande au moins trois objets.' };
    const sorted = [...selected].sort((a, b) => a.position[axis]! - b.position[axis]!);
    const first = sorted[0]!.position[axis]!;
    const step = (sorted.at(-1)!.position[axis]! - first) / (sorted.length - 1);
    sorted.forEach((entity, index) => replace(moveTo(entity, axis, first + index * step)));
  } else if (mode === 'drop') {
    // Lowest first, so a stack settles from the bottom up.
    for (const original of [...selected].sort((a, b) => (a.position[1]! - a.size[1]! / 2) - (b.position[1]! - b.size[1]! / 2))) {
      const entity = entities.find(item => item.id === original.id)!;
      const hit = surfaceHit({ entities }, [...entity.position] as Vec3, [0, -1, 0], entity.id);
      if (hit) replace(moveTo(entity, 1, hit.point[1] + entity.size[1]! / 2 + 0.001));
    }
  } else if (mode === 'wall') {
    for (const original of selected) {
      const entity = entities.find(item => item.id === original.id)!;
      let best: { hit: SurfaceHit; axis: number; gap: number } | undefined;
      for (const direction of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as Vec3[]) {
        const hit = surfaceHit({ entities }, [...entity.position] as Vec3, direction, entity.id);
        if (!hit) continue;
        const axis = direction[0] ? 0 : 2;
        const gap = Math.abs(hit.point[axis]! - entity.position[axis]!) - entity.size[axis]! / 2;
        if (!best || gap < best.gap) best = { hit, axis, gap };
      }
      if (best) replace(moveTo(entity, best.axis, best.hit.point[best.axis]! + best.hit.normal[best.axis]! * (entity.size[best.axis]! / 2 + 0.001)));
    }
  } else {
    const axis = mode.endsWith('x') ? 0 : 2;
    const side = mode.startsWith('min') ? -1 : mode.startsWith('max') ? 1 : 0;
    const reference = selected[0]!;
    if (selected.length < 2) return { moved: [], reason: 'Aligner demande au moins deux objets : l’objet actif sert de référence.' };
    const target = reference.position[axis]! + side * reference.size[axis]! / 2;
    for (const entity of selected.slice(1)) replace(moveTo(entity, axis, target - side * entity.size[axis]! / 2));
  }
  const moved = entities.filter(entity => selected.some(item => item.id === entity.id && item.position.some((value, axis) => value !== entity.position[axis])));
  for (const entity of moved) {
    const blocker = overlapping({ entities }, entity);
    if (blocker) return { moved: [], reason: `« ${entity.label} » chevaucherait « ${blocker.label} ».` };
  }
  return { moved };
}
