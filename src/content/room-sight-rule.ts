/** Fewest rooms a plan needs for the sight between its rooms to be worth following. */
export const SIGHT_ROOMS = 6;

/**
 * Whether a level (or its document, not validated yet) draws only the rooms in sight (docs/162): a plan of several rooms on one storey.
 * Storeys see each other through stairwells, hatches and open floors, so they are drawn whole. So is
 * a plan that names no way from a room to another: a game exported before 2026-12-27 had lost them.
 */
export const roomsInSight = (plan: unknown) => {
  const { rooms, storeys, doors, ducts } = (plan ?? {}) as { readonly rooms?: unknown; readonly storeys?: unknown; readonly doors?: unknown; readonly ducts?: unknown };
  return Array.isArray(rooms) && rooms.length >= SIGHT_ROOMS && (Array.isArray(storeys) ? storeys.length : 1) < 2
    && [doors, ducts].some(ways => Array.isArray(ways) && ways.length > 0);
};
export const hasRoomSight = (room: { readonly floorPlan?: unknown }) => roomsInSight(room.floorPlan);

/** Whether a level has walls between rooms, that hide what stands behind them (rendering/wall-shade.ts). */
export const wallsHide = (plan: unknown) => {
  const { rooms } = (plan ?? {}) as { readonly rooms?: unknown };
  return Array.isArray(rooms) && rooms.length > 1;
};
