import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { checkFloorPlan, floorPlanEntities } from '../src/content/floor-plan';
import { surfacePatches } from '../src/rendering/surfaces/patches';
import { parseMaterialKey } from '../src/rendering/surfaces/geometry';

test('la résine de l’étage ZIA garde le grain après réapplication du plan, sans face en plus', () => {
  const room = complexeRoom();
  expect(checkFloorPlan(room.floorPlan!)).toEqual([]);
  const floor = room.entities.find(entity => entity.id === 'plan-floor-zia')!;
  expect(floor.surface?.grain).toBe('medium');
  const rebuilt = floorPlanEntities(room.floorPlan!).find(entity => entity.id === floor.id)!;
  const patches = surfacePatches(floor);
  expect(surfacePatches(rebuilt)).toEqual(patches);
  expect(patches).toHaveLength(6);
  expect(parseMaterialKey(patches.find(patch => patch.face === 'top')!.material).grain).toBe('medium');
  expect(room.entities.length).toBeLessThan(250);
});
