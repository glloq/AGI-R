import { atEnd } from '../content/belt-length';
import type { Entity, Mechanism, Room } from '../content/room';
import { isStopper } from '../content/line-stopper';
import { nextStation } from '../content/production-line';
import { rotateEntity } from '../content/room-edit';
import { snap } from './editor-pick';
import { standing } from '../content/parts';
import { overlapping, surfaceHit, type Placement, type SurfaceHit } from './placement';

/*
 * Lot USINE-3 (docs/172): a machine of a production line aimed at a belt stands astride it, its feet
 * on the ground, turned along it, instead of on top; aimed at a machine, it comes next on its belt.
 */

type Vec3 = [number, number, number];
type Belt = Entity & { readonly mechanism: Extract<Mechanism, { type: 'conveyor' }> };
const isBelt = (entity: Entity): entity is Belt => entity.mechanism?.type === 'conveyor' && entity.shape !== 'ramp' && entity.shape !== 'curve';

/** Height and width of the belt the machines of the kit are drawn for (m). */
const DRAWN = { top: 0.5, width: 0.6 } as const;
/** How far a machine is made taller or lower to meet its belt; past it, it keeps its height and leaves the ground. */
const STRETCH = [0.6, 1.8] as const;
/** Centre of what is not a machine over the belt (m): the beam of a sensor, a way out, a junction; the foot of an arrival. */
const OVER = { zone: 0.13, 'part-exit': 0.3, 'part-merge': 0.25 } as const;
const DROP = 0.9;
const GAP = 0.1;
/** A way out takes the pieces this far before the end of the belt (m). */
const EDGE = 0.2;
/** A belt with no place left is made longer by this much at most, and goes on this far after its last machine (m). */
const LONGER = 4;
const PAST = 0.4;

/** A stopper laid before a machine serves it at once. */
function serving(room: Pick<Room, 'entities'>, entity: Entity): Entity {
  if (!isStopper(entity) || entity.mechanism?.type !== 'part-station' || entity.mechanism.feeds) return entity;
  const feeds = nextStation(room, entity);
  return feeds ? { ...entity, mechanism: { ...entity.mechanism, feeds } } : entity;
}

/** What stands on a belt this way, and nothing else. */
const rides = ({ mechanism, model }: Entity) => (mechanism?.type === 'part-station' && !!model && mechanism.passage !== 'wrap') || mechanism?.type === 'part-source' || mechanism?.type === 'part-exit' || mechanism?.type === 'part-merge' || model === 'part-sensor';

function beltOf(room: Pick<Room, 'entities'>, machine: Entity) {
  return room.entities.filter(isBelt).filter(belt => ([0, 2] as const).every(axis => Math.abs(machine.position[axis] - belt.position[axis]) <= belt.size[axis] / 2)
    && Math.abs(machine.position[1] - belt.position[1]) <= machine.size[1] / 2 + 1.5).sort((a, b) => a.position[1] - b.position[1])[0];
}

/**
 * Where a machine goes when it is aimed at a flat belt (at that point of it), or at a machine of one
 * (next after it). With no point, what is chosen counts: the start of the belt, or after the machine.
 * `longer`: how much the belt has to be lengthened for it (belt-length.ts), when it has no place left.
 * Undefined: it is placed like any object.
 */
export function astride(room: Pick<Room, 'entities'>, piece: Entity, hit: { readonly entity: Entity; readonly point?: SurfaceHit['point'] }, grid: number): Placement & { readonly on: string; readonly longer?: number } | undefined {
  if (!rides(piece)) return undefined;
  const after = isBelt(hit.entity) ? undefined : rides(hit.entity) ? hit.entity : undefined;
  const belt = isBelt(hit.entity) ? hit.entity : after && beltOf(room, after);
  if (!belt) return undefined;
  const { mechanism: { speed }, position, size } = belt;
  const axis = belt.mechanism.axis === 'x' ? 0 : 2;
  const across = axis ? 0 : 2;
  const goes = speed < 0 ? -1 : 1;
  const top = position[1] + size[1] / 2;
  const type = piece.mechanism!.type;
  const [w, h, d] = piece.size;
  let y = top + h / 2 + DROP;
  let made: Vec3 = [w, h, d];
  if (type === 'part-station' || standing(piece)) {
    const ground = surfaceHit({ entities: room.entities.filter(entity => entity.structure === 'floor' || entity.solid && !entity.mechanism && !entity.model) }, [position[0], top, position[2]], [0, -1, 0])?.point[1] ?? top - DRAWN.top;
    const tall = (top - ground) / DRAWN.top;
    const stretch = tall >= STRETCH[0] && tall <= STRETCH[1] ? tall : 1;
    made = [w, h * stretch, d * Math.max(1, size[across] / DRAWN.width)];
    y = top - DRAWN.top * stretch + made[1] / 2;
  } else if (type !== 'part-source') {
    made = [w, h, type === 'zone' || type === 'part-exit' ? Math.max(d, size[across] + 0.2) : d];
    y = top + OVER[type as keyof typeof OVER];
  }
  // Along the belt, its front towards the south or the west; a lift looks where the belt goes.
  // So does a stopper: it bars the way after the piece.
  const lifts = piece.mechanism?.type === 'part-station' && piece.mechanism.passage === 'lift' || isStopper(piece);
  const turned = rotateEntity({ ...piece, size: made }, lifts && goes < 0 ? axis ? 1 : 2 : axis ? 3 : 0);
  const others = { entities: room.entities.filter(entity => !isBelt(entity) && entity.mechanism?.type !== 'zone') };
  const half = turned.size[axis] / 2, room2 = size[axis] / 2;
  const tidy = (value: number) => Number(value.toFixed(3));
  const at = (along: number): Entity => {
    const place: Vec3 = [position[0], tidy(y), position[2]];
    place[axis] = tidy(along);
    return { ...turned, size: turned.size.map(tidy) as Vec3, position: place };
  };
  const inside = (along: number) => Math.abs(along - position[axis]) <= room2 - Math.min(half, room2) + 1e-6 || type === 'part-exit' && Math.abs(along - position[axis]) <= room2;
  // Two volumes that stop nobody can still be in each other's way: two machines never share a place.
  const blocker = (entity: Entity, among = others) => overlapping(among, { ...entity, solid: true }) ?? among.entities.find(item => rides(item) && ([0, 1, 2] as const).every(k => Math.abs(item.position[k] - entity.position[k]) < (item.size[k] + entity.size[k]) / 2 - 0.002));
  if (after || !hit.point) {
    const first = type === 'part-exit' ? position[axis] + goes * (room2 - EDGE) : after ? after.position[axis] + goes * (after.size[axis] / 2 + half + GAP) : position[axis] - goes * Math.max(0, room2 - half);
    for (let along = first; inside(along); along += goes * GAP) {
      const entity = at(along);
      if (!blocker(entity)) return { entity: serving(room, entity), valid: true, on: belt.id };
    }
    // No place left: a longer belt, if nothing stands where it would go, and the ground goes on.
    const leaves = new Set(atEnd(room, belt).map(entity => entity.id));
    const free = { entities: others.entities.filter(entity => !leaves.has(entity.id)) };
    const edge = position[axis] + goes * room2;
    if (after && type !== 'part-exit') for (let along = first; (along - edge) * goes < LONGER; along += goes * GAP) {
      const entity = at(along);
      const longer = tidy((along + goes * (half + PAST) - edge) * goes + (leaves.size ? PAST : 0));
      if (longer <= 0 || longer > LONGER || blocker(entity, free)) continue;
      const more: Vec3 = [position[0], position[1], position[2]], long: Vec3 = [...size];
      more[axis] = edge + goes * longer / 2;
      long[axis] = longer;
      const added = { id: `${belt.id}#suite`, label: belt.label, position: more, size: long, color: belt.color, solid: true } as Entity;
      const under: Vec3 = [more[0], more[1] - size[1] / 2, more[2]];
      under[axis] = edge + goes * longer;
      if (overlapping({ entities: free.entities.filter(item => !rides(item)) }, added) || !surfaceHit({ entities: room.entities.filter(item => item.structure === 'floor' || item.solid && !item.mechanism && !item.model) }, under, [0, -1, 0])) break;
      return { entity, valid: true, on: belt.id, longer };
    }
    return { entity: at(first), valid: false, reason: `Plus de place ${after ? `après « ${after.label} » ` : ''}sur « ${belt.label} » : allongez-le.`, on: belt.id };
  }
  const aimed = snap(hit.point[axis], grid);
  const limit = Math.max(0, room2 - half);
  const entity = at(type === 'part-exit' ? aimed : Math.max(position[axis] - limit, Math.min(position[axis] + limit, aimed)));
  const stopped = blocker(entity);
  return stopped ? { entity, valid: false, reason: `Chevauche « ${stopped.label} ».`, on: belt.id } : { entity: serving(room, entity), valid: true, on: belt.id };
}
