// Lot PIECES-14 (greg 2026-12-18) : une pièce d'étage ouverte sur l'étage du dessous, un volume haut sur plusieurs étages.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, singleRoomPlan } from '../src/content/floor-plan';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { outlineSides, voidProblems } from '../src/content/floor-plan-voids';
import { addStoreyOnTop } from '../src/content/rooms-in-view';
import type { FloorPlan } from '../src/content/room';

function stacked(storeys: number) {
  let plan: FloorPlan = { ...singleRoomPlan(6, 5, 6), rooms: singleRoomPlan(6, 5, 6).rooms.map(room => ({ ...room, lights: true })) };
  const base = plan.rooms[0]!;
  for (let index = 1; index < storeys; index++) {
    const made = addStoreyOnTop(plan, base.id);
    if ('reason' in made) throw new Error(made.reason);
    plan = { ...made.plan, rooms: made.plan.rooms.map(room => room.id === made.room ? { ...room, open: true as const } : room) };
  }
  return plan;
}
const over = (entity: { position: readonly number[] }, x: number, z: number) => Math.abs(entity.position[0]! - x) < 0.01 && Math.abs(entity.position[2]! - z) < 0.01;

describe('pièces ouvertes sur l’étage du dessous', () => {
  it('trois étages empilés font un volume de plus de 18 m sans dalle au milieu', () => {
    const plan = stacked(3);
    expect(checkFloorPlan(plan)).toEqual([]);
    const room = plan.rooms[0]!;
    const [cx, cz] = [room.x + room.width / 2, room.z + room.depth / 2];
    const top = storeyElevation(plan, 2) + 6;
    expect(top).toBeGreaterThan(18);
    const entities = floorPlanEntities(plan);
    const slabs = entities.filter(item => (item.structure === 'floor' || item.structure === 'ceiling') && item.position[1] > 1 && item.position[1] < top - 1);
    // No slab between the ground floor and the last ceiling covers the middle of the volume.
    expect(slabs.filter(item => Math.abs(item.position[0] - cx) < item.size[0] / 2 && Math.abs(item.position[2] - cz) < item.size[2] / 2)).toEqual([]);
    // The thickness between storeys is closed along the outline.
    expect(entities.filter(item => item.id.startsWith('plan-void-')).length).toBeGreaterThanOrEqual(8);
    // No generated lamp hangs in the void (the last storey keeps its own).
    expect(entities.filter(item => item.structure === 'light' && item.position[1] > 1 && item.position[1] < storeyElevation(plan, 2) && over(item, cx, cz))).toEqual([]);
  });

  it('refuse une pièce du rez ouverte, ou ouverte sur le vide', () => {
    const plan = stacked(2);
    expect(voidProblems({ ...plan, rooms: plan.rooms.map(room => room.storey ? room : { ...room, open: true as const }) })[0]).toMatch(/seule une pièce d’étage/);
    expect(voidProblems({ ...plan, rooms: plan.rooms.map(room => room.storey ? { ...room, x: room.x + 3 } : room) })[0]).toMatch(/doit tenir au-dessus/);
  });

  it('donne le contour d’une pièce en L', () => {
    const sides = outlineSides([{ x: 0, z: 0, width: 4, depth: 2 }, { x: 0, z: 2, width: 2, depth: 2 }]);
    const length = sides.reduce((sum, side) => sum + side.to - side.from, 0);
    expect(length).toBeCloseTo(16);
  });
});

describe('trémies (PIECES-15)', () => {
  it('perce le sol d’un étage, avec garde-corps, et refuse une trémie au-dessus du vide', async () => {
    const { addWell, wellProblems } = await import('../src/content/floor-plan-voids');
    let plan = stacked(2);
    plan = { ...plan, rooms: plan.rooms.map(room => { const next = { ...room }; delete next.open; return next; }) };
    const room = plan.rooms[0]!;
    const [cx, cz] = [room.x + room.width / 2, room.z + room.depth / 2];
    const made = addWell(plan, 1, cx, cz, 'tremie-1');
    if ('reason' in made) throw new Error(made.reason);
    expect(checkFloorPlan(made.plan)).toEqual([]);
    const entities = floorPlanEntities(made.plan);
    const floor = storeyElevation(made.plan, 1);
    expect(entities.filter(item => (item.structure === 'floor' || item.structure === 'ceiling') && item.position[1] > 1 && item.position[1] < floor + 1 && Math.abs(item.position[0] - cx) < item.size[0] / 2 && Math.abs(item.position[2] - cz) < item.size[2] / 2)).toEqual([]);
    expect(entities.filter(item => item.id.startsWith('plan-well-tremie-1-rail-'))).toHaveLength(4);
    expect(addWell(plan, 0, cx, cz, 'x')).toHaveProperty('reason');
    expect(wellProblems({ ...made.plan, wells: [{ ...made.plan.wells![0]!, x: cx + 40 }] })[0]).toMatch(/tenir dans une pièce/);
  });
});

describe('cage d’escalier sur plusieurs étages (PIECES-16)', () => {
  it('pose un escalier du rez au 1er et du 3e au 4e étage, sur 5 étages', async () => {
    const { addStairs } = await import('../src/apps/room-tool');
    const { storeyPlan, withStorey } = await import('../src/content/floor-plan-storeys');
    let plan = stacked(5);
    plan = { ...plan, height: 2.6, rooms: plan.rooms.map(room => { const next = { ...room, width: 10, depth: 6 }; delete next.open; delete next.height; return next; }) };
    expect(checkFloorPlan(plan)).toEqual([]);
    for (const storey of [0, 3]) {
      const own = storeyPlan(plan, storey);
      const room = own.rooms[0]!;
      const made = addStairs(plan, storey, own, room.x + 1, room.z + room.depth / 2, 'human');
      if ('reason' in made) throw new Error(`${storey} : ${made.reason}`);
      plan = withStorey(plan, storey, made.plan);
    }
    expect(plan.stairs.map(item => item.storey ?? 0).sort()).toEqual([0, 3]);
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(floorPlanEntities(plan).some(item => item.id.includes('escalier'))).toBe(true);
  });
});
