import { expect, it } from 'vitest';
import { keystoneQuad } from '../src/rendering/robot-photo';

it('trapèze : le côté droit grandit, le bas s’élargit, sans correction l’image reste un rectangle', () => {
  const plain = keystoneQuad(4, 3, [0, 0]);
  expect(plain(0, 0)).toEqual([-2, -1.5]);
  expect(plain(1, 1)).toEqual([2, 1.5]);
  const across = keystoneQuad(4, 3, [0.2, 0]);
  // Left side 0.8 of its height, right side 1.2.
  expect(across(0, 1)[1] - across(0, 0)[1]).toBeCloseTo(3 * 0.8, 9);
  expect(across(1, 1)[1] - across(1, 0)[1]).toBeCloseTo(3 * 1.2, 9);
  const up = keystoneQuad(4, 3, [0, 0.25]);
  expect(up(1, 0)[0] - up(0, 0)[0]).toBeCloseTo(4 * 0.75, 9);
  expect(up(1, 1)[0] - up(0, 1)[0]).toBeCloseTo(4 * 1.25, 9);
  // The centre never moves.
  expect(keystoneQuad(4, 3, [0.3, -0.2])(0.5, 0.5)).toEqual([0, 0]);
});
