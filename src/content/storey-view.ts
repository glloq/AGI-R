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

/** The objects to hide so that only `storey` shows (the robot never: it moves between storeys). */
export function otherStoreys(room: Pick<Room, 'floorPlan' | 'entities'>, storey: number): string[] {
  const elevations = levelStoreys(room).map(item => item.elevation);
  if (!elevations.length) return [];
  return room.entities.filter(entity => storeyOfEntity(elevations, entity) !== storey).map(entity => entity.id);
}
