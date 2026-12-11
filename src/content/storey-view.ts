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

/** The storeys of a level that has several, with their names; none for a level of one storey. */
export function levelStoreys(room: Pick<Room, 'floorPlan'>): { readonly label: string; readonly elevation: number }[] {
  const plan = room.floorPlan;
  if (!plan || storeyCount(plan) < 2) return [];
  return Array.from({ length: storeyCount(plan) }, (_, storey) => ({ label: storeyLabel(plan, storey), elevation: storeyElevation(plan, storey) }));
}

/**
 * The objects to hide so that only `storey` shows (the robot never: it moves between storeys), and
 * the routes (tracés) of the other storeys: each by the middle height of its points (a floor line,
 * laid on the ground, belongs to the ground floor).
 */
export function otherStoreys(room: Pick<Room, 'floorPlan' | 'entities'> & Partial<Pick<Room, 'routes'>>, storey: number): string[] {
  const elevations = levelStoreys(room).map(item => item.elevation);
  if (!elevations.length) return [];
  const routes = (room.routes ?? []).filter(route => {
    // A floor line (points x, z) lies on the ground floor; the others by their points' heights.
    const { profile, points = [] } = route as { readonly profile?: string; readonly points?: readonly (readonly number[])[] };
    if (profile === 'floor-line' || !points.length) return storey !== 0;
    const y = points.reduce((sum, point) => sum + (point[1] ?? 0), 0) / points.length;
    return storeyOfEntity(elevations, { position: [0, y, 0] }) !== storey;
  });
  return [...room.entities.filter(entity => storeyOfEntity(elevations, entity) !== storey).map(entity => entity.id), ...routes.map(route => route.id)];
}
