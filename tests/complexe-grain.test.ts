import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { applyFloorPlan, checkFloorPlan, floorPlanEntities } from '../src/content/floor-plan';
import { surfacePatches } from '../src/rendering/surfaces/patches';
import { parseMaterialKey } from '../src/rendering/surfaces/geometry';

test('la résine de l’étage ZIA peut recevoir du grain sans face en plus, mais ne change pas par défaut', () => {
  const room = complexeRoom();
  const floor = room.entities.find(entity => entity.id === 'plan-floor-zia')!;
  expect(floor.surface?.material).toBe('resin');
  // Opt-in via the plan's authoring controls: keep the shared Complexe demo in its draw budget.
  expect(floor.surface?.grain).toBeUndefined();
  const plan = room.floorPlan!;
  const edited = { ...plan, rooms: plan.rooms.map(item =>
    item.id === 'zia' ? { ...item, floor: { ...item.floor, grain: 'medium' as const } } : item) };
  expect(checkFloorPlan(edited)).toEqual([]);
  const changed = applyFloorPlan(room, edited).entities.find(entity => entity.id === floor.id)!;
  const rebuilt = floorPlanEntities(edited).find(entity => entity.id === floor.id)!;
  const patches = surfacePatches(changed);
  expect(surfacePatches(rebuilt)).toEqual(patches);
  expect(patches).toHaveLength(surfacePatches(floor).length);
  expect(parseMaterialKey(patches.find(patch => patch.face === 'top')!.material).grain).toBe('medium');
  expect(room.entities.length).toBeLessThan(250);
});
