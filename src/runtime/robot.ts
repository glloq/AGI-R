// World units are metres, matching the GLB pipeline.
export const robotDimensions = {
  height: 0.38,
  radius: 0.2,
  eyeHeight: 0.34,
  reach: 0.85,
  speed: 1.3,
} as const;

/** R-01 at the size a level gives it (`robotScale`, 1: as above). */
export interface RobotSize {
  readonly scale: number;
  readonly height: number;
  readonly radius: number;
  readonly eyeHeight: number;
  readonly reach: number;
  readonly speed: number;
}

/**
 * R-01 resized with its proportions kept (greg 2026-12-22): its body, its eyes, its arm and its
 * speed follow. What it climbs (a step) and how high it jumps do not: a level stays passable.
 */
export function robotSize(scale = 1): RobotSize {
  const { height, radius, eyeHeight, reach, speed } = robotDimensions;
  return { scale, height: height * scale, radius: radius * scale, eyeHeight: eyeHeight * scale, reach: reach * scale, speed: speed * scale };
}
