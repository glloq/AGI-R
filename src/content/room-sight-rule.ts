import type { Room } from './room';

/** Fewest rooms a plan needs for the sight between its rooms to be worth following. */
export const SIGHT_ROOMS = 6;

/**
 * Whether a level draws only the rooms in sight (docs/162): a plan of several rooms on one storey.
 * Storeys see each other through stairwells, hatches and open floors, so they are drawn whole.
 */
export const hasRoomSight = ({ floorPlan }: Pick<Room, 'floorPlan'>) => Boolean(floorPlan && floorPlan.rooms.length >= SIGHT_ROOMS && (floorPlan.storeys?.length ?? 1) < 2);
