import { storeyCount, storeyElevation, storeyLabel } from './floor-plan-storeys';
import type { Entity, Room } from './room';

/*
 * « Étage seul » of Construire (greg, 2026-12-10 : « un bouton pour afficher uniquement l'étage où on
 * souhaite travailler »): the objects of the other storeys, hidden in the editor only.
 */

/** Thickness of a storey's floor slab (as `SLAB`), and a little more: the slab belongs to the storey on it. */
const UNDER = 0.17;

/**
 * The storey of an object: the highest one whose floor is under it. Its middle decides (raised by a
 * slab: a storey's own floor slab hangs just under its floor); a ceiling by its own middle (it closes
 * the storey under it). Stairs between two storeys belong to the lower one.
 */
export function storeyOfEntity(elevations: readonly number[], entity: Pick<Entity, 'position' | 'structure' | 'shape'>): number {
  const middle = entity.position[1] + (entity.structure === 'ceiling' || entity.shape === 'stairs' ? 0 : UNDER);
  let storey = 0;
  elevations.forEach((floor, index) => {
    if (middle >= floor) storey = index;
  });
  return storey;
}

/** Height (m) an object must rise inside another storey than its own to be shown there too (a tall room's wall, a duct that climbs). */
const THROUGH = 1;

/** Whether an object shows with a storey: its own, or one it goes through (stairs stay with the lower one). */
function onStorey(elevations: readonly number[], entity: Entity, storey: number): boolean {
  if (storeyOfEntity(elevations, entity) === storey) return true;
  if (entity.shape === 'stairs') return false;
  return inside(elevations, storey, entity.position[1] - entity.size[1] / 2, entity.position[1] + entity.size[1] / 2);
}
function inside(elevations: readonly number[], storey: number, bottom: number, top: number): boolean {
  return Math.min(top, elevations[storey + 1] ?? Infinity) - Math.max(bottom, elevations[storey]!) >= THROUGH;
}

/** The camera's pivot is on a storey from just under its floor; going down, only this far (m) under it. */
const ENTER = 0.02;
const LEAVE = 0.4;

/**
 * The storey the camera turns in, by the height of its pivot (greg, 2026-12-22). Near a slab it stays
 * on `current`: a pivot moved along a floor does not make the storeys blink.
 */
export function storeyOfView(elevations: readonly number[], y: number, current?: number): number {
  let storey = 0;
  elevations.forEach((floor, index) => {
    if (y >= floor - ENTER) storey = index;
  });
  return current !== undefined && storey < current && y >= (elevations[current] ?? Infinity) - LEAVE ? current : storey;
}

/** The floors one works on in a storey (not its stairs): « Étage seul » never hides them. */
export function floorsOf(room: Pick<Room, 'floorPlan' | 'entities'>, storey: number): string[] {
  const elevations = levelStoreys(room).map(item => item.elevation);
  return room.entities.filter(entity => entity.structure === 'floor' && !entity.shape && storeyOfEntity(elevations, entity) === storey).map(entity => entity.id);
}

/**
 * The floors in sight while one works at this height: its storey's and every one under it (ETAGES-VUS-1,
 * greg 2027-01-01). Up high and thin, « Masquer les plafonds » took them for ceilings: a storey just
 * added showed its walls only. The ones above stay away, or they would cover the work.
 */
export function floorsUpTo(room: Pick<Room, 'floorPlan' | 'entities'>, height: number): string[] {
  const count = levelStoreys(room).filter(item => item.elevation <= height + 0.01).length;
  return Array.from({ length: Math.max(0, count - 1) }, (_, index) => floorsOf(room, index + 1)).flat();
}

/** The storeys of a level that has several, with their names; none for a level of one storey. */
export function levelStoreys(room: Pick<Room, 'floorPlan'>): { readonly label: string; readonly elevation: number }[] {
  const plan = room.floorPlan;
  if (!plan || storeyCount(plan) < 2) return [];
  return Array.from({ length: storeyCount(plan) }, (_, storey) => ({ label: storeyLabel(plan, storey), elevation: storeyElevation(plan, storey) }));
}

/**
 * The objects to hide so that only `storey` shows (the robot never: it moves between storeys), and
 * the routes (tracés) of the other storeys: each by the middle height of its points (a floor line,
 * laid on the ground, belongs to the ground floor). What goes through several storeys shows on each.
 */
export function otherStoreys(room: Pick<Room, 'floorPlan' | 'entities'> & Partial<Pick<Room, 'routes'>>, storey: number): string[] {
  const elevations = levelStoreys(room).map(item => item.elevation);
  if (!elevations.length) return [];
  const routes = (room.routes ?? []).filter(route => {
    // A floor line (points x, z) lies on the ground floor; the others by their points' heights.
    const { profile, points = [] } = route as { readonly profile?: string; readonly points?: readonly (readonly number[])[] };
    if (profile === 'floor-line' || !points.length) return storey !== 0;
    const y = points.reduce((sum, point) => sum + (point[1] ?? 0), 0) / points.length;
    const heights = points.map(point => point[1] ?? 0);
    return storeyOfEntity(elevations, { position: [0, y, 0] }) !== storey && !inside(elevations, storey, Math.min(...heights), Math.max(...heights));
  });
  return [...room.entities.filter(entity => !onStorey(elevations, entity, storey)).map(entity => entity.id), ...routes.map(route => route.id)];
}
