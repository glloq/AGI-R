import type { RobotReach } from '../../content/animation/advice';
import { robotDimensions } from '../../runtime/robot';
import { STEP_HEIGHT } from '../../runtime/terrain';

/**
 * R-01 as the remarks of « Animer » read it (content/animation/advice.ts): its reach and eye for
 * « Actionner », its footprint, height and step for the routes of « Aller à ». The world's own
 * numbers, so the editor says what the game will do.
 */
export const ROBOT_BODY: Required<RobotReach> = {
  reach: robotDimensions.reach,
  eyeHeight: robotDimensions.eyeHeight,
  radius: robotDimensions.radius,
  height: robotDimensions.height,
  step: STEP_HEIGHT,
};
