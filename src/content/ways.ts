import type { Vec3 } from './points-3d';
import { mobileRobot, placedHeading, travelling, type MobileRobot } from './mobile-robots';
import { rollingStops } from './rolling-stops';
import { routeStops } from './route-clips';
import type { Entity } from './room';

/**
 * The way an object goes, as the view draws it (TRAJETS-3, docs/191): a platform's or a robot's route, a
 * slime's patrol. One form for all: offsets from its place, and whether it comes back by the points.
 */
export type WayPoint = [number, number, number];
export type Way = Pick<NonNullable<Entity['route']>, 'points' | 'closed'>;

/** Mechanisms a mobile robot drops to travel: pushed, or taken in hand. */
export const HANDLED: readonly string[] = ['push-block', 'item'];

export function wayOf({ route, slime }: Entity): Way | undefined {
  const patrol = slime?.patrol;
  return route ?? (patrol && { points: patrol.points.map(([x, z]): WayPoint => [x, 0, z]), ...(patrol.closed ? { closed: true as const } : {}) });
}

/** A character that goes its way on the floor, or from it: its way is drawn at its feet, a platform's on its deck. */
export const walks = (entity: Entity) => entity.slime !== undefined || mobileRobot(entity) !== undefined;

/** A character without a way that may be given one: the view offers its first point. */
export function mayTravel(entity: Entity): boolean {
  if (wayOf(entity) || entity.mount) return false;
  return entity.slime !== undefined || (mobileRobot(entity) !== undefined && !entity.courier && (!entity.mechanism || HANDLED.includes(entity.mechanism.type)));
}

/** Where that first point is offered: a metre ahead of it, in the air for one that flies. */
export function offeredPoint(entity: Entity): WayPoint {
  const angle = placedHeading(entity) * Math.PI / 180, far = Math.max(1, Math.max(entity.size[0], entity.size[2]) / 2 + 0.6);
  return [Math.round(Math.sin(angle) * far * 100) / 100, mobileRobot(entity)?.flies ? 1.2 : 0, Math.round(Math.cos(angle) * far * 100) / 100];
}

/** Its way through these points; one that had none goes by itself, there and back, a robot at its own pace. */
export function withWayPoints(item: Entity, points: readonly WayPoint[]): Entity {
  if (item.slime) return { ...item, slime: { ...item.slime, patrol: { ...item.slime.patrol, points: points.map(([x, , z]): [number, number] => [x, z]) } } };
  if (item.route) return { ...item, route: { ...item.route, points: [...points] } };
  const { trap: _trap, ...kept } = item;
  void _trap;
  const robot: MobileRobot | undefined = mobileRobot(item);
  return { ...(robot ? travelling(kept) : kept), route: { points: [...points], mode: 'cycle', speed: robot?.speed ?? 0.6, dwell: 1.5 } };
}

/** A way in the room: the line of each part (over the slopes a robot takes, in several pieces), and its stops, the start first. */
export interface WayDrawn { readonly id: string; readonly label: string; readonly parts: readonly (readonly Vec3[])[]; readonly stops: readonly Vec3[]; readonly closed: boolean }

export function drawWay(entity: Entity, way: Way, base: Vec3, around: readonly Entity[]): WayDrawn {
  const flat = routeStops(way), rolled = entity.slime ? flat.slice(1).map(stop => [stop]) : rollingStops(entity, flat, around, way.closed);
  const at = (offset: readonly number[]): Vec3 => [base[0] + offset[0]!, base[1] + offset[1]!, base[2] + offset[2]!];
  const ends = [flat[0]!, ...rolled.map(part => part.at(-1)!)];
  return {
    id: entity.id, label: entity.label, closed: Boolean(way.closed),
    parts: rolled.map((part, index) => [at(ends[index]!), ...part.map(at)]),
    stops: ends.slice(0, way.points.length + 1).map(at),
  };
}

/** The height a character's way is drawn at: its feet, just over the floor. */
export const footOf = (entity: Entity): Vec3 => [entity.position[0], entity.position[1] - entity.size[1] / 2 + 0.02, entity.position[2]];
