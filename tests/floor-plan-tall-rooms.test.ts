// Lot PIECES-19 (greg 2026-12-18) : hauteur d'étage fixe, pièces plus hautes ou plus basses sur un même étage.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, singleRoomPlan } from '../src/content/floor-plan';
import { roomOfRects } from '../src/content/floor-plan-ops';
import { storeyElevation, storeyHeight } from '../src/content/floor-plan-storeys';
import { addStoreyOnTop } from '../src/content/rooms-in-view';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';

/** A hall (x −3..3) and a room beside it (x 3..7) on the ground floor, a storey on top of the room beside. */
function twoStoreys(hallHeight: number, fixed?: number): FloorPlan {
  const base = singleRoomPlan(6, 5, 2.6);
  const made = roomOfRects(base, [{ x: 3, z: -2.5, width: 4, depth: 5 }]);
  if (made.kind !== 'room') throw new Error(made.kind);
  const up = addStoreyOnTop(made.plan, made.id);
  if ('reason' in up) throw new Error(up.reason);
  return floorPlanSchema.parse({
    ...up.plan,
    storeys: up.plan.storeys!.map((item, index) => (index === 0 && fixed ? { ...item, height: fixed } : item)),
    rooms: up.plan.rooms.map(room => (room.id === 'piece-1' ? { ...room, height: hallHeight } : room)),
  });
}

describe('hauteur d’étage fixe', () => {
  it('sans hauteur fixe, la pièce la plus haute monte l’étage du dessus (comme avant)', () => {
    const plan = twoStoreys(5);
    expect(storeyHeight(plan, 0)).toBe(5);
    expect(storeyElevation(plan, 1)).toBeCloseTo(5.16);
  });

  it('fixée, l’étage du dessus reste ; la grande pièce le traverse en un seul volume', () => {
    const plan = twoStoreys(5, 2.6);
    expect(storeyElevation(plan, 1)).toBeCloseTo(2.76);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    // The hall's top piece is on storey 1, its ceiling at 5 m; no slab inside the hall between.
    const ceilings = entities.filter(item => item.structure === 'ceiling' && Math.abs(item.position[0]) < 0.01);
    expect(Math.max(...ceilings.map(item => item.position[1]))).toBeCloseTo(5 + 0.075, 1);
    const slabs = entities.filter(item => (item.structure === 'floor' || item.structure === 'ceiling') && item.position[1] > 1 && item.position[1] < 4.5 && Math.abs(item.position[0]) < item.size[0] / 2 && Math.abs(item.position[2]) < item.size[2] / 2);
    expect(slabs).toEqual([]);
  });

  it('une pièce plus basse garde son plafond bas', () => {
    const plan = twoStoreys(2.2, 3);
    expect(storeyElevation(plan, 1)).toBeCloseTo(3.16);
    expect(checkFloorPlan(plan)).toEqual([]);
  });

  it('refuse une pièce au-dessus d’une pièce qui traverse l’étage', () => {
    const plan = twoStoreys(5, 2.6);
    const over = floorPlanSchema.parse({ ...plan, rooms: plan.rooms.map(room => (room.storey === 1 ? { ...room, x: -2, width: 3 } : room)) });
    expect(checkFloorPlan(over).join(' ')).toContain('traverse');
  });
});
