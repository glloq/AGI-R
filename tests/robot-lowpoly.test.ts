import { expect, test } from 'vitest';
import { Box3 } from 'three';
import { LOWPOLY_ROBOT_BUDGET, LowPolyRobot } from '../src/rendering/robot-lowpoly';
import { robotDimensions } from '../src/runtime/robot';

test('le R-01 low poly garde le gabarit du robot avec moins de 600 triangles', () => {
  const robot = new LowPolyRobot();
  expect(robot.triangles).toBeLessThanOrEqual(LOWPOLY_ROBOT_BUDGET);
  // An eighth of the detailed model (4 777 triangles) at most.
  expect(robot.triangles).toBeLessThan(4777 / 8);
  robot.group.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(robot.group);
  expect(bounds.min.y).toBeGreaterThanOrEqual(-1e-6);
  expect(bounds.max.y).toBeCloseTo(robotDimensions.height, 1);
  expect(bounds.max.x - bounds.min.x).toBeLessThanOrEqual(2 * robotDimensions.radius + 0.02);
  // The head rises with the neck and the eyes look forward (-Z).
  robot.pointHead(0.1, 0, 0);
  robot.group.updateMatrixWorld(true);
  expect(new Box3().setFromObject(robot.group).max.y).toBeGreaterThan(bounds.max.y + 0.09);
  robot.dispose();
});
