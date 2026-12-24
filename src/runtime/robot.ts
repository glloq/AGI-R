import { HOLD_MAX } from '../content/robot-modes';

// World units are metres, matching the GLB pipeline.
export const robotDimensions = {
  height: 0.38,
  radius: 0.2,
  eyeHeight: 0.34,
  reach: 0.85,
  speed: 1.3,
} as const;

/**
 * R-01's hands, for the world and the drawn robot (lot MAINS-1): read here without the code of
 * the hands (`gripper.ts`, a family loaded on demand, docs/153).
 */
/** How far ahead of its centre R-01 holds a thing (m). */
export const gripReach = 0.4;
/** How high above its feet (m). */
export const gripHeight = 0.11;
/** A thing wider than this (m) is taken with both hands. */
export const BOTH_HANDS_WIDTH = 0.12;
/**
 * The highest the hands of each mode take a thing from or put it on: the height of its middle above
 * the feet (m), measured on the model (the study of the hands). The compact tank only holds.
 */
export const HAND_TOP = { compact: gripHeight, tall: 0.5, humanoid: 1.08 } as const;
/** A thing larger than one hand takes: held farther ahead and higher, clear of the hull and the floor. */
export const bulky = (size: readonly [number, number, number]) => Math.max(...size) > HOLD_MAX.one;
/** How far ahead of its centre R-01 holds a thing of this size (m). */
export const holdAhead = (size: readonly [number, number, number]) =>
  (bulky(size) ? Math.max(gripReach, robotDimensions.radius + Math.max(size[0], size[2]) / 2 + 0.02) : gripReach);
/** How high above its feet (m). */
export const holdHeight = (size: readonly [number, number, number]) => (bulky(size) ? Math.max(gripHeight, size[1] / 2 + 0.03) : gripHeight);
/** With a thing in each hand, how far each is held from the axis (m), on its hand's side. */
export const handSide = 0.15;
/** The hand, or hands, that hold a thing: a state of the game, shown by the arms. */
export type HeldBy = 'L' | 'R' | 'both';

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
