import type { RobotReach } from '../../content/animation/advice';
import { robotSize } from '../../runtime/robot';
import { STEP_HEIGHT } from '../../runtime/terrain';

/**
 * R-01 as the remarks of « Animer » read it (content/animation/advice.ts): its reach and eye for
 * « Actionner », its footprint, height and step for the routes of « Aller à ». The world's own
 * numbers at the level's `robotScale`, so the editor says what the game will do.
 */
export function robotBody(room: { readonly robotScale?: number }): Required<RobotReach> {
  const { reach, eyeHeight, radius, height } = robotSize(room.robotScale);
  return { reach, eyeHeight, radius, height, step: STEP_HEIGHT };
}
