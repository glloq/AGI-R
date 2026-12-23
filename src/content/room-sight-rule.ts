/** Fewest rooms a plan needs for the sight between its rooms to be worth following. */
export const SIGHT_ROOMS = 6;

/**
 * Whether a level (or its document, not validated yet) draws only the rooms in sight (docs/162): a plan of several rooms on one storey.
 * Storeys see each other through stairwells, hatches and open floors, so they are drawn whole.
 */
export const roomsInSight = (plan: unknown) => {
  const { rooms, storeys } = (plan ?? {}) as { readonly rooms?: unknown; readonly storeys?: unknown };
  return Array.isArray(rooms) && rooms.length >= SIGHT_ROOMS && (Array.isArray(storeys) ? storeys.length : 1) < 2;
};
export const hasRoomSight = (room: { readonly floorPlan?: unknown }) => roomsInSight(room.floorPlan);
