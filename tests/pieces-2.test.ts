// Lot PIECES-2 (note 21 de greg) : trappe de sol vers l'étage du dessous.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

function twoStoreys(hatch: Record<string, unknown>): FloorPlan {
  const ground = floorPlanSchema.parse(singleRoomPlan(8, 6));
  const room = ground.rooms[0]!;
  return floorPlanSchema.parse({
    ...ground, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage' }],
    rooms: [room, { ...room, id: 'haut', label: 'Haut', storey: 1 }],
    hatches: [{ id: 't1', storey: 1, x: room.x + 2, z: room.z + 2, ...hatch }],
  });
}

describe('trappe de sol vers l’étage du dessous (PIECES-2)', () => {
  it('coupe le sol du haut et le plafond du bas, pose un battant piège', () => {
    const plan = twoStoreys({});
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const leaf = entities.find(entity => entity.id === 'plan-hatch-t1')!;
    expect(leaf.trap).toMatchObject({ kind: 'collapse', after: 1, back: 4 });
    const floor = storeyElevation(plan, 1);
    expect(leaf.position[1] + leaf.size[1] / 2).toBeCloseTo(floor, 4);
    // Nothing solid of the slabs left inside the square (but the leaf).
    const [x, z] = [plan.rooms[0]!.x + 2, plan.rooms[0]!.z + 2];
    const over = entities.filter(entity => entity.id !== leaf.id && (entity.structure === 'floor' || entity.structure === 'ceiling') && !entity.colliders
      && Math.abs(entity.position[0] - x) < entity.size[0] / 2 - 0.01 && Math.abs(entity.position[2] - z) < entity.size[2] / 2 - 0.01
      && entity.position[1] > floor - 1.2 && entity.position[1] < floor + 0.02);
    expect(over).toEqual([]);
    // Commanded by an object: a trap « sur signal ».
    expect(floorPlanEntities(twoStoreys({ on: 'levier' })).find(entity => entity.id === 'plan-hatch-t1')!.trap).toMatchObject({ kind: 'signal', on: 'levier' });
  });

  it('refusée hors d’une pièce du haut, ou sans pièce dessous', () => {
    const plan = twoStoreys({ x: 40 });
    expect(checkFloorPlan(plan).join(' ')).toMatch(/Trappe t1 : elle doit tenir dans une pièce/);
    const single = floorPlanSchema.parse({ ...singleRoomPlan(8, 6), hatches: [{ id: 't1', storey: 1, x: 0, z: 0 }] });
    expect(checkFloorPlan(single).join(' ')).toMatch(/il n’y a pas d’étage 1/);
  });

  it('jouée : R-01 reste sur la trappe, elle tombe, il atterrit dans la pièce du dessous', () => {
    const plan = twoStoreys({});
    const base = floorPlanRoom(plan, 'trappe', 'Trappe');
    const world = new World(roomSchema.parse(base));
    const floor = storeyElevation(plan, 1);
    const [x, z] = [plan.rooms[0]!.x + 2, plan.rooms[0]!.z + 2];
    world.player[0] = x; world.player[1] = floor; world.player[2] = z;
    for (let tick = 0; tick < 30 * 5; tick++) world.step(0, 0, 1 / 30);
    expect(world.player[1]).toBeLessThan(0.1);
  });
});

describe('outil Pièces › Trappe (PIECES-2)', () => {
  it('pose une trappe à un étage, refuse au rez-de-chaussée et hors pièce', async () => {
    const { addHatch } = await import('../src/apps/room-tool');
    const plan = twoStoreys({});
    const bare = floorPlanSchema.parse({ ...plan, hatches: [] });
    const made = addHatch(bare, 1, plan.rooms[0]!.x + 4, plan.rooms[0]!.z + 3);
    expect('plan' in made && made.plan.hatches).toEqual([expect.objectContaining({ id: 'trappe-1', storey: 1 })]);
    expect(addHatch(bare, 0, 0, 0)).toEqual({ reason: expect.stringMatching(/à un étage/) });
    expect(addHatch(bare, 1, 40, 40)).toEqual({ reason: expect.stringMatching(/tenir dans une pièce/) });
  });
});
