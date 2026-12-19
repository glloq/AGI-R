// greg 2026-12-18 : « la rambarde est mise à l'envers, elle monte dans le sens opposé de l'escalier ».
import { describe, expect, it } from 'vitest';
import { floorPlanEntities, singleRoomPlan } from '../src/content/floor-plan';
import { collisionBodies } from '../src/content/collision-bodies';
import { addStoreyOnTop } from '../src/content/rooms-in-view';
import { floorPlanSchema } from '../src/content/room';

describe('rambarde d’un escalier simple', () => {
  for (const direction of ['+x', '-x', '+z', '-z'] as const) {
    it(`monte avec l’escalier vers ${direction}`, () => {
      const up = addStoreyOnTop(singleRoomPlan(6, 6, 2.6), 'piece-1');
      if ('reason' in up) throw new Error(up.reason);
      const [x, z] = direction === '+x' ? [-2.5, 0] : direction === '-x' ? [2.5, 0] : direction === '+z' ? [0, -2.5] : [0, 2.5];
      const plan = floorPlanSchema.parse({ ...up.plan, stairs: [{ id: 's', x, z, direction, width: 1, steps: 'human', sides: ['rail', 'rail'] }] });
      const rail = floorPlanEntities(plan).find(item => item.id === 'plan-stairs-s-rambarde-gauche')!;
      const boxes = collisionBodies([rail]);
      const axis = direction[1] === 'x' ? 0 : 2;
      const sign = direction[0] === '+' ? 1 : -1;
      // Each slice is thin across the flight and higher the further it is up the way of the stairs.
      for (const box of boxes) expect(box.size[2 - axis]).toBeCloseTo(0.04, 3);
      const sorted = [...boxes].sort((a, b) => sign * (a.position[axis]! - b.position[axis]!));
      const tops = sorted.map(box => box.position[1]! + box.size[1]! / 2);
      expect(tops).toEqual([...tops].sort((a, b) => a - b));
      expect(tops.at(-1)! - tops[0]!).toBeGreaterThan(2);
    });
  }
});
