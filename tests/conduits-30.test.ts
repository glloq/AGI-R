// Lot CONDUITS-30 (docs/117 § 31, greg 2027-01-01 « pente huilée : avec le boost, ça me bloque à la transition
// vers le plat ») : au pied d'une pente collée à la bouche d'un conduit, R-01 se coinçait sous le cadre.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { conduitsRoom } from '../src/content/maps/conduits';
import { floorPlanSchema, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

/** R-01 entre `go` images durant, lâche tout pendant `coast` images, puis recule : jusqu'où il monte, et où il finit. */
function enter(room: Room, x: number, z: number, out: 1 | -1, boost: boolean, go: number, coast: number) {
  const world = new World(room);
  [world.player[0], world.player[1], world.player[2]] = [x, 0, z];
  world.heading = out > 0 ? Math.PI : 0;
  let highest = 0;
  const run = (frames: number, throttle: number, fast = false) => {
    for (let i = 0; i < frames; i++) {
      world.drive(throttle, 0, 1 / 30, fast);
      highest = Math.max(highest, world.player[1]);
    }
  };
  run(go, 1, boost);
  run(coast, 0);
  run(200, -1);
  return { highest, back: (z - world.player[2]) * out };
}

describe('au pied d’une pente collée à la bouche du conduit', () => {
  it('carte « Conduits », pente huilée : le boost monte plus haut, et R-01 ressort', () => {
    const map = roomSchema.parse(conduitsRoom());
    const heights = [false, true].map(boost => {
      const runs = [60, 75, 240].flatMap(go => [0, 120].map(coast => enter(map, 3.7, 1.5, -1, boost, go, coast)));
      for (const { back } of runs) expect(back).toBeGreaterThan(0);
      return Math.max(...runs.map(({ highest }) => highest));
    });
    expect(heights[1]).toBeGreaterThan(heights[0]! + 0.1);
    expect(heights[1]).toBeLessThan(1);
  });

  it.each([[0.34, 0.9, true], [0.34, 0.9, false], [0.3, 1.7, false], [0.34, 2.6, true]])('conduit de %s m qui monte de %s m (huilé : %s) : il ressort toujours', (height, up, slick) => {
    const plan = floorPlanSchema.parse({ ...singleRoomPlan(12, 6, 5), ducts: [{ id: 'c', points: [[0, 2.925], [0, 7.4], [0, 8.4]], levels: [0, up, up], incline: true, capped: [false, true], height, ...(slick ? { slick: [0] } : {}) }] });
    expect(checkFloorPlan(plan)).toEqual([]);
    const base = floorPlanRoom(plan, 'pente', 'Pente');
    const room = roomSchema.parse({ ...base, settings: { ...base.settings, capabilities: { boost: 'start' }, robotModes: { allowed: ['compact'], start: 'compact' } } });
    for (const boost of [false, true]) for (const go of [40, 55, 70]) expect(enter(room, 0, 1.4, 1, boost, go, 120).back, `${boost} ${go}`).toBeGreaterThan(0);
  });
});
