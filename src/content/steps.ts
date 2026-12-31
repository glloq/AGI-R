// Steps, by themselves: the level's logic (slope-line.ts) reads them without loading the terrain, whose
// collision boxes come back to the room.
/** Highest ledge R-01 climbs without a ramp (tracks over a threshold), in metres. */
export const STEP_HEIGHT = 0.07;
/** Highest riser of stairs: below a step, so the robot climbs each one like a ledge. */
export const STAIR_RISER = 0.06;
/** Number of steps of stairs `height` high (risers of 6 cm at most, or `riser`). */
export const stairSteps = (height: number, riser = STAIR_RISER) => Math.max(1, Math.ceil(height / riser - 1e-9));
